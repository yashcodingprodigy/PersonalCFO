// Hands-free voice with the money brain: tap once → it listens, notices when you stop,
// thinks, answers out loud in a natural voice, then listens again. Tap the orb to interrupt.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Linking, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAudioRecorder } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { ask, notifyDataChanged } from '@/lib/api';
import { useLang, TKey } from '@/lib/i18n';
import { useAssistant } from '@/lib/assistant';
import { listen, speak, stopSpeaking, cleanForSpeech, voiceStatus, resetVoiceStatus, RECORDING, ListenHandle, ListenError, VoiceLang } from '@/lib/voice';
import { C, SP } from '@/lib/theme';
import { Icon, Orb, Txt, Small, Button } from '@/components/ui';
import { ReplyVisuals } from '@/components/ReplyVisuals';

type Phase = 'idle' | 'starting' | 'listening' | 'thinking' | 'speaking';
const ERR: Record<ListenError, TKey> = { denied: 'vo.denied', 'no-mic': 'vo.denied', unsupported: 'vo.didntCatch', 'no-speech': 'vo.didntCatch', 'stt-failed': 'vo.didntCatch', network: 'vo.didntCatch' };

export default function Voice() {
  const { lang, setLang, t } = useLang();
  const { convId, setConvId, runActions, setGuide } = useAssistant();
  const recorder = useAudioRecorder(RECORDING);
  const [phase, setPhase] = useState<Phase>('idle');
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState('');
  const [reply, setReply] = useState('');
  const [visuals, setVisuals] = useState<any[] | null>(null);
  const [note, setNote] = useState('');
  const [denied, setDenied] = useState(false);
  const [human, setHuman] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [outOfReplies, setOutOfReplies] = useState(false);   // D-100: Plan used its 10 voice replies this month
  const [vusage, setVusage] = useState<{ used: number; limit: number | null; left: number | null; plan: string } | null>(null);
  const conv = useRef<string | null>(convId);
  const handle = useRef<ListenHandle | null>(null);
  const alive = useRef(true);
  const phaseRef = useRef<Phase>('idle');
  const scroll = useRef<any>(null);
  const retriedFirst = useRef(false); // one silent retry if the very first turn hears nothing
  const contentH = useRef(0);
  const setP = (p: Phase) => { phaseRef.current = p; setPhase(p); };

  useEffect(() => {
    alive.current = true;
    let t0: ReturnType<typeof setTimeout> | undefined;
    voiceStatus().then((s) => {
      if (!alive.current) return;
      if (s.usage) setVusage(s.usage);
      if (s.allowed === false) { setOutOfReplies(!!s.usage && s.usage.left === 0); setLocked(true); return; }   // no voice, or this month's replies used up
      setHuman((lang === 'hi' ? s.ttsHi : s.tts) !== 'browser');
      t0 = setTimeout(turn, 350);
    });
    return () => { alive.current = false; clearTimeout(t0); handle.current?.cancel(); stopSpeaking(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => { alive.current = false; handle.current?.cancel(); stopSpeaking(); if (router.canGoBack()) router.back(); else router.replace('/'); };

  async function turn() {
    if (!alive.current) return;
    setNote(''); setHeard(''); setDenied(false); setP('starting');
    const h = listen(recorder, lang as VoiceLang, {
      onLevel: setLevel, onPartial: setHeard,
      onReady: () => { if (alive.current) { setP('listening'); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); } },
    });
    handle.current = h;
    const { text, language, error } = await h.result;
    handle.current = null;
    if (!alive.current) return;
    if (!text && error === 'no-speech' && !retriedFirst.current) {
      // First turn missed you (mic still waking up): listen again once, quietly.
      retriedFirst.current = true;
      setTimeout(() => { turn(); setNote(lang === 'hi' ? 'सुनाई नहीं दिया — बोलिए, मैं सुन रहा हूँ।' : "Didn't catch that — go ahead, I'm listening."); }, 200);
      return;
    }
    if (!text) { setP('idle'); if (error === 'denied') setDenied(true); setNote(t(ERR[error || 'no-speech'])); return; }
    retriedFirst.current = true;
    setHeard(text); setReply(''); setVisuals(null); setOpening(null); setP('thinking');
    // D-57: the app language decides; only Hindi in Devanagari (what speech-to-text gives for spoken Hindi) switches it.
    // (The speech engine's own language guess is ignored — it often tags accented English as Hindi.)
    const replyLang: VoiceLang = /[ऀ-ॿ]/.test(text) ? 'hi' : (lang as VoiceLang);
    // Instant preview of where we're going, so "Thinking…" never looks stuck.
    ask('/qa/intent', { content: text, lang: replyLang }).then((r: any) => {
      const nav = (r?.actions || []).find((a: any) => a.type === 'navigate');
      if (nav && alive.current && phaseRef.current === 'thinking') setOpening(nav.label);
    }).catch(() => {});
    try {
      const body = { content: text, lang: replyLang, mode: 'voice' };
      const res: any = conv.current ? await ask(`/qa/conversations/${conv.current}/messages`, body, 60000) : await ask('/qa/conversations', body, 60000);
      if (res.conversation_id && res.conversation_id !== conv.current) { conv.current = res.conversation_id; setConvId(res.conversation_id); }
      const answer: string = res.message?.content || '';
      if (res.voice_usage) setVusage(res.voice_usage);
      const lastReply = !!res.voice_usage && res.voice_usage.plan !== 'pro' && res.voice_usage.left === 0;
      if (res.data_changed || /✨|✅/.test(answer)) notifyDataChanged();
      const navActions = (res.actions || []).filter((a: any) => a.type === 'navigate');
      const otherActions = (res.actions || []).filter((a: any) => a.type !== 'navigate');
      if (otherActions.length) runActions(otherActions);
      if (!alive.current) return;
      setOpening(null); setReply(cleanForSpeech(answer)); setVisuals(res.message?.visuals || null); setP('speaking');
      const spokenLang: VoiceLang = res.reply_lang === 'hi' || res.reply_lang === 'en' ? res.reply_lang : /[ऀ-ॿ]/.test(answer) ? 'hi' : replyLang;
      await speak(answer, spokenLang, (r) => {
        const max = contentH.current - 220; if (max > 0) scroll.current?.scrollTo({ y: Math.max(0, max * r - 40), animated: true });
      });
      if (!alive.current) return;
      if (navActions.length) { alive.current = false; router.back(); setTimeout(() => runActions([...navActions, ...otherActions.filter((a: any) => a.type === 'guide')]), 250); return; }
      if (lastReply) { resetVoiceStatus(); setOutOfReplies(true); setLocked(true); return; }   // that was the 10th: show the Pro nudge
      if (phaseRef.current === 'speaking') turn();
    } catch (e: any) {
      if (e?.code === 'plan_limit' || e?.code === 'plan_feature' || e?.status === 403) { resetVoiceStatus(); setOutOfReplies(e?.code === 'plan_limit'); setLocked(true); return; }
      setP('idle'); setNote(e.message || 'Something went wrong.');
    }
  }

  function tapOrb() {
    if (phase === 'listening' || phase === 'starting') { handle.current?.stop(); return; }
    if (phase === 'speaking') { stopSpeaking(); setP('idle'); setTimeout(turn, 150); return; }
    if (phase === 'idle') turn();
  }
  const label = phase === 'starting' ? t('vo.starting') : phase === 'listening' ? t('vo.listening') : phase === 'thinking' ? (opening ? `${lang === 'hi' ? 'खोल रहा हूँ:' : 'Opening'} ${opening}…` : t('vo.thinking')) : phase === 'speaking' ? t('vo.speaking') : t('vo.tapToTalk');

  if (locked) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.pine950, alignItems: 'center', justifyContent: 'center', padding: SP.xl }}>
        <StatusBar style="light" />
        <Orb size={140} />
        <Txt style={{ marginTop: 28, fontSize: 26, color: C.white, textAlign: 'center', fontWeight: '700' }}>{outOfReplies
          ? (lang === 'hi' ? `इस महीने के ${vusage?.limit ?? 10} वॉइस जवाब पूरे हो गए` : `You've used this month's ${vusage?.limit ?? 10} voice replies`)
          : (lang === 'hi' ? 'Neo से बात करना Plan और Pro में मिलता है' : 'Talking to Neo comes with Plan and Pro')}</Txt>
        <Small style={{ marginTop: 10, color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>
          {outOfReplies
            ? (lang === 'hi' ? 'Pro में हर महीने 200 वॉइस जवाब, 1,000 सवाल और 100 AI डॉक्यूमेंट रीड मिलते हैं। आपके वॉइस जवाब 1 तारीख़ को फिर मिलेंगे। प्लान बदलना ऐप में उपलब्ध नहीं है।' : 'Pro includes 200 voice replies, 1,000 questions and 100 AI document reads a month. Your voice replies come back on the 1st. Plan changes aren’t available in the app.')
            : (lang === 'hi' ? 'आपके प्लान में Neo से टाइप करके पूछना शामिल है। प्लान बदलना ऐप में उपलब्ध नहीं है।' : 'Your plan includes typing to Neo. Plan changes aren’t available in the app.')}
        </Small>
        {outOfReplies ? <Button kind="light" small title={lang === 'hi' ? 'Pro में क्या मिलता है' : 'What Pro includes'} onPress={() => router.replace('/plans' as any)} style={{ marginTop: 16 }} /> : null}
        <Button title={lang === 'hi' ? 'टाइप करके पूछें' : 'Type to Neo instead'} onPress={() => router.replace('/ask' as any)} style={{ marginTop: 24, alignSelf: 'stretch' }} />
        <Pressable onPress={close} style={{ marginTop: 14, padding: 10 }} accessibilityRole="button">
          <Txt style={{ color: 'rgba(255,255,255,0.75)', fontWeight: '700' }}>{lang === 'hi' ? 'बंद करें' : 'Close'}</Txt>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.pine950 }}>
      <StatusBar style="light" />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SP.lg, paddingTop: 6 }}>
        <View style={{ flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 999, padding: 3 }}>
          {(['en', 'hi'] as const).map((l) => (
            <Pressable key={l} onPress={() => setLang(l)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: lang === l ? C.white : 'transparent' }} accessibilityRole="button">
              <Txt noTr style={{ fontSize: 13, fontWeight: '700', color: lang === l ? C.pine950 : 'rgba(255,255,255,0.7)' }}>{l === 'en' ? 'English' : 'हिंदी'}</Txt>
            </Pressable>
          ))}
        </View>
        {vusage && vusage.plan !== 'pro' && vusage.limit ? (
          // D-100: Plan's 10 voice replies, counting down
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Small noTr style={{ color: 'rgba(255,255,255,0.75)', fontWeight: '700' }}>{lang === 'hi' ? `${vusage.left ?? 0}/${vusage.limit} वॉइस जवाब बाक़ी` : `${vusage.left ?? 0} of ${vusage.limit} left`}</Small>
            <View style={{ width: 96, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
              <View style={{ height: 5, borderRadius: 3, width: `${Math.round(((vusage.left ?? 0) / vusage.limit) * 100)}%`, backgroundColor: (vusage.left ?? 0) <= 2 ? '#FFB547' : C.mint400 }} />
            </View>
          </View>
        ) : <Small noTr style={{ color: 'rgba(255,255,255,0.45)' }}>{human ? t('vo.human') : t('vo.device')}</Small>}
        <Pressable onPress={close} accessibilityLabel={t('common.close')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" color={C.white} size={22} />
        </Pressable>
      </View>

      <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: SP.lg }}>
        <Pressable onPress={tapOrb} accessibilityRole="button" accessibilityLabel={label} style={{ marginTop: reply ? 8 : 60 }}>
          <Orb size={reply ? 110 : 200} level={level} mode={phase === 'starting' ? 'thinking' : phase === 'idle' ? 'idle' : phase} />
        </Pressable>
        <Txt noTr style={{ color: C.mint300, fontWeight: '700', marginTop: 8 }} accessibilityLiveRegion="polite">{label}</Txt>
        {heard ? <Txt noTr style={{ color: 'rgba(255,255,255,0.55)', marginTop: 10, textAlign: 'center', fontSize: 15 }} numberOfLines={3}>“{heard}”</Txt> : null}
        {note ? <Txt noTr style={{ color: C.gold, marginTop: 14, textAlign: 'center', fontSize: 15, lineHeight: 22 }}>{note}</Txt> : null}
        {denied && <Button small kind="light" title="Open Settings" onPress={() => Linking.openSettings()} style={{ marginTop: 12 }} />}
        {phase === 'thinking' && !reply ? <VoiceSkeleton /> : null}
        {reply ? (
          <ScrollView ref={scroll} style={{ marginTop: 16, alignSelf: 'stretch', borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}
            contentContainerStyle={{ padding: 18 }} onContentSizeChange={(_, h) => { contentH.current = h; }}>
            <Txt noTr selectable style={{ color: 'rgba(255,255,255,0.92)', fontSize: 17, lineHeight: 27 }}>{reply}</Txt>
            <ReplyVisuals visuals={visuals} />
          </ScrollView>
        ) : null}
      </View>

      <View style={{ alignItems: 'center', paddingVertical: 16 }}>
        <Button kind="light" small title={t('vo.switchChat')} onPress={() => { close(); setTimeout(() => router.navigate('/ask'), 200); }} />
      </View>
    </SafeAreaView>
  );
}

function VoiceSkeleton() {
  const a = React.useRef(new Animated.Value(0.35)).current;
  React.useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 0.8, duration: 700, useNativeDriver: true }), Animated.timing(a, { toValue: 0.35, duration: 700, useNativeDriver: true })]));
    l.start(); return () => l.stop();
  }, [a]);
  return (
    <View style={{ marginTop: 20, alignSelf: 'stretch', borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', padding: 18, gap: 10 }} accessibilityLabel="Loading">
      {[92, 78, 85, 60].map((w, i) => <Animated.View key={i} style={{ height: 12, width: `${w}%`, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.15)', opacity: a }} />)}
    </View>
  );
}
