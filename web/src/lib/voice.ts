// Voice engine — speaks and listens in English and Hindi.
//
// Speaking:  ElevenLabs (human voice, via our server /voice/tts) → falls back to the
//            best voice the device has (prefers "Natural"/"Neural"/Google voices).
// Listening: records with a voice-activity detector (stops ~1s after you finish)
//            and transcribes with ElevenLabs Scribe (/voice/stt, great at Hindi &
//            Hinglish) → falls back to the browser's own speech recognition.
// Nothing here throws to the UI; every failure degrades to the next option.

import { api, apiBlob, get } from './api';

export type VoiceLang = 'en' | 'hi';
type Status = { tts: 'sarvam' | 'elevenlabs' | 'browser'; ttsHi?: 'sarvam' | 'elevenlabs' | 'browser'; stt: 'elevenlabs' | 'sarvam' | 'browser'; allowed?: boolean; upgrade?: string | null; usage?: { used: number; limit: number | null; left: number | null; plan: string } | null };

// Cached for a minute (the plan can change when someone upgrades); resetVoiceStatus() forces a re-check.
let statusP: Promise<Status> | null = null;
let statusAt = 0;
export function voiceStatus(): Promise<Status> {
  if (!statusP || Date.now() - statusAt > 60_000) {
    statusAt = Date.now();
    statusP = get<Status>('/voice/status').catch(() => ({ tts: 'browser', stt: 'browser' } as Status));
  }
  return statusP;
}
export function resetVoiceStatus() { statusP = null; }

export function browserCanListen(): boolean {
  if (typeof window === 'undefined') return false;
  return !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) || !!(navigator.mediaDevices && (window as any).MediaRecorder);
}

// ── speaking ─────────────────────────────────────────────────────────
let audioEl: HTMLAudioElement | null = null;
let speakingCancel: (() => void) | null = null;

export function cleanForSpeech(md: string): string {
  return (md || '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/[*_#`>|]/g, ' ')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/✨|✅|🎉|→/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1100);
}

// Old/novelty system voices that sound robotic — never pick these.
const ROBOTIC = /\b(rishi|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|princess|bruce|agnes|vicki|victoria|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;

// Voices load asynchronously in most browsers — warm the list up early.
if (typeof window !== 'undefined' && window.speechSynthesis) {
  try { window.speechSynthesis.getVoices(); window.speechSynthesis.addEventListener?.('voiceschanged', () => window.speechSynthesis.getVoices()); } catch {}
}

/** Most human-sounding voice on this device for the language (quality first, then accent). */
function pickBrowserVoice(lang: VoiceLang): SpeechSynthesisVoice | null {
  const all = (window.speechSynthesis?.getVoices?.() || []).filter((v) => !ROBOTIC.test(v.name));
  const prefix = lang === 'hi' ? 'hi' : 'en';
  const pool = all.filter((v) => v.lang?.toLowerCase().startsWith(prefix));
  if (!pool.length) return null;
  const quality = (v: SpeechSynthesisVoice) =>
    /natural|neural|premium|enhanced|siri/i.test(v.name) ? 40
    : /google/i.test(v.name) ? 30
    : /samantha|karen|moira|tessa|daniel|serena|aria|jenny|guy|swara|madhur|lekha|kalpana/i.test(v.name) ? 20
    : !v.localService ? 15 : 0;
  const accent = (v: SpeechSynthesisVoice) => {
    const l = v.lang.toLowerCase();
    return l === 'en-in' || l === 'hi-in' ? 6 : l === 'en-gb' ? 4 : l === 'en-us' ? 3 : 0;
  };
  return pool.sort((a, b) => quality(b) + accent(b) - (quality(a) + accent(a)))[0];
}

function speakWithBrowser(text: string, lang: VoiceLang, onProgress?: (r: number) => void): Promise<void> {
  return new Promise((resolve) => {
    try {
      const synth = window.speechSynthesis;
      if (!synth) return resolve();
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = pickBrowserVoice(lang);
      if (v) u.voice = v;
      u.lang = v?.lang || (lang === 'hi' ? 'hi-IN' : 'en-IN');
      u.rate = lang === 'hi' ? 0.96 : 1.0; u.pitch = 1.02;
      u.onboundary = (e: any) => { if (typeof e.charIndex === 'number') onProgress?.(e.charIndex / Math.max(1, text.length)); };
      u.onend = () => { onProgress?.(1); resolve(); }; u.onerror = () => resolve();
      speakingCancel = () => { synth.cancel(); resolve(); };
      synth.speak(u);
    } catch { resolve(); }
  });
}

/** Split a reply into short spoken pieces (sentences, merged if tiny, split at commas if long), so the first
 *  piece is synthesised and playing in a fraction of a second while the rest are fetched behind it (D-81). */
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
  // merge very short pieces into the next one ("Nice!" + next sentence) — fewer gaps between clips
  const merged: string[] = [];
  for (const p of out) {
    const last = merged[merged.length - 1];
    if (last && last.length < 40 && (last + ' ' + p).length <= max) merged[merged.length - 1] = `${last} ${p}`;
    else merged.push(p);
  }
  return merged;
}

let speakToken = 0;

function playBlob(blob: Blob, my: number, onProgress?: (r: number) => void): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (my !== speakToken) return resolve(false);
    const url = URL.createObjectURL(blob);
    const el = new Audio(url);
    audioEl = el;
    const end = (ok: boolean) => { URL.revokeObjectURL(url); resolve(ok); };
    el.ontimeupdate = () => { if (el.duration) onProgress?.(el.currentTime / el.duration); };
    el.onended = () => { onProgress?.(1); end(true); };
    el.onerror = () => end(false);
    speakingCancel = () => { try { el.pause(); } catch {} end(false); };
    el.play().catch(() => end(false));
  });
}

/** Speak text in a natural voice. Resolves when finished (or when stopped). */
export async function speak(text: string, lang: VoiceLang, onProgress?: (r: number) => void): Promise<void> {
  stopSpeaking();
  const my = ++speakToken;
  const clean = cleanForSpeech(text);
  if (!clean) return;
  const st = await voiceStatus();
  const serverVoice = (lang === 'hi' ? (st.ttsHi || st.tts) : st.tts) !== 'browser' && st.allowed !== false;
  if (serverVoice) {
    const chunks = splitForSpeech(clean);
    const total = chunks.reduce((n, c) => n + c.length, 0) || 1;
    const jobs: (Promise<Blob | null> | undefined)[] = [];
    const fetchChunk = (i: number) => {
      if (i >= chunks.length) return;
      if (!jobs[i]) jobs[i] = apiBlob('/voice/tts', { text: chunks[i], lang }).then((b) => (b && b.size > 0 ? b : null)).catch(() => null);
      return jobs[i];
    };
    fetchChunk(0); fetchChunk(1);
    let doneChars = 0, played = false;
    for (let i = 0; i < chunks.length; i++) {
      if (my !== speakToken) return;
      fetchChunk(i + 1); fetchChunk(i + 2);           // keep two pieces ready behind the one playing
      const blob = await fetchChunk(i);
      if (my !== speakToken) return;
      if (blob) {
        const ok = await playBlob(blob, my, (r) => onProgress?.((doneChars + r * chunks[i].length) / total));
        if (my !== speakToken) return;
        if (ok) played = true;
        else if (!played) break;                       // first clip failed → fall back to the device voice below
      } else if (!played) break;
      else await speakWithBrowser(chunks[i], lang);    // a single piece failed mid-reply → don't drop it
      doneChars += chunks[i].length;
    }
    if (played || my !== speakToken) { onProgress?.(1); return; }
  }
  if (my !== speakToken) return;
  await speakWithBrowser(clean, lang, onProgress);
}

/** Barge-in (D-81): while Neo is talking, watch the (echo-cancelled) mic; if the user starts speaking over it,
 *  call onSpeech once so the app can stop talking and listen — like interrupting a person. */
export function watchBargeIn(onSpeech: () => void): () => void {
  const stream = keptStream;
  if (!stream || !stream.getAudioTracks().some((t) => t.readyState === 'live')) return () => {};
  let ctx: AudioContext | null = null, raf = 0, fired = false;
  try {
    ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    ctx.resume?.().catch(() => {});
    const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    const t0 = performance.now();
    let loudSince = 0;
    const tick = () => {
      an.getByteTimeDomainData(buf);
      let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      const rms = Math.sqrt(sum / buf.length);
      const now = performance.now();
      if (now - t0 > 600 && rms > 0.07) {            // ignore the first moment of playback; a clear voice, not echo
        if (!loudSince) loudSince = now;
        if (now - loudSince > 320 && !fired) { fired = true; onSpeech(); return; }
      } else loudSince = 0;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  } catch { /* barge-in is a nicety; tap-to-interrupt still works */ }
  return () => { cancelAnimationFrame(raf); ctx?.close().catch(() => {}); };
}

export function stopSpeaking() {
  speakToken++;
  try { speakingCancel?.(); } catch {}
  speakingCancel = null;
  try { audioEl?.pause(); } catch {}
  try { window.speechSynthesis?.cancel(); } catch {}
}

// ── listening ────────────────────────────────────────────────────────
/** Why listening produced no text — shown to the user so they know what to fix. */
export type ListenError = 'denied' | 'no-mic' | 'unsupported' | 'network' | 'dictation-off' | 'no-speech' | 'stt-failed';
export interface ListenResult { text: string; language: string | null; error?: ListenError }
export interface ListenHandle { stop: () => void; result: Promise<ListenResult> }

function blobToBase64(b: Blob): Promise<string> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b); });
}

function micError(e: any): ListenError {
  const n = e?.name || '';
  if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return 'denied';
  if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'NotReadableError' || n === 'OverconstrainedError') return 'no-mic';
  return 'no-mic';
}

/** Mic level meter so the orb visibly reacts — proves the mic is actually hearing you. */
function meter(stream: MediaStream, onLevel?: (v: number) => void) {
  let raf = 0, ctx: AudioContext | null = null, lastLoud = 0, spoke = false, heard = false;
  // Sounds before `armAt` are ignored (the "talk now" chime and the mic's own start-up click used to count as speech,
  // so the first turn ended ~1 s in — before the person had said anything). `loudMs` = how long it has been loud:
  // a real word is ≥ ~120 ms, a click or the chime's echo is shorter. `signal` = the mic is delivering real audio.
  let armAt = Date.now(), loudMs = 0, lastTick = 0, signal = false;
  try {
    ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    ctx.resume?.().catch(() => {});
    const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    const tick = () => {
      an.getByteTimeDomainData(buf);
      let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      const rms = Math.sqrt(sum / buf.length);
      onLevel?.(Math.min(1, rms * 6));
      const now = Date.now(), dtMs = lastTick ? Math.min(100, now - lastTick) : 16; lastTick = now;
      if (rms > 0.0015) signal = true;                            // a fresh mic sends pure zeros until it is really live
      if (now >= armAt) {
        if (rms > 0.025) { loudMs += dtMs; lastLoud = now; if (loudMs >= 120) spoke = true; } // a quiet "yes" / "haan" still passes
        else loudMs = Math.max(0, loudMs - dtMs / 2);
        if (rms > 0.012) heard = true;                           // any voice at all (whispered single words)
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  } catch { /* level meter is cosmetic */ }
  return {
    get spoke() { return spoke; }, get heard() { return heard; }, get lastLoud() { return lastLoud; },
    get signal() { return signal; }, get armAt() { return armAt; },
    /** Ignore everything for `ms` from now (used while the chime plays). */
    arm(ms: number) { armAt = Date.now() + ms; spoke = false; heard = false; loudMs = 0; lastLoud = 0; },
    /** false when the browser kept the meter suspended — then we can't detect silence. */
    get working() { return !!ctx && ctx.state === 'running'; },
    stop() { cancelAnimationFrame(raf); onLevel?.(0); ctx?.close().catch(() => {}); },
  };
}

/** Start listening. `onLevel` gets 0..1 mic loudness; `onPartial` gets live words as you speak. */
// The mic stays open for the whole voice session, so the next turn starts instantly
// (re-opening it each turn is what swallowed the first ~2 seconds of speech).
let keptStream: MediaStream | null = null;
let serverSttBroken = false;
let freshStream = false;
async function getMic(md: any): Promise<MediaStream> {
  if (keptStream && keptStream.getAudioTracks().some((t) => t.readyState === 'live')) { freshStream = false; return keptStream; }
  keptStream = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  freshStream = true;
  return keptStream!;
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Close the microphone (call when the voice screen closes). */
export function releaseMic() {
  try { keptStream?.getTracks().forEach((t) => t.stop()); } catch {}
  keptStream = null;
}
/** A soft two-note chime so people know exactly when to start talking. */
export function readyChime() {
  try {
    const Ctx = (window.AudioContext || (window as any).webkitAudioContext); const ctx = new Ctx();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.type = 'sine';
      const t0 = ctx.currentTime + i * 0.09; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + 0.18);
    });
    setTimeout(() => ctx.close().catch(() => {}), 600);
    (navigator as any).vibrate?.(15);
  } catch { /* cosmetic */ }
}

export function listen(lang: VoiceLang, onLevel?: (v: number) => void, onPartial?: (t: string) => void, onReady?: () => void): ListenHandle {
  let stopFn = () => {};
  const result = (async (): Promise<ListenResult> => {
    const st = await voiceStatus();
    const md: any = navigator.mediaDevices;
    if (!md?.getUserMedia) return { text: '', language: null, error: 'unsupported' };

    // 1) Ask for the mic first — gives a clear "blocked / no mic" answer instead of silence.
    let stream: MediaStream;
    try { stream = await getMic(md); }
    catch (e) { return { text: '', language: null, error: micError(e) }; }
    const m = meter(stream, onLevel);
    const release = () => { m.stop(); }; // keep the mic warm for the next turn
    // First turn after opening: the mic hardware needs a moment before it sends real audio (macOS/Windows often give
    // ~0.3-1 s of silence). Wait until it does (max 1.5 s) so we don't start listening into a dead stream.
    if (freshStream) {
      const t0 = Date.now();
      while (!m.signal && Date.now() - t0 < 1500) await wait(50);
      await wait(150);
    }

    // 2a) Server speech-to-text (ElevenLabs Scribe or Sarvam): record → transcribe on our server.
    // The mic is already open, so recording starts instantly — no lost first words, and a single "yes" is kept.
    if (st.stt !== 'browser' && !serverSttBroken && (window as any).MediaRecorder) {
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((x) => (window as any).MediaRecorder.isTypeSupported?.(x)) || '';
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      const started = Date.now();
      const done = new Promise<void>((resolve) => {
        rec.onstop = () => resolve();
        const iv = setInterval(() => {
          const now = Date.now();
          const limit = m.working ? 8000 : 7000; // no meter → just record a fixed window
          const minEnd = m.armAt + 1000;         // never end a turn in its first second of real listening
          if ((m.spoke && now - m.lastLoud > 800 && now > minEnd) || now - started > 20000 || (!m.spoke && now - started > limit)) { clearInterval(iv); try { rec.stop(); } catch {} }
        }, 100);
        stopFn = () => { clearInterval(iv); try { rec.stop(); } catch {} };
      });
      rec.start(250);
      m.arm(350);  // the chime (≈270 ms) and its echo must not count as speech
      onReady?.(); // recording is live — speak now
      await done;
      // No reliable level reading (suspended meter or a mic that never sent signal) → send the audio anyway and let
      // speech-to-text decide, instead of throwing the person's words away.
      const spoke = m.spoke || m.heard || !m.working || !m.signal;
      release();
      if (!spoke || !chunks.length) return { text: '', language: null, error: 'no-speech' };
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      try {
        const r = await api<{ text: string; language: string | null }>('/voice/stt', { method: 'POST', body: JSON.stringify({ audio: await blobToBase64(blob), mime: blob.type }) });
        return r.text ? { text: r.text, language: r.language } : { text: '', language: null, error: 'no-speech' };
      } catch (e: any) {
        // Server speech-to-text failed (provider down / bad key): use the device recogniser for the rest of this visit.
        console.warn('[voice] server speech-to-text failed — switching to the device recogniser', e?.message);
        serverSttBroken = true;
        return { text: '', language: null, error: 'stt-failed' };
      }
    }

    // 2b) Browser speech recognition (Chrome, Edge, Safari with Dictation on, Android).
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { release(); return { text: '', language: null, error: 'unsupported' }; }
    // Mobile Chrome can't share the mic between our level meter and its recogniser — hand it over.
    const shareMic = !/Android|iPhone|iPad/i.test(navigator.userAgent);
    let released = false;
    const releaseOnce = () => { if (!released) { released = true; release(); } };
    if (!shareMic) { releaseOnce(); releaseMic(); } // phones: hand the mic to the recogniser
    return await new Promise<ListenResult>((resolve) => {
      const r = new SR();
      r.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      // Desktop: keep the recogniser running (continuous) and end the turn ourselves when the mic meter
      // hears ~1.2 s of silence after speech — Chrome's own end-pointing cuts off short replies like "yes".
      r.interimResults = true; r.continuous = shareMic; r.maxAlternatives = 1;
      let finalText = '', interim = '', err: ListenError | undefined, settled = false, lastResult = 0;
      const finish = () => {
        if (settled) return; settled = true; releaseOnce();
        const text = (finalText || interim).trim();
        resolve(text ? { text, language: lang } : { text: '', language: null, error: err || 'no-speech' });
      };
      r.onresult = (e: any) => {
        lastResult = Date.now();
        interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0]?.transcript || '';
          if (e.results[i].isFinal) finalText += t; else interim += t;
        }
        onPartial?.((finalText + ' ' + interim).trim());
      };
      r.onerror = (e: any) => {
        const c = e?.error;
        err = c === 'not-allowed' ? 'denied'
          : c === 'service-not-allowed' ? 'dictation-off'
          : c === 'audio-capture' ? 'no-mic'
          : c === 'network' ? 'network'
          : c === 'language-not-supported' ? 'unsupported'
          : 'no-speech';
      };
      r.onend = finish;
      let readyFired = false;
      const ready = () => { if (!readyFired) { readyFired = true; onReady?.(); } };
      // "Listening" + chime only once audio is actually being captured, so the first word isn't spoken too early.
      r.onaudiostart = () => setTimeout(ready, 120); r.onstart = () => setTimeout(ready, 700);
      r.onsoundstart = () => { if (!shareMic) onLevel?.(0.5); };
      r.onspeechend = () => { if (!shareMic) onLevel?.(0); };
      stopFn = () => { try { r.stop(); } catch { finish(); } };
      if (shareMic) {
        const t0 = Date.now();
        const iv = setInterval(() => {
          if (settled) { clearInterval(iv); return; }
          const now = Date.now();
          const gotWords = !!(finalText || interim).trim();
          // speech then silence → done; nothing at all for 9 s → done (no-speech)
          const lastSound = m.working ? Math.max(m.lastLoud, lastResult) : lastResult;
          if ((gotWords && now - lastSound > (m.working ? 900 : 1400)) || (!gotWords && now - t0 > 9000)) { clearInterval(iv); try { r.stop(); } catch { finish(); } }
        }, 150);
      }
      // Safety: never hang forever.
      setTimeout(() => { try { r.stop(); } catch {} setTimeout(finish, 800); }, 25000);
      try { r.start(); } catch { err = 'unsupported'; finish(); }
    });
  })().catch(() => ({ text: '', language: null, error: 'no-mic' as ListenError }));
  return { stop: () => stopFn(), result };
}
