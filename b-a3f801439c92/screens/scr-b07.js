// SCR-B07. Экран сделки покупателя (screens.yaml; UF-B01 от способа получения до вывоза, UF-B05, UF-B06, UF-B07; задание TB4). Шаг Б3.
// Правила — rules/deals.js, действия — actions.js; продавец и сотрудник — экран ведущего (prototype.md, 8.3, 8.4: 55…57, 32…38).
//
// Адрес — #/scr-b07/<сделка>: с SCR-B05 после «Подтвердить способ» и «Отказаться от оплаты», с SCR-B06 («К сделке»), из кабинета SCR-B10 и
// из уведомлений покупателю. Не покупатель этой сделки — SCR-B10.
// E03 — «Учебная оплата — деньги не списываются» первым блоком (CMP-19; FR-PAY-058); h1 — TXT-S12-T «Сделка по лоту № …, категория».
// E01 — состояние словом (CMP-16; TXT-S12-E01-1…12); у отменённой — «Причина: …» (TXT-S12-E01-WHY) и под ней вторая строка уведомления
// об отмене: «Вам вернётся {сумма}» (TXT-C02-N054-B-1; сумма возврата) или «Списаний не было.» (-B-2).
// no_access: заблокирован — по сделке с поступившими деньгами TXT-B07-DENY-BLOCK (подтвердить получение и подать претензию можно; кнопки
// продления, отметок неявки и отказа от сделки не показываются — как у продавца на SCR-S12 по решению оркестратора О-69, вопрос в отчёте
// шага); в «Ожидает оплаты» с окном оплаты — TXT-B07-DENY-BLOCK-2 со сроком (FR-DEAL-030). Отозвал согласие — сделку можно довести
// (FR-REG-056, FR-REG-062): своих слов нет, действия те же.
// E02 — разбивка (CMP-15): цена, комиссия строками, итог последним крупной суммой (TXT-B05-E01-SUM-1…3; шаг Г2, BB-10), под итогом —
// «Оплачено: {итого}» (TXT-B07-E02-PAID), если деньги поступили; строки доставки нет (FR-CAB-008, FR-HND-030).
// Шаг Г2 (screens.yaml 2026-11-29): E11 — «Район: …» под заголовком (BB-08); E12 — «Вам поставлена отметка о срыве.» (TXT-S12-E09), если
// сделка отменена по вине покупателя; E28 — «Выбрать способ получения» (главная) → SCR-B05, пока «Ожидает передачи» без способа (BQ-01,
// BB-11); заблокированному предложение продавца — TXT-S12-E08-IN-SELLER-BLOCKED без кнопок (BB-04); списание ждёт ответа —
// TXT-B07-DENY-BLOCK-3.
// E05 — «Нужна оплата покупателем»: ссылка «Оплатить по ссылке — до …» с остатком на SCR-B06 (TXT-B07-E05); в E04 окна оплаты нет (CMP-13).
// E04 — сроки списком (CMP-13), ближайший первым: срок вывоза TXT-B07-E04-PICK, новый срок TXT-S12-E03-3, окно претензии TXT-B07-E04-CLAIM,
// спор TXT-S12-E03-5, разбор срыва TXT-S12-E03-6, «Продавец заберёт технику» TXT-B07-E04-FRAUD (О-61); наступивший — «срок наступил», пока
// состояние не сменилось (NFR-UX-013).
// E09 — продление: предложение продавца — TXT-S12-E08-IN-SELLER и пара E22, E23 равного веса (CMP-05); своё — TXT-S12-E08-OUT; после
// согласия — TXT-S12-E08-YES с новым концом.
// E06 — контакты (CMP-20; Deals.buyerContacts): до выбора способа — TXT-B07-E06-BEFORE; после — телефон продавца (TXT-B07-E06-PHONE), при
// самовывозе — где забрать: TXT-B07-E06-ADDR-1…6 по тому, что в лоте указано об этаже и лифте; после конца сделки — TXT-S12-E04-AFTER;
// подтверждённый обман с техникой у покупателя — только телефон (FR-DSP-015), после «Продавец забрал технику» — скрыт (FR-DSP-035).
// E07 — отметки «не пришла», «не отвечает» продавца (TXT-S12-E05-SELLER-…) и свои (TXT-S12-E05-YOU-…) с временем; своя — фокус на ней;
// кнопки той же отметки подряд нет (О-69).
// E10 — отметка «Передал покупателю»: время и фото (TXT-S12-E10; mediaNodes из scr-s12.js — пропавший файл TXT-PROTO-FILE-LOST-2).
// E08 — возврат: «Возврат отправлен», «Возвращено полностью», «Возвращено частично», «Возврат не прошёл…» (Deals.refundState).
// Действия — только в своих состояниях (FR-CAB-010): E20 «К получению» (главная) → SCR-B08, когда можно подтвердить получение (FR-HND-012);
// E21 — предложить продление с подсказкой TXT-S12-E21-HINT; E24, E25 — отметки; E27 «К претензии» → SCR-B09 в «Споре» и у «Отменена: явный
// обман» с претензией; E26 — «Отказаться от сделки» в «Ожидает передачи»: окно (CMP-18) с последствием TXT-B07-E26-CONFIRM (вернётся цена,
// комиссия не вернётся, отметка о срыве; CMP-17) и учебной строкой рядом.
// loading, offline без сервера не возникают (prototype.md, 10.2); empty не бывает. watch — сделка, её лот, вошедший.

import * as Actions from '../actions.js';
import { findDeal, buyerPayState, buyerContacts, paidTotalK, refundState, canConfirmReceipt, canBuyerRefuse, buyerRefuseAmounts, currentPickupEnd, isCancelled, isFinal, lastOwnMark } from '../rules/deals.js';
import { dealDeadlines } from '../rules/deadlines.js';
import { findLot } from '../rules/lots.js';
import { nodeTitle } from '../rules/catalog.js';
import { commission, totalToPay } from '../rules/money.js';
import { CATALOG } from '../data/catalog.js';
import { DEAL_STATE_TEXT, dealStateWord, cancelReason } from '../ui/text.js';
import { durationText } from '../ui/values.js';
import { formatMoment, formatDeadline } from '../time.js';
import { mediaNodes } from './scr-s12.js';

// E04 — строки сроков у покупателя (design-system.md, CMP-13): окна оплаты здесь нет — его называет ссылка E05.
const DEADLINE_TEXT = Object.freeze({ pickup: 'TXT-B07-E04-PICK', new_pickup: 'TXT-S12-E03-3', claim: 'TXT-B07-E04-CLAIM', dispute: 'TXT-S12-E03-5',
  review: 'TXT-S12-E03-6', fraud_pickup: 'TXT-B07-E04-FRAUD' });
// E07 — отметки продавца и свои (texts.yaml 2026-11-29; О-69).
const MARK_TEXT = Object.freeze({
  seller: { no_show: 'TXT-S12-E05-SELLER-NOSHOW', no_answer: 'TXT-S12-E05-SELLER-NOANSWER' },
  you: { no_show: 'TXT-S12-E05-YOU-NOSHOW', no_answer: 'TXT-S12-E05-YOU-NOANSWER' }
});
// E08 — состояние возврата (Deals.refundState).
const REFUND_TEXT = Object.freeze({ sent: 'TXT-B07-E08-1', full: 'TXT-B07-E08-2', partial: 'TXT-B07-E08-3', failed: 'TXT-B07-E08-4' });

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || {};
}

function given(v) {
  return v !== undefined && v !== null;
}

// E06: где забрать при самовывозе — по номеру на то, что в лоте указано об этаже и лифте (TXT-B07-E06-ADDR-1…6; О-53: этаж и лифт в лоте
// не обязательны). Ответ: [номер текста, значения подстановок].
export function pickupAddressText(address) {
  const a = address || {};
  const floor = given(a.floor);
  const lift = a.liftFits === true ? 'yes' : a.liftFits === false ? 'no' : null;
  if (floor) return [lift === 'yes' ? 'TXT-B07-E06-ADDR-1' : lift === 'no' ? 'TXT-B07-E06-ADDR-2' : 'TXT-B07-E06-ADDR-3', [a.text, a.floor]];
  return [lift === 'yes' ? 'TXT-B07-E06-ADDR-4' : lift === 'no' ? 'TXT-B07-E06-ADDR-5' : 'TXT-B07-E06-ADDR-6', [a.text]];
}

export default {
  id: 'SCR-B07',
  guard: function (ctx) {
    const d = findDeal(ctx.state.world, ctx.args[0]);
    if (!d || d.buyerId !== ctx.state.session.userId || !findLot(ctx.state.world, d.lotId)) return { route: ctx.routeOf('SCR-B10') };
    return null;
  },
  watch: function (scope, ctx) {
    const d = findDeal(ctx.state.world, ctx.args[0]);
    if (!d) return true;
    return (scope.dealIds || []).indexOf(d.id) >= 0 || (scope.lotIds || []).indexOf(d.lotId) >= 0 || (scope.userIds || []).indexOf(ctx.state.session.userId) >= 0;
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const now = ctx.now;
    const w = ctx.state.world;
    const deal = findDeal(w, ctx.args[0]);
    if (!deal) return [h('h1', { tabindex: '-1' })];
    const me = ctx.state.session.userId;
    const user = userOf(w, me);
    const lot = findLot(w, deal.lotId);
    const s = deal.state;
    const snap = deal.snapshot || ctx.params;
    const ext = snap.pickupExtensionMs || ctx.params.pickupExtensionMs;
    const end = currentPickupEnd(deal);
    const blocked = !!user.blocked;
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function focus(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!/^(INPUT|TEXTAREA|BUTTON|A)$/.test(n.tagName) && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
      n.focus();
    }
    // Ответ действия (README, раздел 6): успех — фокус на том, что встало на место кнопки; отказ правил (состояние сменилось, пока экран
    // открыт; слов для него в texts.yaml нет) — экран перерисован, фокус на состоянии сделки.
    function act(r, okFocus) {
      ctx.setMessage(null);
      focus(r.ok ? okFocus : 'b07-state');
    }

    const out = [C.trainingLine(['TXT-COM-TRAIN-2']),
      h('h1', { tabindex: '-1', 'data-text-id': 'TXT-S12-T', text: t('TXT-S12-T', [lot.number, nodeTitle(CATALOG, lot.categoryId)]) })];
    // E11 (шаг Г2; замечание BB-08, AT-CAB-018, решение оркестратора О-93): район техники под заголовком в любом состоянии (FR-LOT-004). У
    // учебного адреса на самой МКАД района нет, а слов для такой строки у SCR-B07 нет — строка не ставится (missing_texts шага Г2).
    if (lot.district) out.push(P('TXT-B07-E11', [lot.district], { id: 'b07-district' }));

    // E01.
    out.push(h('p', { id: 'b07-state', tabindex: '-1', 'data-text-id': DEAL_STATE_TEXT[s] }, C.chip(dealStateWord(s))));
    if (isCancelled(s) && deal.cancel) {
      out.push(P('TXT-S12-E01-WHY', [cancelReason(deal.cancel.cause, deal.cancel.fraudCaseTextId)], { id: 'b07-why' }));
      const refund = (deal.payments || []).filter(function (x) { return x.kind === 'refund'; });
      out.push(refund.length
        ? C.para('TXT-C02-N054-B-1', [C.money(refund[refund.length - 1].amountK)], { id: 'b07-money' })
        : P('TXT-C02-N054-B-2', null, { id: 'b07-money' }));
      // E12: покупателю по этой сделке поставлена отметка о срыве — TXT-S12-E09, как у продавца на SCR-S12-E09 (FR-BLK-002, FR-BLK-003).
      if (deal.cancel.guilty === 'buyer') out.push(h('div', { class: 'box block-gap', id: 'b07-strike' }, P('TXT-S12-E09')));
    }

    // no_access: заблокирован.
    const pay = buyerPayState(deal);
    if (blocked && deal.paid && !isFinal(s)) out.push(C.refusalBlock([P('TXT-B07-DENY-BLOCK')], null, 'b07-blocked'));
    if (blocked && s === 'awaiting_payment' && pay === 'needs_buyer') {
      out.push(C.refusalBlock([C.deadline({ textId: 'TXT-B07-DENY-BLOCK-2', params: [C.DL_DATE, C.DL_REMAINING], at: deal.payLinkUntil, now: now })], null, 'b07-blocked'));
    }
    // Списание ещё ждёт ответа, окна оплаты нет — TXT-B07-DENY-BLOCK-3 (screens.yaml, SCR-B07 no_access, 2026-11-29).
    if (blocked && s === 'awaiting_payment' && pay === 'charging') out.push(C.refusalBlock([P('TXT-B07-DENY-BLOCK-3')], null, 'b07-blocked'));

    // E02: разбивка суммы (CMP-15) — цена сделки, комиссия строками, итог последним, крупной суммой (TXT-B05-E01-SUM-1…3; шаг Г2, BB-10);
    // под итогом, когда деньги поступили, — «Оплачено: …» (TXT-B07-E02-PAID), в том же блоке, вне строк разбивки.
    const sumBox = C.breakdown({ id: 'b07-sum', rows: [C.para('TXT-B05-E01-SUM-1', [C.money(deal.priceK)]), C.para('TXT-B05-E01-SUM-2', [C.money(commission(deal.priceK, snap))])],
      total: C.para('TXT-B05-E01-SUM-3', [C.money(totalToPay(deal.priceK, snap), true)]) });
    const paidK = paidTotalK(deal);
    if (paidK > 0) sumBox.appendChild(C.para('TXT-B07-E02-PAID', [C.money(paidK)], { class: 'breakdown-after' }));
    out.push(h('div', { class: 'block-gap' }, sumBox));

    // E05: оплата по ссылке и конец окна — ссылкой на SCR-B06 (FR-PAY-006).
    if (s === 'awaiting_payment' && pay === 'needs_buyer') {
      const href = ctx.routeOf('SCR-B06', deal.id);
      out.push(h('a', { class: 'link-row block-gap', id: 'b07-paylink', href: href, 'data-text-id': 'TXT-B07-E05',
        onclick: function (e) { e.preventDefault(); ctx.go(href); } },
      C.deadline({ textId: 'TXT-B07-E05', params: [C.DL_DATE, C.DL_REMAINING], at: deal.payLinkUntil, now: now })));
    }

    // E04: сроки (CMP-13).
    const lines = dealDeadlines(deal, ctx.params).filter(function (x) { return DEADLINE_TEXT[x.kind]; });
    if (lines.length) {
      out.push(h('ul', { class: 'plain-list block-gap', id: 'b07-deadlines' }, lines.map(function (x) {
        // Срок вывоза при «продавец привезёт сам» — «Получить технику — до …» (TXT-B07-E04-PICK-SELLER; screens.yaml, SCR-B07-E04;
        // design-system.md, CMP-13; замечание LA-03): «Забрать» спорило бы с выбранным способом.
        const id = x.kind === 'pickup' && deal.method === 'seller_delivers' ? 'TXT-B07-E04-PICK-SELLER' : DEADLINE_TEXT[x.kind];
        return h('li', null, C.deadline({ textId: id, params: [C.DL_DATE, C.DL_REMAINING], at: x.at, now: now }));
      })));
    }

    // E09, E22, E23: продление.
    const proposal = s === 'awaiting_handover' ? deal.proposal : null;
    if (proposal && proposal.by !== me) {
      // Заблокированный покупатель на предложение не отвечает (решение оркестратора О-93, замечание BB-04): TXT-S12-E08-IN-SELLER-BLOCKED
      // без «ответить можно», кнопок E22 и E23 нет (FR-BLK-022, FR-CAB-010).
      const offer = C.deadline({ textId: blocked ? 'TXT-S12-E08-IN-SELLER-BLOCKED' : 'TXT-S12-E08-IN-SELLER', params: [durationText(ext), C.dateText(formatDeadline(end + ext, now)), C.DL_DATE, C.DL_REMAINING], at: end, now: now });
      offer.id = 'b07-ext';
      const parts = [offer];
      if (!blocked) {
        parts.push(C.equalGroup({ labelId: 'b07-ext', buttons: [
          { id: 'b07-ext-yes', text: t('TXT-S12-E22'), textId: 'TXT-S12-E22', onClick: function () { act(Actions.answerExtension(ctx.store, { dealId: deal.id, by: me, accept: true }), 'b07-ext-done'); } },
          { id: 'b07-ext-no', text: t('TXT-S12-E23'), textId: 'TXT-S12-E23', onClick: function () { act(Actions.answerExtension(ctx.store, { dealId: deal.id, by: me, accept: false }), 'b07-state'); } }
        ] }));
      }
      out.push(h('div', { class: 'box block-gap' }, parts));
    } else if (proposal && proposal.by === me) {
      const mine = C.deadline({ textId: 'TXT-S12-E08-OUT', params: [durationText(ext), C.DL_DATE, C.DL_REMAINING], at: end, now: now });
      mine.id = 'b07-ext-out';
      out.push(h('div', { class: 'box block-gap' }, mine));
    } else if (s === 'awaiting_handover' && deal.extended) {
      const yes = C.deadline({ textId: 'TXT-S12-E08-YES', params: [C.DL_DATE, C.DL_REMAINING], at: end, now: now });
      yes.id = 'b07-ext-done';
      out.push(h('div', { class: 'box block-gap' }, yes));
    }

    // E06: контакты (CMP-20).
    const c = buyerContacts(deal);
    let contacts;
    if (c.kind === 'before') contacts = [P('TXT-B07-E06-BEFORE')];
    else if (c.kind === 'after') contacts = [P('TXT-S12-E04-AFTER')];
    else {
      contacts = [P('TXT-B07-E06-PHONE', [userOf(w, deal.sellerId).phone])];
      if (c.address && lot.address && lot.address.text) {
        const a = pickupAddressText(lot.address);
        contacts.push(P(a[0], a[1], { id: 'b07-address' }));
      }
    }
    out.push(h('div', { class: 'block-gap' }, C.whoSees(contacts, { id: 'b07-contacts' })));
    // E28 (шаг Г2; замечания BQ-01, BB-11, решение оркестратора О-93): «Ожидает передачи», способ не выбран — сразу под TXT-B07-E06-BEFORE
    // главная «Выбрать способ получения» на SCR-B05 к выбору способа (FR-HND-001); E20 в это время нет (canConfirmReceipt).
    if (s === 'awaiting_handover' && !deal.method) {
      out.push(h('div', { class: 'block-gap btn-group' }, C.button({ id: 'b07-way', kind: 'primary', text: t('TXT-B07-E28'), textId: 'TXT-B07-E28',
        onClick: function () { ctx.go(ctx.routeOf('SCR-B05', deal.id)); } })));
    }

    // E07: отметки неявки продавца и свои, по времени.
    const marks = (deal.marks || []).filter(function (x) { return x.by === deal.sellerId || x.by === me; });
    if (marks.length) {
      out.push(h('ul', { class: 'plain-list block-gap', id: 'b07-marks' }, marks.map(function (x, i) {
        return h('li', null, C.para(MARK_TEXT[x.by === me ? 'you' : 'seller'][x.kind], [C.dateText(formatMoment(x.at, now))], { id: 'b07-mark-' + i, tabindex: '-1' }));
      })));
    }

    // E10: отметка «Передал покупателю» с фото и временем (не меняется).
    if (deal.handover) {
      out.push(h('div', { class: 'block-gap', id: 'b07-handover' }, [
        C.para('TXT-S12-E10', [C.dateText(formatMoment(deal.handover.at, now)), deal.handover.media.length]),
        h('div', { class: 'stack' }, mediaNodes(ctx, deal.handover.media))
      ]));
    }

    // E08: возврат.
    const refundNow = refundState(deal);
    if (refundNow) out.push(h('div', { class: 'block-gap' }, P(REFUND_TEXT[refundNow], null, { id: 'b07-refund' })));

    const actions = [];
    // E20: к получению — главное действие (FR-HND-012).
    if (canConfirmReceipt(deal)) {
      actions.push(C.button({ id: 'b07-receive', kind: 'primary', text: t('TXT-B07-E20'), textId: 'TXT-B07-E20', onClick: function () { ctx.go(ctx.routeOf('SCR-B08', deal.id)); } }));
    }
    // E21: предложить продление (FR-HND-020, FR-HND-035, FR-DEAL-048).
    if (s === 'awaiting_handover' && !blocked && !deal.extended && !deal.proposal && now < end) {
      actions.push(P('TXT-S12-E21-HINT', [durationText(ext)], { id: 'b07-e21-hint', class: 'field-hint' }));
      actions.push(C.button({ id: 'b07-propose', text: t('TXT-S12-E21'), textId: 'TXT-S12-E21', describedBy: 'b07-e21-hint',
        onClick: function () { act(Actions.proposeExtension(ctx.store, { dealId: deal.id, by: me }), 'b07-ext-out'); } }));
    }
    // E24, E25: своя строка с временем и фокус на ней; кнопки той же отметки подряд нет (О-69).
    const lastMine = lastOwnMark(deal, me);
    function markDone(r) {
      if (!r.ok) { act(r); return; }
      ctx.setMessage(null);
      const list = (findDeal(ctx.store.get().world, deal.id).marks || []).filter(function (x) { return x.by === deal.sellerId || x.by === me; });
      focus('b07-mark-' + (list.length - 1));
    }
    if (s === 'awaiting_handover' && !blocked) {
      if (!(lastMine && lastMine.kind === 'no_show')) actions.push(C.button({ id: 'b07-noshow', text: t('TXT-S12-E24'), textId: 'TXT-S12-E24', onClick: function () { markDone(Actions.markOther(ctx.store, { dealId: deal.id, by: me, kind: 'no_show' })); } }));
      if (!(lastMine && lastMine.kind === 'no_answer')) actions.push(C.button({ id: 'b07-noanswer', text: t('TXT-S12-E25'), textId: 'TXT-S12-E25', onClick: function () { markDone(Actions.markOther(ctx.store, { dealId: deal.id, by: me, kind: 'no_answer' })); } }));
    }
    // E27: к претензии — идёт спор или обман подтверждён.
    if (deal.claim && (s === 'dispute' || s === 'cancelled_fraud')) {
      actions.push(C.button({ id: 'b07-claim', text: t('TXT-S12-E29'), textId: 'TXT-S12-E29', onClick: function () { ctx.go(ctx.routeOf('SCR-B09', deal.id)); } }));
    }
    // E26: отказ от сделки — окно с последствием (CMP-18, CMP-17; FR-DEAL-013), учебная строка рядом.
    if (canBuyerRefuse(deal) && !blocked) {
      actions.push(C.button({ id: 'b07-refuse', text: t('TXT-S12-E26'), textId: 'TXT-S12-E26', onClick: function () {
        const amounts = buyerRefuseAmounts(findDeal(ctx.store.get().world, deal.id), ctx.params);
        C.confirmDialog({
          title: t('TXT-S12-E26'),
          body: [C.commitment([C.para('TXT-B07-E26-CONFIRM', [C.money(amounts.refundK), C.money(amounts.keptK)]), P('TXT-COM-TRAIN-2')], null)],
          returnTo: function () { return document.getElementById('b07-refuse'); },
          buttons: [
            { text: t('TXT-S12-E26'), kind: 'primary', onClick: function (close) {
              close();
              act(Actions.refuseDeal(ctx.store, { dealId: deal.id, buyerId: me }), 'b07-state');
            } },
            { text: t('TXT-COM-CANCEL') }
          ]
        });
      } }));
    }
    if (actions.length) out.push(h('div', { class: 'btn-group block-gap' }, actions));
    return out;
  }
};
