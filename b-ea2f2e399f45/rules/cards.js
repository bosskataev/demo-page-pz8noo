// Учебные карты: карты для оплаты покупок и карта для выплаты (screens.yaml, SCR-C03, SCR-C01-E04, E05, E20…E22; flows.yaml, UF-C05,
// UF-S09). Привязка без ввода номера карты (FR-PAY-059, NFR-SEC-004). Чистые функции над учебным миром.
//
// Учебные цифры маски (prototype.md, раздел 4.2): первая карта человека — «0000», каждая следующая — «0001», «0002»…; счёт отдельный
// для карт оплаты и для карты выплаты. У номера покупателя заранее стоит карта «0000» (поле trainingCard учебных данных).
// Поля пользователя: payCards [{ digits, at }] (пока не задано — по trainingCard), payCardSeq, payoutCard { digits, at } | null,
// payoutCardSeq.

import { findDeal, sendPayoutIfWaiting } from './deals.js';

function pad4(n) {
  return ('0000' + String(n)).slice(-4);
}

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || null;
}

function patchUser(world, id, patch) {
  return Object.assign({}, world, { users: world.users.map(function (u) { return u.id === id ? Object.assign({}, u, patch) : u; }) });
}

function fail(world, reason) {
  return { ok: false, reason: reason, world: world, dealIds: [], lotIds: [], userIds: [] };
}

// Карты для оплаты по маске (FR-CAB-016).
export function payCards(user) {
  if (!user) return [];
  if (user.payCards) return user.payCards;
  return user.trainingCard ? [{ digits: '0000', at: null }] : [];
}

function paySeq(user) {
  if (user.payCardSeq !== undefined && user.payCardSeq !== null) return user.payCardSeq;
  return user.trainingCard ? 1 : 0;
}

// FR-BLK-022 (SCR-C03 no_access): заблокированный вводит карту для выплаты по сделке, в которой деньги покупателя уже поступили;
// карту для оплаты — нет (FR-BLK-022 её не называет).
export function canBind(world, user, kind) {
  if (!user) return false;
  if (!user.blocked) return true;
  if (kind !== 'payout') return false;
  return (world.deals || []).some(function (d) { return d.sellerId === user.id && d.paid === true; });
}

// Привязать учебную карту (FR-PAY-059). Карта для выплаты отправляет выплату сделке, которая её ждёт: «ожидает карты» или
// «выплата не прошла» (FR-PAY-024). a: { userId, kind: 'pay' | 'payout', at }. Ответ — и digits привязанной карты.
export function bindCard(world, a) {
  const user = userOf(world, a.userId);
  if (!user) return fail(world, 'no_user');
  if (!canBind(world, user, a.kind)) return fail(world, 'blocked');
  let w;
  let digits;
  if (a.kind === 'payout') {
    const seq = user.payoutCardSeq || 0;
    digits = pad4(seq);
    w = patchUser(world, user.id, { payoutCard: { digits: digits, at: a.at }, payoutCardSeq: seq + 1 });
  } else {
    const seq = paySeq(user);
    digits = pad4(seq);
    w = patchUser(world, user.id, { payCards: payCards(user).concat([{ digits: digits, at: a.at }]), payCardSeq: seq + 1 });
  }
  const dealIds = [];
  if (a.kind === 'payout') {
    (w.deals || []).filter(function (d) { return d.sellerId === user.id; }).forEach(function (d) {
      const r = sendPayoutIfWaiting(w, findDeal(w, d.id), a.at);
      if (r.world !== w) { w = r.world; dealIds.push(d.id); }
    });
  }
  return { ok: true, world: w, digits: digits, dealIds: dealIds, lotIds: [], userIds: [user.id] };
}

// Лидер идущих торгов: последняя ставка в лоте «На торгах» — его.
function leads(world, userId) {
  return world.lots.some(function (l) { return l.state === 'on_auction' && l.bids.length && l.bids[l.bids.length - 1].bidderId === userId; });
}

// FR-REG-041: последнюю карту нельзя отвязать, пока покупатель лидирует в торгах или у него есть сделка «Ожидает оплаты». Отвязка
// учебной карты допуск не снимает (FR-ADM-043). a: { userId, digits }.
export function unbindCard(world, a) {
  const user = userOf(world, a.userId);
  if (!user) return fail(world, 'no_user');
  const cards = payCards(user);
  if (!cards.some(function (c) { return c.digits === a.digits; })) return fail(world, 'no_card');
  const waiting = (world.deals || []).some(function (d) { return d.buyerId === user.id && d.state === 'awaiting_payment'; });
  if (cards.length === 1 && (leads(world, user.id) || waiting)) return fail(world, 'last_card');
  const w = patchUser(world, user.id, { payCards: cards.filter(function (c) { return c.digits !== a.digits; }), payCardSeq: paySeq(user) });
  return { ok: true, world: w, dealIds: [], lotIds: [], userIds: [user.id] };
}
