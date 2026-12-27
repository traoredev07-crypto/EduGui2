import type { Flashcard, FlashcardSrsState, ReminderSettings, SrsRating } from '../types';
import { getTodayKey } from './learning';

const DAY_MS = 24 * 60 * 60 * 1000;
const TEN_MIN_MS = 10 * 60 * 1000;

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  hour: 18,
  minute: 0,
  browserNotifications: false,
  lastNotifiedDate: '',
};

export function scheduleFlashcardReview(
  prev: FlashcardSrsState | undefined,
  cardId: string,
  rating: SrsRating,
  nowMs: number = Date.now()
): FlashcardSrsState {
  const baseEase = prev?.easeFactor ?? 2.5;
  const baseReps = prev?.reps ?? 0;
  const baseInterval = prev?.intervalDays ?? 0;

  let reps = baseReps;
  let intervalDays = baseInterval;
  let easeFactor = baseEase;
  let dueAtMs = nowMs;

  if (rating === 'again') {
    reps = 0;
    intervalDays = 0;
    easeFactor = Math.max(1.3, Number((baseEase - 0.2).toFixed(2)));
    dueAtMs = nowMs + TEN_MIN_MS;
  } else if (rating === 'hard') {
    reps = Math.max(1, baseReps + 1);
    intervalDays = baseReps === 0 ? 1 : Math.max(1, Math.round(baseInterval * 1.2));
    easeFactor = Math.max(1.3, Number((baseEase - 0.1).toFixed(2)));
    dueAtMs = nowMs + intervalDays * DAY_MS;
  } else if (rating === 'good') {
    reps = baseReps + 1;
    if (baseReps === 0) intervalDays = 1;
    else if (baseReps === 1) intervalDays = 3;
    else intervalDays = Math.max(4, Math.round(baseInterval * baseEase));
    dueAtMs = nowMs + intervalDays * DAY_MS;
  } else {
    // easy
    reps = baseReps + 1;
    if (baseReps === 0) intervalDays = 4;
    else if (baseReps === 1) intervalDays = 6;
    else intervalDays = Math.max(6, Math.round(baseInterval * (baseEase + 0.3)));
    easeFactor = Math.min(2.8, Number((baseEase + 0.15).toFixed(2)));
    dueAtMs = nowMs + intervalDays * DAY_MS;
  }

  return {
    cardId,
    reps,
    intervalDays,
    easeFactor,
    dueAtMs,
    lastReviewedAtMs: nowMs,
  };
}

/**
 * Une carte est "en retard / à réviser" si :
 * - elle a un état SRS dont l'échéance est dépassée (dueAtMs <= nowMs), OU
 * - elle n'a jamais été planifiée en SRS mais fait partie des cartes pas encore révisées récemment
 *   (on marque comme "à revoir" toute carte due en SRS ou non encore acquise).
 */
export function isFlashcardOverdue(
  cardId: string,
  srsMap: Record<string, FlashcardSrsState>,
  masteredCardIds: string[],
  nowMs: number = Date.now()
): boolean {
  const srs = srsMap[cardId];
  if (srs) {
    return srs.dueAtMs <= nowMs;
  }
  // Si déjà marquée acquise avant l'activation SRS sans trace récente, on ne la force pas immédiatement,
  // sauf s'il reste des cartes jamais vues.
  return !masteredCardIds.includes(cardId);
}

export function getOverdueFlashcards(
  cards: Flashcard[],
  srsMap: Record<string, FlashcardSrsState>,
  masteredCardIds: string[],
  nowMs: number = Date.now()
): Flashcard[] {
  return cards
    .filter((c) => isFlashcardOverdue(c.id, srsMap, masteredCardIds, nowMs))
    .sort((a, b) => {
      const aDue = srsMap[a.id]?.dueAtMs ?? 0;
      const bDue = srsMap[b.id]?.dueAtMs ?? 0;
      // Cartes déjà vues et en retard réel d'abord (du plus ancien au plus récent), puis cartes neuves
      const aSeen = Boolean(srsMap[a.id]);
      const bSeen = Boolean(srsMap[b.id]);
      if (aSeen && !bSeen) return -1;
      if (!aSeen && bSeen) return 1;
      return aDue - bDue;
    });
}

export function countStrictlyDueSrsCards(
  cards: Flashcard[],
  srsMap: Record<string, FlashcardSrsState>,
  nowMs: number = Date.now()
): number {
  return cards.filter((c) => {
    const srs = srsMap[c.id];
    return Boolean(srs && srs.dueAtMs <= nowMs);
  }).length;
}

export interface DailyReminderSummary {
  shouldRemindNow: boolean;
  overdueCount: number;
  strictlyDueCount: number;
  scheduledLabel: string;
  headline: string;
  message: string;
}

export function computeDailyReminderSummary(
  overdueCount: number,
  strictlyDueCount: number,
  settings: ReminderSettings,
  now: Date = new Date()
): DailyReminderSummary {
  const scheduledLabel = `${String(settings.hour).padStart(2, '0')}h${String(
    settings.minute
  ).padStart(2, '0')}`;
  const todayKey = getTodayKey(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = settings.hour * 60 + settings.minute;
  const reachedSchedule = currentMinutes >= targetMinutes;
  const shouldRemindNow =
    settings.enabled && overdueCount > 0 && (strictlyDueCount > 0 || reachedSchedule);

  const headline =
    strictlyDueCount > 0
      ? `${strictlyDueCount} flashcard${strictlyDueCount > 1 ? 's' : ''} en retard de révision`
      : overdueCount > 0
      ? `${overdueCount} flashcard${overdueCount > 1 ? 's' : ''} à réviser aujourd’hui`
      : 'Toutes vos flashcards sont à jour';

  const message =
    strictlyDueCount > 0
      ? `Vos cartes planifiées sont arrivées à échéance (${scheduledLabel}). Consacrez 5 minutes pour consolider votre mémoire avant le BEPC.`
      : overdueCount > 0
      ? `Rappel quotidien prévu à ${scheduledLabel} · Révisez quelques flashcards pour entretenir votre série.`
      : `Bravo ! Aucune flashcard en retard pour le moment (${todayKey}).`;

  return {
    shouldRemindNow,
    overdueCount,
    strictlyDueCount,
    scheduledLabel,
    headline,
    message,
  };
}

function srsStorageKey(userId: string): string {
  return `capcollege_srs_v1_${userId || 'guest'}`;
}

function reminderStorageKey(userId: string): string {
  return `capcollege_reminder_v1_${userId || 'guest'}`;
}

function studioCardsStorageKey(userId: string): string {
  return `capcollege_studio_cards_v1_${userId || 'guest'}`;
}

export function loadFlashcardSrsMap(userId: string): Record<string, FlashcardSrsState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(srsStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveFlashcardSrsMap(
  userId: string,
  map: Record<string, FlashcardSrsState>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(srsStorageKey(userId), JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadReminderSettings(userId: string): ReminderSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_REMINDER_SETTINGS };
  try {
    const raw = window.localStorage.getItem(reminderStorageKey(userId));
    if (!raw) return { ...DEFAULT_REMINDER_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_REMINDER_SETTINGS,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
  } catch {
    return { ...DEFAULT_REMINDER_SETTINGS };
  }
}

export function saveReminderSettings(userId: string, settings: ReminderSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(reminderStorageKey(userId), JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadImportedStudioFlashcards(userId: string): Flashcard[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(studioCardsStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 60) : [];
  } catch {
    return [];
  }
}

export function saveImportedStudioFlashcards(userId: string, cards: Flashcard[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      studioCardsStorageKey(userId),
      JSON.stringify(cards.slice(0, 60))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function tryTriggerDailyBrowserNotification(
  summary: DailyReminderSummary,
  settings: ReminderSettings,
  todayKey: string = getTodayKey()
): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (!settings.enabled || !settings.browserNotifications) return false;
  if (!summary.shouldRemindNow) return false;
  if (settings.lastNotifiedDate === todayKey) return false;
  if (window.Notification.permission !== 'granted') return false;

  try {
    new window.Notification('EduGui · Rappel de révision', {
      body: `${summary.headline} — Cliquez pour réviser 5 minutes.`,
      icon: '/icon.svg',
      tag: `capcollege-daily-${todayKey}`,
    });
    return true;
  } catch {
    return false;
  }
}
