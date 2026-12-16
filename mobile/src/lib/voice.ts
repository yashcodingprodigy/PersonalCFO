// Native voice for Ask Neo.
//  Listening: record with the phone mic (expo-audio, metering on) and detect when the user
//    stops talking; the clip goes to our server (/voice/stt → ElevenLabs Scribe, EN/HI auto-detect).
//    If the server has no speech key, fall back to the phone's own recogniser (expo-speech-recognition).
//  Speaking: natural voice from /voice/tts (ElevenLabs EN, Sarvam HI) played with expo-audio;
//    falls back to the device voice (expo-speech).
import { AudioModule, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, createAudioPlayer } from 'expo-audio';
import type { AudioRecorder, AudioPlayer, RecordingOptions } from 'expo-audio';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { File, Paths } from 'expo-file-system';
import { api, apiBinary } from './api';

export type VoiceLang = 'en' | 'hi';
export type ListenError = 'denied' | 'no-mic' | 'unsupported' | 'no-speech' | 'stt-failed' | 'network';
export interface ListenResult { text: string; language: VoiceLang | null; error?: ListenError }
export interface ListenHandle { result: Promise<ListenResult>; stop: () => void; cancel: () => void }

export const RECORDING: RecordingOptions = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000, sampleRate: 22050, isMeteringEnabled: true };

let statusCache: { tts: string; ttsHi: string; stt: string; allowed?: boolean; upgrade?: string | null; usage?: { used: number; limit: number | null; left: number | null; plan: string } | null } | null = null;
let statusAt = 0;
let serverSttBroken = false; // server speech-to-text failed this session → use the phone's recogniser
// Cached for a minute — the plan can change (voice: Plan 10 replies a month, Pro 200 — D-100).
/** Forget the cached status (after the month's voice replies run out, or a plan change). */
export function resetVoiceStatus() { statusCache = null; statusAt = 0; }
export async function voiceStatus() {
  if (statusCache && Date.now() - statusAt < 60_000) return statusCache;
  try { statusCache = await api('/voice/status'); } catch { statusCache = { tts: 'browser', ttsHi: 'browser', stt: 'browser' }; }
  statusAt = Date.now();
  return statusCache!;
}

export async function ensureMic(): Promise<boolean> {
  try { const p = await requestRecordingPermissionsAsync(); return p.granted; } catch { return false; }
}

async function recordMode() {
  await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, interruptionMode: 'doNotMix', shouldPlayInBackground: false }).catch(() => {});
}
async function playMode() {
  await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: 'doNotMix', shouldPlayInBackground: false }).catch(() => {});
}

/** Hands-free listen. `recorder` comes from useAudioRecorder(RECORDING) in the voice screen. */
let firstTurn = true; // first recording since the app opened
export function listen(recorder: AudioRecorder, lang: VoiceLang, cb: { onLevel?: (v: number) => void; onPartial?: (s: string) => void; onReady?: () => void } = {}): ListenHandle {
  let stopRequested = false, cancelled = false;
  let finish: () => void = () => {};
  const result = (async (): Promise<ListenResult> => {
    if (!(await ensureMic())) return { text: '', language: null, error: 'denied' };
    const st = await voiceStatus();
    if (st.stt === 'browser' || serverSttBroken) return deviceListen(lang, cb, () => stopRequested || cancelled, (f) => { finish = f; });
    try {
      await recordMode();
      // The first recording after the audio session switches needs a moment, or iOS hands back silence / no metering.
      if (firstTurn) await new Promise((r) => setTimeout(r, 250));
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch { return { text: '', language: null, error: 'no-mic' }; }
    firstTurn = false;
    cb.onReady?.();
    // Simple voice-activity detection on the metering level.
    const started = Date.now();
    // meterOk: the recorder has given at least one real level reading. On the first recording after launch it
    // sometimes gives none (-160 / undefined) — then we can't tell silence from speech, so we send the audio anyway.
    let heardAt = 0, lastLoud = 0, meterOk = false;
    await new Promise<void>((resolve) => {
      finish = resolve;
      const iv = setInterval(() => {
        if (stopRequested || cancelled) { clearInterval(iv); resolve(); return; }
        let db = -160;
        try { db = recorder.getStatus().metering ?? -160; } catch {}
        if (db > -159) meterOk = true;
        const level = Math.max(0, Math.min(1, (db + 55) / 45));
        cb.onLevel?.(level);
        const now = Date.now();
        // Ignore the first 300 ms (start-up click, haptic tap) so they don't count as speech.
        if (now - started > 300 && level > 0.2) { if (!heardAt) heardAt = now; lastLoud = now; } // still catches a quick "yes" / "haan"
        const silentFor = lastLoud ? now - lastLoud : 0;
        if ((heardAt && silentFor > 900 && now - heardAt > 500 && now - started > 1300) || now - started > 20000 || (!heardAt && now - started > 7000)) { clearInterval(iv); resolve(); }
      }, 100);
    });
    try { await recorder.stop(); } catch {}
    cb.onLevel?.(0);
    if (cancelled) return { text: '', language: null };
    if (!heardAt && meterOk) return { text: '', language: null, error: 'no-speech' };
    const uri = recorder.uri;
    if (!uri) return { text: '', language: null, error: 'stt-failed' };
    try {
      const b64 = await new File(uri).base64();
      const r = await api<{ text: string; language: string | null }>('/voice/stt', { method: 'POST', body: { audio: b64, mime: 'audio/mp4' }, timeoutMs: 30000 });
      try { new File(uri).delete(); } catch {}
      const text = (r.text || '').trim();
      if (!text) return { text: '', language: null, error: 'no-speech' };
      return { text, language: r.language === 'hi' ? 'hi' : r.language === 'en' ? 'en' : null };
    } catch (e: any) {
      if (e?.status !== 0) serverSttBroken = true; // next turn listens on the device instead
      return { text: '', language: null, error: e?.status === 0 ? 'network' : 'stt-failed' };
    }
  })();
  return {
    result,
    stop: () => { stopRequested = true; finish(); try { ExpoSpeechRecognitionModule.stop(); } catch {} },
    cancel: () => { cancelled = true; finish(); try { ExpoSpeechRecognitionModule.abort(); } catch {} },
  };
}

/** Phone's own recogniser (Apple Speech / Google). Used when the server has no speech key. */
async function deviceListen(lang: VoiceLang, cb: { onLevel?: (v: number) => void; onPartial?: (s: string) => void; onReady?: () => void }, isStopped: () => boolean, setFinish: (f: () => void) => void): Promise<ListenResult> {
  try {
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) return { text: '', language: null, error: 'unsupported' };
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) return { text: '', language: null, error: 'denied' };
  } catch { return { text: '', language: null, error: 'unsupported' }; }
  return new Promise<ListenResult>((resolve) => {
    let finalText = '', done = false;
    const subs: { remove: () => void }[] = [];
    const end = (r: ListenResult) => { if (done) return; done = true; subs.forEach((s) => s.remove()); cb.onLevel?.(0); resolve(r); };
    setFinish(() => { try { ExpoSpeechRecognitionModule.stop(); } catch {} });
    subs.push(ExpoSpeechRecognitionModule.addListener('start', () => cb.onReady?.()));
    subs.push(ExpoSpeechRecognitionModule.addListener('volumechange', (e: any) => cb.onLevel?.(Math.max(0, Math.min(1, ((e?.value ?? -2) + 2) / 12)))));
    subs.push(ExpoSpeechRecognitionModule.addListener('result', (e: any) => {
      const t = e?.results?.[0]?.transcript || '';
      if (e?.isFinal) finalText = t; else cb.onPartial?.(t);
      if (e?.isFinal) end({ text: t.trim(), language: lang, error: t.trim() ? undefined : 'no-speech' });
    }));
    subs.push(ExpoSpeechRecognitionModule.addListener('error', (e: any) => {
      const code = String(e?.error || '');
      end({ text: '', language: null, error: code === 'not-allowed' ? 'denied' : code === 'network' ? 'network' : code === 'no-speech' || code === 'speech-timeout' ? 'no-speech' : 'stt-failed' });
    }));
    subs.push(ExpoSpeechRecognitionModule.addListener('end', () => end({ text: finalText.trim(), language: lang, error: finalText.trim() ? undefined : 'no-speech' })));
    try {
      ExpoSpeechRecognitionModule.start({ lang: lang === 'hi' ? 'hi-IN' : 'en-IN', interimResults: true, continuous: false, volumeChangeEventOptions: { enabled: true, intervalMillis: 100 } });
    } catch { end({ text: '', language: null, error: 'unsupported' }); }
    if (isStopped()) { try { ExpoSpeechRecognitionModule.stop(); } catch {} }
  });
}

// ── speaking ────────────────────────────────────────────────────────
let player: AudioPlayer | null = null;
let speakingToken = 0;
export function stopSpeaking() {
  speakingToken++;
  try { player?.pause(); player?.remove(); } catch {}
  player = null;
  Speech.stop().catch(() => {});
}

/** Text that sounds right when read aloud (no markdown, no emoji, ₹ read as rupees). */
export function cleanForSpeech(s: string) {
  return String(s || '')
    .replace(/```[\s\S]*?```/g, ' ').replace(/\*\*|__|`|#+\s/g, '').replace(/\[(.*?)\]\((.*?)\)/g, '$1')
    .replace(/^\s*[-•*]\s+/gm, '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\n{3,}/g, '\n\n').trim();
}

/** Short spoken pieces (sentences; tiny ones merged, long ones split at commas) so the first piece plays almost
 *  immediately while the rest are fetched behind it (D-81). */
export function splitForSpeech(text: string, max = 220): string[] {
  const parts = String(text || '').split(/(?<=[.!?।])\s+/).map((x) => x.trim()).filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    if (p.length <= max) { out.push(p); continue; }
    let cur = '';
    for (const bit of p.split(/(?<=[,;:])\s+/)) {
      if ((cur + ' ' + bit).trim().length > max && cur) { out.push(cur.trim()); cur = bit; } else cur = `${cur} ${bit}`;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  const merged: string[] = [];
  for (const p of out) {
    const last = merged[merged.length - 1];
    if (last && last.length < 40 && (last + ' ' + p).length <= max) merged[merged.length - 1] = `${last} ${p}`;
    else merged.push(p);
  }
  return merged;
}

function playBuffer(buf: ArrayBuffer, my: number, onProgress?: (r: number) => void): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (my !== speakingToken) return resolve(false);
    let f: File;
    try { f = new File(Paths.cache, `nd-tts-${Date.now()}-${Math.round(Math.random() * 1e6)}.mp3`); f.create({ overwrite: true }); f.write(new Uint8Array(buf)); }
    catch { return resolve(false); }
    const p = createAudioPlayer({ uri: f.uri });
    player = p;
    let finished = false;
    const done = (ok: boolean) => { if (finished) return; finished = true; try { sub.remove(); } catch {} try { p.remove(); } catch {} try { f.delete(); } catch {} if (player === p) player = null; resolve(ok); };
    const sub = p.addListener('playbackStatusUpdate', (s: any) => {
      if (my !== speakingToken) { done(false); return; }
      if (s?.duration > 0) onProgress?.(Math.min(1, (s.currentTime || 0) / s.duration));
      if (s?.didJustFinish) done(true);
    });
    p.play();
    setTimeout(() => done(true), 60_000); // safety
  });
}

function speakDevice(text: string, lang: VoiceLang, onProgress?: (r: number) => void) {
  return new Promise<void>((resolve) => {
    let i = 0; const total = text.length || 1;
    Speech.speak(text, {
      language: lang === 'hi' ? 'hi-IN' : 'en-IN', rate: 1.0, pitch: 1.0,
      onBoundary: (e: any) => { i = e?.charIndex ?? i; onProgress?.(Math.min(1, i / total)); },
      onDone: () => resolve(), onStopped: () => resolve(), onError: () => resolve(),
    });
  });
}

/** Speak and resolve when finished. onProgress(0..1) lets the UI follow along. */
export async function speak(text: string, lang: VoiceLang, onProgress?: (r: number) => void): Promise<void> {
  stopSpeaking();
  const my = ++speakingToken;
  const clean = cleanForSpeech(text).slice(0, 1800);
  if (!clean) return;
  await playMode();
  const st = await voiceStatus();
  const human = (lang === 'hi' ? st.ttsHi : st.tts) !== 'browser' && st.allowed !== false;
  if (human) {
    const chunks = splitForSpeech(clean.replace(/\s+/g, ' '));
    const total = chunks.reduce((n, c) => n + c.length, 0) || 1;
    const jobs: (Promise<ArrayBuffer | null> | undefined)[] = [];
    const fetchChunk = (i: number) => {
      if (i >= chunks.length) return;
      if (!jobs[i]) jobs[i] = apiBinary('/voice/tts', { text: chunks[i], lang }).then((b) => (b && b.byteLength > 500 ? b : null)).catch(() => null);
      return jobs[i];
    };
    fetchChunk(0); fetchChunk(1);
    let doneChars = 0, played = false;
    for (let i = 0; i < chunks.length; i++) {
      if (my !== speakingToken) return;
      fetchChunk(i + 1); fetchChunk(i + 2);
      const buf = await fetchChunk(i);
      if (my !== speakingToken) return;
      if (buf) {
        const ok = await playBuffer(buf, my, (r) => onProgress?.((doneChars + r * chunks[i].length) / total));
        if (my !== speakingToken) return;
        if (ok) played = true; else if (!played) break;
      } else if (!played) break;
      else await speakDevice(chunks[i], lang);
      doneChars += chunks[i].length;
    }
    if (played || my !== speakingToken) { onProgress?.(1); return; }
  }
  if (my !== speakingToken) return;
  await speakDevice(clean, lang, onProgress);
}

export { AudioModule };
