import { useEffect, useRef, useState } from 'react';
import type { CompanionMood } from './StudyCompanion';

interface RealisticKadiAvatarProps {
  mood: CompanionMood;
  smiling: boolean;
  isMoving: boolean;
  isSpeaking?: boolean;
  isListening?: boolean;
  jumpTrigger: number;
  lookTargetRef: React.MutableRefObject<{ x: number; y: number }>;
  velocityRef?: React.MutableRefObject<{ vx: number; vy: number }>;
  sizePx?: number;
}

export const KADI_HERO_IMAGE_PATH = '/assets/kadi/kadi-hero.jpg';
export const KADI_HOVER_IMAGE_PATH = '/assets/kadi/kadi-hover.png';
export const KADI_FLAP_IMAGE_PATH = '/assets/kadi/kadi-flap.png';

export function RealisticKadiAvatar({
  mood,
  smiling,
  isMoving,
  isSpeaking = false,
  isListening = false,
  jumpTrigger,
  lookTargetRef,
  velocityRef,
  sizePx = 112,
}: RealisticKadiAvatarProps) {
  const [flapFrame, setFlapFrame] = useState<'hover' | 'flap'>('hover');
  const [bouncing, setBouncing] = useState(false);
  const [bankAngle, setBankAngle] = useState(0);
  const [facingLeft, setFacingLeft] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const prevJumpRef = useRef(jumpTrigger);

  // Preload both flight poses so wing-flaps never flicker
  useEffect(() => {
    const a = new Image();
    a.src = KADI_HOVER_IMAGE_PATH;
    const b = new Image();
    b.src = KADI_FLAP_IMAGE_PATH;
  }, []);

  // Bounce cheerfully when tapped or celebrating
  useEffect(() => {
    if (jumpTrigger !== prevJumpRef.current) {
      prevJumpRef.current = jumpTrigger;
      setBouncing(true);
      const t = window.setTimeout(() => setBouncing(false), 560);
      return () => window.clearTimeout(t);
    }
  }, [jumpTrigger]);

  // Continuous living wing-flap animation (fast when flying/celebrating, gentle when gliding)
  useEffect(() => {
    const isEnergetic = isMoving || bouncing || mood === 'celebrating' || isSpeaking;
    const intervalMs = isEnergetic ? 230 : isListening ? 620 : 950;
    const id = window.setInterval(() => {
      setFlapFrame((prev) => (prev === 'hover' ? 'flap' : 'hover'));
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [isMoving, bouncing, mood, isSpeaking, isListening]);

  // Smooth aerodynamic banking & facing direction toward velocity / cursor
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const vx = velocityRef?.current.vx ?? 0;
      const speed = Math.abs(vx);
      const targetBank =
        speed > 0.35
          ? Math.max(-16, Math.min(16, vx * 1.45))
          : Math.max(-9, Math.min(9, lookTargetRef.current.x * 7.5));

      if (vx > 0.9) setFacingLeft(false);
      else if (vx < -0.9) setFacingLeft(true);

      setBankAngle((prev) => {
        const next = prev + (targetBank - prev) * 0.14;
        return Math.abs(next - prev) < 0.08 ? prev : next;
      });
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [lookTargetRef, velocityRef]);

  const statusLabel = isListening
    ? 'Écoute…'
    : isSpeaking
    ? 'Parle…'
    : mood === 'thinking'
    ? 'Réfléchit…'
    : null;

  const activeScale = bouncing
    ? 1.12
    : isSpeaking
    ? flapFrame === 'flap'
      ? 1.06
      : 1.02
    : isListening
    ? 1.05
    : smiling
    ? 1.04
    : 1;

  const liftY = isMoving ? (flapFrame === 'flap' ? -5 : 3) : flapFrame === 'flap' ? -3 : 0;

  return (
    <div
      style={{ width: sizePx, height: sizePx }}
      className={`relative flex items-center justify-center select-none pointer-events-none ${
        bouncing ? 'animate-companion-bounce' : isMoving ? '' : 'animate-companion-bob'
      }`}
    >
      {/* Free-flying owl cutout — ZERO box, ZERO circle, 100% transparent PNG */}
      {!imgFailed ? (
        <img
          src={flapFrame === 'flap' ? KADI_FLAP_IMAGE_PATH : KADI_HOVER_IMAGE_PATH}
          alt="Macil l'oiseau compagnon d'EduGui"
          draggable={false}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain transition-transform duration-150 will-change-transform"
          style={{
            transform: `translateY(${liftY}px) rotate(${bankAngle.toFixed(2)}deg) scaleX(${
              facingLeft ? -1 : 1
            }) scale(${activeScale})`,
            filter: isListening
              ? 'drop-shadow(0 8px 14px rgba(15,118,110,0.45))'
              : isSpeaking
              ? 'drop-shadow(0 8px 16px rgba(29,78,216,0.48))'
              : 'drop-shadow(0 10px 14px rgba(15,23,42,0.28))',
          }}
        />
      ) : (
        <span className="font-display font-bold text-[#1D4ED8] text-2xl">M</span>
      )}

      {/* Compact live status badge ONLY while listening/speaking/thinking */}
      {statusLabel && (
        <span
          className={`absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white whitespace-nowrap shadow-md ${
            isListening
              ? 'bg-[#0F766E]'
              : isSpeaking
              ? 'bg-[#1D4ED8]'
              : 'bg-[#475569]'
          }`}
        >
          {statusLabel}
        </span>
      )}
    </div>
  );
}
