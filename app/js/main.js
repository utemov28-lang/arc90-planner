import { CONFIG, priceLabel, applyConfig } from '../../config.js';
import * as store from './storage.js';
import * as M from './model.js';
import { startPayment } from './payments.js';

const APP_VERSION = '0.4.0-prototype';
let state = store.load();
const root = document.getElementById('root');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const persist = () => store.save(state);
const ui = { weekView: null, debug: false, verTaps: 0 };

// Онбординг: черновик настроек
const ob = { step: 0, goal: '', start: 'today', customDate: '', mainTask: '', minTask: '', habits: [] };

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800);
}

function route() { return (location.hash.replace('#', '') || 'today').split('?')[0]; }
function go(r) { if (location.hash !== '#' + r) location.hash = r; else render(); }

// ---------- Общие куски ----------
const topBar = (right = '') => `
  <div class="bar"><a class="brand" href="../" title="На сайт"><img src="../favicon.svg" alt=""><span>${esc(CONFIG.productName)}</span></a>${right}</div>`;
const tabs = (active) => `
  <div class="tabs"><nav>
    <a href="#today" class="${active === 'today' ? 'active' : ''}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>Сегодня</a>
    <a href="#progress" class="${active === 'progress' ? 'active' : ''}"><svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/></svg>Прогресс</a>
    <a href="#week" class="${active === 'week' ? 'active' : ''}"><svg viewBox="0 0 24 24"><path d="M4 20V11M10 20V5M16 20v-7M21 20H3"/></svg>Неделя</a>
  </nav></div>`;
const verLine = () => `<button class="ver" data-act="ver">${esc(CONFIG.productName)} · версия ${APP_VERSION}</button>`;
function trialChip() {
  if (state.paid) return '<span class="chip">Доступ навсегда</span>';
  const t = M.trialInfo(state);
  return `<span class="chip ${t.left <= 2 ? 'warn' : ''}">Бесплатно: ${t.left} ${M.plural(t.left, 'день', 'дня', 'дней')}</span>`;
}

// ---------- Онбординг ----------
function viewOnboarding() {
  const total = 4;
  const steps = `<div class="steps">${Array.from({ length: total }, (_, i) => `<i class="${i <= ob.step ? 'on' : ''}"></i>`).join('')}</div>`;
  let body = '', canNext = true, nextLabel = 'Дальше';
  const today = M.todayKey(state);
  if (ob.step === 0) {
    body = `<div class="kicker">Шаг 1 из 4</div><h1>Какая цель на 90 дней?</h1>
      <p class="muted">Одна фраза. Если не помещается в строку — цель слишком размытая.</p>
      <input class="line" id="goal" maxlength="80" placeholder="Например: сдать диплом на отлично" value="${esc(ob.goal)}" autofocus>
      <div class="chips">${['Сдать диплом', 'Минус 8 кг', 'Запустить свой проект', 'Выучить английский до B2'].map((g) => `<button class="pchip" data-act="goal-preset" data-v="${esc(g)}">${esc(g)}</button>`).join('')}</div>`;
    canNext = ob.goal.trim().length > 1;
  } else if (ob.step === 1) {
    const tm = M.addDays(today, 1);
    const daysToMon = (8 - M.fromKey(today).getDay()) % 7 || 7;
    const mon = M.addDays(today, daysToMon);
    const opt = (v, t, s) => `<button class="pchip ${ob.start === v ? 'on' : ''}" style="text-align:left;border-radius:16px;padding:14px 16px" data-act="start" data-v="${v}"><b>${t}</b><br><span class="small ${ob.start === v ? '' : 'muted'}">${s}</span></button>`;
    body = `<div class="kicker">Шаг 2 из 4</div><h1>Когда старт?</h1>
      <p class="muted">Арка длится ${CONFIG.arcLength} дней от выбранной даты.</p>
      <div class="date-opts">
        ${opt('today', 'Сегодня', M.human(today, true))}
        ${opt('tomorrow', 'Завтра', M.human(tm, true))}
        ${opt('monday', 'С понедельника', M.human(mon, true))}
        ${opt('custom', 'Своя дата', ob.customDate ? M.human(ob.customDate, true) : 'выбрать в календаре')}
      </div>
      ${ob.start === 'custom' ? `<input class="line" type="date" id="customDate" value="${esc(ob.customDate || today)}" min="${M.addDays(today, -30)}">` : ''}`;
    canNext = ob.start !== 'custom' || !!ob.customDate;
  } else if (ob.step === 2) {
    body = `<div class="kicker">Шаг 3 из 4</div><h1>Главное дело дня</h1>
      <p class="muted">Что вы будете делать каждый день ради цели «${esc(ob.goal)}»?</p>
      <input class="line" id="mainTask" maxlength="60" placeholder="Например: час над дипломом" value="${esc(ob.mainTask)}">
      <label class="lab" for="minTask">Минимум на день «без сил»</label>
      <input class="line" id="minTask" maxlength="60" placeholder="5 минут: ${esc(ob.mainTask || 'главное дело')}" value="${esc(ob.minTask)}">
      <div class="hint">В плохой день достаточно сделать минимум — и день засчитается. Можно оставить пустым.</div>`;
    canNext = ob.mainTask.trim().length > 1;
  } else if (ob.step === 3) {
    const n = ob.habits.length;
    const custom = ob.habits.filter((h) => !M.HABIT_PRESETS.includes(h));
    body = `<div class="kicker">Шаг 4 из 4</div><h1>3–5 привычек</h1>
      <p class="muted">Они поддерживают энергию для главного дела. Выбрано: <b>${n}</b> из 5.</p>
      <div class="chips">
        ${M.HABIT_PRESETS.map((h) => `<button class="pchip ${ob.habits.includes(h) ? 'on' : ''}" data-act="habit" data-v="${esc(h)}">${esc(h)}</button>`).join('')}
        ${custom.map((h) => `<button class="pchip on" data-act="habit" data-v="${esc(h)}">${esc(h)}<span class="x">×</span></button>`).join('')}
      </div>
      <div class="row"><input class="line" id="customHabit" maxlength="40" placeholder="Своя привычка" ${n >= 5 ? 'disabled' : ''}><button class="btn sm ghost" style="flex:none" data-act="add-habit" ${n >= 5 ? 'disabled' : ''}>Добавить</button></div>`;
    canNext = n >= 3 && n <= 5;
    nextLabel = `Начать арку · ${CONFIG.trialDays} дней бесплатно`;
  }
  return `${topBar('')}${steps}${body}
    <div class="ob-actions"><div class="row">
      ${ob.step > 0 ? '<button class="btn ghost" style="flex:0 0 30%" data-act="ob-back">Назад</button>' : ''}
      <button class="btn" data-act="ob-next" ${canNext ? '' : 'disabled'}>${nextLabel}</button>
    </div></div>`;
}

function finishOnboarding() {
  const today = M.todayKey(state);
  const daysToMon = (8 - M.fromKey(today).getDay()) % 7 || 7;
  const startDate = { today, tomorrow: M.addDays(today, 1), monday: M.addDays(today, daysToMon), custom: ob.customDate || today }[ob.start];
  state.profile = {
    goal: ob.goal.trim(), startDate, mainTask: ob.mainTask.trim(),
    minTask: ob.minTask.trim() || `5 минут: ${ob.mainTask.trim()}`,
    habits: ob.habits.map((name) => ({ id: M.uid(), name })), createdAt: new Date().toISOString(),
  };
  state.trialStart = today;
  persist();
  go('today');
  toast('Арка создана. День 1.');
}

// ---------- Сегодня ----------
function viewToday() {
  const p = state.profile;
  const st = M.arcStatus(state);
  if (st.before) {
    const n = 1 - st.idx;
    return `${topBar(trialChip())}<div class="kicker">${esc(M.human(st.today, true))}</div><h1>Арка стартует через ${n} ${M.plural(n, 'день', 'дня', 'дней')}</h1>
      <div class="card"><div class="kicker">Цель</div><b>${esc(p.goal)}</b><p class="muted small">Старт: ${M.human(p.startDate, true)}. Главное дело: ${esc(p.mainTask)}.</p></div>
      <p class="muted">Бесплатный период уже идёт — можно не ждать и сдвинуть старт на сегодня.</p>
      <button class="btn" data-act="start-now">Начать сегодня</button>${verLine()}${tabs('today')}`;
  }
  if (st.after) return viewFinished();
  const d = M.getDay(state, st.today);
  const counted = M.isCounted(d);
  const s = M.streak(state);
  const habitsHtml = p.habits.map((h) => `
    <button class="check ${d.habits[h.id] ? 'on' : ''}" data-act="habit-toggle" data-id="${h.id}">
      <span class="box"></span><span class="lbl">${esc(h.name)}</span>${d.tired ? '<span class="opt">по желанию</span>' : ''}</button>`).join('');
  return `${topBar(trialChip())}
    <div class="kicker num">День ${st.idx} из ${CONFIG.arcLength} · серия ${s}</div>
    <h1>Сегодня, <span class="muted" style="font-weight:600">${esc(M.human(st.today))}</span></h1>
    ${counted
      ? `<div class="status ok">День засчитан${d.tired ? ' (минимум, «без сил»)' : ''}.</div>`
      : `<div class="status wait">${d.tired ? 'Сделайте минимум — и день засчитается' : 'Отметьте главное дело, чтобы засчитать день'}</div>`}
    <button class="tired-toggle ${d.tired ? 'on' : ''}" data-act="tired" aria-pressed="${d.tired}">
      <span><b>Без сил</b><br><span class="small muted">${d.tired ? 'План сжат до минимума' : 'Плохой день? Сожмём план до минимума'}</span></span><span class="sw"></span></button>
    <div class="card">
      <div class="kicker">${d.tired ? 'Минимум на сегодня' : 'Главное дело'}</div>
      <button class="check main ${d.main ? 'on' : ''}" data-act="main-toggle"><span class="box"></span><span class="lbl">${esc(d.tired ? p.minTask : p.mainTask)}</span></button>
      ${d.tired ? `<div class="hint">Обычно: ${esc(p.mainTask)}</div>` : ''}
    </div>
    <div class="card"><div class="kicker">Привычки · ${p.habits.filter((h) => d.habits[h.id]).length}/${p.habits.length}</div>${habitsHtml}</div>
    <div class="card"><div class="kicker">Строчка дня</div>
      <input class="line" id="note" maxlength="140" placeholder="Одна фраза о сегодняшнем дне" value="${esc(d.note)}"></div>
    <div class="card small muted">Цель: <b style="color:var(--ink)">${esc(p.goal)}</b></div>
    ${verLine()}${tabs('today')}`;
}

function viewFinished() {
  const total = M.countedTotal(state);
  return `${topBar(trialChip())}<div style="text-align:center"><div class="hero-ico num">90/90</div><h1>Арка завершена</h1>
    <p class="muted">${CONFIG.arcLength} дней позади. Засчитано ${total} ${M.plural(total, 'день', 'дня', 'дней')}, лучшая серия — ${M.bestStreak(state)}.</p></div>
    <div class="card"><div class="kicker">Цель</div><b>${esc(state.profile.goal)}</b></div>
    <a class="btn ghost" href="#progress" style="margin-bottom:8px">Посмотреть календарь</a>
    <button class="btn" data-act="new-arc">Начать новую арку</button>${verLine()}${tabs('today')}`;
}

// ---------- Прогресс ----------
function viewProgress() {
  const p = state.profile;
  const st = M.arcStatus(state);
  const cal = M.calendar(state);
  const total = M.countedTotal(state);
  const idx = Math.min(Math.max(st.idx, 0), CONFIG.arcLength);
  const pct = Math.round((idx / CONFIG.arcLength) * 100);
  return `${topBar(trialChip())}
    <div class="kicker">${st.before ? 'Ещё не началась' : `День ${idx} из ${CONFIG.arcLength}`}</div><h1>Прогресс арки</h1>
    <div class="card"><div class="kicker">Цель</div><b>${esc(p.goal)}</b>
      <div class="progress"><span style="width:${pct}%"></span></div>
      <div class="small muted">${M.human(p.startDate)} → ${M.human(st.endDate)} · пройдено ${pct}%</div></div>
    <div class="stats">
      <div class="stat"><b>${M.streak(state)}</b><span>серия</span></div>
      <div class="stat"><b>${total}</b><span>засчитано</span></div>
      <div class="stat"><b>${M.bestStreak(state)}</b><span>лучшая серия</span></div>
    </div>
    <div class="card"><div class="kicker">${CONFIG.arcLength} дней</div>
      <div class="cal" role="grid" aria-label="Календарь арки">${cal.map((c) => `<div class="cell ${c.s} ${c.isToday ? 'today' : ''}" title="День ${c.i}: ${M.human(c.k)}">${c.i}</div>`).join('')}</div>
      <div class="legend"><span><i style="background:var(--accent)"></i>засчитан</span><span><i style="background:var(--tired)"></i>«без сил»</span><span><i style="background:var(--miss)"></i>пропуск</span><span><i style="background:var(--bg2);outline:2px solid var(--ink)"></i>сегодня</span></div>
    </div>
    ${verLine()}${tabs('progress')}`;
}

// ---------- Итоги недели ----------
function viewWeek() {
  const st = M.arcStatus(state);
  const maxW = Math.ceil(CONFIG.arcLength / 7);
  const curW = Math.min(Math.max(M.weekNumber(state), 1), maxW);
  const w = Math.min(ui.weekView || curW, curW);
  const ws = M.weekStats(state, w);
  const rec = state.weeks[w] || { worked: '', change: '' };
  const pct = ws.past ? Math.round((ws.counted / ws.past) * 100) : 0;
  const dots = ws.days.map((x) => {
    const s = M.isCounted(x.d) ? (x.d.tired ? 'tired' : 'done') : (x.future ? '' : 'missed');
    return `<i class="${s}">${M.fromKey(x.k).getDate()}</i>`;
  }).join('');
  return `${topBar(trialChip())}
    <div class="wk"><button data-act="wk-prev" ${w <= 1 ? 'disabled' : ''} aria-label="Предыдущая неделя">‹</button>
      <div style="text-align:center"><div class="kicker">Неделя ${w} из ${maxW}</div><b>${M.human(ws.start)} — ${M.human(ws.end)}</b></div>
      <button data-act="wk-next" ${w >= curW ? 'disabled' : ''} aria-label="Следующая неделя">›</button></div>
    ${st.before ? '<div class="status wait">Арка ещё не началась — итоги появятся после первой недели.</div>' : ''}
    <div class="stats">
      <div class="stat"><b>${ws.counted}/${ws.past}</b><span>дней засчитано</span></div>
      <div class="stat"><b>${pct}%</b><span>результат</span></div>
      <div class="stat"><b>${ws.tired}</b><span>«без сил»</span></div>
    </div>
    <div class="card"><div class="kicker">Дни недели</div><div class="dots">${dots}</div></div>
    <div class="card"><div class="kicker">Привычки</div>
      ${ws.habits.map((h) => `<div class="hbar"><span>${esc(h.name)}</span><span class="small muted">${h.done}/${h.of}</span><div class="progress"><span style="width:${h.of ? (h.done / h.of) * 100 : 0}%"></span></div></div>`).join('')}</div>
    <div class="card"><div class="kicker">Строчки дня</div>
      ${ws.notes.length ? `<ul class="notes">${ws.notes.map((n) => `<li><b>${M.human(n.k, true)}</b>${esc(n.note)}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:0">Записей пока нет.</p>'}</div>
    <div class="card"><div class="kicker">Разбор недели</div>
      <label class="lab" for="worked" style="margin-top:0">Что сработало?</label>
      <textarea class="line" id="worked" rows="2" data-week="${w}" maxlength="300" placeholder="Например: делал главное дело сразу утром">${esc(rec.worked)}</textarea>
      <label class="lab" for="change">Что поменять на следующей неделе?</label>
      <textarea class="line" id="change" rows="2" data-week="${w}" maxlength="300" placeholder="Например: ложиться до 23:00">${esc(rec.change)}</textarea>
      <div class="hint">Сохраняется автоматически.</div></div>
    ${verLine()}${tabs('week')}`;
}

// ---------- Пейволл ----------
function viewPaywall() {
  const total = state.profile ? M.countedTotal(state) : 0;
  return `${topBar('<span class="chip warn">Бесплатный период закончился</span>')}
    <div class="pay">
      <h1>Продолжить арку</h1>
      <p class="muted">${CONFIG.trialDays} бесплатных дней прошли. У вас уже ${total} ${M.plural(total, 'засчитанный день', 'засчитанных дня', 'засчитанных дней')} и серия ${M.streak(state)} 🔥 — все записи сохранены.</p>
      <div class="price">${priceLabel()}</div>
      <div class="muted small">разовая оплата · доступ навсегда ${CONFIG.priceIsDraft ? '<span class="draft">черновик цены</span>' : ''}</div>
      <div class="card" style="margin-top:16px"><ul>
        <li>Все ${CONFIG.arcLength} дней и новые арки без ограничений</li>
        <li>Без подписки и автосписаний</li>
        <li>Карта или СБП через ЮKassa</li>
        <li>Возврат в течение ${CONFIG.refundDays} дней</li></ul></div>
      <button class="btn" data-act="pay">Оплатить ${priceLabel()}</button>
      <p class="small muted">Нажимая «Оплатить», вы принимаете <a href="../offer.html">оферту</a>. Вопросы: ${esc(CONFIG.supportEmail)}</p>
    </div>${verLine()}`;
}

// ---------- Debug ----------
function viewDebug() {
  return `<div class="modal" data-act="dbg-close-bg"><div class="sheet" role="dialog" aria-label="Демо-панель">
    <h2>Демо-панель</h2>
    <p class="small muted">Сегодня в приложении: <b>${M.human(M.todayKey(state), true)}</b> (сдвиг ${state.debugOffset >= 0 ? '+' : ''}${state.debugOffset} дн.). Оплачено: ${state.paid ? 'да' : 'нет'}.</p>
    <div class="row"><button class="btn ghost sm" data-act="dbg-shift" data-n="-1">−1 день</button><button class="btn ghost sm" data-act="dbg-shift" data-n="1">+1 день</button><button class="btn ghost sm" data-act="dbg-shift" data-n="7">+7 дней</button></div>
    <div style="height:8px"></div>
    <button class="btn ghost" data-act="dbg-fill">Заполнить прошедшие дни случайно</button>
    <button class="btn ghost" data-act="dbg-expire">Закончить пробный период</button>
    <button class="btn ghost" data-act="dbg-paid">${state.paid ? 'Снять оплату' : 'Отметить как оплачено'}</button>
    <button class="btn ghost" data-act="dbg-offset0">Вернуть реальную дату</button>
    <button class="btn ghost" data-act="dbg-export">Скачать данные (JSON)</button>
    <button class="btn" style="background:#c62f12;color:#fff" data-act="dbg-reset">Сбросить все данные</button>
    <button class="btn ghost" data-act="dbg-close">Закрыть</button>
    <p class="small muted">Открывается: 5 касаний по строке версии внизу или адрес <code>app/#debug</code>.</p>
  </div></div>`;
}

// ---------- Рендер ----------
function render() {
  let r = route();
  if (r === 'debug') { ui.debug = true; history.replaceState(null, '', '#today'); r = 'today'; }
  if (r === 'paid') { history.replaceState(null, '', '#today'); r = 'today'; /* TODO: запросить статус оплаты у бэкенда */ }
  let html;
  if (!state.profile) html = viewOnboarding();
  else if (M.trialInfo(state).expired) html = viewPaywall();
  else html = ({ today: viewToday, progress: viewProgress, week: viewWeek }[r] || viewToday)();
  root.innerHTML = html + (ui.debug ? viewDebug() : '');
  applyConfig(root);
  document.title = `${CONFIG.productName} — ${!state.profile ? 'настройка арки' : { progress: 'прогресс', week: 'итоги недели' }[r] || 'сегодня'}`;
}

function updateDay(fn) {
  const k = M.todayKey(state);
  const d = { ...M.getDay(state, k) }; d.habits = { ...d.habits };
  const was = M.isCounted(d);
  fn(d);
  state.days[k] = d; persist();
  if (!was && M.isCounted(d)) toast(d.tired ? 'Минимум сделан. День засчитан.' : 'День засчитан.');
}

root.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'dbg-close-bg' && e.target !== el) return;
  switch (act) {
    case 'goal-preset': ob.goal = el.dataset.v; break;
    case 'start': ob.start = el.dataset.v; if (ob.start === 'custom' && !ob.customDate) ob.customDate = M.todayKey(state); break;
    case 'habit': {
      const v = el.dataset.v; const i = ob.habits.indexOf(v);
      if (i >= 0) ob.habits.splice(i, 1); else if (ob.habits.length < 5) ob.habits.push(v); else toast('Максимум 5 привычек');
      break;
    }
    case 'add-habit': {
      const inp = document.getElementById('customHabit'); const v = inp.value.trim();
      if (v && !ob.habits.includes(v) && ob.habits.length < 5) ob.habits.push(v);
      break;
    }
    case 'ob-back': ob.step = Math.max(0, ob.step - 1); break;
    case 'ob-next': if (ob.step < 3) ob.step++; else return finishOnboarding(); break;
    case 'main-toggle': updateDay((d) => { d.main = !d.main; }); break;
    case 'habit-toggle': updateDay((d) => { d.habits[el.dataset.id] = !d.habits[el.dataset.id]; }); break;
    case 'tired': updateDay((d) => { d.tired = !d.tired; }); break;
    case 'start-now': state.profile.startDate = M.todayKey(state); persist(); toast('Стартуем сегодня!'); break;
    case 'new-arc': if (confirm('Начать новую арку? Отметки текущей арки будут очищены.')) { state.profile = null; state.days = {}; state.weeks = {}; ob.step = 0; persist(); } break;
    case 'wk-prev': ui.weekView = Math.max(1, (ui.weekView || M.weekNumber(state)) - 1); break;
    case 'wk-next': ui.weekView = (ui.weekView || M.weekNumber(state)) + 1; break;
    case 'pay': {
      el.disabled = true;
      try {
        const r = await startPayment({ userId: 'local' });
        if (r.paid) { state.paid = true; state.paidAt = new Date().toISOString(); persist(); toast('Оплачено (демо). Спасибо.'); go('today'); return; }
      } catch (err) { toast(err.message); }
      el.disabled = false; return;
    }
    case 'ver': if (++ui.verTaps >= 5) { ui.verTaps = 0; ui.debug = true; } else return; break;
    case 'dbg-close': case 'dbg-close-bg': ui.debug = false; break;
    case 'dbg-shift': state.debugOffset += Number(el.dataset.n); persist(); break;
    case 'dbg-offset0': state.debugOffset = 0; persist(); break;
    case 'dbg-expire': if (state.trialStart) { state.trialStart = M.addDays(M.todayKey(state), -CONFIG.trialDays); state.paid = false; persist(); ui.debug = false; } break;
    case 'dbg-paid': state.paid = !state.paid; persist(); break;
    case 'dbg-fill': {
      if (!state.profile) break;
      const t = M.todayKey(state);
      for (let k = state.profile.startDate; M.diffDays(k, t) < 0; k = M.addDays(k, 1)) {
        if (state.days[k]) continue; // не трогаем реальные отметки
        const r = Math.random();
        const tired = r > 0.78 && r < 0.9;
        const main = r < 0.9;
        const habits = {}; state.profile.habits.forEach((h) => { habits[h.id] = Math.random() < (tired ? 0.3 : 0.75); });
        const notes = ['Сделал больше, чем планировал', 'Тяжёлый день, но минимум есть', 'Утро — лучшее время для главного дела', '', '', 'Выспался — и всё пошло легче'];
        state.days[k] = { main, tired, habits, note: main ? notes[Math.floor(Math.random() * notes.length)] : '' };
      }
      persist(); toast('Прошедшие дни заполнены'); break;
    }
    case 'dbg-export': {
      const blob = new Blob([store.exportJSON(state)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'arc90-data.json'; a.click();
      return;
    }
    case 'dbg-reset':
      if (confirm('Удалить все данные на этом устройстве?')) { store.reset(); state = store.load(); Object.assign(ob, { step: 0, goal: '', start: 'today', customDate: '', mainTask: '', minTask: '', habits: [] }); ui.debug = false; history.replaceState(null, '', '#today'); }
      break;
    default: return;
  }
  render();
});

let noteT;
root.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'goal') { ob.goal = t.value; syncNext(ob.goal.trim().length > 1); }
  else if (t.id === 'mainTask') { ob.mainTask = t.value; syncNext(ob.mainTask.trim().length > 1); }
  else if (t.id === 'minTask') ob.minTask = t.value;
  else if (t.id === 'customDate') ob.customDate = t.value;
  else if (t.id === 'note') {
    clearTimeout(noteT);
    noteT = setTimeout(() => { const k = M.todayKey(state); state.days[k] = { ...M.getDay(state, k), note: t.value.trim() }; persist(); }, 300);
  } else if (t.dataset.week) {
    const w = t.dataset.week; state.weeks[w] = { ...(state.weeks[w] || {}), [t.id]: t.value }; persist();
  }
});
root.addEventListener('change', (e) => { if (e.target.id === 'customDate') render(); });
root.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'customHabit') { e.preventDefault(); root.querySelector('[data-act="add-habit"]')?.click(); }
  else if (['goal', 'mainTask', 'minTask'].includes(e.target.id)) { e.preventDefault(); root.querySelector('[data-act="ob-next"]:not([disabled])')?.click(); }
});
function syncNext(ok) { const b = root.querySelector('[data-act="ob-next"]'); if (b) b.disabled = !ok; }

addEventListener('hashchange', () => { ui.weekView = null; render(); scrollTo(0, 0); });
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW', e)));
}
