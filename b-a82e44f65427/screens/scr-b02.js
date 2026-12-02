// SCR-B02. Карточка лота (screens.yaml; UF-B01, UF-B04, UF-C04 в части покупателя; задания TB1, TB2). Шаг Б1.
//
// Кто что видит — rules/live.js, lotAccess:
// - нет лота, черновик, снят продавцом или сотрудником, скрыт по жалобе (FR-LOT-048) — no_access: заголовок «Лот сейчас недоступен.»
//   (TXT-B02-DENY-GONE) без подробностей;
// - без допуска (и заблокированному, и отозвавшему согласие — они не допущены, FR-REG-059) — урезанный просмотр: заголовок «{категория}»
//   (TXT-B02-T-PREVIEW), E01 — все видимые фото внешнего вида по порядку отчёта, без видео и шильдика (FR-LOT-019; скрытое итогом
//   «медиафайл скрыт» выпадает, видимых нет — «Фото внешнего вида нет»; FR-LOT-086, О-72), строка «категория · район» (TXT-B01-E02 —
//   слова ленты: своего текста района у SCR-B02-E01 нет, вопрос автору текстов), что скрыто и что откроется (TXT-B02-E01, CMP-30);
//   E02/E26 — главная кнопка «К допуску» → SCR-B04 (FR-CAB-018), а заблокированному или отозвавшему согласие вместо неё — «Учётная
//   запись заблокирована» / «Согласие отозвано» (TXT-B02-E02-BLOCK, -REVOKED; при обоих — блокировка; FR-CAB-019, FR-REG-072);
// - допущенному — полный вид: заголовок «Лот № …, {категория}» (TXT-S08-T), E19 — состояние словом (TXT-S08-E01-2…6, -9), E11 — текущая
//   цена крупной суммой или «Ставок нет…» и история ставок «Участник N · сумма · момент» новыми сверху (CMP-21), E12 — окончание с
//   остатком и правило продления (TXT-S08-E02-END, TXT-DL-06; после продления — TXT-DL-07), E13 — лидирует ли покупатель (только если у
//   него есть ставка), E14 — минимальная цена (TXT-B02-E14-1, -2), E15 — срок решения продавца автору лучшей ставки (FR-LOT-038), E10 —
//   отчёт CMP-23 (Live.buyerReportAnswers: без скрытых сотрудником файлов и без пометки на их месте, FR-LOT-086), E16 — вопросы
//   (Live.visibleQuestions; «Автор вопроса N», «контакт скрыт», «из прошлых торгов»), E20 «Сделать ставку» и E21 «Купить сейчас за …» →
//   SCR-B03 (сообщение { mode: 'bid' | 'buy' }), E22 — отметка «Только на утилизацию» (Actions.markUtil / unmarkUtil), E23 — вопрос,
//   E17/E24 — расчёт доставки (Live.deliveryCalc), E25 — жалоба и E31 — её подтверждение со сроком проверки;
// - покупателю сделки — тот же полный вид без действий торгов; лот «В сделке» скрыт по жалобе — E18 (FR-LOT-064). Только пока сделка идёт:
//   после отказа от сделки или оплаты и новых торгов прежний покупатель видит обычную карточку с ценой и кнопками (lotAccess; BA-01).
// Шаг Б2: окно SCR-B03 после принятой ставки закрывается сюда с сообщением { bidOk: true } — «Ставка принята. Вы лидируете в торгах.»
// (TXT-B03-OK-BID, SCR-B03 states.other) с фокусом, пока участник лидирует и торги идут.
// После конца торгов у допущенного — метка, отчёт, история и вопросы без кнопок (выбор 29). Торги отменены (продавец заблокирован или
// отозвал согласие) — «Торги отменены, ставки аннулированы.» (TXT-B02-OTH-CANCEL). Действия — только через actions.js; отказ — строкой
// по номеру с фокусом; ошибка поля — у поля, снимается, когда исправлена. Поля — stable; открытые формы — в сообщении экрана.
// watch — свой лот, его сделка и вошедший (блокировка, отзыв согласия, допуск меняют вид без перехода).
// Шаг Г2 (texts.yaml, screens.yaml 2026-11-29): E01 у заблокированного и отозвавшего согласие — TXT-B01-E03-BLOCK / -REVOKED (BQ-08), у
// адреса без района — TXT-PROTO-B01-NODIST; «К допуску» открывает SCR-B04 с номером этого лота (#/scr-b04/<лот>, для ссылки обратно E22;
// BA-02); E32 — строка итога у покупателя сделки, пока лот «В сделке» по его сделке (TXT-B05-E01-WIN, -BUYNOW, -CEIL, -SELLER; BQ-02), E33 —
// «К сделке» (TXT-B06-E21, главная) → SCR-B07, пока лот «В сделке» или «Продан» по его сделке; ошибки расчёта доставки словами у своих полей и
// групп (TXT-B02-E24-ERR-…; BA-03), жалоба без причины — TXT-B02-E25-ERR-EMPTY у группы, отметка в момент окончания — TXT-B02-E22-ERR-ENDED.
// Шаг Г4 (О-100, GQ-05): E34 — «Торги завершены. Ваша ставка не победила.» (TXT-C02-N020) у допущенного, чья ставка в этих торгах не лучшая,
// после их окончания, в любом следующем состоянии лота; не у автора лучшей ставки, не при аннулированных ставках, отменённых торгах и на
// новых торгах того же лота (rules/live.js, bidLost).

import * as Actions from '../actions.js';
import { findLot } from '../rules/lots.js';
import { nodeTitle, nodeSizeClass } from '../rules/catalog.js';
import { participantLabels, currentPrice, leaderId, buyNowAvailable } from '../rules/auction.js';
import { loaderRange } from '../rules/money.js';
import { lotAccess, exteriorPhotos, buyerReportAnswers, visibleQuestions, questionLabels, deliveryCalc, bidLost } from '../rules/live.js';
import { newLotRefusal } from '../rules/lots.js';
import { reportItems } from '../rules/capture.js';
import { CATALOG } from '../data/catalog.js';
import { PROTOCOL } from '../data/protocol.js';
import { LOT_STATE_TEXT, lotStateWord, capitalize, raw, omitPart } from '../ui/text.js';
import { durationText } from '../ui/values.js';
import { formatMoment, mskParts, monthWord } from '../time.js';
import { previewLines } from './scr-b01.js';

function stepLabel(id) {
  const s = PROTOCOL.steps.filter(function (x) { return x.id === id; })[0];
  return s ? (s.buyer_label || s.title) : id;
}

// Число знаков в строке «сейчас {N}» — разряды через неразрывный пробел, как в «1 000» текста.
function count(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

// Отказы действий с лотом (states.error): блокировка, отзыв согласия, скрытый лот, свой лот; у отметки — своя ставка; у вопроса — торги не
// идут; у жалобы — повторная. Отказа «без допуска» на экране нет: недопущенный видит урезанный просмотр без этих действий (FR-CAB-018).
const REFUSAL = Object.freeze({ blocked: 'TXT-COM-BLOCKED', revoked: 'TXT-COM-REVOKED', hidden: 'TXT-B02-ERR-HIDDEN', own_lot: 'TXT-B02-ERR-OWN' });
const UTIL_ERR = Object.freeze({ has_bid: 'TXT-B02-E22-ERR', ended: 'TXT-B02-E22-ERR-ENDED' });
const ASK_ERR = Object.freeze({ ended: 'TXT-B02-E23-ERR' });
const COMPLAINT_ERR = Object.freeze({ repeat: 'TXT-B02-E25-ERR' });
// E32: строка итога у покупателя сделки — теми же словами, что SCR-B05-E01, по основанию сделки.
const RESULT_TEXT = Object.freeze({ binding: 'TXT-B05-E01-WIN', buyout: 'TXT-B05-E01-BUYNOW', ceiling: 'TXT-B05-E01-CEIL', seller_consent: 'TXT-B05-E01-SELLER' });
// E24: ошибка правила расчёта → номер текста у своего поля или группы (screens.yaml, SCR-B02-E24, 2026-11-29; BA-03).
function dlvErrText(field, reason) {
  if (field === 'address') return 'TXT-B05-E05-ERR';
  if (field === 'floor') return reason === 'floor_format' ? 'TXT-S03-ERR-FLOOR' : 'TXT-B02-E24-ERR-FLOOR';
  if (field === 'lift') return 'TXT-B02-E24-ERR-LIFT';
  if (field === 'seller') return reason === 'floor_unknown' ? 'TXT-B02-E24-ERR-SELLER' : 'TXT-B02-E24-ERR-SIDE-S';
  if (field === 'buyer') return 'TXT-B02-E24-ERR-SIDE-B';
  return 'TXT-B02-E24-ERR-MOVERS';
}
// Ответ «Да» / «Нет» про лифт и выбор «по этажам» / «у подъезда» для каждой стороны (FR-DLV-006, FR-DLV-008).
const LIFT = [['yes', 'TXT-S03-E03-YES'], ['no', 'TXT-S03-E03-NO']];
const SIDE = [['floors', 'TXT-B02-E24-O1'], ['entrance', 'TXT-B02-E24-O2']];
// Поля расчёта доставки на экране по порядку: ошибка — у своего поля, фокус — на первом (rules/live.js, deliveryCalc).
const DLV_FIELD = Object.freeze({ address: 'dlv-address', floor: 'dlv-floor', lift: 'dlv-lift', seller: 'dlv-seller', buyer: 'dlv-buyer', loaders: 'dlv-loaders' });

function dealOfLot(world, lotId) {
  const list = (world.deals || []).filter(function (d) { return d.lotId === lotId; });
  return list.length ? list[list.length - 1] : null;
}

export default {
  id: 'SCR-B02',
  stable: true,
  watch: function (scope, ctx) {
    const id = ctx.args[0];
    if ((scope.lotIds || []).indexOf(id) >= 0) return true;
    const deal = dealOfLot(ctx.state.world, id);
    if (deal && (scope.dealIds || []).indexOf(deal.id) >= 0) return true;
    const me = ctx.state.session.userId;
    return !!me && (scope.userIds || []).indexOf(me) >= 0;
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const now = ctx.now;
    const s = ctx.state;
    const me = s.session.userId;
    const user = (s.world.users || []).filter(function (u) { return u.id === me; })[0] || null;
    const m = ctx.message || {};
    const lotId = ctx.args[0];
    const view = lotAccess(s.world, lotId, me);
    const lot = view.lot;
    const category = lot ? nodeTitle(CATALOG, lot.categoryId) : null;
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function focusId(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!/^(INPUT|TEXTAREA|BUTTON|A|SELECT)$/.test(n.tagName) && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
      n.focus();
    }
    function msg(patch) {
      const next = Object.assign({}, m, patch);
      Object.keys(next).forEach(function (k) { if (next[k] === null || next[k] === undefined) delete next[k]; });
      return next;
    }
    // Строка «категория · район» — слова ленты (TXT-B01-E02); без района — TXT-PROTO-B01-NODIST (C.districtLine; шаг Г2).
    function districtLine() { return C.districtLine(category, lot.district); }
    function photoSrc(p) {
      if (!p || !p.mediaId) return null;
      const it = ctx.media.get(p.mediaId);
      return it ? it.url : null;
    }

    // E31: жалоба только что отправлена — лот уже скрыт, но здесь, сразу после отправки, — подтверждение со сроком проверки (appeal_deadlines).
    if (lot && category && m.complained === lot.id) {
      const mine = (lot.complaints || []).filter(function (c) { return c.by === me; });
      const c = mine[mine.length - 1];
      return [
        h('h1', { tabindex: '-1', 'data-text-id': 'TXT-S08-T', text: t('TXT-S08-T', [lot.number, category]) }),
        c ? h('div', { class: 'box block-gap', id: 'b02-complained', role: 'status', tabindex: '-1' },
          C.deadline({ textId: 'TXT-B02-E31', params: [C.DL_DATE, C.DL_REMAINING], at: c.until, now: now })) : null
      ];
    }

    // no_access: лот недоступен — без подробностей (FR-LOT-048).
    if (view.access === 'gone' || !category) {
      return [h('h1', { tabindex: '-1', 'data-text-id': 'TXT-B02-DENY-GONE', text: t('TXT-B02-DENY-GONE') })];
    }

    // ---------------------------------------------------------------- урезанный просмотр (без допуска)
    if (view.access === 'preview') {
      const photos = exteriorPhotos(lot).filter(function (p) { return !p.mediaId || photoSrc(p); });
      // У шага с несколькими фото — номер «N из M» среди показанных фото этого шага (TXT-S06-A11Y-PHOTO-N; замечание LC-15).
      const ofStep = function (p) { return photos.filter(function (x) { return x.stepId === p.stepId; }); };
      const frames = photos.length
        ? photos.map(function (p) { const same = ofStep(p); return C.photoFrame({ photo: p, label: stepLabel(p.stepId), src: photoSrc(p), n: same.indexOf(p) + 1, m: same.length }); })
        : [C.photoFrame({ photo: null })];
      const refusal = newLotRefusal(user);
      const action = refusal
        ? C.refusalBlock([h('p', { 'data-text-id': refusal === 'blocked' ? 'TXT-B02-E02-BLOCK' : 'TXT-B02-E02-REVOKED',
          text: capitalize(t(refusal === 'blocked' ? 'TXT-B02-E02-BLOCK' : 'TXT-B02-E02-REVOKED')) })], null, 'b02-denied')
        : C.button({ id: 'b02-admit', kind: 'primary', text: t('TXT-B02-E26'), textId: 'TXT-B02-E26', onClick: function () { ctx.go(ctx.routeOf('SCR-B04', lot.id)); } });
      return [
        h('h1', { tabindex: '-1', 'data-text-id': 'TXT-B02-T-PREVIEW', text: t('TXT-B02-T-PREVIEW', [category]) }),
        h('div', { class: 'preview-photos block-gap', id: 'b02-photos' }, frames),
        h('div', { class: 'block-gap' }, districtLine()),
        C.hiddenUntilAdmitted(previewLines(user, P, 'TXT-B02-E01'), 'b02-preview'),
        h('div', { class: 'block-gap' }, action)
      ];
    }

    // ---------------------------------------------------------------- полный вид (допущен или покупатель сделки)
    const asDeal = view.access === 'deal';
    const trading = !asDeal && lot.state === 'on_auction' && !lot.hidden && now < lot.endsAt;
    const snap = lot.snapshot || ctx.params;
    const out = [h('h1', { tabindex: '-1', 'data-text-id': 'TXT-S08-T', text: t('TXT-S08-T', [lot.number, category]) })];
    // E19: состояние словом (CMP-16).
    if (LOT_STATE_TEXT[lot.state]) out.push(h('p', { id: 'b02-state', tabindex: '-1', 'data-text-id': LOT_STATE_TEXT[lot.state] }, C.chip(lotStateWord(lot.state))));
    // E34 (шаг Г4; О-100, GQ-05): допущенному, чья ставка в закончившихся торгах не лучшая, — «Торги завершены. Ваша ставка не победила.»
    // (TXT-C02-N020) под меткой состояния, над отчётом; без цвета и призыва. Когда строки нет — Live.bidLost.
    if (!asDeal && bidLost(s.world, lot.id, me)) out.push(P('TXT-C02-N020', null, { id: 'b02-lost', class: 'block-gap' }));
    // states.other: торги отменены блокировкой или отзывом согласия продавца (FR-AUC-017, FR-NTF-026).
    if (lot.state === 'closed' && lot.closedFrom === 'on_auction') out.push(C.refusalBlock([P('TXT-B02-OTH-CANCEL')], null, 'b02-cancelled'));
    // E18: покупатель сделки по лоту, скрытому по жалобе (FR-LOT-064).
    if (asDeal && lot.hidden) out.push(h('div', { class: 'box block-gap', id: 'b02-deal-hidden' }, P('TXT-B02-E18')));
    // E32, E33 (шаг Г2; BQ-02, О-93): у покупателя сделки — итог по основанию сделки, пока лот «В сделке» по его сделке, и «К сделке», пока
    // лот «В сделке» или «Продан» по его сделке (отменённая сделка и новые торги — уже не его: ни строки, ни ссылки).
    const myDeal = dealOfLot(s.world, lot.id);
    const ownDeal = myDeal && myDeal.buyerId === me && (lot.state === 'in_deal' || lot.state === 'sold') ? myDeal : null;
    if (ownDeal && lot.state === 'in_deal' && RESULT_TEXT[ownDeal.basis]) out.push(P(RESULT_TEXT[ownDeal.basis], null, { id: 'b02-deal-result', class: 'block-gap' }));
    if (ownDeal) {
      out.push(h('div', { class: 'block-gap btn-group' }, C.button({ id: 'b02-deal', kind: 'primary', text: t('TXT-B06-E21'), textId: 'TXT-B06-E21',
        onClick: function () { ctx.go(ctx.routeOf('SCR-B07', ownDeal.id)); } })));
    }

    // E11 (цена), E14, E13, E12, E15.
    const auction = [];
    const cur = currentPrice(lot);
    if (lot.state === 'on_auction' && !asDeal) {
      auction.push(cur !== null ? C.para('TXT-B02-E11-PRICE', [C.money(cur, true)]) : C.para('TXT-B02-E11-START', [C.money(snap.startPriceK)]));
      if (lot.minPriceK !== null && lot.minPriceK !== undefined) { if (cur === null || cur < lot.minPriceK) auction.push(P('TXT-B02-E14-1')); }
      else auction.push(P('TXT-B02-E14-2'));
      if ((lot.bids || []).some(function (b) { return b.bidderId === me; })) auction.push(P(leaderId(lot) === me ? 'TXT-B02-E13-YES' : 'TXT-B02-E13-NO'));
      if (!lot.hidden) {
        auction.push(C.deadline({ textId: 'TXT-S08-E02-END', params: [C.DL_DATE, C.DL_REMAINING], at: lot.endsAt, now: now }));
        if (lot.extended) auction.push(C.deadline({ textId: 'TXT-DL-07', params: [C.DL_DATE], at: lot.endsAt, now: now, noRemaining: true }));
        auction.push(P('TXT-DL-06', [durationText(snap.extensionWindowMs), durationText(snap.extensionLengthMs)]));
      }
    }
    if (lot.state === 'awaiting_seller' && leaderId(lot) === me && lot.decisionUntil) {
      auction.push(C.deadline({ textId: 'TXT-B02-E15', params: [C.DL_DATE, C.DL_REMAINING], at: lot.decisionUntil, now: now }));
    }
    // SCR-B03 states.other (шаг Б2): ставка принята — окно закрыто, итог «Ставка принята. Вы лидируете в торгах.» (TXT-B03-OK-BID, FR-AUC-018)
    // показывает карточка лота, фокус на нём; перебили или торги закончились — итога больше нет (он был бы неправдой).
    if (m.bidOk && trading && leaderId(lot) === me) {
      out.push(h('p', { class: 'box block-gap', id: 'b02-bid-ok', role: 'status', tabindex: '-1', 'data-autofocus': '', 'data-text-id': 'TXT-B03-OK-BID', text: t('TXT-B03-OK-BID') }));
    }
    if (auction.length) out.push(h('div', { class: 'block-gap', id: 'b02-auction' }, auction));

    // Отказ действия с лотом — строкой по номеру, фокус на ней (README, раздел 6).
    function refusalOf(reason, table) {
      const id = (table && table[reason]) || REFUSAL[reason] || null;
      return id ? C.refusalBlock([P(id)], null, 'b02-act-msg') : null;
    }
    function refuse(where, reason, table) {
      // Без допуска или после конца торгов строки нет: экран перерисуется уже в новом виде (урезанный просмотр, состояние словом).
      if (!((table && table[reason]) || REFUSAL[reason])) { ctx.setMessage(msg({ act: null })); focusId('b02-state'); return; }
      ctx.setMessage(msg({ act: { where: where, reason: reason } }));
      focusId('b02-act-msg');
    }
    const act = m.act || null;
    function actMsgAt(where, table) { return act && act.where === where ? refusalOf(act.reason, table) : null; }

    // E20, E21: ставка и «купить сейчас» — окно SCR-B03 (обычные кнопки, page_map).
    if (trading) {
      const actions = [C.button({ id: 'b02-bid', text: t('TXT-B02-E20'), textId: 'TXT-B02-E20', onClick: function () {
        ctx.go(ctx.routeOf('SCR-B03', lot.id), { message: { mode: 'bid' } });
      } })];
      if (buyNowAvailable(lot)) {
        // Сумма — с неразрывными пробелами (C.formatMoney): на кнопке она не разрывается переносом.
        actions.push(C.button({ id: 'b02-buynow', text: t('TXT-B02-E21', [C.formatMoney(lot.buyNowK)]), textId: 'TXT-B02-E21', onClick: function () {
          ctx.go(ctx.routeOf('SCR-B03', lot.id), { message: { mode: 'buy' } });
        } }));
      }
      out.push(h('div', { class: 'block-gap btn-group' }, actions));

      // E22: отметка «Только на утилизацию» (CMP-07): нажата — сразу правило; отказ — строкой под отметкой.
      const marked = (lot.utilMarks || []).indexOf(me) >= 0;
      out.push(h('div', { class: 'block-gap', id: 'b02-util-block' }, [
        C.check({ id: 'b02-util', label: t('TXT-B02-E22'), textId: 'TXT-B02-E22', checked: marked, describedBy: 'b02-util-hint', onChange: function (v) {
          ctx.setMessage(msg({ act: null }), { quiet: true });
          const r = v ? Actions.markUtil(ctx.store, { lotId: lot.id, buyerId: me }) : Actions.unmarkUtil(ctx.store, { lotId: lot.id, buyerId: me });
          if (r.ok) { ctx.setMessage(msg({ act: null })); focusId('b02-util'); return; }
          refuse('util', r.reason, UTIL_ERR);
        } }),
        P('TXT-B02-E22-HINT', null, { id: 'b02-util-hint', class: 'field-hint' }),
        actMsgAt('util', UTIL_ERR)
      ]));
    } else if (act && act.where === 'util') {
      // Отметка нажата в момент окончания торгов или позже (FR-AUC-020): отметки на экране уже нет — отказ на её месте (TXT-B02-E22-ERR-ENDED).
      out.push(h('div', { class: 'block-gap', id: 'b02-util-block' }, actMsgAt('util', UTIL_ERR)));
    }

    // E10: отчёт (CMP-23, published) — без файлов, скрытых сотрудником (FR-LOT-086, FR-LOT-064).
    const meta = [lot.district ? C.para('TXT-S06-E05-1', [category, PROTOCOL.title, lot.district]) : C.para('TXT-PROTO-S06-NODIST', [category, PROTOCOL.title])];
    if (lot.publishedAt !== undefined && lot.publishedAt !== null) {
      const d = mskParts(lot.publishedAt);
      meta.push(C.para('TXT-S06-E05-3', [d.d, monthWord(d.mo), d.y]));
    }
    out.push(h('div', { class: 'block-gap' }, C.lotReport({ id: 'b02-report', items: reportItems(PROTOCOL, buyerReportAnswers(lot)), meta: meta, published: true,
      mediaSrc: function (x) { const it = ctx.media.get(x.mediaId); return it ? it.url : null; } })));

    // E11: история ставок, новые сверху (CMP-21).
    if ((lot.bids || []).length) {
      const labels = participantLabels(lot);
      out.push(C.section({ title: t('TXT-S08-E03-H'), titleTextId: 'TXT-S08-E03-H', children: h('ul', { class: 'bid-list', id: 'b02-bids' },
        lot.bids.slice().reverse().map(function (b) {
          return h('li', null, C.para('TXT-S08-E03-ROW', [labels[b.bidderId], C.money(b.amountK), C.dateText(formatMoment(b.at, now))]));
        })) }));
    }

    // E16, E23: вопросы и ответы (CMP-33, CMP-41) — скрытые сотрудником не показываются (FR-QNA-012); «Задать вопрос» — пока торги идут.
    const questions = visibleQuestions(lot);
    const authors = questionLabels(lot);
    const asked = m.asked || null;
    const qChildren = [questions.length ? h('ul', { class: 'qa-list', id: 'b02-questions' }, questions.map(function (q) {
      const children = [P('TXT-S08-E05-AUTHOR', [authors[q.authorId]]), h('p', { class: 'qa-text' }, C.qaSegments(q.segments))];
      // «Часть текста скрыта…» — сразу под отправленным вопросом, до ответа продавца: она о вопросе, не об ответе (TXT-S08-E20-HIDDEN,
      // at; SCR-B02-E23; замечание BA-07, шаг Г1).
      if (asked && asked.qid === q.id && asked.hidden) {
        children.push(h('div', { class: 'box', id: 'b02-ask-hidden', role: 'status', tabindex: '-1' }, P('TXT-S08-E20-HIDDEN')));
      }
      if (q.at < lot.startedAt) children.push(h('p', null, C.reportMark('TXT-S08-E05-PAST')));
      if (q.answer) children.push(h('div', { class: 'qa-answer' }, h('p', null, C.qaSegments(q.answer.segments))));
      return h('li', { 'data-question': q.id, id: 'q-' + q.id, tabindex: '-1' }, children);
    })) : P('TXT-S08-E05-EMPTY')];
    if (trading) {
      const ask = m.ask || null;
      if (ask && ask.open) {
        const f = ctx.bindField('question');
        let errId = null;
        let errText = null;
        if (ask.reason === 'empty') { errId = 'TXT-B02-E23-EMPTY'; errText = t(errId); }
        if (ask.reason === 'too_long') { errId = 'TXT-S08-E20-LONG'; errText = t(errId, [count(ask.n)]); }
        qChildren.push(C.field({ key: f.key, value: f.value, multiline: true, label: t('TXT-B02-E23-FIELD'), labelTextId: 'TXT-B02-E23-FIELD',
          hint: t('TXT-B02-E23-HINT'), hintTextId: 'TXT-B02-E23-HINT', error: errText, errorTextId: errId, invalid: !!errId,
          onInput: function (v) {
            f.onInput(v);
            // Ошибка вопроса (пустой, длиннее предела) исчезает, как только человек начал править поле (CMP-09; замечание LC-10).
            if (ask.reason) { C.fieldError(C.fieldId('question'), null); ctx.setMessage(msg({ ask: { open: true } }), { quiet: true }); }
          } }));
        qChildren.push(C.button({ id: 'b02-ask-send', text: t('TXT-B02-E23-SEND'), textId: 'TXT-B02-E23-SEND', onClick: function () {
          const text = document.getElementById(C.fieldId('question')).value;
          ctx.setMessage(msg({ ask: { open: true }, asked: null, act: null }), { quiet: true });
          const r = Actions.askQuestion(ctx.store, { lotId: lot.id, authorId: me, text: text });
          if (r.ok) {
            f.clear();
            ctx.setMessage(msg({ ask: null, act: null, asked: { qid: r.question.id, hidden: !!r.hidden } }));
            focusId(r.hidden ? 'b02-ask-hidden' : 'q-' + r.question.id);
            return;
          }
          if (r.reason === 'empty' || r.reason === 'too_long') {
            ctx.setMessage(msg({ ask: { open: true, reason: r.reason, n: r.n } }));
            focusId(C.fieldId('question'));
            return;
          }
          refuse('ask', r.reason, ASK_ERR);
        } }));
      } else {
        qChildren.push(C.button({ id: 'b02-ask-open', text: t('TXT-B02-E23'), textId: 'TXT-B02-E23', onClick: function () {
          ctx.setMessage(msg({ ask: { open: true }, asked: null }));
          focusId(C.fieldId('question'));
        } }));
      }
    }
    qChildren.push(actMsgAt('ask', ASK_ERR));
    out.push(C.section({ title: t('TXT-S08-E05-H'), titleTextId: 'TXT-S08-E05-H', children: h('div', { class: 'stack' }, qChildren) }));

    // E17, E24: расчёт доставки до ставки (FR-DLV-003…FR-DLV-010) — у лота на торгах; заказа нет (FR-DLV-084).
    if (trading) {
      const dlv = m.dlv || null;
      const dChildren = [];
      if (dlv && dlv.open) {
        const range = loaderRange(nodeSizeClass(CATALOG, lot.categoryId), ctx.params);
        const errs = {};
        (dlv.errors || []).forEach(function (e) { errs[e.field] = e.reason; });
        const fa = ctx.bindField(DLV_FIELD.address);
        const ff = ctx.bindField(DLV_FIELD.floor);
        const fl = ctx.bindField(DLV_FIELD.lift);
        const fs = ctx.bindField(DLV_FIELD.seller);
        const fb = ctx.bindField(DLV_FIELD.buyer);
        const fg = ctx.bindField(DLV_FIELD.loaders);
        function errTextOf(field) { return errs[field] ? (field === 'loaders' ? t(dlvErrText(field), [range[0], range[1]]) : t(dlvErrText(field, errs[field]))) : null; }
        function errIdOf(field) { return errs[field] ? dlvErrText(field, errs[field]) : null; }
        // Ошибка снимается, как только поле или группа исправлены (CMP-09): строка уходит на месте, а из сообщения экрана — тихо, чтобы
        // фоновая перерисовка её не вернула. Новые ошибки — только при следующем «Рассчитать».
        function settle(field) {
          C.fieldError(C.fieldId(DLV_FIELD[field]), null);
          const cur = ctx.store.get().ui.message;
          const data = (cur && cur.data) || {};
          const d = data.dlv || { open: true };
          ctx.setMessage(Object.assign({}, data, { dlv: Object.assign({}, d, { errors: (d.errors || []).filter(function (e) { return e.field !== field; }) }) }), { quiet: true });
        }
        // Строка учебного режима — внутри формы, сразу над полем «Адрес получения» (screens.yaml, SCR-B02-E24; заметка TXT-COM-TRAIN-1; design-system.md,
        // CMP-19, исключение по месту; замечания LB-01, LC-12): здесь человек вводит адрес, а строку наверху экрана он бы не увидел.
        if (ctx.params.trainingMode) dChildren.push(C.trainingLine(['TXT-COM-TRAIN-1']));
        // Ошибка у поля снимается, как только человек начал его править (CMP-09; замечание LC-10); новые — при следующем «Рассчитать».
        dChildren.push(C.field({ key: fa.key, value: fa.value, label: t('TXT-B02-E24-F1'), labelTextId: 'TXT-B02-E24-F1', autocomplete: 'off',
          error: errTextOf('address'), errorTextId: errIdOf('address'), invalid: !!errs.address,
          onInput: function (v) { fa.onInput(v); if (errs.address) settle('address'); } }));
        dChildren.push(C.linkRow({ id: 'b02-policy', text: t('TXT-COM-POLICY'), textId: 'TXT-COM-POLICY', href: ctx.routeOf('SCR-V04'),
          onClick: function (e) { e.preventDefault(); ctx.go(ctx.routeOf('SCR-V04')); } }));
        dChildren.push(C.field({ key: ff.key, value: ff.value, inputmode: 'numeric', label: t('TXT-B02-E24-F2'), labelTextId: 'TXT-B02-E24-F2',
          error: errTextOf('floor'), errorTextId: errIdOf('floor'), invalid: !!errs.floor,
          onInput: function (v) { ff.onInput(v); if (errs.floor) settle('floor'); } }));
        const groups = [];
        const liftGroup = C.choiceGroup({ key: fl.key, legend: t('TXT-B02-E24-F3'), legendTextId: 'TXT-B02-E24-F3', value: fl.value, invalid: !!errs.lift,
          options: LIFT.map(function (o) { return { value: o[0], text: t(o[1]), textId: o[1] }; }), onChange: function (v) { fl.onInput(v); if (errs.lift) settle('lift'); } });
        dChildren.push(liftGroup);
        groups.push(['lift', liftGroup]);
        [[fs, 'TXT-B02-E24-F4', 'seller'], [fb, 'TXT-B02-E24-F5', 'buyer']].forEach(function (g) {
          const node = C.choiceGroup({ key: g[0].key, legend: t(g[1]), legendTextId: g[1], value: g[0].value, invalid: !!errs[g[2]],
            options: SIDE.map(function (o) { return { value: o[0], text: t(o[1]), textId: o[1] }; }), onChange: function (v) { g[0].onInput(v); if (errs[g[2]]) settle(g[2]); } });
          dChildren.push(node);
          groups.push([g[2], node]);
        });
        // Ошибка у группы выбора — строкой в конце группы, связана с ней (CMP-06, состояние «ошибка»), при отрисовке.
        groups.forEach(function (g) { if (errs[g[0]]) C.fieldError(C.fieldId(DLV_FIELD[g[0]]), errTextOf(g[0]), errIdOf(g[0]), g[1].parentNode || h('div', null, g[1])); });
        dChildren.push(C.field({ key: fg.key, value: fg.value, inputmode: 'numeric', label: t('TXT-B02-E24-F6', [range[0], range[1]]), labelTextId: 'TXT-B02-E24-F6',
          error: errTextOf('loaders'), errorTextId: errIdOf('loaders'), invalid: !!errs.loaders,
          onInput: function (v) { fg.onInput(v); if (errs.loaders) settle('loaders'); } }));
        dChildren.push(C.button({ id: 'b02-dlv-calc', text: t('TXT-B02-E24-BTN'), textId: 'TXT-B02-E24-BTN', onClick: function () {
          function val(key) { const n = document.getElementById(C.fieldId(key)); return n ? n.value : ''; }
          const fields = (ctx.store.get().ui.fields || {})[ctx.store.get().ui.route] || {};
          const form = { address: val(DLV_FIELD.address), floorInput: val(DLV_FIELD.floor), liftFits: fields[DLV_FIELD.lift] || '',
            seller: fields[DLV_FIELD.seller] || '', buyer: fields[DLV_FIELD.buyer] || '', loadersInput: val(DLV_FIELD.loaders) };
          const r = deliveryCalc(lot, form, { p: ctx.params, catalog: CATALOG });
          // У продавца «по этажам», а этажа или ответа про лифт в лоте нет — ошибка у группы «У продавца» (TXT-B02-E24-ERR-SELLER).
          const errors = r.ok ? [] : (r.errors && r.errors.length ? r.errors : (r.reason === 'seller_floor_unknown' ? [{ field: 'seller', reason: 'floor_unknown' }] : []));
          const cur = ctx.store.get().ui.message;
          ctx.setMessage(Object.assign({}, (cur && cur.data) || m, { dlv: { open: true, errors: errors, quote: r.ok ? r.quote : null } }));
          if (r.ok) { focusId('b02-dlv-result'); return; }
          if (errors.length) {
            const f0 = errors[0].field;
            focusId(C.fieldId(DLV_FIELD[f0]) + (f0 === 'lift' ? '-yes' : (f0 === 'seller' || f0 === 'buyer') ? '-floors' : ''));
          } else focusId('b02-dlv-calc');
        } }));
        if (dlv.quote) {
          const q = dlv.quote;
          const box = C.breakdown({ id: 'b02-dlv-result', rows: [C.para('TXT-B02-E17-1', [C.money(q.transportK)]), C.para('TXT-B02-E17-2', [C.money(q.sellerFloorK)]),
            C.para('TXT-B02-E17-3', [C.money(q.buyerFloorK)])], total: C.para('TXT-B02-E17-4', [C.money(q.totalK, true)]) });
          box.setAttribute('tabindex', '-1');
          box.appendChild(P('TXT-B02-E17-OFF'));
          dChildren.push(box);
        }
      } else {
        dChildren.push(C.button({ id: 'b02-dlv-open', text: t('TXT-B02-E24'), textId: 'TXT-B02-E24', onClick: function () {
          ctx.setMessage(msg({ dlv: { open: true, errors: [] } }));
          focusId(C.fieldId(DLV_FIELD.address));
        } }));
      }
      out.push(C.section({ title: t('TXT-B02-E17-H'), titleTextId: 'TXT-B02-E17-H', children: h('div', { class: 'stack', id: 'b02-delivery' }, dChildren) }));
    }

    // E25, E31: жалоба на лот — пока торги идут; на лот «В сделке» — покупатель этой сделки (FR-LOT-063, D-136).
    const canComplain = trading || (asDeal && lot.state === 'in_deal' && !lot.hidden);
    if (canComplain) {
      const cm = m.complaint || null;
      const cChildren = [];
      if (cm && cm.open) {
        const fc = ctx.bindField('complaint');
        const reasons = C.choiceGroup({ key: fc.key, legend: t('TXT-B02-E25-H'), legendTextId: 'TXT-B02-E25-H', value: fc.value, invalid: !!cm.unchosen,
          options: [{ value: 'r1', text: t('TXT-B02-E25-R1'), textId: 'TXT-B02-E25-R1' }], onChange: function (v) {
            fc.onInput(v);
            C.fieldError(C.fieldId('complaint'), null);
            const cur = ctx.store.get().ui.message;
            const data = (cur && cur.data) || {};
            if (data.complaint && data.complaint.unchosen) ctx.setMessage(Object.assign({}, data, { complaint: { open: true } }), { quiet: true });
          } });
        const reasonsBox = h('div', null, reasons);
        // Причина не выбрана — TXT-B02-E25-ERR-EMPTY у группы «Что нарушено» (screens.yaml, SCR-B02-E25, 2026-11-29; BA-03).
        if (cm.unchosen) C.fieldError(C.fieldId('complaint'), t('TXT-B02-E25-ERR-EMPTY'), 'TXT-B02-E25-ERR-EMPTY', reasonsBox);
        cChildren.push(reasonsBox);
        cChildren.push(C.button({ id: 'b02-complain-send', text: t('TXT-B02-E25-SEND'), textId: 'TXT-B02-E25-SEND', onClick: function () {
          const fields = (ctx.store.get().ui.fields || {})[ctx.store.get().ui.route] || {};
          if (fields.complaint !== 'r1') { ctx.setMessage(msg({ complaint: { open: true, unchosen: true } })); focusId(C.fieldId('complaint') + '-r1'); return; }
          ctx.setMessage(msg({ act: null }), { quiet: true });
          const r = Actions.complain(ctx.store, { lotId: lot.id, buyerId: me, reasonTextId: 'TXT-B02-E25-R1' });
          if (r.ok) {
            fc.clear();
            ctx.setMessage({ complained: lot.id });
            focusId('b02-complained');
            return;
          }
          refuse('complaint', r.reason, COMPLAINT_ERR);
        } }));
      } else {
        cChildren.push(C.button({ id: 'b02-complain-open', text: t('TXT-B02-E25'), textId: 'TXT-B02-E25', onClick: function () {
          ctx.setMessage(msg({ complaint: { open: true } }));
          focusId(C.fieldId('complaint') + '-r1');
        } }));
      }
      cChildren.push(actMsgAt('complaint', COMPLAINT_ERR));
      out.push(h('div', { class: 'block-gap stack', id: 'b02-complaint' }, cChildren));
    }
    return out;
  }
};
