// Ripetizione spaziata (variante semplificata di SM-2).
// Voti: 0 = non sapevo, 1 = difficile, 2 = bene, 3 = facile.
import { DAY, dayStart } from './store.js';
import { t } from './i18n.js';

const RELEARN_MS = 10 * 60 * 1000;

export function nextInterval(c, grade) {
  const card = c || { ease: 2.5, ivl: 0, reps: 0 };
  if (grade === 0) return 0;
  if (card.reps === 0) return [0, 1, 1, 3][grade];
  if (card.reps === 1) return [0, 2, 4, 7][grade];
  const ease = card.ease || 2.5;
  const base = Math.max(card.ivl || 1, 1);
  if (grade === 1) return Math.max(base + 1, Math.round(base * 1.2));
  if (grade === 2) return Math.max(base + 1, Math.round(base * ease));
  return Math.max(base + 2, Math.round(base * ease * 1.3));
}

export function schedule(c, grade, now = Date.now()) {
  const card = c ? { ...c } : { ease: 2.5, ivl: 0, reps: 0, lapses: 0, first: now };
  if (!card.first) card.first = now;
  let ivl = nextInterval(card, grade);
  if (grade === 0) {
    card.lapses = (card.lapses || 0) + (card.reps > 0 ? 1 : 0);
    card.reps = 0;
    card.ivl = 0;
    card.ease = Math.max(1.3, (card.ease || 2.5) - 0.2);
    card.due = now + RELEARN_MS;
  } else {
    if (ivl > 4) ivl = Math.round(ivl * (0.95 + Math.random() * 0.1));
    if (grade === 1) card.ease = Math.max(1.3, (card.ease || 2.5) - 0.15);
    if (grade === 3) card.ease = Math.min(3.2, (card.ease || 2.5) + 0.15);
    card.ivl = ivl;
    card.reps = (card.reps || 0) + 1;
    card.due = dayStart(now) + ivl * DAY + 3 * 3600 * 1000; // alle 3 di notte del giorno previsto
  }
  card.t = now;
  return card;
}

export function formatInterval(days) {
  if (days <= 0) return '10 min';
  if (days < 30) return t('{n} g', { n: days });
  if (days < 365) { const m = Math.round(days / 30); return m === 1 ? t('1 mese') : t('{n} mesi', { n: m }); }
  return t('{n} anni', { n: (days / 365).toFixed(1) });
}

export function isDue(c, now = Date.now()) {
  return !!c && c.due <= now;
}
