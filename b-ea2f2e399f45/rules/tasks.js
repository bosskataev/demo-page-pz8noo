// «Требуют действия» (FR-CAB-011; screens.yaml, SCR-C04-E01…E03; AT-CAB-027…AT-CAB-030, AT-CAB-048).
// Чистая функция: дела пользователя по состоянию учебного мира, с концом срока каждого.
//
// Дело                         кто        когда есть                                         конец срока
// decide            решение по ставке      продавец   его лот «Ожидает решения продавца»                  срок решения (lot.decisionUntil)
// pay_link          оплата по ссылке       покупатель сделка «Ожидает оплаты», списание отклонено             конец окна оплаты (deal.payLinkUntil)
// payout_card       ввод карты для выплаты продавец   сделка не отменена, выплата не отправлена, карты нет   без срока (FR-NTF-042)
// choose_method     выбор способа          покупатель «Ожидает передачи», способ не выбран                  срок вывоза или новый срок забрать технику
// mark_handover     отметка передачи       продавец   «Ожидает передачи», способ выбран                     то же
// confirm_receipt   подтверждение          покупатель «Получена»                                          конец окна претензии
// answer_extension  ответ на продление     другая сторона предложения продления                           срок вывоза или новый срок
//
// Поля сделки, которые здесь читаются (их ставят экраны сделки и экран ведущего): state, sellerId, buyerId, lotId,
// pickupUntil, newPickupUntil (новый срок забрать технику, FR-DSP-018), payLinkUntil (окно оплаты после отказа в
// списании, FR-PAY-008), method ('pickup' | 'seller_delivers' | null), handedOverAt и claimUntil (отметка передачи и
// конец окна претензии, FR-HND-011), proposal ({ by, at } | null), payout ('sent' | 'paid' — выплата отправлена).
// У пользователя — payoutCard (карта для выплаты или null).
// Порядок — по ближайшему сроку, дело без срока последним (SCR-C04-E03, выбор автора экранов).

import { claimWindowUntil } from './deadlines.js';

export const TASK_KINDS = Object.freeze(['decide', 'pay_link', 'payout_card', 'choose_method', 'mark_handover', 'confirm_receipt', 'answer_extension']);

function cancelled(deal) {
  return /^cancelled_/.test(deal.state);
}

function pickupEnd(deal) {
  return deal.newPickupUntil !== undefined && deal.newPickupUntil !== null ? deal.newPickupUntil : deal.pickupUntil;
}

export function tasksFor(world, userId, p) {
  if (!userId) return [];
  const me = world.users.filter(function (u) { return u.id === userId; })[0] || {};
  const out = [];
  function add(kind, role, lotId, dealId, until) {
    out.push({ kind: kind, role: role, lotId: lotId, dealId: dealId, until: until === undefined ? null : until });
  }
  world.lots.forEach(function (lot) {
    if (lot.state === 'awaiting_seller' && lot.sellerId === userId) add('decide', 'seller', lot.id, null, lot.decisionUntil);
  });
  (world.deals || []).forEach(function (d) {
    const seller = d.sellerId === userId;
    const buyer = d.buyerId === userId;
    if (!seller && !buyer) return;
    if (buyer && d.state === 'awaiting_payment' && d.payLinkUntil !== undefined && d.payLinkUntil !== null) add('pay_link', 'buyer', d.lotId, d.id, d.payLinkUntil);
    if (buyer && d.state === 'awaiting_handover' && !d.method) add('choose_method', 'buyer', d.lotId, d.id, pickupEnd(d));
    if (seller && d.state === 'awaiting_handover' && d.method) add('mark_handover', 'seller', d.lotId, d.id, pickupEnd(d));
    if (buyer && d.state === 'received') {
      const until = d.claimUntil !== undefined && d.claimUntil !== null ? d.claimUntil : claimWindowUntil(d.handedOverAt, p);
      add('confirm_receipt', 'buyer', d.lotId, d.id, until);
    }
    if (d.state === 'awaiting_handover' && d.proposal && d.proposal.by !== userId) add('answer_extension', seller ? 'seller' : 'buyer', d.lotId, d.id, pickupEnd(d));
    if (seller && !cancelled(d) && d.payout !== 'sent' && d.payout !== 'paid' && !me.payoutCard) add('payout_card', 'seller', d.lotId, d.id, null);
  });
  return out.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) {
    const ua = a.x.until;
    const ub = b.x.until;
    if (ua === null && ub !== null) return 1;
    if (ub === null && ua !== null) return -1;
    if (ua !== ub) return ua - ub;
    const ka = TASK_KINDS.indexOf(a.x.kind);
    const kb = TASK_KINDS.indexOf(b.x.kind);
    return ka !== kb ? ka - kb : a.i - b.i;
  }).map(function (o) { return o.x; });
}
