import { CONFIG } from '../../config.js';

export const DAY = 86400000;
export const pad = (n) => String(n).padStart(2, '0');
export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return toKey(d); };
export const diffDays = (a, b) => Math.round((fromKey(a) - fromKey(b)) / DAY); // a - b

export const todayKey = (state) => { const d = new Date(); d.setDate(d.getDate() + (state.debugOffset || 0)); return toKey(d); };

const MONTHS = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const WD = ['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
export const human = (k, withWd = false) => { const d = fromKey(k); return `${withWd ? WD[d.getDay()] + ', ' : ''}${d.getDate()} ${MONTHS[d.getMonth()]}`; };

export const plural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
};

export const HABIT_PRESETS = [
  'Вода 2 л', 'Зарядка 15 минут', 'Чтение 20 минут', 'Сон до 23:00', 'Прогулка 30 минут',
  'Без сахара', 'Без соцсетей до 12:00', 'Медитация 10 минут', 'Английский 15 минут', '10 000 шагов',
];

export const uid = () => Math.random().toString(36).slice(2, 9);

export const getDay = (state, k) => state.days[k] || { main: false, habits: {}, tired: false, note: '' };

/** Засчитан ли день: обычный — сделано главное дело; «без сил» — сделан минимум (тот же флаг main). */
export const isCounted = (d) => !!d && !!d.main;

export function dayIndex(state, k = todayKey(state)) { // 1..90, может быть <1 или >90
  return diffDays(k, state.profile.startDate) + 1;
}

export function arcStatus(state) {
  const t = todayKey(state);
  const idx = dayIndex(state, t);
  return { today: t, idx, before: idx < 1, after: idx > CONFIG.arcLength, endDate: addDays(state.profile.startDate, CONFIG.arcLength - 1) };
}

export function streak(state) {
  const t = todayKey(state);
  let k = isCounted(state.days[t]) ? t : addDays(t, -1);
  let n = 0;
  while (diffDays(k, state.profile.startDate) >= 0 && isCounted(state.days[k])) { n++; k = addDays(k, -1); }
  return n;
}

export function bestStreak(state) {
  let best = 0, cur = 0;
  for (let i = 0; i < CONFIG.arcLength; i++) {
    const k = addDays(state.profile.startDate, i);
    if (diffDays(k, todayKey(state)) > 0) break;
    if (isCounted(state.days[k])) { cur++; best = Math.max(best, cur); } else cur = 0;
  }
  return best;
}

export function countedTotal(state) {
  let n = 0;
  for (let i = 0; i < CONFIG.arcLength; i++) if (isCounted(state.days[addDays(state.profile.startDate, i)])) n++;
  return n;
}

/** Статусы 90 клеток календаря. */
export function calendar(state) {
  const t = todayKey(state);
  return Array.from({ length: CONFIG.arcLength }, (_, i) => {
    const k = addDays(state.profile.startDate, i);
    const d = state.days[k];
    const rel = diffDays(k, t);
    let s = 'future';
    if (isCounted(d)) s = d.tired ? 'tired' : 'done';
    else if (rel < 0) s = 'missed';
    else if (rel === 0) s = 'today';
    return { k, i: i + 1, s, isToday: rel === 0 };
  });
}

// ---- Бесплатный период / оплата ----
export function trialInfo(state) {
  if (!state.trialStart) return { left: CONFIG.trialDays, expired: false };
  const used = diffDays(todayKey(state), state.trialStart); // 0 в первый день
  const left = Math.max(0, CONFIG.trialDays - used);
  return { left, expired: !state.paid && used >= CONFIG.trialDays, endDate: addDays(state.trialStart, CONFIG.trialDays) };
}

// ---- Итоги недели ----
export function weekNumber(state, k = todayKey(state)) { return Math.max(1, Math.floor((dayIndex(state, k) - 1) / 7) + 1); }

export function weekStats(state, w) {
  const start = addDays(state.profile.startDate, (w - 1) * 7);
  const t = todayKey(state);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const k = addDays(start, i);
    if (dayIndex(state, k) > CONFIG.arcLength) break;
    days.push({ k, d: state.days[k], future: diffDays(k, t) > 0 });
  }
  const past = days.filter((x) => !x.future);
  const counted = past.filter((x) => isCounted(x.d)).length;
  const tired = past.filter((x) => x.d && x.d.tired && isCounted(x.d)).length;
  const habits = state.profile.habits.map((h) => ({
    ...h, done: past.filter((x) => x.d && x.d.habits && x.d.habits[h.id]).length, of: past.length,
  }));
  const notes = past.filter((x) => x.d && x.d.note).map((x) => ({ k: x.k, note: x.d.note }));
  return { w, start, end: addDays(start, days.length - 1), days, past: past.length, counted, tired, habits, notes };
}
