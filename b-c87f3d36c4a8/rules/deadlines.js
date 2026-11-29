// Сроки сделки и задач (prototype.md, раздел 9.17). Чистые функции; моменты — миллисекунды по часам
// площадки. Граница срока — по глоссарию: в момент срока он уже наступил (AT-LOT-056, AT-AUC-011).

import { DAY_MS, MIN_MS, mskDayStart, mskParts } from './msk.js';
import { PARAMS } from '../data/params.js';

export function isReached(deadline, now) {
  return now >= deadline;
}

// FR-DEAL-004: срок вывоза — от момента, когда сделка стала обязательной.
export function pickupUntil(bindingAt, p) {
  return bindingAt + p.pickupMs;
}

// FR-PAY-008: окно оплаты по ссылке — от отказа в списании.
export function payLinkUntil(declinedAt, p) {
  return declinedAt + p.payLinkWindowMs;
}

// FR-HND-011: окно претензии — от отметки передачи.
export function claimWindowUntil(handoverAt, p) {
  return handoverAt + p.claimWindowMs;
}

// FR-LOT-033: срок решения продавца — от окончания торгов.
export function sellerDecisionUntil(endAt, p) {
  return endAt + p.sellerDecisionMs;
}

// FR-DSP-014: срок забрать технику при подтверждённом обмане — только если техника у покупателя.
export function fraudPickupUntil(c, p) {
  if (c.techAt !== 'buyer') return null;
  return c.decidedAt + p.fraudPickupMs;
}

// FR-DSP-018: новый срок забрать технику — остаток срока вывоза на момент отказа принять,
// но не меньше 24 часов от решения.
export function newPickupAfterDispute(c, p) {
  const remaining = Math.max(c.pickupUntil - c.refusedAt, 0);
  return c.decidedAt + Math.max(remaining, p.pickupAfterDisputeMinMs);
}

function isWorkingDay(dayStart, p) {
  return p.staffWindow.days.indexOf(mskParts(dayStart).dow) >= 0;
}

// FR-ADM-005, FR-ADM-006, FR-ADM-066: N рабочих дней — от дня, следующего за днём начала;
// срок — в то же время суток в N-й рабочий день. Рабочий день — день окна сотрудника.
export function disputeUntil(filedAt, p) {
  const start = mskDayStart(filedAt);
  const timeOfDay = filedAt - start;
  let day = start;
  let counted = 0;
  let guard = 0;
  while (counted < p.disputeWorkingDays && guard < 400) {
    day += DAY_MS;
    guard += 1;
    if (isWorkingDay(day, p)) counted += 1;
  }
  return day + timeOfDay;
}

// FR-ADM-007, FR-ADM-020: срок обычной задачи — конец первого окна сотрудника, которое начинается
// после создания задачи.
export function staffTaskUntil(createdAt, p) {
  let day = mskDayStart(createdAt);
  for (let i = 0; i < 400; i += 1) {
    if (isWorkingDay(day, p)) {
      const windowStart = day + p.staffWindow.startMin * MIN_MS;
      if (windowStart > createdAt) return day + p.staffWindow.endMin * MIN_MS;
    }
    day += DAY_MS;
  }
  return null;
}

// FR-HND-020: предложить продление можно, пока срок вывоза не истёк и ещё не продлевался.
// Сделка здесь — { pickupUntil, extended, proposal: { by, at } | null }.
export function proposeExtension(deal, r) {
  if (deal.extended) return { ok: false, reason: 'already_extended', deal: deal };
  if (r.at >= deal.pickupUntil) return { ok: false, reason: 'expired', deal: deal };
  if (deal.proposal) return { ok: false, reason: 'already_proposed', deal: deal };
  return { ok: true, deal: Object.assign({}, deal, { proposal: { by: r.by, at: r.at } }) };
}

// FR-HND-021: согласие другой стороны переносит конец на 72 часа позже текущего конца; один раз.
// Длина продления — параметр (FR-HND-021); без параметров — стартовые.
export function acceptExtension(deal, r, p) {
  const length = (p || PARAMS).pickupExtensionMs;
  if (!deal.proposal) return { ok: false, reason: 'no_proposal', deal: deal };
  if (deal.proposal.by === r.by) return { ok: false, reason: 'own_proposal', deal: deal };
  if (r.at >= deal.pickupUntil) return { ok: false, reason: 'expired', deal: deal };
  return { ok: true, deal: Object.assign({}, deal, { pickupUntil: deal.pickupUntil + length, extended: true, proposal: null }) };
}

// Сроки, которые идут по сделке сейчас (FR-CAB-003, FR-CAB-007, FR-CAB-009; design-system.md, CMP-13), — по состоянию
// сделки, а не по часам: срок, который уже наступил, остаётся, пока состояние не сменилось (NFR-UX-013, правило 4).
// Названия — TXT-DL-NAME-… (ui/text.js, deadlineName). Окна оплаты доставки в первой версии нет (FR-HND-030).
//   pay        окно оплаты по ссылке: «Ожидает оплаты», списание отклонено (deal.payLinkUntil; FR-PAY-008)
//   pickup     срок вывоза: «Ожидает оплаты» и «Ожидает передачи» (deal.pickupUntil; FR-DEAL-004)
//   new_pickup новый срок забрать технику — вместо срока вывоза, если задан (deal.newPickupUntil; FR-DSP-018)
//   claim      окно претензии: «Получена» (deal.claimUntil или отметка передачи + окно; FR-HND-011)
//   dispute    решение по спору: «Спор» (deal.disputeUntil; FR-ADM-005, FR-ADM-019)
//   review     решение по разбору срыва: «Разбор срыва» (deal.reviewUntil; FR-ADM-007, FR-ADM-019)
//   fraud_pickup срок, в который продавец должен забрать технику после подтверждённого обмана: «Отменена: явный обман», техника
//              у покупателя (deal.fraudPickupUntil — fraudPickupUntil ниже, 3 дня с решения; FR-CAB-009, FR-DSP-014, D-059).
//              Пропадает, когда покупатель отметил «Продавец забрал технику» или сотрудник закрыл задачу (deal.fraudPickupDone);
//              без отметки после срока остаётся — «срок наступил» (NFR-UX-013, правило 4; AT-CAB-064, AT-CAB-065).
//              Названия у этого срока тексты ещё не выбрали (ui/text.js, hasDeadlineName).
export const DEAL_DEADLINE_KINDS = Object.freeze(['pay', 'pickup', 'new_pickup', 'claim', 'dispute', 'review', 'fraud_pickup']);

function set(v) {
  return v !== undefined && v !== null;
}

export function dealDeadlines(deal, p) {
  const out = [];
  const s = deal.state;
  if (s === 'awaiting_payment' && set(deal.payLinkUntil)) out.push({ kind: 'pay', at: deal.payLinkUntil });
  if (s === 'awaiting_payment' || s === 'awaiting_handover') {
    if (set(deal.newPickupUntil)) out.push({ kind: 'new_pickup', at: deal.newPickupUntil });
    else if (set(deal.pickupUntil)) out.push({ kind: 'pickup', at: deal.pickupUntil });
  }
  if (s === 'received') {
    const until = set(deal.claimUntil) ? deal.claimUntil : (set(deal.handedOverAt) ? claimWindowUntil(deal.handedOverAt, p || PARAMS) : null);
    if (until !== null) out.push({ kind: 'claim', at: until });
  }
  if (s === 'dispute' && set(deal.disputeUntil)) out.push({ kind: 'dispute', at: deal.disputeUntil });
  if (s === 'failure_review' && set(deal.reviewUntil)) out.push({ kind: 'review', at: deal.reviewUntil });
  if (s === 'cancelled_fraud' && set(deal.fraudPickupUntil) && !deal.fraudPickupDone) out.push({ kind: 'fraud_pickup', at: deal.fraudPickupUntil });
  return out.sort(function (a, b) { return a.at - b.at; });
}

// Ближайший из идущих сроков — для строки списка сделок (FR-CAB-003; TXT-S01-E04, TXT-B10-E02-ROW); нет — null.
export function nearestDealDeadline(deal, p) {
  const all = dealDeadlines(deal, p);
  return all.length ? all[0] : null;
}
