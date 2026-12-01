// Сделка: оплата, способ получения, передача, окно претензии, спор, разбор срыва, отмены, продление, выплата и возврат
// (prototype.md, разделы 8.3, 8.4, 9.14, 9.17; screens.yaml, SCR-S12, SCR-S13; deal.feature, handover.feature, dispute.feature,
// payment.feature). Чистые функции: принимают учебный мир и возвращают новый, старый не меняют. Время — a.at (момент нажатия
// берёт actions.js). Деньги — копейки, правила денег — rules/money.js; сроки — rules/deadlines.js.
//
// Ответ действия: { ok, reason?, world, deal?, dealIds, lotIds, userIds } — по dealIds, lotIds и userIds оболочка перерисовывает
// экраны (README, раздел 5). Причины отказа: no_deal, not_seller, not_buyer, not_party, deal_state (в этом состоянии так нельзя),
// late (срок для действия прошёл), extension_used (продление уже было или предложено), no_seller_delivery, no_photo, bad_time,
// empty, no_pending_payments, same_mark (вторая такая же отметка «не пришла» / «не отвечает» подряд, О-69).
//
// Поля сделки (кроме тех, что ставит scheduler.applyOutcome: id, state, lotId, sellerId, buyerId, priceK, basis, bindingAt,
// pickupUntil, extended, proposal, snapshot):
//   payments [{ id, kind: 'charge' | 'link' | 'payout' | 'refund', amountK, at, status: 'pending' | 'ok' | 'declined', autoAt,
//     decidedAt }] — учебные платежи (FR-PAY-055, FR-PAY-057); autoAt — момент ответа «сразу прошло» (раздел 8.3: через 2 с),
//     null — ждёт ведущего (переключатель «Исход платежей», world.payMode = 'wait');
//   paid, paidAt — деньги покупателя поступили («Ожидает передачи» с paidAt); payLinkUntil — окно оплаты по ссылке (FR-PAY-008);
//   method ('pickup' | 'seller_delivers'), methodAt, buyerAddress { text, floor, liftFits } — при «продавец привезёт сам»;
//   marks [{ by, kind: 'no_show' | 'no_answer', at }] — «Другая сторона не пришла» и «не отвечает» (FR-HND-018);
//   handover { at, by, media }, handedOverAt, claimUntil, techAt ('buyer' — техника у покупателя; 'seller');
//   claim { kind: 'claim' | 'refusal', at, by, caseTextId, media }, disputeUntil, disputeOverdue (срок решения прошёл, FR-DSP-013),
//   decision { result: 'fraud' | 'rejected' | 'withdrawn', at }, refusalUsed, refusalRejectedAt, newPickupUntil (FR-DSP-018);
//   explanations [{ at, text, media }] — пояснения продавца в споре (FR-DSP-007);
//   reviewUntil, reviewFrom ('expired' — срок вывоза или новый срок истёк, 'not_received' — «Техника мне не передана»);
//   evidence [{ at, handedAt, media }] — отметка передачи, приложенная к разбору срыва (FR-HND-028);
//   completedAt; payout: null | 'awaiting_card' | 'sent' | 'paid' | 'failed' (FR-CAB-005); refund: null | 'sent' | 'done' | 'failed';
//   cancel { kind, cause, guilty, by, at, fraudCaseTextId? } (FR-DEAL-029, FR-DEAL-049); fraudPickupUntil, fraudPickupDone;
//   reminders — ключи отправленных напоминаний.
// Снимок медиафайла: { kind: 'photo' | 'video', mediaId } — файл в памяти вкладки; { kind: 'photo', placeholder: true } — учебное фото
// другой стороны (заглушка с подписью TXT-PROTO-PH-PHOTO, prototype.md, 8.4).

import { totalToPay, refundBuyerFault, refundFraud, sellerPayout, payLinkAmount } from './money.js';
import { pickupUntil as pickupEnd, payLinkUntil, claimWindowUntil, disputeUntil, staffTaskUntil, fraudPickupUntil, newPickupAfterDispute, nearestDealDeadline } from './deadlines.js';
import { startAuction } from './auction.js';
import { addNotices } from './notices.js';
import { parseFloorInput } from './lots.js';

const MIN = 60 * 1000;
const H = 60 * MIN;

// Раздел 8.3: при «Сразу «прошло»» действие получает ответ через 2 секунды.
export const AUTO_PAY_MS = 2000;

// FR-DSP-002: четыре случая явного обмана — номера слов в texts.yaml.
export const FRAUD_CASES = Object.freeze(['TXT-COM-FRAUD-1', 'TXT-COM-FRAUD-2', 'TXT-COM-FRAUD-3', 'TXT-COM-FRAUD-4']);

const FINAL = ['completed', 'cancelled_unpaid', 'cancelled_buyer_fault', 'cancelled_seller_fault', 'cancelled_fraud', 'cancelled_violation', 'cancelled_no_fault'];

export function isFinal(state) {
  return FINAL.indexOf(state) >= 0;
}

export function isCancelled(state) {
  return /^cancelled_/.test(String(state));
}

// Сделка ушла дальше окна победы (SCR-B05, SCR-B06, states.other; замечание BB-02, решение оркестратора О-93): способ получения выбран
// или сделка уже не в «Ожидает оплаты» и не в «Ожидает передачи». Экраны по старому уведомлению ведут тогда на экран сделки SCR-B07.
export function dealMovedOn(deal) {
  return !!deal.method || (deal.state !== 'awaiting_payment' && deal.state !== 'awaiting_handover');
}

// Номер сделки на экране ({номер_сделки} в TXT-C01-E03-ROW, TXT-C02-N064): документы его не задают (вопрос автору описания);
// прототип берёт порядковый номер сделки в учебном мире.
export function dealNumber(deal) {
  return String(deal.id).replace(/^D/, '');
}

export function findDeal(world, id) {
  return (world.deals || []).filter(function (d) { return d.id === id; })[0] || null;
}

// Последняя сделка лота (SCR-S08 «К сделке», экран ведущего: сделка «этого лота»).
export function lastDealOfLot(world, lotId) {
  const list = (world.deals || []).filter(function (d) { return d.lotId === lotId; });
  return list.length ? list[list.length - 1] : null;
}

function lotById(world, id) {
  return world.lots.filter(function (l) { return l.id === id; })[0] || null;
}

function userById(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || null;
}

function setDeal(world, deal) {
  return Object.assign({}, world, { deals: (world.deals || []).map(function (d) { return d.id === deal.id ? deal : d; }) });
}

function setLot(world, lot) {
  return Object.assign({}, world, { lots: world.lots.map(function (l) { return l.id === lot.id ? lot : l; }) });
}

function patchUser(world, id, fn) {
  return Object.assign({}, world, { users: world.users.map(function (u) { return u.id === id ? fn(u) : u; }) });
}

function fail(world, reason) {
  return { ok: false, reason: reason, world: world, dealIds: [], lotIds: [], userIds: [] };
}

function done(world, deal) {
  return { ok: true, world: world, deal: deal, dealIds: [deal.id], lotIds: [deal.lotId], userIds: [deal.sellerId, deal.buyerId] };
}

function snap(deal, p) {
  return deal.snapshot || p;
}

// Конец срока вывоза, который действует сейчас: новый срок забрать технику (FR-DSP-018), если он назначен, иначе срок вывоза.
export function currentPickupEnd(deal) {
  return deal.newPickupUntil !== undefined && deal.newPickupUntil !== null ? deal.newPickupUntil : deal.pickupUntil;
}

function other(deal, by) {
  return by === deal.sellerId ? deal.buyerId : deal.sellerId;
}

// Жалоба на лот на проверке (FR-LOT-053): последняя без итога — то же правило, что Live.pendingComplaint (rules/live.js зовёт этот модуль,
// поэтому здесь своя короткая копия).
function complaintPending(lot) {
  const list = lot.complaints || [];
  return list.length > 0 && !list[list.length - 1].result;
}

function note(deal, kind, to, at, extra) {
  return Object.assign({ at: at, kind: kind, lotId: deal.lotId, dealId: deal.id, to: to }, extra || {});
}

// ---------------------------------------------------------------- платежи

function addPayment(world, deal, kind, amountK, at) {
  const list = deal.payments || [];
  const pay = { id: deal.id + '-P' + (list.length + 1), kind: kind, amountK: amountK, at: at, status: 'pending',
    autoAt: world.payMode === 'wait' ? null : at + AUTO_PAY_MS, decidedAt: null };
  return Object.assign({}, deal, { payments: list.concat([pay]) });
}

export function pendingPayments(world, dealId) {
  const out = [];
  (world.deals || []).forEach(function (d) {
    if (dealId && d.id !== dealId) return;
    (d.payments || []).forEach(function (x) { if (x.status === 'pending') out.push({ deal: d, payment: x }); });
  });
  return out.sort(function (a, b) { return a.payment.at - b.payment.at; });
}

// Новая сделка (FR-DEAL-002, FR-DEAL-004): «Ожидает оплаты», срок вывоза — 72 часа от момента, когда сделка стала обязательной;
// списание цены и комиссии с карты покупателя (FR-AUC-044) — учебное, ждёт исхода (FR-PAY-057). Зовёт scheduler.applyOutcome.
export function createDeal(world, lot, outcome, p) {
  const seq = Object.assign({}, world.seq || {});
  seq.deal = (seq.deal || 0) + 1;
  const deal = {
    id: 'D' + seq.deal, state: 'awaiting_payment', lotId: lot.id, sellerId: lot.sellerId, buyerId: outcome.buyerId, priceK: outcome.priceK,
    basis: outcome.kind, bindingAt: outcome.at, pickupUntil: pickupEnd(outcome.at, p), extended: false, proposal: null, snapshot: lot.snapshot,
    payments: [], paid: false, method: null, payout: null, refund: null, marks: []
  };
  const charged = addPayment(world, deal, 'charge', totalToPay(outcome.priceK, lot.snapshot || p), outcome.at);
  return { world: Object.assign({}, world, { seq: seq, deals: (world.deals || []).concat([charged]) }), deal: charged };
}

function sendPayout(world, deal, at) {
  const next = Object.assign(addPayment(world, deal, 'payout', sellerPayout(deal.priceK), at), { payout: 'sent' });
  return { world: addNotices(setDeal(world, next), [note(next, 'payout_sent', [next.sellerId], at, { priceK: next.priceK })]), deal: next };
}

export function sendPayoutIfWaiting(world, deal, at) {
  if (deal.state !== 'completed' || (deal.payout !== 'awaiting_card' && deal.payout !== 'failed')) return { world: world, deal: deal };
  return sendPayout(world, deal, at);
}

// FR-DEAL-027, FR-HND-013, FR-DSP-011: сделка исполнена — лот «Продан» (FR-DEAL-028); выплата — на карту для выплаты (FR-PAY-022), без
// карты — «ожидает карты для выплаты» (FR-PAY-023).
function completeDeal(world, deal, at) {
  let next = Object.assign({}, deal, { state: 'completed', completedAt: at, proposal: null });
  const lot = lotById(world, deal.lotId);
  let w = lot ? setLot(world, Object.assign({}, lot, { state: 'sold', stateAt: at })) : world;
  const seller = userById(w, deal.sellerId);
  if (seller && seller.payoutCard) return sendPayout(w, next, at);
  next = Object.assign(next, { payout: 'awaiting_card' });
  return { world: setDeal(w, next), deal: next };
}

// Отмена сделки (FR-DEAL-029, FR-DEAL-049): вид, причина, виновная сторона, время, кто отменил; возврат денег (FR-PAY-030…FR-PAY-034),
// отметка о срыве виновному (FR-BLK-001…FR-BLK-005), лот (FR-DEAL-009, FR-DEAL-014, FR-DEAL-015, FR-LOT-041), уведомления обеим
// сторонам (FR-NTF-054, FR-NTF-064, FR-NTF-029). c: { state, cause, by: 'system' | 'seller' | 'buyer' | 'staff', at, fraudCaseTextId? }.
const GUILTY = { cancelled_unpaid: 'buyer', cancelled_buyer_fault: 'buyer', cancelled_seller_fault: 'seller', cancelled_fraud: 'seller', cancelled_no_fault: null };

// FR-DEAL-036: передача состоялась — техника у покупателя по отметке продавца, которую покупатель не оспорил, или по решению сотрудника
// «передача состоялась». Отметка продавца, оспоренная «Техника мне не передана» (разбор срыва с reviewFrom 'not_received'), пока сотрудник
// не установил передачу, — ещё не передача (FR-LOT-054, FR-LOT-041; AT-LOT-192; requirements-changes.md, раздел 23.6).
export function handoverHappened(deal) {
  if (deal.techAt !== 'buyer') return false;
  return !(deal.state === 'failure_review' && deal.reviewFrom === 'not_received');
}

export function cancelDeal(world, deal, c, p) {
  const guilty = GUILTY[c.state];
  const at = c.at;
  let next = Object.assign({}, deal, {
    state: c.state, proposal: null,
    cancel: { kind: c.state, cause: c.cause, guilty: guilty, by: c.by, at: at, fraudCaseTextId: c.fraudCaseTextId || null }
  });
  let refundK = null;
  if (deal.paid) {
    refundK = guilty === 'buyer' ? refundBuyerFault(deal.priceK, snap(deal, p)).refundK : refundFraud(deal.priceK, snap(deal, p)).refundK;
    next = Object.assign(addPayment(world, next, 'refund', refundK, at), { refund: 'sent' });
  }
  let w = setDeal(world, next);
  const notes = [note(next, 'deal_cancelled', [deal.sellerId, deal.buyerId], at, { state: c.state, cause: c.cause, fraudCaseTextId: c.fraudCaseTextId || null, refundK: refundK })];
  if (guilty) {
    const who = guilty === 'seller' ? deal.sellerId : deal.buyerId;
    const strike = { counted: true, at: at, dealNumber: dealNumber(deal), role: guilty, cause: c.cause, fraudCaseTextId: c.fraudCaseTextId || null };
    w = patchUser(w, who, function (u) { return Object.assign({}, u, { strikes: (u.strikes || []).concat([strike]) }); });
    notes.push(note(next, 'strike', [who], at, { cause: c.cause, fraudCaseTextId: c.fraudCaseTextId || null, dealNumber: dealNumber(deal) }));
  }
  const lot = lotById(w, deal.lotId);
  if (lot) {
    const handed = handoverHappened(deal);
    const seller = userById(w, deal.sellerId) || {};
    // FR-LOT-054 (AT-LOT-082, AT-LOT-129; решение оркестратора О-68, замечание SD-01): передача состоялась (FR-DEAL-036) — лот «Закрыт»
    // при любой причине отмены, без новых торгов и без «Не продан».
    if (handed || c.state === 'cancelled_seller_fault' || c.state === 'cancelled_fraud') {
      w = setLot(w, Object.assign({}, lot, { state: 'closed', closedAt: at, stateAt: at }));
    } else if ((c.state === 'cancelled_unpaid' || c.state === 'cancelled_buyer_fault') && (seller.blocked || seller.consentRevoked)) {
      // FR-LOT-066, FR-LOT-067 (AT-LOT-153…157): продавец к этому моменту заблокирован или отозвал согласие — вместо новых торгов
      // «Не продан», 14 дней хранения от отмены; уведомления о новых торгах нет (FR-NTF-029 не отправляется). При обоих — блокировка.
      w = setLot(w, Object.assign({}, lot, { state: 'unsold', stateAt: null, outcome: { kind: seller.blocked ? 'relaunch_blocked' : 'relaunch_revoked', at: at } }));
    } else if (c.state === 'cancelled_unpaid' || c.state === 'cancelled_buyer_fault') {
      // FR-DEAL-009, FR-LOT-041: новые торги с теми же условиями, не предлагая лот другим участникам прошедших торгов.
      let relaunched = startAuction(Object.assign({}, lot, { stateAt: null, relaunchedAt: at, reminders: [] }), at, p);
      // FR-LOT-048, FR-LOT-051 (prototype.md, 9.21; замечание LD-01): жалоба на лот ещё на проверке — новые торги начинаются скрытыми, время
      // торгов стоит: остаток на момент скрытия — вся длительность торгов; после проверки окончание — решение плюс этот остаток.
      if (complaintPending(lot)) relaunched = Object.assign({}, relaunched, { hidden: true, hiddenAt: at, remainingAtHideMs: relaunched.endsAt - at });
      w = setLot(w, relaunched);
      notes.push({ at: at, kind: 'relaunched', lotId: lot.id, to: [lot.sellerId] });
    } else if (c.state === 'cancelled_no_fault') {
      // FR-DEAL-015: техника у продавца — «Не продан»; 14 дней хранения — от отмены (AT-DEAL-034).
      w = setLot(w, Object.assign({}, lot, { state: 'unsold', stateAt: null, outcome: { kind: 'no_fault', at: at } }));
    }
  }
  return { world: addNotices(w, notes), deal: next };
}

// FR-PAY-057: исход учебного платежа. a: { paymentId, outcome: 'ok' | 'declined', at }.
export function resolvePayment(world, a, p) {
  const found = pendingPayments(world).filter(function (x) { return x.payment.id === a.paymentId; })[0];
  if (!found) return fail(world, 'no_pending_payments');
  const pay = Object.assign({}, found.payment, { status: a.outcome === 'ok' ? 'ok' : 'declined', decidedAt: a.at, autoAt: null });
  let deal = Object.assign({}, found.deal, { payments: found.deal.payments.map(function (x) { return x.id === pay.id ? pay : x; }) });
  let w = setDeal(world, deal);
  const ok = pay.status === 'ok';
  if (pay.kind === 'charge' || pay.kind === 'link') {
    if (ok && isFinal(deal.state)) {
      // FR-PAY-033: деньги пришли после отмены — возврат всей поступившей суммы; сделка остаётся отменённой, оплата — «Возврат отправлен»
      // (lateRefund); покупателю — что оплата пришла после отмены, и сумма (FR-NTF-090; TXT-C02-N090 с учебной строкой, шаг Б2).
      deal = Object.assign(addPayment(w, deal, 'refund', pay.amountK, a.at), { refund: 'sent', lateRefund: { amountK: pay.amountK, at: a.at } });
      w = addNotices(setDeal(w, deal), [note(deal, 'late_payment_refund', [deal.buyerId], a.at, { amountK: pay.amountK })]);
    } else if (ok && deal.state === 'awaiting_payment') {
      // FR-PAY-005, FR-DEAL-002: деньги на балансе сделки — «Ожидает передачи» (FR-HND-001); FR-NTF-044, FR-NTF-043.
      deal = Object.assign({}, deal, { paid: true, paidAt: a.at, state: 'awaiting_handover' });
      w = addNotices(setDeal(w, deal), [note(deal, 'deal_paid', [deal.sellerId], a.at, { pickupUntil: currentPickupEnd(deal) }),
        note(deal, 'charge_ok', [deal.buyerId], a.at, { totalK: pay.amountK })]);
    } else if (!ok && pay.kind === 'charge' && deal.state === 'awaiting_payment') {
      // FR-PAY-006, FR-PAY-008: «Нужна оплата покупателем» — окно оплаты по ссылке 24 часа от отказа; FR-NTF-045.
      deal = Object.assign({}, deal, { payLinkUntil: payLinkUntil(a.at, p) });
      w = addNotices(setDeal(w, deal), [note(deal, 'charge_declined', [deal.buyerId], a.at, { reasonTextId: 'TXT-B06-E02-WHY-BANK', totalK: pay.amountK, until: deal.payLinkUntil })]);
    }
  } else if (pay.kind === 'payout') {
    // FR-PAY-025, FR-PAY-026, FR-NTF-057.
    deal = Object.assign({}, deal, { payout: ok ? 'paid' : 'failed' });
    w = setDeal(w, deal);
    if (ok) w = addNotices(w, [note(deal, 'payout_paid', [deal.sellerId], a.at, { amountK: pay.amountK })]);
  } else if (pay.kind === 'refund') {
    deal = Object.assign({}, deal, { refund: ok ? 'done' : 'failed' });
    w = setDeal(w, deal);
  }
  return done(w, deal);
}

// FR-PAY-006, FR-PAY-009: покупатель платит по ссылке в окне оплаты — платёж ждёт исхода. a: { dealId, buyerId, at }.
export function payByLink(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.buyerId !== a.buyerId) return fail(world, 'not_buyer');
  if (deal.state !== 'awaiting_payment' || deal.payLinkUntil === undefined || deal.payLinkUntil === null) return fail(world, 'deal_state');
  if (a.at >= deal.payLinkUntil) return fail(world, 'late');
  if ((deal.payments || []).some(function (x) { return x.kind === 'link' && x.status === 'pending'; })) return fail(world, 'deal_state');
  const next = addPayment(world, deal, 'link', payLinkAmount(deal.priceK, snap(deal, p)).totalK, a.at);
  return done(setDeal(world, next), next);
}

// ---------------------------------------------------------------- оплата у покупателя (шаг Б2: SCR-B05-E03, SCR-B06)

function lastOf(deal, kind) {
  const list = (deal.payments || []).filter(function (x) { return x.kind === kind; });
  return list.length ? list[list.length - 1] : null;
}

// Оплата по ссылке отправлена и ждёт ответа (SCR-B06 states.loading; FR-PAY-071).
export function linkPending(deal) {
  const l = lastOf(deal, 'link');
  return !!l && l.status === 'pending';
}

// Последняя оплата по ссылке не прошла (SCR-B06 states.error; FR-PAY-010).
export function linkDeclined(deal) {
  const l = lastOf(deal, 'link');
  return !!l && l.status === 'declined';
}

// Состояние оплаты сделки для покупателя (FR-PAY-001, FR-PAY-005, FR-PAY-006, FR-PAY-011, FR-PAY-033, FR-PAY-104; глоссарий):
//   'charging' — «Списание», ответа нет; 'needs_buyer' — «Нужна оплата покупателем» (списание отклонено, идёт окно оплаты по ссылке);
//   'balance' — «На балансе сделки»; 'unpaid' — «Не оплачено» (сделка отменена, денег не было — и сразу при отмене, FR-PAY-104);
//   'refund_sent' — «Возврат отправлен» (деньги пришли после отмены или отменена оплаченная сделка).
export function buyerPayState(deal) {
  if (deal.lateRefund || (isCancelled(deal.state) && deal.paid && deal.refund)) return 'refund_sent';
  if (deal.paid) return 'balance';
  if (isCancelled(deal.state)) return 'unpaid';
  if (deal.payLinkUntil !== undefined && deal.payLinkUntil !== null) return 'needs_buyer';
  return 'charging';
}

// FR-DEAL-008, FR-DEAL-053, FR-BLK-003 (SCR-B05-E23): покупатель отказывается от оплаты — только в «Ожидает оплаты»; сделка «Отменена: не
// оплачена» с причиной «покупатель отказался от оплаты», отметка о срыве покупателю, лот — новые торги с момента отказа (FR-DEAL-009) или
// «Не продан» (FR-LOT-066, FR-LOT-067). Оплата, пришедшая потом, возвращается целиком (resolvePayment; FR-PAY-033). a: { dealId, buyerId, at }.
export function refusePayment(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.buyerId !== a.buyerId) return fail(world, 'not_buyer');
  if (deal.state !== 'awaiting_payment' || deal.paid) return fail(world, 'deal_state');
  const r = cancelDeal(world, deal, { state: 'cancelled_unpaid', cause: 'pay_refused', by: 'buyer', at: a.at }, p);
  return done(r.world, r.deal);
}

// FR-HND-001, FR-HND-002, FR-HND-030 (SCR-B05-E04): способы получения этой сделки — самовывоз всегда, «продавец привезёт сам» — только если
// продавец отметил это в лоте; доставки водителем в первой версии нет.
export function methodsFor(lot) {
  return lot && lot.sellerDelivers === true ? ['pickup', 'seller_delivers'] : ['pickup'];
}

// FR-HND-005 (SCR-B05-E05): адрес, этаж и лифт покупателя при «продавец привезёт сам» — все три обязательны (строка продавца «Куда привезти»
// есть только с ними, TXT-S12-E04-ADDR-1, -2). f: { text, floorInput, lift: 'yes' | 'no' | '' }. Ошибки по порядку полей экрана: address
// empty (TXT-B05-E05-ERR); floor floor_format (TXT-S03-ERR-FLOOR); нет этажа или ответа про лифт — floorlift у первого незаполненного поля
// (TXT-B05-E05-ERR-FLOORLIFT). Ответ: { ok, errors, address: { text, floor, liftFits } | null }.
export function buyerAddressInput(f) {
  const errors = [];
  const text = String(f.text === undefined || f.text === null ? '' : f.text).trim();
  if (!text) errors.push({ field: 'address', reason: 'empty' });
  const fl = parseFloorInput(f.floorInput);
  const lift = f.lift === 'yes' ? true : f.lift === 'no' ? false : null;
  if (!fl.ok) errors.push({ field: 'floor', reason: 'floor_format' });
  else if (fl.floor === null) errors.push({ field: 'floor', reason: 'floorlift' });
  else if (lift === null) errors.push({ field: 'lift', reason: 'floorlift' });
  if (errors.length) return { ok: false, errors: errors, address: null };
  return { ok: true, errors: [], address: { text: text, floor: fl.floor, liftFits: lift } };
}

// ---------------------------------------------------------------- получение и передача

// FR-HND-001, FR-HND-002, FR-HND-030: способ получения — в «Ожидает передачи», один раз. a: { dealId, buyerId, method, address?, at }.
// Продавцу — выбранный способ (FR-NTF-073), обеим сторонам — контакты открыты на экране сделки (FR-NTF-047).
export function chooseMethod(world, a) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.buyerId !== a.buyerId) return fail(world, 'not_buyer');
  if (deal.state !== 'awaiting_handover' || deal.method) return fail(world, 'deal_state');
  if (a.method !== 'pickup' && a.method !== 'seller_delivers') return fail(world, 'deal_state');
  const lot = lotById(world, deal.lotId);
  if (a.method === 'seller_delivers' && !(lot && lot.sellerDelivers === true)) return fail(world, 'no_seller_delivery');
  if (a.method === 'seller_delivers' && !a.address) return fail(world, 'deal_state');
  const next = Object.assign({}, deal, { method: a.method, methodAt: a.at, buyerAddress: a.method === 'seller_delivers' ? a.address : null });
  return done(addNotices(setDeal(world, next), [note(next, 'method_chosen', [deal.sellerId], a.at, { method: a.method }),
    note(next, 'contacts_open', [deal.sellerId, deal.buyerId], a.at)]), next);
}

// FR-HND-009, FR-HND-010, FR-HND-011, FR-HND-023: «Передал покупателю» с хотя бы одним фото — «Получена», окно претензии 24 часа от
// отметки; отметка не меняется. Покупателю — до какого времени подтвердить или заявить об обмане (FR-NTF-049). a: { dealId, sellerId, media, at }.
export function markHandover(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.sellerId !== a.sellerId) return fail(world, 'not_seller');
  if (deal.state !== 'awaiting_handover' || !deal.method) return fail(world, 'deal_state');
  if (!a.media || !a.media.length) return fail(world, 'no_photo');
  const claimUntil = claimWindowUntil(a.at, p);
  const next = Object.assign({}, deal, { state: 'received', handedOverAt: a.at, claimUntil: claimUntil, techAt: 'buyer', proposal: null, receivedFrom: 'mark',
    handover: { at: a.at, by: a.sellerId, media: a.media.slice() } });
  return done(addNotices(setDeal(world, next), [note(next, 'handed_over', [deal.buyerId], a.at, { claimUntil: claimUntil })]), next);
}

// FR-HND-012, FR-HND-013: «Получил, претензий нет» — из «Получена» или из «Ожидает передачи» с выбранным способом. a: { dealId, buyerId, at }.
export function confirmReceipt(world, a) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.buyerId !== a.buyerId) return fail(world, 'not_buyer');
  if (!(deal.state === 'received' || (deal.state === 'awaiting_handover' && deal.method))) return fail(world, 'deal_state');
  const r = completeDeal(world, Object.assign({}, deal, { techAt: 'buyer' }), a.at);
  return done(r.world, r.deal);
}

// FR-HND-016, FR-HND-011: сделка «Получена» по отметке продавца «Передал покупателю», а не по решению сотрудника в разборе срыва (FR-DEAL-035):
// после такого решения «Техника мне не передана» недоступна (AT-HND-029 строка 3, AT-HND-030 строка 3; шаг Б3).
export function receivedByMark(deal) {
  return deal.state === 'received' && !!deal.handover && deal.receivedFrom !== 'staff';
}

// FR-HND-016, FR-HND-017: «Техника мне не передана» — из «Получена» по отметке продавца, пока окно претензии не истекло. a: { dealId, buyerId, at }.
export function notReceived(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.buyerId !== a.buyerId) return fail(world, 'not_buyer');
  if (!receivedByMark(deal)) return fail(world, 'deal_state');
  if (a.at >= deal.claimUntil) return fail(world, 'late');
  const r = startReview(world, deal, a.at, 'not_received', p);
  return done(r.world, r.deal);
}

// «Разбор срыва» (FR-DEAL-019, FR-HND-017, FR-DEAL-044): срок задачи — конец первого окна сотрудника после создания (FR-ADM-007);
// предложение продления без ответа — отклонено (FR-HND-022). Обеим сторонам — кто и до какого срока разберёт (FR-NTF-053).
function startReview(world, deal, at, from, p) {
  const until = staffTaskUntil(at, p);
  const next = Object.assign({}, deal, { state: 'failure_review', reviewUntil: until, reviewFrom: from, proposal: null });
  return { world: addNotices(setDeal(world, next), [note(next, 'review_started', [deal.sellerId, deal.buyerId], at, { until: until })]), deal: next };
}

// ---------------------------------------------------------------- претензия и спор

// FR-DSP-001…FR-DSP-005, FR-HND-024, FR-HND-025, FR-HND-032: претензия после получения (в окне претензии) или отказ принять технику
// при передаче («Ожидает передачи», оплачено, способ выбран; один раз). Срок спора — 3 рабочих дня (FR-ADM-005). Продавцу — случай и
// что выплата приостановлена (FR-NTF-051). a: { dealId, buyerId, caseTextId, media, at }.
export function fileClaim(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.buyerId !== a.buyerId) return fail(world, 'not_buyer');
  if (FRAUD_CASES.indexOf(a.caseTextId) < 0) return fail(world, 'deal_state');
  let kind;
  if (deal.state === 'received') {
    if (a.at >= deal.claimUntil) return fail(world, 'late');
    kind = 'claim';
  } else if (deal.state === 'awaiting_handover' && deal.method && deal.paid && !deal.refusalUsed) {
    kind = 'refusal';
  } else return fail(world, 'deal_state');
  if (!a.media || !a.media.length) return fail(world, 'no_photo');
  // FR-HND-024 (AT-HND-044; шаг Б3): отказ принять технику — хотя бы одно фото; видео фото не заменяет. Претензия после получения — фото
  // или видео (FR-DSP-003).
  if (kind === 'refusal' && !a.media.some(function (m) { return m.kind === 'photo'; })) return fail(world, 'no_photo');
  const next = Object.assign({}, deal, {
    state: 'dispute', disputeUntil: disputeUntil(a.at, p), disputeOverdue: false, proposal: null, techAt: kind === 'claim' ? 'buyer' : 'seller',
    claim: { kind: kind, at: a.at, by: a.buyerId, caseTextId: a.caseTextId, media: a.media.slice() }, explanations: deal.explanations || []
  });
  if (kind === 'refusal') next.refusedAt = a.at;
  return done(addNotices(setDeal(world, next), [note(next, 'claim_filed', [deal.sellerId], a.at, { caseTextId: a.caseTextId })]), next);
}

// FR-DSP-007: пояснение продавца текстом, фото или видео, пока спор открыт. a: { dealId, sellerId, text?, media?, at }.
export function addExplanation(world, a) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.sellerId !== a.sellerId) return fail(world, 'not_seller');
  if (deal.state !== 'dispute') return fail(world, 'deal_state');
  const text = a.text === undefined || a.text === null ? '' : String(a.text);
  const media = a.media || [];
  if (!text.trim() && !media.length) return fail(world, 'empty');
  const item = { at: a.at, text: text.trim() ? text : null, media: media.slice() };
  const next = Object.assign({}, deal, { explanations: (deal.explanations || []).concat([item]) });
  return done(setDeal(world, next), next);
}

// FR-DSP-010…FR-DSP-018: решение сотрудника по спору (на экране ведущего — TXT-VED-32, TXT-VED-33). Подтверждён обман — «Отменена: явный
// обман», возврат цены и комиссии (FR-PAY-031), отметка о срыве продавцу (FR-BLK-004), лот «Закрыт» (FR-DEAL-014); техника у покупателя —
// срок забрать её 3 дня (FR-DSP-014, FR-NTF-069). Отклонена претензия после получения — «Исполнена» (FR-DSP-011); отклонён отказ принять —
// «Ожидает передачи» с новым сроком (FR-DSP-018). Обеим сторонам — решение (FR-NTF-052). a: { dealId, confirm, at }.
export function decideDispute(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.state !== 'dispute') return fail(world, 'deal_state');
  const decided = Object.assign({}, deal, { decision: { result: a.confirm ? 'fraud' : 'rejected', at: a.at } });
  let r;
  const extra = [];
  if (a.confirm) {
    r = cancelDeal(world, decided, { state: 'cancelled_fraud', cause: 'fraud', by: 'staff', at: a.at, fraudCaseTextId: deal.claim.caseTextId }, p);
    const until = fraudPickupUntil({ techAt: deal.techAt, decidedAt: a.at }, p);
    const next = Object.assign({}, r.deal, { fraudPickupUntil: until, fraudPickupDone: false });
    r = { world: setDeal(r.world, next), deal: next };
    if (until !== null) extra.push(note(next, 'fraud_pickup', [deal.sellerId], a.at, { until: until }));
  } else if (deal.claim.kind === 'claim') {
    r = completeDeal(world, decided, a.at);
  } else {
    const np = newPickupAfterDispute({ pickupUntil: deal.pickupUntil, refusedAt: deal.refusedAt, decidedAt: a.at }, p);
    const next = Object.assign({}, decided, { state: 'awaiting_handover', newPickupUntil: np, refusalUsed: true, refusalRejectedAt: a.at });
    r = { world: setDeal(world, next), deal: next };
  }
  // FR-NTF-052 (TXT-C02-N052-S-…, -B-…): что будет с деньгами — цена сделки (выплата продавцу), всё уплаченное (возврат покупателю,
  // FR-PAY-031) или новый срок забрать технику после отказа принять её (FR-DSP-018) — снимком в момент решения.
  extra.push(note(r.deal, 'dispute_decided', [deal.sellerId, deal.buyerId], a.at, {
    result: a.confirm ? 'fraud' : 'rejected', claimKind: deal.claim.kind, priceK: deal.priceK,
    refundK: a.confirm ? refundFraud(deal.priceK, snap(deal, p)).refundK : null, until: r.deal.newPickupUntil || null
  }));
  return done(addNotices(r.world, extra), r.deal);
}

// ---------------------------------------------------------------- разбор срыва

// FR-DEAL-022…FR-DEAL-025, FR-DEAL-035 (TXT-VED-34…38). result: buyer_guilty | seller_guilty | no_fault | extend | handed_over.
// Продление — только в разборе, начатом по истечении срока, и если срок ещё не продлевался (FR-DEAL-025, FR-DEAL-026): конец — 72 часа
// от решения. «Передача состоялась» — «Получена», окно претензии от решения (FR-HND-011). a: { dealId, result, at }.
const REVIEW_CANCEL = {
  buyer_guilty: { state: 'cancelled_buyer_fault', cause: 'buyer_guilty' },
  seller_guilty: { state: 'cancelled_seller_fault', cause: 'seller_guilty' },
  no_fault: { state: 'cancelled_no_fault', cause: 'no_fault' }
};

export function decideReview(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.state !== 'failure_review') return fail(world, 'deal_state');
  if (REVIEW_CANCEL[a.result]) {
    const c = REVIEW_CANCEL[a.result];
    const r = cancelDeal(world, deal, { state: c.state, cause: c.cause, by: 'staff', at: a.at }, p);
    return done(r.world, r.deal);
  }
  if (a.result === 'extend') {
    if (deal.reviewFrom !== 'expired') return fail(world, 'deal_state');
    if (deal.extended) return fail(world, 'extension_used');
    const next = Object.assign({}, deal, { state: 'awaiting_handover', pickupUntil: a.at + p.pickupExtensionMs, extended: true, newPickupUntil: null, reviewUntil: null });
    return done(setDeal(world, next), next);
  }
  if (a.result === 'handed_over') {
    const next = Object.assign({}, deal, { state: 'received', handedOverAt: a.at, claimUntil: claimWindowUntil(a.at, p), techAt: 'buyer', reviewUntil: null, receivedFrom: 'staff' });
    return done(setDeal(world, next), next);
  }
  return fail(world, 'deal_state');
}

// FR-HND-028, FR-HND-029: в «Разборе срыва» продавец прикладывает отметку передачи с фото и временем передачи — не раньше перехода в
// «Ожидает передачи» и не позже самой отметки; состояние не меняется. a: { dealId, sellerId, handedAt, media, at }.
export function attachEvidence(world, a) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.sellerId !== a.sellerId) return fail(world, 'not_seller');
  if (deal.state !== 'failure_review') return fail(world, 'deal_state');
  if (typeof a.handedAt !== 'number' || !isFinite(a.handedAt) || a.handedAt < deal.paidAt || a.handedAt > a.at) return fail(world, 'bad_time');
  if (!a.media || !a.media.length) return fail(world, 'no_photo');
  const next = Object.assign({}, deal, { evidence: (deal.evidence || []).concat([{ at: a.at, handedAt: a.handedAt, media: a.media.slice() }]) });
  return done(setDeal(world, next), next);
}

// ---------------------------------------------------------------- отказ от сделки

// FR-DEAL-010: продавец отказывается — только в «Ожидает оплаты» и «Ожидает передачи».
export function canSellerRefuse(deal) {
  return deal.state === 'awaiting_payment' || deal.state === 'awaiting_handover';
}

// FR-DEAL-011, FR-BLK-007, FR-BLK-027: сколько учитываемых отметок останется до порога после этой отметки; меньше нуля — порог уже
// пройден (автоматическая блокировка выключена).
export function strikesLeftAfter(user, p) {
  const counted = ((user && user.strikes) || []).filter(function (s) { return s.counted; }).length;
  return p.strikeThreshold - (counted + 1);
}

// FR-DEAL-010, FR-DEAL-014, FR-BLK-001, FR-PAY-030: «Отказаться от сделки» — «Отменена по вине продавца», причина «продавец
// отказался от сделки». a: { dealId, sellerId, at }.
export function sellerRefuse(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.sellerId !== a.sellerId) return fail(world, 'not_seller');
  if (!canSellerRefuse(deal)) return fail(world, 'deal_state');
  const r = cancelDeal(world, deal, { state: 'cancelled_seller_fault', cause: 'seller_refused', by: 'seller', at: a.at }, p);
  return done(r.world, r.deal);
}

// ---------------------------------------------------------------- покупатель: отказ от сделки, получение, отзыв претензии (шаг Б3; SCR-B07…B09)

// FR-DEAL-012 (AT-DEAL-029): покупатель отказывается от сделки только в «Ожидает передачи».
export function canBuyerRefuse(deal) {
  return deal.state === 'awaiting_handover';
}

// FR-DEAL-013, FR-PAY-032 (AT-DEAL-030, основная схема без доставки): до подтверждения отказа — сколько вернётся (цена сделки) и сколько не
// вернётся (комиссия по снимку торгов). Ответ: { refundK, keptK }.
export function buyerRefuseAmounts(deal, p) {
  const r = refundBuyerFault(deal.priceK, snap(deal, p));
  return { refundK: r.refundK, keptK: r.keptCommissionK };
}

// FR-DEAL-012, FR-BLK-002, FR-PAY-032 (SCR-B07-E26; AT-DEAL-028): «Отказаться от сделки» покупателем — «Отменена по вине покупателя», причина
// «покупатель отказался от сделки», к возврату цена сделки, отметка о срыве покупателю, лот — новые торги (или «Не продан» по FR-LOT-066,
// FR-LOT-067). a: { dealId, buyerId, at }.
export function buyerRefuse(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.buyerId !== a.buyerId) return fail(world, 'not_buyer');
  if (!canBuyerRefuse(deal)) return fail(world, 'deal_state');
  const r = cancelDeal(world, deal, { state: 'cancelled_buyer_fault', cause: 'buyer_refused', by: 'buyer', at: a.at }, p);
  return done(r.world, r.deal);
}

// FR-HND-012 (AT-HND-023): «Получил, претензий нет» — в «Получена» и в «Ожидает передачи» с выбранным способом (самовывоз или «продавец
// привезёт сам»).
export function canConfirmReceipt(deal) {
  return deal.state === 'received' || (deal.state === 'awaiting_handover' && !!deal.method);
}

// FR-HND-015 (AT-HND-029; SCR-B08-E22): что предлагает «Есть проблема» в нынешнем состоянии сделки, по порядку экрана:
//   'refuse' — отказаться принять технику: «Ожидает передачи», деньги поступили, способ выбран, отказа ещё не было (FR-HND-024, FR-HND-032);
//   'claim' — заявить о явном обмане: «Получена», окно претензии идёт (FR-DSP-001, FR-DSP-004);
//   'not_received' — «Техника мне не передана»: «Получена» по отметке продавца, окно идёт (FR-HND-016).
// «Заявить о повреждении при доставке» — вне первой версии: доставки нет (FR-HND-030).
export function problemOptions(deal, now) {
  if (deal.state === 'awaiting_handover') return deal.paid && deal.method && !deal.refusalUsed ? ['refuse'] : [];
  if (deal.state === 'received' && now < deal.claimUntil) return receivedByMark(deal) ? ['claim', 'not_received'] : ['claim'];
  return [];
}

// FR-DSP-012, FR-DSP-018, FR-HND-032 (SCR-B09-E21; AT-DSP-026…028, AT-HND-058 строка 2): покупатель отзывает претензию до решения. После
// получения — «Исполнена» (выплата — FR-PAY-022); при отказе принять технику — «Ожидает передачи» с новым сроком забрать технику (остаток
// срока вывоза на момент отказа, не меньше 24 часов от отзыва), второго отказа нет. Решение — «отозвана» (SCR-S13-E04). a: { dealId, buyerId, at }.
export function withdrawClaim(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.buyerId !== a.buyerId) return fail(world, 'not_buyer');
  if (deal.state !== 'dispute' || !deal.claim) return fail(world, 'deal_state');
  const decided = Object.assign({}, deal, { decision: { result: 'withdrawn', at: a.at } });
  if (deal.claim.kind === 'claim') {
    const r = completeDeal(world, decided, a.at);
    return done(r.world, r.deal);
  }
  const np = newPickupAfterDispute({ pickupUntil: deal.pickupUntil, refusedAt: deal.refusedAt, decidedAt: a.at }, p);
  const next = Object.assign({}, decided, { state: 'awaiting_handover', newPickupUntil: np, refusalUsed: true, refusalRejectedAt: a.at });
  return done(setDeal(world, next), next);
}

// FR-DSP-016, FR-DSP-034, FR-DSP-035, FR-BLK-035 (SCR-B09-E22; AT-DSP-040, AT-DSP-073, AT-BLK-078): «Продавец забрал технику» — только
// покупатель, только у «Отменена: явный обман» с техникой у покупателя, один раз; и заблокированный. Срок «продавец заберёт технику» и
// контакты уходят (fraudPickupDone). a: { dealId, buyerId, at }.
export function sellerTookBack(world, a) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (deal.buyerId !== a.buyerId) return fail(world, 'not_buyer');
  if (deal.state !== 'cancelled_fraud' || deal.techAt !== 'buyer' || deal.fraudPickupDone) return fail(world, 'deal_state');
  const next = Object.assign({}, deal, { fraudPickupDone: true, fraudPickupDoneAt: a.at });
  return done(setDeal(world, next), next);
}

// Контакты продавца на экране сделки покупателя (SCR-B07-E06; FR-HND-003, FR-HND-004, FR-HND-006, FR-HND-033, FR-DSP-015, FR-DSP-035):
//   'before' — способ получения ещё не выбран: телефона и адреса нет;
//   'open' — телефон продавца; address — точный адрес лота, только при самовывозе (при «продавец привезёт сам» адрес продавца не нужен);
//   'after' — сделка закончилась, контакты скрыты.
// Исключение — «Отменена: явный обман», техника у покупателя, отметки «Продавец забрал технику» нет: телефон продавца без адреса (AT-HND-061).
export function buyerContacts(deal) {
  if (deal.state === 'cancelled_fraud' && deal.techAt === 'buyer' && !deal.fraudPickupDone) return { kind: 'open', address: false };
  if (isFinal(deal.state)) return { kind: 'after', address: false };
  if (!deal.method) return { kind: 'before', address: false };
  return { kind: 'open', address: deal.method === 'pickup' };
}

// Сколько покупатель заплатил по сделке (SCR-B07-E02, «что оплачено»; FR-CAB-008): списание и оплата по ссылке, которые прошли.
export function paidTotalK(deal) {
  return (deal.payments || []).filter(function (x) { return (x.kind === 'charge' || x.kind === 'link') && x.status === 'ok'; })
    .reduce(function (s, x) { return s + x.amountK; }, 0);
}

// Состояние возврата покупателю (SCR-B07-E08; FR-PAY-030, FR-PAY-033, FR-PAY-037, FR-PAY-038): null — возврата нет; 'sent' — «Возврат
// отправлен»; 'full' — «Возвращено полностью» (вернулся весь платёж); 'partial' — «Возвращено частично» (вина покупателя: комиссия не
// возвращается); 'failed' — возврат не прошёл, им занимается сотрудник площадки.
export function refundState(deal) {
  const r = lastOf(deal, 'refund');
  if (!r) return null;
  if (r.status === 'pending') return 'sent';
  if (r.status === 'declined') return 'failed';
  return r.amountK >= paidTotalK(deal) ? 'full' : 'partial';
}

// Сделки покупателя для кабинета (SCR-B10-E02; FR-CAB-007): по ближайшему идущему сроку, сделки без сроков — после, в порядке создания.
export function buyerDeals(world, buyerId, p) {
  return (world.deals || []).filter(function (d) { return d.buyerId === buyerId; })
    .map(function (d, i) { const n = nearestDealDeadline(d, p); return { d: d, i: i, at: n ? n.at : null }; })
    .sort(function (a, b) {
      if (a.at === null && b.at !== null) return 1;
      if (b.at === null && a.at !== null) return -1;
      return (a.at || 0) - (b.at || 0) || a.i - b.i;
    })
    .map(function (x) { return x.d; });
}

// ---------------------------------------------------------------- продление и отметки

function party(deal, id) {
  return id === deal.sellerId || id === deal.buyerId;
}

// FR-HND-020, FR-HND-035, FR-DEAL-026, FR-DEAL-048: предложить продление — в «Ожидает передачи», пока срок не истёк, не продлевался и
// нет предложения без ответа. Другой стороне — до какого времени можно согласиться (FR-NTF-066). a: { dealId, by, at }.
export function proposeExtension(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (!party(deal, a.by)) return fail(world, 'not_party');
  if (deal.state !== 'awaiting_handover') return fail(world, 'deal_state');
  if (deal.extended || deal.proposal) return fail(world, 'extension_used');
  const end = currentPickupEnd(deal);
  if (a.at >= end) return fail(world, 'late');
  const next = Object.assign({}, deal, { proposal: { by: a.by, at: a.at } });
  return done(addNotices(setDeal(world, next), [note(next, 'extension_proposed', [other(deal, a.by)], a.at, { by: a.by, until: end, extendMs: snap(deal, p).pickupExtensionMs || p.pickupExtensionMs })]), next);
}

// FR-HND-021, FR-HND-022, FR-HND-034, FR-DEAL-047, FR-DEAL-048: ответ другой стороны. Согласие — конец срока вывоза на 72 часа позже
// текущего конца, при новом сроке — через 72 часа после конца нового срока, новый срок снят. Отказ — предложившему: продления не будет и
// прежний конец (FR-NTF-089). a: { dealId, by, accept, at }.
export function answerExtension(world, a, p) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (!party(deal, a.by)) return fail(world, 'not_party');
  if (deal.state !== 'awaiting_handover' || !deal.proposal || deal.proposal.by === a.by) return fail(world, 'deal_state');
  const end = currentPickupEnd(deal);
  if (a.at >= end) return fail(world, 'late');
  if (a.accept) {
    const next = Object.assign({}, deal, { pickupUntil: end + p.pickupExtensionMs, newPickupUntil: null, extended: true, proposal: null });
    return done(setDeal(world, next), next);
  }
  const next = Object.assign({}, deal, { proposal: null });
  return done(addNotices(setDeal(world, next), [note(next, 'extension_rejected', [deal.proposal.by], a.at, { until: end })]), next);
}

// FR-HND-018, FR-HND-019, FR-NTF-067: «Другая сторона не пришла» и «не отвечает» — в «Ожидает передачи»; с временем; другой стороне —
// уведомление. Вторая такая же отметка подряд не принимается — same_mark (решение оркестратора О-69; замечание SD-07): последняя своя
// отметка той же стороны — того же вида. «Подряд» — в пределах действующего срока: после нового срока забрать технику (FR-DSP-018:
// спор при отказе принять отклонён или претензия отозвана, refusalRejectedAt) счёт начинается заново — прежние отметки не в счёт
// (решение оркестратора О-90; замечание BB-06; screens.yaml, SCR-S12-E24, SCR-B07-E07; FR-DEAL-044 учитывает отметку только в новый
// срок). Продление срока вывоза — тот же срок: счёт не сбрасывается. a: { dealId, by, kind: 'no_show' | 'no_answer', at }.
export function lastOwnMark(deal, by) {
  const from = deal.refusalRejectedAt || 0;
  const mine = (deal.marks || []).filter(function (m) { return m.by === by && m.at >= from; });
  return mine.length ? mine[mine.length - 1] : null;
}

export function markOther(world, a) {
  const deal = findDeal(world, a.dealId);
  if (!deal) return fail(world, 'no_deal');
  if (!party(deal, a.by)) return fail(world, 'not_party');
  if (deal.state !== 'awaiting_handover') return fail(world, 'deal_state');
  if (a.kind !== 'no_show' && a.kind !== 'no_answer') return fail(world, 'deal_state');
  const last = lastOwnMark(deal, a.by);
  if (last && last.kind === a.kind) return fail(world, 'same_mark');
  const next = Object.assign({}, deal, { marks: (deal.marks || []).concat([{ by: a.by, kind: a.kind, at: a.at }]) });
  return done(addNotices(setDeal(world, next), [note(next, 'other_marked', [other(deal, a.by)], a.at, { by: a.by, markKind: a.kind })]), next);
}

// ---------------------------------------------------------------- действия по времени (scheduler.registerDueHandler)

function event(deal, w, at) {
  const lot = lotById(w, deal.lotId);
  return { at: at, kind: 'deal_due', dealId: deal.id, lotId: deal.lotId, state: lot ? lot.state : null };
}

function item(at, deal, fn) {
  return {
    at: at,
    apply: function (w, p) {
      const cur = findDeal(w, deal.id);
      const r = fn(w, cur, p);
      return { world: r.world, events: r.silent ? [] : [event(r.deal || cur, r.world, at)] };
    }
  };
}

// Напоминания за сутки и за час (D-073): по ключу «вид@конец@за сколько» — один раз на каждый конец срока.
//   pickup_reminder — продавцу и покупателю до конца срока вывоза или нового срока, пока передачи не было (FR-NTF-048);
//   claim_reminder — покупателю за час до конца окна претензии (FR-NTF-080; «за сутки» совпадает с отметкой передачи, FR-NTF-049);
//   fraud_pickup_reminder — продавцу до срока забрать технику после подтверждённого обмана (FR-NTF-080);
//   pay_reminder — покупателю за час до конца окна оплаты (FR-NTF-046).
//   from — момент, когда срок назначен (у нового срока после спора — refusalRejectedAt): напоминание, чей момент не позже него, не
//   отправляется — о сроке уже сказало уведомление о решении (FR-NTF-048, заметка; AT-NTF-140, строка 3; prototype.md, 9.21; замечание LD-02).
//   extra у pickup_reminder — способ получения снимком (покупателю при «продавец привезёт сам» — TXT-C02-N048-B-SELLER; замечание LA-03).
const REMINDERS = [
  { kind: 'pickup_reminder', before: [24 * H, H], end: function (d) { return d.state === 'awaiting_payment' || d.state === 'awaiting_handover' ? currentPickupEnd(d) : null; },
    from: function (d) { return set(d.newPickupUntil) && set(d.refusalRejectedAt) ? d.refusalRejectedAt : null; },
    to: function (d) { return [d.sellerId, d.buyerId]; }, extra: function (d) { return { method: d.method || null }; } },
  { kind: 'claim_reminder', before: [H], end: function (d) { return d.state === 'received' ? d.claimUntil : null; }, to: function (d) { return [d.buyerId]; } },
  { kind: 'fraud_pickup_reminder', before: [24 * H, H], end: function (d) { return d.state === 'cancelled_fraud' && !d.fraudPickupDone ? d.fraudPickupUntil : null; },
    to: function (d) { return [d.sellerId]; } },
  { kind: 'pay_reminder', before: [H], end: function (d) { return d.state === 'awaiting_payment' && !d.paid ? d.payLinkUntil : null; },
    to: function (d) { return [d.buyerId]; }, extra: function (d, p) { return { totalK: totalToPay(d.priceK, snap(d, p)) }; } }
];

function set(v) {
  return v !== undefined && v !== null;
}

export function collectDue(world, now, p) {
  const out = [];
  (world.deals || []).forEach(function (d) {
    (d.payments || []).forEach(function (x) {
      if (x.status === 'pending' && set(x.autoAt) && x.autoAt <= now) {
        out.push(item(x.autoAt, d, function (w) { return resolvePayment(w, { paymentId: x.id, outcome: 'ok', at: x.autoAt }, p); }));
      }
    });
    // FR-DEAL-007: окно оплаты истекло без оплаты — «Отменена: не оплачена», причина «окно оплаты истекло».
    if (d.state === 'awaiting_payment' && !d.paid && set(d.payLinkUntil) && now >= d.payLinkUntil) {
      out.push(item(d.payLinkUntil, d, function (w, cur, pp) { return cancelDeal(w, cur, { state: 'cancelled_unpaid', cause: 'pay_expired', by: 'system', at: d.payLinkUntil }, pp); }));
    }
    if (d.state === 'awaiting_handover' && !set(d.newPickupUntil) && now >= d.pickupUntil) {
      out.push(item(d.pickupUntil, d, function (w, cur, pp) { return startReview(w, cur, d.pickupUntil, 'expired', pp); }));
    }
    // FR-DEAL-043, FR-DEAL-044: новый срок забрать технику истёк без передачи.
    if (d.state === 'awaiting_handover' && set(d.newPickupUntil) && now >= d.newPickupUntil) {
      out.push(item(d.newPickupUntil, d, function (w, cur, pp) {
        const marked = (cur.marks || []).some(function (m) { return m.by === cur.buyerId && m.at >= (cur.refusalRejectedAt || 0); });
        return marked ? startReview(w, cur, d.newPickupUntil, 'expired', pp)
          : cancelDeal(w, cur, { state: 'cancelled_buyer_fault', cause: 'new_term', by: 'system', at: d.newPickupUntil }, pp);
      }));
    }
    // FR-DEAL-027: окно претензии истекло — «Исполнена».
    if (d.state === 'received' && now >= d.claimUntil) {
      out.push(item(d.claimUntil, d, function (w, cur) { return completeDeal(w, cur, d.claimUntil); }));
    }
    // FR-DSP-013: срок спора прошёл — спор открыт, на экране — что срок прошёл.
    if (d.state === 'dispute' && !d.disputeOverdue && set(d.disputeUntil) && now >= d.disputeUntil) {
      out.push(item(d.disputeUntil, d, function (w, cur) { const next = Object.assign({}, cur, { disputeOverdue: true }); return { world: setDeal(w, next), deal: next }; }));
    }
    REMINDERS.forEach(function (r) {
      const end = r.end(d);
      if (!set(end)) return;
      const from = r.from ? r.from(d) : null;
      r.before.forEach(function (ms) {
        const at = end - ms;
        const key = r.kind + '@' + end + '@' + ms;
        if (at > now || (d.reminders || []).indexOf(key) >= 0) return;
        if (set(from) && at <= from) return;
        out.push(item(at, d, function (w, cur, pp) {
          const next = Object.assign({}, cur, { reminders: (cur.reminders || []).concat([key]) });
          const n = note(next, r.kind, r.to(next), at, Object.assign({ until: end }, r.extra ? r.extra(next, pp) : {}));
          return { world: addNotices(setDeal(w, next), [n]), deal: next, silent: true };
        }));
      });
    });
  });
  return out;
}
