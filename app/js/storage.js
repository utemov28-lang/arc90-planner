// Слой хранения. Сейчас — localStorage. Чтобы перейти на бэкенд,
// замените реализацию load/save (интерфейс оставьте прежним).
const KEY = 'arc90:v1';

export const emptyState = () => ({
  version: 1,
  profile: null,      // { goal, startDate, mainTask, minTask, habits:[{id,name}], createdAt }
  days: {},           // 'YYYY-MM-DD' -> { main, habits:{id:bool}, tired, note }
  weeks: {},          // номер недели -> { worked, change }
  trialStart: null,   // 'YYYY-MM-DD' — начало бесплатного периода
  paid: false,
  paidAt: null,
  debugOffset: 0,     // сдвиг «сегодня» в днях (для демо)
});

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    return { ...emptyState(), ...JSON.parse(raw) };
  } catch (e) {
    console.warn('storage: не удалось прочитать данные', e);
    return emptyState();
  }
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('storage: save failed', e); }
}

export function reset() { localStorage.removeItem(KEY); }

export function exportJSON(state) { return JSON.stringify(state, null, 2); }
