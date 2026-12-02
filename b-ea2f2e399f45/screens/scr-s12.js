// SCR-S12. Экран сделки продавца (screens.yaml; UF-S01 до денег, UF-S07, UF-S08, UF-S09; задания TS6, TS7). Правила — rules/deals.js,
// действия — actions.js; другая сторона и сотрудник — экран ведущего (prototype.md, 8.3, 8.4).
//
// Шаг Ф2б (texts.yaml 2026-11-29): заголовок — TXT-S12-T; седьмой срок — TXT-S12-E03-7; адрес при «продавец привезёт сам» —
// TXT-S12-E04-ADDR-1, -2; свои отметки неявки — TXT-S12-E05-YOU-…, вторая такая же подряд — кнопки нет (О-69); предложение покупателя —
// TXT-S12-E08-IN-BUYER; окно отказа — TXT-S12-E26-CONFIRM-1…3; E27 — подпись и ошибка поля времени; при ошибке без фото подсказки E20
// нет; пропавшие после перезагрузки фото — TXT-PROTO-FILE-LOST-2. Текст ниже — как было до этого шага, где он не противоречит сказанному.
// E07 — строка учебной оплаты первым блоком (CMP-19; FR-PAY-058). E01 — состояние словом (TXT-S12-E01-1…12, CMP-16), у отменённой — «Причина: …»
// (TXT-S12-E01-WHY, cancelReason). E09 — «Вам поставлена отметка о срыве.» без цвета тревоги (FR-BLK-001, FR-BLK-004).
// E02 — цена сделки без удержаний (FR-CAB-004); у отменённой сделки не выводится (О-68). E03 — сроки списком (CMP-13): каждый — строка CMP-12 своим текстом TXT-S12-E03-1…6;
// срок, который уже наступил, стоит со «срок наступил», пока состояние не сменилось. Срок забрать технику после обмана — на SCR-S13-E05
// (строки E03 для него в texts.yaml нет). E08 — предложение продления: от покупателя — до какого времени ответить и пара E22, E23 равного
// веса (CMP-05); своё — «Ждём ответа…»; после продления — новый конец (FR-HND-021). E04 — блок «кто увидит» (CMP-20): до выбора способа —
// когда появится телефон; после — способ и телефон покупателя; после конца сделки — контакты скрыты (FR-HND-033), кроме телефона при
// обмане с техникой у покупателя (FR-DSP-015). Строка адреса при «продавец привезёт сам» (TXT-S12-E04-ADDR) не выводится: у варианта
// {лифт есть | лифта нет} нет своих номеров (возвращено автору текстов). E05 — отметки покупателя «Другая сторона не пришла»,
// «не отвечает» с временем (FR-HND-019). E10 — отметки передачи с фото и временем (FR-HND-023), в том числе приложенные к разбору срыва.
// E06 — состояние выплаты (FR-CAB-005); «не прошла» — блоком ошибки (CMP-09); E28 — учебная карта для выплаты (SCR-C03).
// Действия — только в своих состояниях (FR-CAB-010): E20 «Передал покупателю» — открывает выбор фото (обычная камера телефона), без фото —
// TXT-S12-E20-ERR (FR-HND-009); E21 — предложить продление; E24, E25 — отметки; E26 — окно подтверждения (CMP-18) с последствиями
// (CMP-17; FR-DEAL-011); E27 — в разборе срыва: время передачи (подписано подсказкой) и фото (FR-HND-028); E29 — к претензии (в «Споре»;
// у «Отменена: явный обман» — только с техникой у покупателя).
// no_access: заблокирован — TXT-S12-DENY-BLOCK (деньги поступили) или -2 («Ожидает оплаты»); доступны отметка передачи, отметка к
// разбору и карта для выплаты (FR-BLK-022), остальных действий нет. loading, offline без сервера не возникают (prototype.md, 10.2).
// Поле времени — stable; watch — своя сделка, её лот и всё, что пришло этому участнику (карта, отметки).

import * as Actions from '../actions.js';
import * as Camera from '../capture/camera.js';
import { findDeal, canSellerRefuse, strikesLeftAfter, currentPickupEnd, isFinal, isCancelled, lastOwnMark } from '../rules/deals.js';
import { dealDeadlines } from '../rules/deadlines.js';
import { findLot } from '../rules/lots.js';
import { nodeTitle } from '../rules/catalog.js';
import { CATALOG } from '../data/catalog.js';
import { DEAL_STATE_TEXT, dealStateWord, cancelReason, handoverWord, refuseConfirmText, refuseConfirmId } from '../ui/text.js';
import { durationText } from '../ui/values.js';
import { formatMoment, formatDeadline, fromMsk } from '../time.js';

// Сроки экрана сделки (CMP-13; FR-CAB-009): у седьмого срока — забрать технику у покупателя после подтверждённого обмана — строка
// TXT-S12-E03-7 (решение оркестратора О-61; замечание NH-01).
const DEADLINE_TEXT = Object.freeze({ pay: 'TXT-S12-E03-1', pickup: 'TXT-S12-E03-2', new_pickup: 'TXT-S12-E03-3', claim: 'TXT-S12-E03-4', dispute: 'TXT-S12-E03-5', review: 'TXT-S12-E03-6', fraud_pickup: 'TXT-S12-E03-7' });
// E05: отметки «Другая сторона не пришла» и «не отвечает» — покупателя и свои, своими номерами (texts.yaml 2026-11-29; О-69).
const MARK_TEXT = Object.freeze({
  buyer: { no_show: 'TXT-S12-E05-BUYER-NOSHOW', no_answer: 'TXT-S12-E05-BUYER-NOANSWER' },
  you: { no_show: 'TXT-S12-E05-YOU-NOSHOW', no_answer: 'TXT-S12-E05-YOU-NOANSWER' }
});

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || {};
}

// Время передачи из поля (E27): «ГГГГ-ММ-ДДTЧЧ:ММ» — московское время, как все сроки на экране (prototype.md, раздел 5).
function parseHanded(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(v || ''));
  return m ? fromMsk(+m[1], +m[2], +m[3], +m[4], +m[5], 0) : null;
}

// Снимки сделки и спора из памяти вкладки. Файла нет (вкладку перезагрузили) — на его месте строка TXT-PROTO-FILE-LOST-2 (только
// прототип; prototype.md, раздел 6; замечание SD-12), отметка и её время остаются.
// Подпись каждого фото и видео для программы чтения экрана — номер по порядку в своём списке: «Фото N» (TXT-COM-A11Y-FILE-PHOTO), «Видео N»
// (TXT-COM-A11Y-FILE-VIDEO), счёт фото и видео свой (замечание LC-04). Что это за файлы, говорит строка или заголовок над списком.
// counter — { photo, video }: счёт продолжается по нескольким вызовам одного списка (пояснения продавца — один список стороны).
export function mediaNodes(ctx, list, counter) {
  const n = counter || { photo: 0, video: 0 };
  return (list || []).map(function (x) {
    const video = x.kind === 'video';
    if (video) n.video += 1; else n.photo += 1;
    const label = video ? ctx.t('TXT-COM-A11Y-FILE-VIDEO', [n.video]) : ctx.t('TXT-COM-A11Y-FILE-PHOTO', [n.photo]);
    if (x.placeholder) return ctx.C.trainingPhoto(label);
    const it = ctx.media.get(x.mediaId);
    if (!it) return ctx.h('p', { class: 'report-file-error', 'data-text-id': 'TXT-PROTO-FILE-LOST-2', text: ctx.t('TXT-PROTO-FILE-LOST-2') });
    return video
      ? ctx.h('video', { class: 'lot-media-img', src: it.url, controls: true, playsinline: true, preload: 'metadata', 'aria-label': label })
      : ctx.h('img', { class: 'lot-media-img', src: it.url, alt: label });
  });
}

export default {
  id: 'SCR-S12',
  stable: true,
  guard: function (ctx) {
    const d = findDeal(ctx.state.world, ctx.args[0]);
    if (!d || d.sellerId !== ctx.state.session.userId || !findLot(ctx.state.world, d.lotId)) return { route: ctx.routeOf('SCR-S01') };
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
    const m = ctx.message || {};
    const s = deal.state;
    const ext = (deal.snapshot && deal.snapshot.pickupExtensionMs) || ctx.params.pickupExtensionMs;
    const end = currentPickupEnd(deal);
    const blocked = !!user.blocked;
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function focus(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!/^(INPUT|TEXTAREA|BUTTON|A)$/.test(n.tagName) && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
      n.focus();
    }
    function act(r, okFocus) {
      if (r.ok) { ctx.setMessage(null); focus(okFocus); return; }
      // Отказ правил, для которого у экрана нет слов (состояние сменилось, пока экран открыт): экран перерисован, фокус — на состоянии.
      ctx.setMessage(null);
      focus('s12-state');
    }

    // Заголовок — «Сделка по лоту № {номер_лота}, {категория}» (TXT-S12-T).
    const out = [C.trainingLine(['TXT-COM-TRAIN-2']), h('h1', { tabindex: '-1', 'data-text-id': 'TXT-S12-T', text: t('TXT-S12-T', [lot.number, nodeTitle(CATALOG, lot.categoryId)]) })];

    // E01, E09.
    out.push(h('p', { id: 's12-state', tabindex: '-1', 'data-text-id': DEAL_STATE_TEXT[s] }, C.chip(dealStateWord(s))));
    if (isCancelled(s) && deal.cancel) {
      out.push(P('TXT-S12-E01-WHY', [cancelReason(deal.cancel.cause, deal.cancel.fraudCaseTextId)], { id: 's12-why' }));
      if (deal.cancel.guilty === 'seller') out.push(h('div', { class: 'box', id: 's12-strike' }, P('TXT-S12-E09')));
    }
    if (blocked && !isFinal(s)) out.push(C.refusalBlock([P(deal.paid ? 'TXT-S12-DENY-BLOCK' : 'TXT-S12-DENY-BLOCK-2')], null, 's12-blocked'));

    // E02 — только у неотменённой сделки: у отменённой рядом «Выплаты не будет» (E06), обещания денег нет (решение оркестратора О-68;
    // замечания SD-02, SP-08; DP-01).
    // В «Споре» и «Разборе срыва» — та же сумма с условием «Если сделка будет исполнена…» (TXT-S12-E02-OPEN; screens.yaml, SCR-S12-E02;
    // замечание LB-04): исход разбора ещё не известен.
    const e02 = s === 'dispute' || s === 'failure_review' ? 'TXT-S12-E02-OPEN' : 'TXT-S12-E02';
    if (!isCancelled(s)) out.push(h('div', { class: 'block-gap' }, C.para(e02, [C.money(deal.priceK)])));

    // E03: сроки, ближайший первым (CMP-13).
    const lines = dealDeadlines(deal, ctx.params).filter(function (x) { return DEADLINE_TEXT[x.kind]; });
    if (lines.length) {
      out.push(h('ul', { class: 'plain-list block-gap', id: 's12-deadlines' }, lines.map(function (x) {
        return h('li', null, C.deadline({ textId: DEADLINE_TEXT[x.kind], params: [C.DL_DATE, C.DL_REMAINING], at: x.at, now: now }));
      })));
    }

    // E08, E22, E23.
    const proposal = s === 'awaiting_handover' ? deal.proposal : null;
    if (proposal && proposal.by !== me) {
      // Предложение покупателя на экране продавца — TXT-S12-E08-IN-BUYER (texts.yaml 2026-11-29: вариант своим номером).
      // Заблокированному продавцу — TXT-S12-E08-IN-BUYER-BLOCKED: ответить нельзя, кнопок нет (screens.yaml, SCR-S12-E08, 2026-11-29; О-69, О-93).
      const offer = C.deadline({ textId: blocked ? 'TXT-S12-E08-IN-BUYER-BLOCKED' : 'TXT-S12-E08-IN-BUYER', params: [durationText(ext), C.dateText(formatDeadline(end + ext, now)), C.DL_DATE, C.DL_REMAINING], at: end, now: now });
      offer.id = 's12-ext';
      const parts = [offer];
      if (!blocked) {
        parts.push(C.equalGroup({ labelId: 's12-ext', buttons: [
          { id: 's12-ext-yes', text: t('TXT-S12-E22'), textId: 'TXT-S12-E22', onClick: function () { act(Actions.answerExtension(ctx.store, { dealId: deal.id, by: me, accept: true }), 's12-ext-done'); } },
          { id: 's12-ext-no', text: t('TXT-S12-E23'), textId: 'TXT-S12-E23', onClick: function () { act(Actions.answerExtension(ctx.store, { dealId: deal.id, by: me, accept: false }), 's12-state'); } }
        ] }));
      }
      out.push(h('div', { class: 'box block-gap' }, parts));
    } else if (proposal && proposal.by === me) {
      const mine = C.deadline({ textId: 'TXT-S12-E08-OUT', params: [durationText(ext), C.DL_DATE, C.DL_REMAINING], at: end, now: now });
      mine.id = 's12-ext-out';
      out.push(h('div', { class: 'box block-gap' }, mine));
    } else if (s === 'awaiting_handover' && deal.extended) {
      const yes = C.deadline({ textId: 'TXT-S12-E08-YES', params: [C.DL_DATE, C.DL_REMAINING], at: end, now: now });
      yes.id = 's12-ext-done';
      out.push(h('div', { class: 'box block-gap' }, yes));
    }

    // E04: контакты по правилам сделки (CMP-20).
    const buyer = userOf(w, deal.buyerId);
    let contacts;
    if (s === 'cancelled_fraud' && deal.techAt === 'buyer' && !deal.fraudPickupDone) contacts = [P('TXT-S12-E04-PHONE', [buyer.phone])];
    else if (isFinal(s)) contacts = [P('TXT-S12-E04-AFTER')];
    else if (!deal.method) contacts = [P('TXT-S12-E04-BEFORE')];
    else {
      contacts = [P('TXT-S12-E04-WAY', [handoverWord(deal.method)]), P('TXT-S12-E04-PHONE', [buyer.phone])];
      // «Продавец привезёт сам» — куда везти: адрес, этаж и есть ли лифт (FR-HND-006; TXT-S12-E04-ADDR-1, -2; замечание SD-04). Ответа про
      // этаж или лифт нет — строки нет: слов для такой строки в texts.yaml нет.
      const a = deal.method === 'seller_delivers' ? deal.buyerAddress : null;
      if (a && a.text && a.floor !== null && a.floor !== undefined && (a.liftFits === true || a.liftFits === false)) {
        contacts.push(P(a.liftFits ? 'TXT-S12-E04-ADDR-1' : 'TXT-S12-E04-ADDR-2', [a.text, a.floor], { id: 's12-address' }));
      }
    }
    out.push(h('div', { class: 'block-gap' }, C.whoSees(contacts, { id: 's12-contacts' })));

    // E05: отметки «не пришла», «не отвечает» с временем — покупателя (TXT-S12-E05-BUYER-…) и свои (TXT-S12-E05-YOU-…; О-69), по времени.
    const marks = (deal.marks || []).filter(function (x) { return x.by === deal.buyerId || x.by === me; });
    if (marks.length) {
      out.push(h('ul', { class: 'plain-list block-gap', id: 's12-marks' }, marks.map(function (x, i) {
        const id = MARK_TEXT[x.by === me ? 'you' : 'buyer'][x.kind];
        return h('li', null, C.para(id, [C.dateText(formatMoment(x.at, now))], { id: 's12-mark-' + i, tabindex: '-1' }));
      })));
    }
    const lastMine = lastOwnMark(deal, me);

    // E10: отметки передачи с фото и временем (не меняются).
    const marksOfHandover = [];
    if (deal.handover) marksOfHandover.push({ at: deal.handover.at, media: deal.handover.media, id: 's12-handover-photos' });
    (deal.evidence || []).forEach(function (x, i) { marksOfHandover.push({ at: x.handedAt, media: x.media, id: 's12-evidence-' + i }); });
    marksOfHandover.forEach(function (x) {
      out.push(h('div', { class: 'block-gap' }, [
        C.para('TXT-S12-E10', [C.dateText(formatMoment(x.at, now)), x.media.length]),
        h('div', { class: 'stack', id: x.id }, mediaNodes(ctx, x.media))
      ]));
    });

    // E06, E28: выплата.
    let payout;
    if (isCancelled(s)) payout = 'TXT-S12-E06-2';
    else if (deal.payout === 'paid') payout = 'TXT-S12-E06-6';
    else if (deal.payout === 'failed') payout = 'TXT-S12-E06-5';
    else if (deal.payout === 'sent') payout = 'TXT-S12-E06-4';
    else if (s === 'dispute') payout = 'TXT-S12-E06-7';
    else if (!user.payoutCard) payout = 'TXT-S12-E06-3';
    else payout = 'TXT-S12-E06-1';
    if (payout === 'TXT-S12-E06-5') {
      const e = C.errorBlock([P(payout)]);
      e.id = 's12-payout';
      out.push(h('div', { class: 'block-gap' }, e));
    } else out.push(h('div', { class: 'block-gap' }, P(payout, null, { id: 's12-payout' })));
    if (payout === 'TXT-S12-E06-3' || payout === 'TXT-S12-E06-5') {
      out.push(C.button({ id: 's12-card', text: t('TXT-S12-E28'), textId: 'TXT-S12-E28', onClick: function () { ctx.go(ctx.routeOf('SCR-C03', 'out')); } }));
    }

    const actions = [];
    // Фото вне шагов съёмки видит другая сторона (FR-PRT-033; решение оркестратора О-102): в учебном режиме — строка TXT-COM-TRAIN-1 у кнопки.
    function photoWarning(id) { return C.photoWarning(id, ctx.params.trainingMode); }
    // E20: «Передал покупателю» с фото (обычная камера телефона).
    if (s === 'awaiting_handover' && deal.method) {
      const picker = Camera.filePicker('s12-photo', 'image/*', true, function (file) {
        if (!Camera.kindOk(file, 'image/')) { ctx.setMessage({ handover: 'no_photo' }); focus('s12-handover-err'); return; }
        const id = ctx.media.put(file, {});
        const r = Actions.markHandover(ctx.store, { dealId: deal.id, sellerId: me, media: [{ kind: 'photo', mediaId: id }] });
        if (!r.ok) ctx.media.remove(id);
        if (!r.ok && r.reason === 'no_photo') { ctx.setMessage({ handover: 'no_photo' }); focus('s12-handover-err'); return; }
        act(r, 's12-state');
      }, function () { ctx.setMessage({ handover: 'no_photo' }); focus('s12-handover-err'); });
      // Без фото — одна строка TXT-S12-E20-ERR вместо подсказки TXT-S12-E20-HINT, а не обе (замечание SP-09; CMP-09).
      const noPhoto = m.handover === 'no_photo';
      // Над подсказкой (или ошибкой) — строка о людях и документах в кадре (FR-PRT-033; решение оркестратора О-102; screens.yaml, SCR-S12-E20):
      // ошибка её не заменяет. Кнопка ссылается на оба текста.
      const warn = photoWarning('s12-e20-train');
      actions.push(warn);
      if (noPhoto) {
        const err = C.errorBlock([P('TXT-S12-E20-ERR')]);
        err.id = 's12-handover-err';
        actions.push(err);
      } else actions.push(P('TXT-S12-E20-HINT', null, { id: 's12-e20-hint', class: 'field-hint' }));
      actions.push(C.button({ id: 's12-handover', kind: 'primary', text: t('TXT-S12-E20'), textId: 'TXT-S12-E20', describedBy: warn.id + ' ' + (noPhoto ? 's12-handover-err' : 's12-e20-hint'),
        onClick: function () { Camera.openPicker(document.getElementById('s12-photo')); } }));
      actions.push(picker);
    }
    // E21: предложить продление.
    if (s === 'awaiting_handover' && !blocked && !deal.extended && !deal.proposal && now < end) {
      actions.push(P('TXT-S12-E21-HINT', [durationText(ext)], { id: 's12-e21-hint', class: 'field-hint' }));
      actions.push(C.button({ id: 's12-propose', text: t('TXT-S12-E21'), textId: 'TXT-S12-E21', describedBy: 's12-e21-hint',
        onClick: function () { act(Actions.proposeExtension(ctx.store, { dealId: deal.id, by: me }), 's12-ext-out'); } }));
    }
    // E24, E25: после нажатия — своя строка с временем (E05), фокус на ней; пока последняя своя отметка — та же, кнопки этой отметки нет
    // (вторая такая же подряд не принимается; решение оркестратора О-69, замечание SD-07).
    function markDone(r) {
      if (!r.ok) { act(r, 's12-state'); return; }
      ctx.setMessage(null);
      const list = (findDeal(ctx.store.get().world, deal.id).marks || []).filter(function (x) { return x.by === deal.buyerId || x.by === me; });
      focus('s12-mark-' + (list.length - 1));
    }
    if (s === 'awaiting_handover' && !blocked) {
      if (!(lastMine && lastMine.kind === 'no_show')) actions.push(C.button({ id: 's12-noshow', text: t('TXT-S12-E24'), textId: 'TXT-S12-E24', onClick: function () { markDone(Actions.markOther(ctx.store, { dealId: deal.id, by: me, kind: 'no_show' })); } }));
      if (!(lastMine && lastMine.kind === 'no_answer')) actions.push(C.button({ id: 's12-noanswer', text: t('TXT-S12-E25'), textId: 'TXT-S12-E25', onClick: function () { markDone(Actions.markOther(ctx.store, { dealId: deal.id, by: me, kind: 'no_answer' })); } }));
    }
    // E27: отметка передачи к разбору срыва — время передачи и фото.
    if (s === 'failure_review') {
      // E27: поле времени подписано (TXT-S12-E27-TIME); неверное или пустое время — TXT-S12-E27-ERR у поля с моментом перехода в «Ожидает
      // передачи» (TXT-DL-05), исчезает, как только время исправлено; без фото — TXT-S12-E20-ERR (замечание SD-10; FR-HND-028).
      const f = ctx.bindField('handed');
      let handedAt = null;
      const timeOk = function (v) { const at = parseHanded(v); const cur = findDeal(ctx.store.get().world, deal.id); return at !== null && !!cur && at >= cur.paidAt && at <= ctx.clock.now() ? at : null; };
      const timeErr = t('TXT-S12-E27-ERR', [formatMoment(deal.paidAt, now)]);
      const picker = Camera.filePicker('s12-evidence-photo', 'image/*', true, function (file) {
        if (handedAt === null) return;
        if (!Camera.kindOk(file, 'image/')) { ctx.setMessage({ evidence: 'no_photo' }); focus('s12-evidence-err'); return; }
        const id = ctx.media.put(file, {});
        const r = Actions.attachEvidence(ctx.store, { dealId: deal.id, sellerId: me, handedAt: handedAt, media: [{ kind: 'photo', mediaId: id }] });
        if (r.ok) { f.clear(); ctx.setMessage(null); focus('s12-state'); return; }
        ctx.media.remove(id);
        ctx.setMessage(r.reason === 'no_photo' ? { evidence: 'no_photo' } : { evidence: 'bad_time' });
        focus(r.reason === 'no_photo' ? 's12-evidence-err' : C.fieldId('handed'));
      }, function () { ctx.setMessage({ evidence: 'no_photo' }); focus('s12-evidence-err'); });
      const badTime = m.evidence === 'bad_time';
      const field = C.field({ key: 'handed', value: f.value, label: t('TXT-S12-E27-TIME'), labelTextId: 'TXT-S12-E27-TIME', describedBy: 's12-e27-hint',
        error: badTime ? timeErr : null, errorTextId: badTime ? 'TXT-S12-E27-ERR' : null,
        onInput: function (v) {
          f.onInput(v);
          if (ctx.message && ctx.message.evidence === 'bad_time' && timeOk(v) !== null) { C.fieldError(C.fieldId('handed'), null); ctx.setMessage(null, { quiet: true }); }
        } });
      field.querySelector('input').setAttribute('type', 'datetime-local');
      // Над подсказкой (и над ошибкой без фото) — строка о людях и документах в кадре, как у E20 (FR-PRT-033; О-102; SCR-S12-E27).
      const warn = photoWarning('s12-e27-train');
      actions.push(warn);
      const noPhoto = m.evidence === 'no_photo';
      if (noPhoto) {
        const err = C.errorBlock([P('TXT-S12-E20-ERR')]);
        err.id = 's12-evidence-err';
        actions.push(err);
      }
      actions.push(P('TXT-S12-E27-HINT', null, { id: 's12-e27-hint', class: 'field-hint' }), field, C.button({ id: 's12-evidence', text: t('TXT-S12-E27'), textId: 'TXT-S12-E27',
        describedBy: [warn.id, noPhoto ? 's12-evidence-err' : null, 's12-e27-hint'].filter(Boolean).join(' '), onClick: function () {
        // FR-HND-028: не раньше «Ожидает передачи» и не позже, чем сейчас.
        const at = timeOk(document.getElementById(C.fieldId('handed')).value);
        if (at === null) { ctx.setMessage({ evidence: 'bad_time' }); focus(C.fieldId('handed')); return; }
        handedAt = at;
        Camera.openPicker(document.getElementById('s12-evidence-photo'));
      } }), picker);
    }
    // E29: к претензии — в «Споре» или «Отменена: явный обман» с техникой у покупателя (screens.yaml, SCR-S12-E29; замечание SD-09).
    if (s === 'dispute' || (s === 'cancelled_fraud' && deal.claim && deal.techAt === 'buyer')) {
      actions.push(C.button({ id: 's12-claim', text: t('TXT-S12-E29'), textId: 'TXT-S12-E29', onClick: function () { ctx.go(ctx.routeOf('SCR-S13', deal.id)); } }));
    }
    // E26: отказ от сделки — окно подтверждения с последствиями (CMP-18, CMP-17).
    if (canSellerRefuse(deal) && !blocked) {
      actions.push(C.button({ id: 's12-refuse', text: t('TXT-S12-E26'), textId: 'TXT-S12-E26', onClick: function () {
        C.confirmDialog({
          title: t('TXT-S12-E26'),
          body: [(function () {
            // TXT-S12-E26-CONFIRM-1…3 — вариант своим номером по числу отметок, которые останутся до порога (FR-DEAL-011).
            const left = strikesLeftAfter(userOf(ctx.store.get().world, me), ctx.params);
            return C.commitment([h('p', { 'data-text-id': refuseConfirmId(left), text: refuseConfirmText(left) })], null);
          })()],
          returnTo: function () { return document.getElementById('s12-refuse'); },
          buttons: [
            { text: t('TXT-S12-E26'), kind: 'primary', onClick: function (close) {
              close();
              act(Actions.sellerRefuse(ctx.store, { dealId: deal.id, sellerId: me }), 's12-state');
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
