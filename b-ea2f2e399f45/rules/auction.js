// Торги: первая ставка, шаг, целые рубли, потолок, продление, поздняя ставка, «купить сейчас»,
// итог торгов, решение продавца, цены продавца, отметки «только на утилизацию», жалоба на лот.
// prototype.md, разделы 9.3–9.13. Чистые функции: принимают лот и возвращают новый лот, старый
// не меняют. Деньги — в копейках; время — моменты в миллисекундах по часам площадки (time.js).
//
// Лот: { id, state, minPriceK, buyNowK, startedAt, endsAt, bids: [{ bidderId, amountK, at }],
//        utilMarks: [bidderId], hidden, remainingAtHideMs, snapshot, decisionUntil, auctionResult }
// snapshot — параметры на начало торгов (money.snapshotForAuction, FR-ADM-023).

import { priceCeiling, snapshotForAuction } from './money.js';

// Коды состояний лота в порядке глоссария; слова для экрана — TXT-S08-E01-1…9 (ui/text.js, lotStateWord).
export const LOT_STATES = ['draft', 'on_auction', 'awaiting_seller', 'in_deal', 'unsold', 'sold', 'withdrawn_seller', 'withdrawn_staff', 'closed'];

function copy(lot, patch) {
  const out = Object.assign({}, lot, patch || {});
  out.bids = (patch && patch.bids) || lot.bids.slice();
  out.utilMarks = (patch && patch.utilMarks) || lot.utilMarks.slice();
  return out;
}

// FR-AUC-005: шаг ставки определяется текущей ценой.
export function bidStep(currentK, p) {
  let step = p.bidSteps[0].stepK;
  p.bidSteps.forEach(function (s) { if (currentK >= s.fromK) step = s.stepK; });
  return step;
}

export function currentPrice(lot) {
  return lot.bids.length ? lot.bids[lot.bids.length - 1].amountK : null;
}

export function leaderId(lot) {
  return lot.bids.length ? lot.bids[lot.bids.length - 1].bidderId : null;
}

// FR-AUC-003, FR-AUC-005, FR-AUC-029: наименьшая допустимая ставка.
export function minAllowedBid(lot) {
  const cur = currentPrice(lot);
  if (cur === null) return lot.snapshot.startPriceK;
  return Math.min(cur + bidStep(cur, lot.snapshot), priceCeiling(lot.snapshot));
}

// FR-AUC-006: разбор введённой суммы. Пробелы между разрядами и знак «₽» допускаются; копейки
// разбираются, чтобы правило отклонило их, а не округлило.
export function parseRubles(input) {
  const s = String(input === undefined || input === null ? '' : input).replace(/[\s   ]/g, '').replace(/₽$/, '');
  const m = s.match(/^(\d{1,9})(?:[.,](\d{1,2}))?$/);
  if (!m) return { ok: false };
  const frac = m[2] ? (m[2].length === 1 ? m[2] + '0' : m[2]) : '00';
  return { ok: true, kop: parseInt(m[1], 10) * 100 + parseInt(frac, 10) };
}

function auctionOpen(lot, at) {
  if (lot.state !== 'on_auction') return 'ended';
  if (lot.hidden) return 'hidden';
  if (at >= lot.endsAt) return 'ended';           // FR-AUC-020: в момент окончания и позже
  return null;
}

// FR-AUC-013: продавец этого лота не ставит, не покупает сейчас и не отмечает «только на утилизацию».
function ownLot(lot, actorId) {
  return lot.sellerId !== undefined && lot.sellerId !== null && actorId === lot.sellerId;
}

// FR-AUC-003, FR-AUC-005, FR-AUC-006, FR-AUC-013, FR-AUC-020, FR-AUC-028.
export function validateBid(lot, bid) {
  if (ownLot(lot, bid.bidderId)) return { ok: false, reason: 'own_lot' };
  const closed = auctionOpen(lot, bid.at);
  if (closed) return { ok: false, reason: closed };
  if (bid.amountK % 100 !== 0) return { ok: false, reason: 'not_whole_rubles' };
  const ceiling = priceCeiling(lot.snapshot);
  if (bid.amountK > ceiling) return { ok: false, reason: 'above_ceiling', showK: ceiling };
  const min = minAllowedBid(lot);
  if (bid.amountK < min) return { ok: false, reason: lot.bids.length ? 'below_min' : 'below_start', showK: min };
  return { ok: true };
}

// FR-AUC-002: принятая ставка, когда до окончания меньше окна, переносит окончание на длину после неё.
export function extendedEnd(endsAt, bidAt, snapshot) {
  return endsAt - bidAt < snapshot.extensionWindowMs ? bidAt + snapshot.extensionLengthMs : endsAt;
}

// Ставка: проверка, запись, снятие отметки автора (FR-AUC-033), продление, итог «достигнут потолок»
// (FR-AUC-030). Действия обрабатываются по одному в порядке получения (FR-AUC-019).
export function placeBid(lot, bid) {
  const v = validateBid(lot, bid);
  if (!v.ok) return { ok: false, reason: v.reason, showK: v.showK, lot: lot };
  const bids = lot.bids.concat([{ bidderId: bid.bidderId, amountK: bid.amountK, at: bid.at }]);
  const utilMarks = lot.utilMarks.filter(function (b) { return b !== bid.bidderId; });
  const end = extendedEnd(lot.endsAt, bid.at, lot.snapshot);
  // extended — торги продлены ставкой (FR-AUC-002): так страница лота показывает «Торги продлены. Новое окончание — …»
  // (TXT-DL-07). Новое окончание после проверки жалобы — не продление (rules/live.js снимает признак).
  const next = copy(lot, { bids: bids, utilMarks: utilMarks, endsAt: end, extended: end !== lot.endsAt ? true : !!lot.extended });
  if (bid.amountK === priceCeiling(lot.snapshot)) {
    next.state = 'in_deal';
    next.auctionResult = 'ceiling';
    next.endsAt = bid.at;
    const outcome = { kind: 'ceiling', buyerId: bid.bidderId, priceK: bid.amountK, at: bid.at };
    next.outcome = outcome;
    return { ok: true, lot: next, outcome: outcome };
  }
  return { ok: true, lot: next };
}

// FR-AUC-022, FR-AUC-023: кнопка есть, пока цена задана, а текущей цены нет или она ниже.
export function buyNowAvailable(lot) {
  if (lot.state !== 'on_auction' || lot.hidden || lot.buyNowK === null || lot.buyNowK === undefined) return false;
  const cur = currentPrice(lot);
  return cur === null || cur < lot.buyNowK;
}

// FR-AUC-024, FR-AUC-025, FR-AUC-020, FR-AUC-013: «купить сейчас» — итог «выкуп» или отказ с причиной.
export function buyNow(lot, req) {
  if (ownLot(lot, req.buyerId)) return { ok: false, reason: 'own_lot', lot: lot };
  const closed = auctionOpen(lot, req.at);
  if (closed) return { ok: false, reason: closed, lot: lot };
  if (lot.buyNowK === null || lot.buyNowK === undefined) return { ok: false, reason: 'no_buy_now', lot: lot };
  const cur = currentPrice(lot);
  if (cur !== null && cur >= lot.buyNowK) return { ok: false, reason: 'price_reached', showK: cur, lot: lot };
  const outcome = { kind: 'buyout', buyerId: req.buyerId, priceK: lot.buyNowK, at: req.at };
  const next = copy(lot, { state: 'in_deal', auctionResult: 'buyout', endsAt: req.at, outcome: outcome });
  return { ok: true, lot: next, outcome: outcome };
}

// Наступило ли окончание торгов. Пока лот скрыт по жалобе, торги не заканчиваются (FR-LOT-050).
export function isAuctionDue(lot, now) {
  return lot.state === 'on_auction' && !lot.hidden && now >= lot.endsAt;
}

// FR-AUC-026, FR-LOT-031, FR-LOT-033: итог торгов по времени.
export function endAuction(lot) {
  const best = lot.bids.length ? lot.bids[lot.bids.length - 1] : null;
  if (!best) {
    const outcome = { kind: 'no_bids', at: lot.endsAt };
    return { lot: copy(lot, { state: 'unsold', auctionResult: 'no_bids', outcome: outcome }), outcome: outcome };
  }
  if (lot.minPriceK !== null && lot.minPriceK !== undefined && best.amountK >= lot.minPriceK) {
    const outcome = { kind: 'binding', buyerId: best.bidderId, priceK: best.amountK, at: lot.endsAt };
    return { lot: copy(lot, { state: 'in_deal', auctionResult: 'binding', outcome: outcome }), outcome: outcome };
  }
  const until = lot.endsAt + lot.snapshot.sellerDecisionMs;
  const outcome = { kind: 'seller_decision', buyerId: best.bidderId, priceK: best.amountK, at: lot.endsAt, decisionUntil: until };
  return { lot: copy(lot, { state: 'awaiting_seller', auctionResult: 'seller_decision', decisionUntil: until, outcome: outcome }), outcome: outcome };
}

// FR-LOT-036: срок решения продавца наступил.
export function isDecisionDue(lot, now) {
  return lot.state === 'awaiting_seller' && now >= lot.decisionUntil;
}

export function expireDecision(lot) {
  const outcome = { kind: 'decision_expired', at: lot.decisionUntil };
  return { lot: copy(lot, { state: 'unsold', outcome: outcome }), outcome: outcome };
}

// FR-LOT-034, FR-LOT-036: решение продавца по лучшей ставке ниже минимальной цены.
export function sellerDecide(lot, d) {
  if (lot.state !== 'awaiting_seller') return { ok: false, reason: 'not_awaiting', lot: lot };
  if (d.at >= lot.decisionUntil) return { ok: false, reason: 'late', lot: expireDecision(lot).lot };
  if (!d.accept) {
    const outcome = { kind: 'seller_rejected', at: d.at };
    return { ok: true, lot: copy(lot, { state: 'unsold', outcome: outcome }), outcome: outcome };
  }
  const best = lot.bids[lot.bids.length - 1];
  const outcome = { kind: 'seller_consent', buyerId: best.bidderId, priceK: best.amountK, at: d.at };
  return { ok: true, lot: copy(lot, { state: 'in_deal', outcome: outcome }), outcome: outcome };
}

// FR-AUC-001, FR-AUC-004, FR-ADM-023: новые торги — со снимком параметров и без прежних ставок и отметок. Следы прошлых торгов —
// «проверка жалобы закончена» (resumedAt, SCR-S08-E07) и «решение перенесено на другую ставку» (decisionMovedAt, SCR-S09) — снимаются
// при любых новых торгах: и при «Выставить снова», и после отмены сделки по вине покупателя (замечание SC-07).
export function startAuction(base, at, p) {
  const snapshot = snapshotForAuction(p);
  return Object.assign({}, base, {
    state: 'on_auction', startedAt: at, endsAt: at + p.auctionDurationMs, bids: [], utilMarks: [], hidden: false,
    remainingAtHideMs: null, snapshot: snapshot, decisionUntil: null, auctionResult: null, outcome: null, extended: false,
    resumedAt: null, decisionMovedAt: null
  });
}

function priceErrors(field, v, p) {
  if (v === null || v === undefined) return [];
  if (v % 100 !== 0) return [{ field: field, reason: 'not_whole_rubles' }];
  if (v < p.startPriceK) return [{ field: field, reason: 'below_start', showK: p.startPriceK }];
  const ceiling = priceCeiling(p);
  if (v > ceiling) return [{ field: field, reason: 'above_ceiling', showK: ceiling }];
  return [];
}

// FR-LOT-009…FR-LOT-011: цены продавца при подготовке лота.
export function validateSellerPrices(v, p) {
  let errors = priceErrors('min', v.minPriceK, p).concat(priceErrors('buyNow', v.buyNowK, p));
  if (!errors.length && v.minPriceK !== null && v.minPriceK !== undefined && v.buyNowK !== null && v.buyNowK !== undefined && v.buyNowK < v.minPriceK) {
    errors = [{ field: 'buyNow', reason: 'buy_now_below_min' }];
  }
  return { ok: errors.length === 0, errors: errors };
}

// FR-LOT-027, FR-LOT-028, FR-LOT-010: на торгах минимальную цену можно только снизить или убрать.
export function changeMinPrice(lot, newK) {
  if (lot.state !== 'on_auction') return { ok: false, reason: 'not_on_auction', lot: lot };
  if (newK === null) return { ok: true, lot: copy(lot, { minPriceK: null }) };
  if (lot.minPriceK === null || lot.minPriceK === undefined) return { ok: false, reason: 'cannot_set', lot: lot };
  if (newK > lot.minPriceK) return { ok: false, reason: 'cannot_raise', lot: lot };
  const e = priceErrors('min', newK, lot.snapshot);
  if (e.length) return { ok: false, reason: e[0].reason, showK: e[0].showK, lot: lot };
  return { ok: true, lot: copy(lot, { minPriceK: newK }) };
}

// FR-LOT-029, FR-LOT-030, FR-LOT-009: «купить сейчас» меняется только без ставок.
export function changeBuyNow(lot, newK) {
  if (lot.state !== 'on_auction') return { ok: false, reason: 'not_on_auction', lot: lot };
  if (lot.bids.length) return { ok: false, reason: 'has_bids', lot: lot };
  if (newK === null) return { ok: true, lot: copy(lot, { buyNowK: null }) };
  const e = priceErrors('buyNow', newK, lot.snapshot);
  if (e.length) return { ok: false, reason: e[0].reason, showK: e[0].showK, lot: lot };
  if (lot.minPriceK !== null && lot.minPriceK !== undefined && newK < lot.minPriceK) return { ok: false, reason: 'buy_now_below_min', lot: lot };
  return { ok: true, lot: copy(lot, { buyNowK: newK }) };
}

// FR-LOT-024: снять лот можно, пока в идущих торгах нет ставок.
export function canWithdraw(lot) {
  return lot.state === 'on_auction' && lot.bids.length === 0;
}

export function withdraw(lot, at) {
  if (!canWithdraw(lot)) return { ok: false, reason: lot.bids.length ? 'has_bids' : 'not_on_auction', lot: lot };
  return { ok: true, lot: copy(lot, { state: 'withdrawn_seller', withdrawnAt: at }) };
}

// FR-AUC-031, FR-AUC-032: отметка «только на утилизацию» — одна от покупателя, не при своей ставке.
// Торги она не продлевает (AT-AUC-010). Продавец этого лота отметить не может (FR-AUC-013, AT-AUC-054).
// Отказ по закрытым торгам — с их причиной: «закончились» или «скрыт по жалобе» (FR-LOT-049, FR-LOT-050).
export function markUtil(lot, buyerId, at) {
  if (ownLot(lot, buyerId)) return { ok: false, reason: 'own_lot', lot: lot };
  const closed = auctionOpen(lot, at);
  if (closed) return { ok: false, reason: closed, lot: lot };
  if (lot.bids.some(function (b) { return b.bidderId === buyerId; })) return { ok: false, reason: 'has_bid', lot: lot };
  if (lot.utilMarks.indexOf(buyerId) >= 0) return { ok: true, lot: lot };
  return { ok: true, lot: copy(lot, { utilMarks: lot.utilMarks.concat([buyerId]) }) };
}

// FR-AUC-034: снять отметку можно, пока торги идут.
export function unmarkUtil(lot, buyerId, at) {
  const closed = auctionOpen(lot, at);
  if (closed) return { ok: false, reason: closed, lot: lot };
  return { ok: true, lot: copy(lot, { utilMarks: lot.utilMarks.filter(function (b) { return b !== buyerId; }) }) };
}

// FR-AUC-035, FR-LOT-032: число отметок видит только продавец и только по торгам «без ставок».
export function utilCountFor(lot, viewer) {
  if (viewer !== 'seller' || lot.auctionResult !== 'no_bids') return null;
  return lot.utilMarks.length;
}

// FR-LOT-050: скрытие по жалобе останавливает время до окончания.
export function hideByComplaint(lot, at) {
  return copy(lot, { hidden: true, hiddenAt: at, remainingAtHideMs: Math.max(lot.endsAt - at, 0) });
}

// FR-LOT-051: после проверки любым итогом, кроме «лот снят», окончание — через остаток на момент
// скрытия, но не меньше наименьшего времени (1 час).
export function resumeAfterComplaint(r, p) {
  if (r.outcome === 'lot_removed') return null;
  return r.decidedAt + Math.max(r.remainingMs, p.minAuctionAfterComplaintMs);
}

// FR-AUC-038: метка «Участник N» — по порядку первой ставки в этих торгах, одна у всех ставок участника.
export function participantLabels(lot) {
  const out = {};
  let n = 0;
  lot.bids.forEach(function (b) {
    if (!(b.bidderId in out)) { n += 1; out[b.bidderId] = n; }
  });
  return out;
}
