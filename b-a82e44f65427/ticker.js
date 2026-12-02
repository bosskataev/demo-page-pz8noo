// Пробуждения оболочки по времени (prototype.md, раздел 5; решение оркестратора 2026-11-29 по PR-04 и PS-02).
// Оболочка просыпается не на границе минуты часов, а в ближайший из моментов:
//   - срок действия по времени (окончание торгов, срок решения продавца и другие — scheduler.nextDueAt);
//   - смена остатка у любого срока на экране — сразу после «срок минус целое число минут» и в момент срока
//     (time.nextRemainingChange).
// Так «осталось меньше минуты» стоит только последние 60 секунд до срока, «срок наступил» — с момента срока,
// а итог торгов считается ровно в момент окончания. Остаток каждого срока меняется не чаще раза в минуту.
// Модуль без DOM: таймер, часы и показ передаёт оболочка (shell.js), тесты — поддельные.

import { runDue, nextDueAt } from './scheduler.js';
import { nextRemainingChange } from './time.js';

// Страховочное пробуждение: если телефон усыпил вкладку или таймер опоздал, оболочка сверяется сама.
export const SAFETY_WAKE_MS = 60 * 1000;

export function nextWakeAt(world, deadlines, now, params) {
  let next = nextDueAt(world, now, params);
  (deadlines || []).forEach(function (d) {
    const c = nextRemainingChange(d, now);
    if (c !== null && (next === null || c < next)) next = c;
  });
  return next;
}

// Что затронули действия по времени: лоты, сделки и получатели новых уведомлений (раздел 11, пункт 13).
export function scopeOf(before, res) {
  const lotIds = [];
  const dealIds = [];
  const userIds = [];
  function add(list, v) { if (v && list.indexOf(v) < 0) list.push(v); }
  res.events.forEach(function (e) { add(lotIds, e.lotId); add(dealIds, e.dealId); });
  const old = (before.notifications || []).length;
  (res.world.notifications || []).slice(old).forEach(function (n) {
    add(lotIds, n.lotId);
    add(dealIds, n.dealId);
    (n.to || []).forEach(function (u) { add(userIds, u); });
  });
  return { lotIds: lotIds, dealIds: dealIds, userIds: userIds };
}

// env: { params, now(), getWorld(), applyDue(res, scope, now), deadlines() -> [момент], refresh(now),
//        setTimer(fn, ms) -> id, clearTimer(id) }.
export function createTicker(env) {
  let timer = null;

  function schedule() {
    if (timer !== null) env.clearTimer(timer);
    const now = env.now();
    const at = nextWakeAt(env.getWorld(), env.deadlines(), now, env.params);
    const delay = at === null ? SAFETY_WAKE_MS : Math.min(Math.max(at - now, 0), SAFETY_WAKE_MS);
    timer = env.setTimer(function () { timer = null; tick(); }, delay);
  }

  function tick() {
    const now = env.now();
    const before = env.getWorld();
    const res = runDue(before, now, env.params);
    // Напоминание за сутки или за час меняет мир (уведомление), а события у него нет: применяется и такое изменение.
    if (res.events.length || res.world !== before) env.applyDue(res, scopeOf(before, res), now);
    env.refresh(now);
    schedule();
  }

  return {
    tick: tick,
    schedule: schedule,
    stop: function () { if (timer !== null) env.clearTimer(timer); timer = null; }
  };
}
