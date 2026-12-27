import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2,
  Mic,
  Send,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AppView, GradeLevel } from '../types';
import type { CompanionChatMessage } from '../utils/companionTeacher';
import { Kadi3DCanvas } from './Kadi3DCanvas';

export type CompanionMood =
  | 'idle'
  | 'happy'
  | 'encouraging'
  | 'celebrating'
  | 'alert'
  | 'thinking';

interface StudyCompanionProps {
  currentView: AppView;
  isUnlocked: boolean;
  displayName: string;
  gradeLevel?: GradeLevel;
  subjectLabel?: string;
  streak: number;
  overdueCount: number;
  consecutiveQuizPasses: number;
  totalXp: number;
  moodOverride?: CompanionMood | null;
  messageOverride?: string | null;
  onNavigate: (view: AppView) => void;
}

const FOLLOW_STORAGE_KEY = 'capcollege_companion_follow';
const CHAT_STORAGE_KEY = 'capcollege_prof_kadi_chat_v1';
const AUTOSPEAK_STORAGE_KEY = 'capcollege_prof_kadi_autospeak';
const COMP_SIZE = 124;
const BOTTOM_NAV_CLEARANCE = 84;
const MAX_RECORD_SECONDS = 30;

const MOTIVATIONAL_TIPS = [
  'Lis toujours l’énoncé deux fois avant de calculer.',
  '20 minutes bien concentré valent mieux que 2 heures distrait !',
  'Explique la leçon à voix haute pour mieux la retenir.',
  'Une erreur aujourd’hui est un point gagné au BEPC.',
  'Révise tes cartes en retard pour garder ta mémoire fraîche.',
  'Chaque quiz ≥ 12/20 te rapproche du Trophée Diamant !',
];

const QUICK_PROMPTS = [
  'Explique-moi la règle',
  'Donne-moi un indice sans la réponse',
  'Comment commencer cet exercice ?',
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function loadStoredChat(): CompanionChatMessage[] {
  try {
    const raw = sessionStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is CompanionChatMessage =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      )
      .slice(-20);
  } catch {
    return [];
  }
}

function persistChat(messages: CompanionChatMessage[]): void {
  try {
    const lite = messages.slice(-20).map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      viaVoice: m.viaVoice,
      timestamp: m.timestamp,
    }));
    sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(lite));
  } catch {
    // ignore storage errors
  }
}

function pickRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return undefined;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Impossible de lire l’audio.'));
    };
    reader.onerror = () => reject(new Error('Erreur de lecture audio.'));
    reader.readAsDataURL(blob);
  });
}

export function StudyCompanion({
  currentView,
  isUnlocked,
  displayName,
  gradeLevel = '10e',
  subjectLabel,
  streak,
  overdueCount,
  consecutiveQuizPasses,
  totalXp,
  moodOverride,
  messageOverride,
  onNavigate,
}: StudyCompanionProps) {
  const [followEnabled, setFollowEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(FOLLOW_STORAGE_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(AUTOSPEAK_STORAGE_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [bubbleOpen, setBubbleOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<'prof' | 'astuces'>('prof');
  const [smileBoost, setSmileBoost] = useState(false);
  const [jumpTrigger, setJumpTrigger] = useState(0);
  const [tipIndex, setTipIndex] = useState<number | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  // Macil chat & voice states
  const [messages, setMessages] = useState<CompanionChatMessage[]>(() => loadStoredChat());
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatNotice, setChatNotice] = useState<string | null>(null);

  const [renderPos, setRenderPos] = useState<{
    x: number;
    y: number;
    rightSide: boolean;
    nearTop: boolean;
  }>(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 460;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    const shellWidth = Math.min(w, 460);
    const shellRight = (w + shellWidth) / 2;
    return {
      x: Math.max(8, shellRight - COMP_SIZE - 8),
      y: Math.max(88, h - COMP_SIZE - BOTTOM_NAV_CLEARANCE),
      rightSide: true,
      nearTop: false,
    };
  });

  const posRef = useRef({ x: renderPos.x, y: renderPos.y });
  const targetRef = useRef({ x: renderPos.x, y: renderPos.y });
  const velocityRef = useRef({ vx: 0, vy: 0 });
  const lookTargetRef = useRef({ x: 0, y: 0 });
  const movingRef = useRef(false);
  const bubbleOpenRef = useRef(bubbleOpen);
  const smileTimerRef = useRef<number | null>(null);
  const autoHideTimerRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const cancelRecordingRef = useRef(false);
  const streamAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    bubbleOpenRef.current = bubbleOpen;
  }, [bubbleOpen]);

  useEffect(() => {
    persistChat(messages);
    if (bubbleOpen && panelTab === 'prof' && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, bubbleOpen, panelTab]);

  useEffect(() => {
    try {
      localStorage.setItem(FOLLOW_STORAGE_KEY, followEnabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [followEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTOSPEAK_STORAGE_KEY, autoSpeak ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [autoSpeak]);

  const stopSpeaking = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setSpeakingMsgId(null);
  };

  const stopMediaStream = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    const onOpenProfKadi = () => {
      setBubbleOpen(true);
      setPanelTab(isUnlocked ? 'prof' : 'astuces');
      setSmileBoost(true);
      setJumpTrigger((n) => n + 1);
      if (smileTimerRef.current) window.clearTimeout(smileTimerRef.current);
      smileTimerRef.current = window.setTimeout(() => setSmileBoost(false), 1800);
    };
    window.addEventListener('capcollege:open-prof-kadi', onOpenProfKadi);
    return () => {
      window.removeEventListener('capcollege:open-prof-kadi', onOpenProfKadi);
    };
  }, [isUnlocked]);

  useEffect(() => {
    return () => {
      cancelRecordingRef.current = true;
      streamAbortRef.current?.abort();
      stopSpeaking();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopMediaStream();
    };
  }, []);

  const triggerSmile = (durationMs = 2600) => {
    setSmileBoost(true);
    setJumpTrigger((n) => n + 1);
    if (smileTimerRef.current) window.clearTimeout(smileTimerRef.current);
    smileTimerRef.current = window.setTimeout(() => {
      setSmileBoost(false);
    }, durationMs);
  };

  const playVoiceReply = (msg: CompanionChatMessage) => {
    if (speakingMsgId === msg.id) {
      stopSpeaking();
      return;
    }
    stopSpeaking();

    if (msg.audioBase64) {
      const safeMime =
        typeof msg.mimeType === 'string' && /^audio\/(wav|x-wav|mpeg|mp3|ogg|webm|mp4|aac)$/i.test(msg.mimeType.split(';')[0].trim())
          ? msg.mimeType.split(';')[0].trim().toLowerCase()
          : 'audio/wav';
      const audio = new Audio(`data:${safeMime};base64,${msg.audioBase64}`);
      audioRef.current = audio;
      setSpeakingMsgId(msg.id);
      audio.onended = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
          setSpeakingMsgId(null);
        }
      };
      audio.onerror = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
          setSpeakingMsgId(null);
        }
      };
      void audio.play().catch(() => {
        if (audioRef.current === audio) {
          audioRef.current = null;
          setSpeakingMsgId(null);
        }
      });
      return;
    }

    // Fallback to browser French voice synthesis for replaying older session messages
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utterance = new SpeechSynthesisUtterance(msg.text);
        utterance.lang = 'fr-FR';
        utterance.rate = 0.98;
        setSpeakingMsgId(msg.id);
        utterance.onend = () => setSpeakingMsgId(null);
        utterance.onerror = () => setSpeakingMsgId(null);
        window.speechSynthesis.speak(utterance);
      } catch {
        setSpeakingMsgId(null);
      }
    }
  };

  // Calmly anchored near the bottom-right perch with subtle 3D head/eye tracking and very gentle drift
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const getShellBounds = () => {
      const shellWidth = Math.min(window.innerWidth, 460);
      const shellLeft = (window.innerWidth - shellWidth) / 2;
      const shellRight = shellLeft + shellWidth;
      return { shellLeft, shellRight };
    };

    const restCorner = () => {
      const { shellLeft, shellRight } = getShellBounds();
      return {
        x: Math.max(shellLeft + 8, shellRight - COMP_SIZE - 8),
        y: Math.max(88, window.innerHeight - COMP_SIZE - BOTTOM_NAV_CLEARANCE),
      };
    };

    const base = restCorner();
    posRef.current = { ...base };
    targetRef.current = { ...base };
    setRenderPos({
      x: base.x,
      y: base.y,
      rightSide: true,
      nearTop: false,
    });

    const handlePointerMove = (e: PointerEvent) => {
      const cx = posRef.current.x + COMP_SIZE / 2;
      const cy = posRef.current.y + COMP_SIZE / 2;
      const lx = clamp((e.clientX - cx) / 260, -1, 1);
      const ly = clamp((e.clientY - cy) / 260, -1, 1);
      lookTargetRef.current = { x: lx, y: ly };

      if (!followEnabled || prefersReduced || bubbleOpenRef.current) return;

      // Very small gentle drift (±10px horizontally, ±12px vertically) around the Android perch
      const { shellLeft, shellRight } = getShellBounds();
      const corner = restCorner();
      targetRef.current = {
        x: clamp(corner.x + lx * 10, shellLeft + 6, Math.max(shellLeft + 6, shellRight - COMP_SIZE - 6)),
        y: clamp(
          corner.y + ly * 12,
          72,
          Math.max(72, window.innerHeight - COMP_SIZE - BOTTOM_NAV_CLEARANCE)
        ),
      };
    };

    const handleScroll = () => {
      if (!followEnabled || prefersReduced || bubbleOpenRef.current) return;
      const corner = restCorner();
      const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = clamp(window.scrollY / docHeight, 0, 1);
      // Tiny calm vertical shift (max 18px) as the user scrolls
      targetRef.current = {
        x: corner.x,
        y: clamp(
          corner.y - ratio * 18,
          80,
          Math.max(80, window.innerHeight - COMP_SIZE - BOTTOM_NAV_CLEARANCE)
        ),
      };
    };

    const handleResize = () => {
      const corner = restCorner();
      posRef.current = { ...corner };
      targetRef.current = { ...corner };
      setRenderPos({
        x: corner.x,
        y: corner.y,
        rightSide: true,
        nearTop: false,
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    const step = () => {
      const dx = targetRef.current.x - posRef.current.x;
      const dy = targetRef.current.y - posRef.current.y;
      const dist = Math.hypot(dx, dy);

      const speed = prefersReduced ? 1 : bubbleOpenRef.current ? 0.14 : 0.055;
      const vx = dx * speed;
      const vy = dy * speed;
      velocityRef.current = { vx, vy };

      if (dist > 0.35) {
        posRef.current.x += vx;
        posRef.current.y += vy;
        const nextMoving = !prefersReduced && dist > 6;
        if (nextMoving !== movingRef.current) {
          movingRef.current = nextMoving;
          setIsMoving(nextMoving);
        }
        setRenderPos({
          x: posRef.current.x,
          y: posRef.current.y,
          rightSide: posRef.current.x > window.innerWidth * 0.45,
          nearTop: posRef.current.y < 320,
        });
      } else if (movingRef.current) {
        movingRef.current = false;
        velocityRef.current = { vx: 0, vy: 0 };
        setIsMoving(false);
      }

      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      if (smileTimerRef.current) window.clearTimeout(smileTimerRef.current);
      if (autoHideTimerRef.current) window.clearTimeout(autoHideTimerRef.current);
    };
  }, [followEnabled, bubbleOpen]);

  // Brief celebratory 3D jump & smile when earning XP / badge / trophy
  useEffect(() => {
    if (!messageOverride) return;
    setPanelTab('astuces');
    setBubbleOpen(true);
    triggerSmile(3800);
    if (autoHideTimerRef.current) window.clearTimeout(autoHideTimerRef.current);
    autoHideTimerRef.current = window.setTimeout(() => {
      if (!isRecording && !isSending) setBubbleOpen(false);
    }, 4500);
  }, [messageOverride, isRecording, isSending]);

  const firstName = useMemo(() => {
    const clean = (displayName || '').trim().split(/\s+/)[0];
    return clean ? clean.slice(0, 16) : '';
  }, [displayName]);

  const derived = useMemo((): {
    mood: CompanionMood;
    text: string;
    ctaLabel?: string;
    ctaView?: AppView;
  } => {
    if (messageOverride) {
      return {
        mood: moodOverride || 'celebrating',
        text: messageOverride,
      };
    }

    if (tipIndex !== null) {
      return {
        mood: 'happy',
        text: MOTIVATIONAL_TIPS[tipIndex % MOTIVATIONAL_TIPS.length],
      };
    }

    if (!isUnlocked) {
      return {
        mood: 'happy',
        text: 'Connecte-toi pour discuter avec Macil.',
      };
    }

    if (currentView === 'quiz') {
      return {
        mood: 'thinking',
        text: `Vise 12/20 ou plus pour prolonger ta série (${consecutiveQuizPasses} d’affilée) !`,
      };
    }
    if (currentView === 'revisions') {
      return overdueCount > 0
        ? {
            mood: 'encouraging',
            text: `Encore ${overdueCount} carte${overdueCount > 1 ? 's' : ''} en retard à revoir aujourd’hui.`,
          }
        : {
            mood: 'celebrating',
            text: 'Bravo, toutes tes flashcards sont à jour !',
          };
    }
    if (currentView === 'matiere') {
      return {
        mood: 'encouraging',
        text: 'Lis d’abord « À retenir », puis pose-moi tes questions en vocal ou par écrit.',
      };
    }
    if (currentView === 'profil') {
      return {
        mood: 'happy',
        text: `${totalXp.toLocaleString('fr-FR')} XP cumulés ! Fais tourner tes trophées 3D.`,
      };
    }

    if (overdueCount > 0) {
      return {
        mood: 'alert',
        text: `Hé${firstName ? ` ${firstName}` : ''} ! Tu as ${overdueCount} flashcard${overdueCount > 1 ? 's' : ''} en retard.`,
        ctaLabel: 'Réviser',
        ctaView: 'revisions',
      };
    }
    if (consecutiveQuizPasses >= 2) {
      return {
        mood: 'celebrating',
        text: `${consecutiveQuizPasses} quiz réussis d’affilée ! Tu es en feu.`,
        ctaLabel: 'Mes trophées',
        ctaView: 'profil',
      };
    }
    return {
      mood: streak >= 3 ? 'happy' : 'encouraging',
      text: `Prêt${firstName ? ` ${firstName}` : ''} ? Pose-moi une question, j’explique sans donner la réponse !`,
    };
  }, [
    messageOverride,
    moodOverride,
    tipIndex,
    isUnlocked,
    currentView,
    consecutiveQuizPasses,
    overdueCount,
    totalXp,
    firstName,
    streak,
  ]);

  const fetchAndPlayTts = async (msg: CompanionChatMessage) => {
    try {
      const res = await fetch('/api/ai/companion-tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: msg.text }),
      });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!data.audioBase64) return;
      const mimeType = data.mimeType || 'audio/wav';
      const enriched: CompanionChatMessage = {
        ...msg,
        audioBase64: data.audioBase64,
        mimeType,
      };
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? enriched : m))
      );
      playVoiceReply(enriched);
    } catch {
      // Non-blocking: text response is already displayed immediately
    }
  };

  const sendToProfKadi = async (payload: {
    message?: string;
    audioBase64?: string;
    audioMimeType?: string;
  }) => {
    if (!isUnlocked || isSending) return;
    setChatError(null);
    setChatNotice(null);

    const isVoice = Boolean(payload.audioBase64);
    const trimmedMessage = (payload.message || '').trim();
    if (!isVoice && !trimmedMessage) return;

    streamAbortRef.current?.abort();
    const controller = new AbortController();
    streamAbortRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 18_000);

    const historySnapshot = messages.slice(-4).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    const now = Date.now();
    const tempUserId = `u-${now}`;
    const tempAssistantId = `a-${now + 1}`;
    const shouldSpeak = autoSpeak || isVoice;

    if (!isVoice) {
      setMessages((prev) => [
        ...prev,
        {
          id: tempUserId,
          role: 'user',
          text: trimmedMessage,
          viaVoice: false,
          timestamp: now,
        },
      ]);
      setDraft('');
    } else {
      setIsTranscribing(true);
    }

    setIsSending(true);
    try {
      // Ultra-fast LIVE SSE streaming path for text messages
      if (!isVoice) {
        const res = await fetch('/api/ai/companion-teacher-stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            message: trimmedMessage,
            history: historySnapshot,
            gradeLevel,
            subjectLabel,
            currentView,
          }),
        });

        const contentType = res.headers.get('content-type') || '';

        // Instant JSON fast-path (cache hit, fast injection block, or HTTP error)
        if (!contentType.includes('text/event-stream')) {
          const data = (await res.json().catch(() => ({}))) as {
            answer?: string;
            blockedInjection?: boolean;
            error?: string;
          };
          if (!res.ok || !data.answer) {
            setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
            setDraft(trimmedMessage);
            setChatError(data.error || 'Impossible de joindre Macil pour le moment.');
            return;
          }
          const assistantMsg: CompanionChatMessage = {
            id: tempAssistantId,
            role: 'assistant',
            text: data.answer,
            timestamp: Date.now(),
          };
          setMessages((prev) => [...prev, assistantMsg]);
          if (shouldSpeak && !data.blockedInjection) {
            void fetchAndPlayTts(assistantMsg);
          }
          return;
        }

        if (!res.body) {
          setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
          setDraft(trimmedMessage);
          setChatError('Flux de réponse indisponible. Réessaie.');
          return;
        }

        // Add live assistant bubble and stream words immediately as they arrive
        let streamedText = '';
        let blockedInjection = false;
        let finalError: string | null = null;
        let bubbleInserted = false;

        const upsertBubble = (text: string) => {
          if (!bubbleInserted) {
            bubbleInserted = true;
            setMessages((prev) => [
              ...prev,
              {
                id: tempAssistantId,
                role: 'assistant',
                text,
                timestamp: Date.now(),
              },
            ]);
          } else {
            setMessages((prev) =>
              prev.map((m) => (m.id === tempAssistantId ? { ...m, text } : m))
            );
          }
        };

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';

          for (const part of parts) {
            const line = part
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (!line) continue;
            const rawJson = line.slice(6).trim();
            if (!rawJson) continue;
            try {
              const evt = JSON.parse(rawJson) as {
                type?: string;
                text?: string;
                answer?: string;
                blockedInjection?: boolean;
                error?: string;
              };
              if (evt.type === 'delta' && evt.text) {
                streamedText += evt.text;
                upsertBubble(streamedText);
              } else if (evt.type === 'replace' && evt.text) {
                streamedText = evt.text;
                blockedInjection = Boolean(evt.blockedInjection);
                upsertBubble(streamedText);
              } else if (evt.type === 'done' && evt.answer) {
                streamedText = evt.answer;
                blockedInjection = Boolean(evt.blockedInjection);
                upsertBubble(streamedText);
              } else if (evt.type === 'error' && evt.error) {
                finalError = evt.error;
              }
            } catch {
              // ignore malformed chunk
            }
          }
        }

        if (finalError && !streamedText) {
          setMessages((prev) => prev.filter((m) => m.id !== tempUserId && m.id !== tempAssistantId));
          setDraft(trimmedMessage);
          setChatError(finalError);
          return;
        }

        if (streamedText && shouldSpeak && !blockedInjection) {
          void fetchAndPlayTts({
            id: tempAssistantId,
            role: 'assistant',
            text: streamedText,
            timestamp: Date.now(),
          });
        }
        return;
      }

      // Voice upload path: transcribe then fast minimal-thinking answer, async TTS
      const res = await fetch('/api/ai/companion-teacher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          audioBase64: payload.audioBase64,
          audioMimeType: payload.audioMimeType,
          wantsVoice: shouldSpeak,
          deferVoice: true,
          history: historySnapshot,
          gradeLevel,
          subjectLabel,
          currentView,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        transcript?: string;
        answer?: string;
        audioBase64?: string;
        mimeType?: string;
        ttsWarning?: string;
        blockedInjection?: boolean;
        error?: string;
      };

      if (!res.ok || !data.answer) {
        setChatError(data.error || 'Impossible de joindre Macil pour le moment.');
        return;
      }

      const replyTs = Date.now();
      const assistantMsg: CompanionChatMessage = {
        id: `a-${replyTs}`,
        role: 'assistant',
        text: data.answer,
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
        timestamp: replyTs,
      };

      if (data.transcript) {
        setMessages((prev) => [
          ...prev,
          {
            id: `uv-${replyTs}`,
            role: 'user',
            text: data.transcript!,
            viaVoice: true,
            timestamp: replyTs - 1,
          },
          assistantMsg,
        ]);
      } else {
        setMessages((prev) => [...prev, assistantMsg]);
      }

      if (data.ttsWarning) {
        setChatNotice(data.ttsWarning);
      }

      if (shouldSpeak && !data.blockedInjection) {
        if (assistantMsg.audioBase64) {
          playVoiceReply(assistantMsg);
        } else {
          void fetchAndPlayTts(assistantMsg);
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError' && !timedOut) return;
      if (!isVoice) {
        setMessages((prev) => prev.filter((m) => m.id !== tempUserId && m.id !== tempAssistantId));
        setDraft(trimmedMessage);
      }
      setChatError(
        timedOut
          ? 'Macil met trop de temps à répondre. Réessaie dans un instant.'
          : 'Connexion interrompue. Vérifie ton réseau et réessaie.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (streamAbortRef.current === controller) {
        streamAbortRef.current = null;
      }
      setIsTranscribing(false);
      setIsSending(false);
    }
  };

  const handleToggleRecording = async () => {
    if (!isUnlocked || isSending) return;
    setChatError(null);
    setChatNotice(null);

    if (isRecording) {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      return;
    }

    stopSpeaking();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setChatError('Micro indisponible ici. Tu peux écrire ton message.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordChunksRef.current = [];
      cancelRecordingRef.current = false;

      const chosenMime = pickRecorderMimeType();
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || chosenMime || 'audio/webm';
        const chunks = recordChunksRef.current;
        recordChunksRef.current = [];
        recorderRef.current = null;
        stopMediaStream();
        setIsRecording(false);
        setRecordSeconds(0);

        if (cancelRecordingRef.current) return;
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < 400) {
          setChatError('Enregistrement trop court. Maintiens un peu plus longtemps pour poser ta question.');
          return;
        }
        void blobToDataUrl(blob)
          .then((dataUrl) =>
            sendToProfKadi({
              audioBase64: dataUrl,
              audioMimeType: mimeType,
            })
          )
          .catch(() => {
            setChatError('Impossible de traiter cet enregistrement audio.');
          });
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORD_SECONDS && recorderRef.current?.state === 'recording') {
            recorderRef.current.stop();
          }
          return next;
        });
      }, 1000);
    } catch {
      stopMediaStream();
      setIsRecording(false);
      setChatError('Accès au micro refusé. Autorise le microphone ou écris ta question ci-dessous.');
    }
  };

  const activeMood: CompanionMood = isSending
    ? 'thinking'
    : smileBoost
    ? 'celebrating'
    : moodOverride || derived.mood;

  const isSpeaking = Boolean(speakingMsgId);

  const handleCharacterTap = () => {
    if (!bubbleOpen) {
      triggerSmile(1800);
      setBubbleOpen(true);
      setPanelTab(isUnlocked ? 'prof' : 'astuces');
    } else if (panelTab === 'astuces') {
      triggerSmile(2400);
      setTipIndex((prev) => (prev === null ? 0 : (prev + 1) % MOTIVATIONAL_TIPS.length));
    } else {
      triggerSmile(1800);
    }
  };

  const handleClose = () => {
    streamAbortRef.current?.abort();
    if (isRecording && recorderRef.current?.state === 'recording') {
      cancelRecordingRef.current = true;
      recorderRef.current.stop();
    }
    stopSpeaking();
    setBubbleOpen(false);
    setTipIndex(null);
  };

  return (
    <div
      className="no-print fixed top-0 left-0 z-40 pointer-events-none will-change-transform"
      style={{
        transform: `translate3d(${Math.round(renderPos.x)}px, ${Math.round(renderPos.y)}px, 0)`,
      }}
      aria-live="polite"
    >
      <div className="relative flex items-end">
        {/* Solid surface panel (zero backdrop-blur over WebGL) */}
        {bubbleOpen && (
          <div
            className={`pointer-events-auto absolute ${
              renderPos.nearTop ? 'top-full mt-1' : 'bottom-full mb-1'
            } right-0 w-[min(340px,calc(100vw-24px))] max-w-[360px] max-h-[65vh] overflow-y-auto bg-white border border-[#CBD5E1] rounded-2xl shadow-xl p-3 space-y-2.5 text-left animate-page-enter`}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                  <span className="text-xs font-bold text-[#0F172A] truncate">Macil</span>
                  <span className="text-[10px] font-medium text-[#1D4ED8] bg-[#EFF6FF] px-1.5 py-0.5 rounded">
                    {gradeLevel}
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B] truncate">
                  Ton assistant de révision
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Fermer Macil"
                className="text-[#94A3B8] hover:text-[#0F172A] p-1 rounded-lg hover:bg-[#F1F5F9]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Compact underline tabs */}
            <div className="flex items-center gap-4 border-b border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setPanelTab('prof')}
                className={`pb-1.5 text-xs font-semibold border-b-2 transition-colors ${
                  panelTab === 'prof'
                    ? 'border-[#1D4ED8] text-[#1D4ED8]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Discuter
              </button>
              <button
                type="button"
                onClick={() => setPanelTab('astuces')}
                className={`pb-1.5 text-xs font-semibold border-b-2 transition-colors ${
                  panelTab === 'astuces'
                    ? 'border-[#1D4ED8] text-[#1D4ED8]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Astuces
              </button>
            </div>

            {panelTab === 'prof' ? (
              !isUnlocked ? (
                <div className="py-4 px-2 text-center space-y-2">
                  <p className="text-xs text-[#334155] leading-relaxed">
                    Connecte-toi pour discuter avec Macil.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Top controls row */}
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        if (autoSpeak) stopSpeaking();
                        setAutoSpeak((v) => !v);
                      }}
                      className={`inline-flex items-center gap-1 font-medium transition-colors ${
                        autoSpeak ? 'text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {autoSpeak ? (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {autoSpeak ? 'Voix activée' : 'Voix coupée'}
                    </button>
                    {messages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          stopSpeaking();
                          setMessages([]);
                          setChatError(null);
                          setChatNotice(null);
                        }}
                        className="inline-flex items-center gap-1 text-[#64748B] hover:text-[#DC2626]"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        Effacer
                      </button>
                    )}
                  </div>

                  {/* Conversation feed */}
                  <div
                    ref={scrollRef}
                    className="max-h-[34vh] overflow-y-auto space-y-2 pr-1 scroll-smooth"
                  >
                    {messages.length === 0 ? (
                      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2.5 space-y-2">
                        <p className="text-xs text-[#334155] leading-relaxed">
                          Pose ta question à Macil par écrit ou en vocal.
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {QUICK_PROMPTS.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              disabled={isSending || isRecording}
                              onClick={() => void sendToProfKadi({ message: prompt })}
                              className="text-[11px] font-medium text-[#1D4ED8] bg-white border border-[#BFDBFE] hover:bg-[#EFF6FF] px-2 py-1 rounded-lg transition-colors disabled:opacity-50"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isUser = msg.role === 'user';
                        const isThisSpeaking = speakingMsgId === msg.id;
                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[88%] rounded-xl px-2.5 py-2 text-xs leading-relaxed ${
                                isUser
                                  ? 'bg-[#1D4ED8] text-white rounded-br-sm'
                                  : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] rounded-bl-sm'
                              }`}
                            >
                              {isUser && msg.viaVoice && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-blue-100 mb-0.5 block">
                                  <Mic className="w-2.5 h-2.5" aria-hidden="true" />
                                  Vocal
                                </span>
                              )}
                              <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                              {!isUser && (
                                <button
                                  type="button"
                                  onClick={() => playVoiceReply(msg)}
                                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
                                >
                                  {isThisSpeaking ? (
                                    <>
                                      <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                                      Arrêter la voix
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="w-3 h-3" aria-hidden="true" />
                                      Écouter
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}

                    {(isSending || isRecording) && (
                      <div className="flex items-center gap-2 text-[11px] text-[#475569] px-1">
                        {isRecording ? (
                          <>
                            <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                            <span>
                              Je t’écoute… {recordSeconds}s / {MAX_RECORD_SECONDS}s
                            </span>
                          </>
                        ) : (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" aria-hidden="true" />
                            <span>
                              {isTranscribing
                                ? 'Écoute…'
                                : 'Macil réfléchit…'}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {chatError && (
                    <p className="text-[11px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-2 py-1.5">
                      {chatError}
                    </p>
                  )}
                  {chatNotice && !chatError && (
                    <p className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-2 py-1">
                      {chatNotice}
                    </p>
                  )}

                  {/* Message + Voice composer */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendToProfKadi({ message: draft });
                    }}
                    className="flex items-center gap-1.5 pt-1"
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleRecording()}
                      disabled={isSending}
                      aria-label={isRecording ? 'Arrêter et envoyer le vocal' : 'Parler à Macil'}
                      title={isRecording ? 'Arrêter et envoyer' : 'Poser une question en vocal'}
                      className={`shrink-0 h-9 w-9 rounded-xl inline-flex items-center justify-center transition-colors disabled:opacity-50 ${
                        isRecording
                          ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                          : 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] hover:bg-[#DBEAFE]'
                      }`}
                    >
                      {isRecording ? (
                        <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      ) : (
                        <Mic className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>

                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      disabled={isSending || isRecording}
                      placeholder={
                        isRecording ? 'Parle maintenant…' : 'Écris ta question à Macil…'
                      }
                      aria-label="Message pour Macil"
                      className="flex-1 min-w-0 h-9 px-2.5 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8] disabled:opacity-60"
                    />

                    <button
                      type="submit"
                      disabled={isSending || isRecording || !draft.trim()}
                      aria-label="Envoyer le message"
                      className="shrink-0 h-9 w-9 rounded-xl inline-flex items-center justify-center bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors disabled:opacity-40"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </form>
                </div>
              )
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[#334155] leading-relaxed">{derived.text}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-2">
                    {isUnlocked && derived.ctaLabel && derived.ctaView && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(derived.ctaView!);
                          setBubbleOpen(false);
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
                      >
                        {derived.ctaLabel}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => triggerSmile(3000)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] hover:text-[#1E40AF]"
                    >
                      <Smile className="w-3 h-3" aria-hidden="true" />
                      Sourire
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTipIndex((prev) =>
                          prev === null ? 0 : (prev + 1) % MOTIVATIONAL_TIPS.length
                        )
                      }
                      className="text-[11px] font-medium text-[#475569] hover:text-[#0F172A]"
                    >
                      Conseil
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFollowEnabled((v) => !v)}
                    className="text-[10px] font-medium text-[#64748B] hover:text-[#1D4ED8]"
                  >
                    {followEnabled ? 'Rester fixe' : 'Mouvement doux'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* True 3D roaming character — transparent WebGL floating directly on screen */}
        <div
          role="button"
          tabIndex={0}
          onClick={handleCharacterTap}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleCharacterTap();
            }
          }}
          aria-label="Ouvrir Macil ton compagnon professeur 3D"
          style={{ width: COMP_SIZE, height: COMP_SIZE }}
          className="relative pointer-events-auto cursor-pointer select-none focus:outline-none"
        >
          <Kadi3DCanvas
            mood={activeMood}
            smiling={smileBoost || activeMood === 'happy' || activeMood === 'celebrating'}
            isMoving={isMoving}
            isSpeaking={isSpeaking}
            isListening={isRecording}
            jumpTrigger={jumpTrigger}
            lookTargetRef={lookTargetRef}
            velocityRef={velocityRef}
            sizePx={COMP_SIZE}
          />
        </div>
      </div>
    </div>
  );
}
