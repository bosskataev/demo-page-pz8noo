// SCR-S08. Мой лот — ход торгов и вопросы (screens.yaml; UF-S01, UF-S04, UF-C03; задания TS4, TS5).
// Лот участника — тот же объект учебного мира, что черновик и опубликованный лот (README, «Черновик лота»).
//
// Заголовок h1 — «Лот № {номер_лота}, {категория}» (TXT-S08-T; категория — nodeTitle, FR-CAT-007). E01 — состояние словом
// (TXT-S08-E01-1…9, CMP-16); сразу после «Опубликовать» фокус на нём (data-autofocus): человек слышит, что лот «На торгах» (TS4; SQ-02).
// Шаг Ф2б (texts.yaml 2026-11-29): E21, E22 — кнопка открывает поле с подписью, подсказкой и «Сохранить…»; E20 — поле с подписью
// «Ваш ответ», пустой ответ — TXT-S08-E20-EMPTY у поля; E24-4 у «Не продан» — SCR-S10; states.other — TXT-S08-OTH-CANCEL-STAFF, -PDN;
// E06 у лота «В сделке» — TXT-S08-E06-DEAL; скрытый сотрудником вопрос не показывается (FR-QNA-012); файл, который не открылся, —
// TXT-S08-ERR-FILE (CMP-23). Текст ниже — как было до этого шага, где он не противоречит сказанному.
// E02 — текущая цена и число ставок или «Ставок нет»; окончание «МСК» с остатком (CMP-12) и правило продления (TXT-DL-06),
// после продления — «Торги продлены. Новое окончание — …» (TXT-DL-07). Пока лот скрыт по жалобе, окончания нет: время торгов
// стоит (E06); после проверки — E07 вместо строки окончания (новое окончание с остатком).
// E03 — история ставок списком, новые сверху: «Участник N · сумма · момент» (CMP-21; FR-AUC-038), без имён.
// E04 — своя минимальная цена (покупатели её не видят) и «купить сейчас». E21 — поле под строкой E04 (подписано ею), «Снизить
// или убрать минимальную цену» — только пока лот на торгах и минимальная задана (задать нельзя, FR-LOT-028); пусто — убрать.
// E22 — «купить сейчас», только пока ставок нет (FR-LOT-029, FR-LOT-030). E23 «Снять лот» — обычная кнопка; со ставками — отказ
// с причиной (FR-LOT-025). Ошибки цены — словами SCR-S07 (те же правила и пределы, FR-LOT-009…011): своих у SCR-S08 нет.
// E05 — вопросы с «Автор вопроса N» (CMP-41), пометки «контакт скрыт», «адрес скрыт» (CMP-33); ответ под вопросом. E20 — у
// вопроса без ответа, пока лот на торгах: поле (подписано текстом вопроса), пояснение и «Ответить» (FR-QNA-005…015).
// E06, E07 — жалоба: срок проверки с остатком; после проверки — новое окончание (FR-LOT-050, FR-LOT-051, FR-LOT-053).
// E08 — новые торги после отмены сделки по вине покупателя (шаг С4: TXT-S08-E08-1); E10 — числа отметок «только на утилизацию»
// здесь нет (FR-AUC-035).
// E09 — отчёт только просмотр, тот же вид, что SCR-S06 (CMP-23, published): пропавший после перезагрузки файл —
// TXT-PROTO-FILE-LOST. E24 — по состоянию: «Продолжить съёмку», «Решить по ставке», «К сделке»; у «Не продан» слов нет.
// Состояния: empty — «Ставок нет», «Вопросов пока нет.»; error — у поля; loading, offline не возникают (prototype.md, 10.2).
// Торги отменены сотрудником или из-за отзыва согласия — состояние словом; строку TXT-S08-OTH-CANCEL код не выводит: вариант
// {…} без своего номера (вопрос автору текстов). no_access «Заблокирован…» — TXT-S08-DENY-BLOCK у лота, чьи торги отменены блокировкой
// продавца (кнопка ведущего 66 — по правилам блокировки, О-71). Ошибка «длиннее 1 000 знаков» живёт только при поле ответа (SC-01).
// watch — свой лот и его сделка (README, раздел 5). Поля — stable.

import * as Actions from '../actions.js';
import { findLot } from '../rules/lots.js';
import { nodeTitle } from '../rules/catalog.js';
import { participantLabels, currentPrice } from '../rules/auction.js';
import { priceCeiling } from '../rules/money.js';
import { questionLabels, pendingComplaint, visibleQuestions } from '../rules/live.js';
import { reportItems, protocolComplete } from '../rules/capture.js';
import { CATALOG } from '../data/catalog.js';
import { PROTOCOL } from '../data/protocol.js';
import { LOT_STATE_TEXT, lotStateWord } from '../ui/text.js';
import { durationText } from '../ui/values.js';
import { formatMoment, mskParts, monthWord } from '../time.js';

function dealOfLot(world, lotId) {
  const list = (world.deals || []).filter(function (d) { return d.lotId === lotId; });
  return list.length ? list[list.length - 1] : null;
}

// Число знаков в строке «сейчас {N}» — разряды через неразрывный пробел, как в «1 000» текста.
function count(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

const MIN_ERR = Object.freeze({ cannot_set: 'TXT-S08-E21-ERR', cannot_raise: 'TXT-S08-E21-ERR', below_start: 'TXT-S07-ERR-LOW',
  not_whole_rubles: 'TXT-S07-ERR-WHOLE', not_a_number: 'TXT-S07-ERR-WHOLE' });
const BUY_ERR = Object.freeze({ has_bids: 'TXT-S08-E22-ERR', below_start: 'TXT-S07-ERR-LOW', above_ceiling: 'TXT-S07-ERR-HIGH',
  buy_now_below_min: 'TXT-S07-ERR-BUYNOW', not_whole_rubles: 'TXT-S07-ERR-WHOLE', not_a_number: 'TXT-S07-ERR-WHOLE' });
const ANSWER_ERR = Object.freeze({ too_long: 'TXT-S08-E20-LONG', answered: 'TXT-S08-ERR-ANSWERED', not_trading: 'TXT-S08-ERR-NOTRADE', empty: 'TXT-S08-E20-EMPTY' });

export default {
  id: 'SCR-S08',
  stable: true,
  guard: function (ctx) {
    const lot = findLot(ctx.state.world, ctx.args[0]);
    if (!lot || lot.sellerId !== ctx.state.session.userId || !nodeTitle(CATALOG, lot.categoryId)) return { route: ctx.routeOf('SCR-S01') };
    return null;
  },
  watch: function (scope, ctx) {
    const id = ctx.args[0];
    if ((scope.lotIds || []).indexOf(id) >= 0) return true;
    const deal = dealOfLot(ctx.state.world, id);
    return !!deal && (scope.dealIds || []).indexOf(deal.id) >= 0;
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const now = ctx.now;
    const lot = findLot(ctx.state.world, ctx.args[0]);
    if (!lot) return [h('h1', { tabindex: '-1' })];
    const m = ctx.message || {};
    const snap = lot.snapshot || ctx.params;
    const typed = (ctx.state.ui.fields || {})[ctx.state.ui.route] || {};
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    // Фокус после действия (README, раздел 6): на строке итога или отказа, на поле с ошибкой, иначе на заголовке.
    function focusId(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!/^(INPUT|TEXTAREA|BUTTON|A)$/.test(n.tagName) && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
      n.focus();
    }

    // E01: после «Опубликовать» — фокус на состоянии один раз (README, раздел 1: data-autofocus только при первом показе).
    const first = !!m.published && !m.publishedFocused;
    if (first) ctx.setMessage(Object.assign({}, m, { publishedFocused: true }), { quiet: true });
    const state = h('p', { id: 's08-state', tabindex: '-1', 'data-text-id': LOT_STATE_TEXT[lot.state], 'data-autofocus': first ? '' : null }, C.chip(lotStateWord(lot.state)));
    // Заголовок — «Лот № {номер_лота}, {категория}» (TXT-S08-T; категория — узел каталога, FR-CAT-007).
    const head = [h('h1', { tabindex: '-1', 'data-lot-title': '', 'data-text-id': 'TXT-S08-T', text: t('TXT-S08-T', [lot.number, nodeTitle(CATALOG, lot.categoryId)]) }), state];

    // E24-1: черновик — «Продолжить съёмку»: все обязательные шаги сделаны — отчёт SCR-S06, иначе съёмка (О-52; FR-PRT-022).
    if (lot.state === 'draft') {
      const done = protocolComplete(PROTOCOL, (lot.report && lot.report.answers) || {});
      return head.concat([h('div', { class: 'block-gap' }, C.button({ id: 's08-continue', text: t('TXT-S08-E24-1'), textId: 'TXT-S08-E24-1',
        onClick: function () { ctx.go(ctx.routeOf(done ? 'SCR-S06' : 'SCR-S05', lot.id)); } }))]);
    }

    const trading = lot.state === 'on_auction';
    const hidden = trading && !!lot.hidden;
    const pending = pendingComplaint(lot);
    const out = head.slice();

    // no_access «Заблокирован»: торги лота отменены блокировкой продавца, лот «Закрыт» (FR-BLK-016; rules/consent.js, blockUser;
    // решение оркестратора О-71) — отказ без цвета тревоги (CMP-10).
    if (lot.state === 'closed' && lot.closedReason === 'blocked' && lot.closedFrom === 'on_auction') {
      out.push(C.refusalBlock([P('TXT-S08-DENY-BLOCK')], null, 's08-blocked'));
    }
    // no_access: лот ждал решения по ставке в момент блокировки продавца — «Закрыт» без сделки (FR-BLK-017; TXT-S08-DENY-BLOCK-2;
    // замечание RG-02, шаг Г1).
    if (lot.state === 'closed' && lot.closedReason === 'blocked' && lot.closedFrom === 'awaiting_seller') {
      out.push(C.refusalBlock([P('TXT-S08-DENY-BLOCK-2')], null, 's08-blocked'));
    }
    // states.other: торги отменены сотрудником — состояние и причина (FR-AUC-017; TXT-S08-OTH-CANCEL-STAFF); из-за отзыва согласия —
    // что согласие отозвано и лот «Закрыт» (FR-REG-058, FR-REG-060; TXT-S08-OTH-CANCEL-PDN; texts.yaml 2026-11-29).
    if (lot.state === 'withdrawn_staff' && lot.withdrawReasonTextId) out.push(C.refusalBlock([P('TXT-S08-OTH-CANCEL-STAFF', [t(lot.withdrawReasonTextId)])], null, 's08-cancelled'));
    if (lot.state === 'closed' && lot.closedReason === 'consent_revoked' && lot.closedFrom === 'on_auction') out.push(C.refusalBlock([P('TXT-S08-OTH-CANCEL-PDN')], null, 's08-cancelled'));
    // E06 у лота «В сделке», скрытого по жалобе (FR-LOT-063, FR-LOT-064; TXT-S08-E06-DEAL): срок проверки, сделка идёт как обычно; торгов нет.
    if (lot.state === 'in_deal' && lot.hidden && pending) {
      out.push(h('div', { class: 'box', id: 's08-hidden' }, C.deadline({ textId: 'TXT-S08-E06-DEAL', params: [C.DL_DATE, C.DL_REMAINING], at: pending.until, now: now })));
    }

    // E08 (шаг С4): сделка отменена по вине покупателя — новые торги с теми же условиями (FR-LOT-041, FR-DEAL-009; rules/deals.js ставит
    // relaunchedAt). Строка TXT-S08-E08-2 (цена снята для новых торгов, FR-LOT-057) не возникает: условия лота те же и допустимы.
    if (trading && lot.relaunchedAt !== undefined && lot.relaunchedAt !== null) out.push(h('div', { class: 'box', id: 's08-relaunched' }, P('TXT-S08-E08-1')));

    // E06 / E07: жалоба на проверке — срок проверки; проверка закончена — новое окончание.
    if (hidden && pending) {
      out.push(h('div', { class: 'box', id: 's08-hidden' }, C.deadline({ textId: 'TXT-S08-E06', params: [C.DL_DATE, C.DL_REMAINING], at: pending.until, now: now })));
    }
    const resumed = trading && !hidden && lot.resumedAt !== undefined && lot.resumedAt !== null;
    if (resumed) {
      out.push(h('div', { class: 'box', id: 's08-resumed' }, C.deadline({ textId: 'TXT-S08-E07', params: [C.DL_DATE, C.DL_REMAINING], at: lot.endsAt, now: now })));
    }

    // E02.
    const cur = currentPrice(lot);
    out.push(h('div', { class: 'block-gap', id: 's08-auction' }, [
      cur !== null ? C.para('TXT-S08-E02-PRICE', [C.money(cur), lot.bids.length]) : P('TXT-S08-E02-NOBID'),
      trading && !hidden && !resumed ? C.deadline({ textId: 'TXT-S08-E02-END', params: [C.DL_DATE, C.DL_REMAINING], at: lot.endsAt, now: now }) : null,
      trading && !hidden && lot.extended ? C.deadline({ textId: 'TXT-DL-07', params: [C.DL_DATE], at: lot.endsAt, now: now, noRemaining: true }) : null,
      trading && !hidden ? P('TXT-DL-06', [durationText(snap.extensionWindowMs), durationText(snap.extensionLengthMs)]) : null
    ]));

    // E24-2, E24-3.
    if (lot.state === 'awaiting_seller') {
      out.push(h('div', { class: 'block-gap' }, C.button({ id: 's08-decide', text: t('TXT-S08-E24-2'), textId: 'TXT-S08-E24-2',
        onClick: function () { ctx.go(ctx.routeOf('SCR-S09', lot.id)); } })));
    }
    const deal = lot.state === 'in_deal' ? dealOfLot(ctx.state.world, lot.id) : null;
    if (deal) {
      out.push(h('div', { class: 'block-gap' }, C.button({ id: 's08-deal', text: t('TXT-S08-E24-3'), textId: 'TXT-S08-E24-3',
        onClick: function () { ctx.go(ctx.routeOf('SCR-S12', deal.id)); } })));
    }
    // E24-4: у лота «Не продан» — экран непроданного лота SCR-S10 (решение оркестратора О-69; замечание SC-04).
    if (lot.state === 'unsold') {
      out.push(h('div', { class: 'block-gap' }, C.button({ id: 's08-unsold', text: t('TXT-S08-E24-4'), textId: 'TXT-S08-E24-4',
        onClick: function () { ctx.go(ctx.routeOf('SCR-S10', lot.id)); } })));
    }

    // E03: история ставок, новые сверху.
    if (lot.bids.length) {
      const labels = participantLabels(lot);
      out.push(C.section({ title: t('TXT-S08-E03-H'), titleTextId: 'TXT-S08-E03-H', children: h('ul', { class: 'bid-list', id: 's08-bids' },
        lot.bids.slice().reverse().map(function (b) {
          return h('li', null, C.para('TXT-S08-E03-ROW', [labels[b.bidderId], C.money(b.amountK), C.dateText(formatMoment(b.at, now))]));
        })) }));
    }

    // E04 и E21…E23.
    // Строка цены — сразу над своим полем и кнопкой: поле подписано этой строкой.
    const conditions = [];
    const minLine = lot.minPriceK !== null && lot.minPriceK !== undefined ? C.para('TXT-S08-E04', [C.money(lot.minPriceK)], { id: 's08-min' }) : null;
    const buyLine = lot.buyNowK !== null && lot.buyNowK !== undefined ? C.para('TXT-S08-E04-2', [C.money(lot.buyNowK)], { id: 's08-buynow' }) : null;
    if (minLine) conditions.push(minLine);

    function errorOf(field, table) {
      const e = m.cond && m.cond.field === field ? m.cond : null;
      if (!e) return null;
      const id = table[e.reason] || null;
      let text = null;
      if (id === 'TXT-S07-ERR-LOW') text = t(id, [C.formatMoney(snap.startPriceK)]);
      else if (id === 'TXT-S07-ERR-HIGH') text = t(id, [C.formatMoney(priceCeiling(snap)), C.formatMoney(snap.paymentLimitK)]);
      else if (id) text = t(id);
      return { id: id, text: text };
    }
    // E21, E22: кнопка открывает поле с видимой подписью и подсказкой и своей кнопкой сохранения (TXT-S08-E21-FIELD, -HINT, -SAVE;
    // TXT-S08-E22-FIELD, -HINT, -SAVE; texts.yaml 2026-11-29). Открытое поле — в сообщении экрана (open), пока человек на экране.
    const opened = m.open || {};
    function openField(field, key) {
      const next = Object.assign({}, opened);
      next[field] = true;
      ctx.setMessage({ open: next });
      focusId(C.fieldId(key));
    }
    function closedOpen(field) {
      const next = Object.assign({}, opened);
      delete next[field];
      return Object.keys(next).length ? { open: next } : null;
    }
    function priceField(key, current, field, table, ids) {
      const f = ctx.bindField(key);
      const e = errorOf(field, table);
      const value = Object.prototype.hasOwnProperty.call(typed, key) ? f.value : (current === null || current === undefined ? '' : String(current / 100));
      // Ошибка цены снимается, как только человек начал править поле (CMP-09; замечание LC-10), — и из сообщения экрана.
      return { f: f, node: C.field({ key: key, value: value, inputmode: 'numeric', label: t(ids[0]), labelTextId: ids[0], hint: t(ids[1]), hintTextId: ids[1],
        onInput: function (v) {
          f.onInput(v);
          const cur = ctx.store.get().ui.message;
          if (cur && cur.data && cur.data.cond && cur.data.cond.field === field) ctx.setMessage(Object.assign({}, cur.data, { cond: null }), { quiet: true });
        }, error: e && e.text ? e.text : null, errorTextId: e ? e.id : null, invalid: !!e }) };
    }
    function change(action, key, field, f, openId) {
      const input = document.getElementById(C.fieldId(key)).value;
      const r = action(ctx.store, { lotId: lot.id, sellerId: ctx.store.get().session.userId, input: input });
      if (r.ok) {
        f.clear();
        ctx.setMessage(closedOpen(field));
        focusId(openId);
        return;
      }
      ctx.setMessage({ open: opened, cond: { field: field, reason: r.reason } });
      focusId(C.fieldId(key));
    }

    if (trading) {
      if (lot.minPriceK !== null && lot.minPriceK !== undefined) {
        if (opened.min) {
          const pf = priceField('min', lot.minPriceK, 'min', MIN_ERR, ['TXT-S08-E21-FIELD', 'TXT-S08-E21-HINT']);
          conditions.push(pf.node, C.button({ id: 's08-min-save', text: t('TXT-S08-E21-SAVE'), textId: 'TXT-S08-E21-SAVE',
            onClick: function () { change(Actions.changeMinPrice, 'min', 'min', pf.f, 's08-min-open'); } }));
        } else {
          conditions.push(C.button({ id: 's08-min-open', text: t('TXT-S08-E21'), textId: 'TXT-S08-E21', onClick: function () { openField('min', 'min'); } }));
        }
      }
      if (buyLine) conditions.push(buyLine);
      if (!lot.bids.length) {
        if (opened.buynow) {
          const pb = priceField('buynow', lot.buyNowK, 'buynow', BUY_ERR, ['TXT-S08-E22-FIELD', 'TXT-S08-E22-HINT']);
          conditions.push(pb.node, C.button({ id: 's08-buynow-save', text: t('TXT-S08-E22-SAVE'), textId: 'TXT-S08-E22-SAVE',
            onClick: function () { change(Actions.changeBuyNow, 'buynow', 'buynow', pb.f, 's08-buynow-open'); } }));
        } else {
          conditions.push(C.button({ id: 's08-buynow-open', text: t('TXT-S08-E22'), textId: 'TXT-S08-E22', onClick: function () { openField('buynow', 'buynow'); } }));
        }
      }
      if (m.withdraw === 'has_bids') conditions.push(C.refusalBlock([P('TXT-S08-E23-ERR')], null, 's08-withdraw-msg'));
      // E23: «Снять лот» — окно подтверждения CMP-18 с последствием до нажатия (TXT-S08-E23-CONFIRM, кнопки TXT-S08-E23-YES и «Отмена»;
      // screens.yaml, SCR-S08-E23; замечания LB-03, LC-16). Ставка уже есть — отказ сразу, без окна: снять такой лот нельзя (FR-LOT-025).
      function withdraw() {
        const r = Actions.withdrawLot(ctx.store, { lotId: lot.id, sellerId: ctx.store.get().session.userId });
        if (r.ok) { ctx.setMessage(null); focusId('s08-state'); return; }
        if (r.reason === 'has_bids') {
          ctx.setMessage({ withdraw: 'has_bids' });
          const box = document.getElementById('s08-withdraw-msg');
          if (box) { box.setAttribute('tabindex', '-1'); box.focus(); }
          return;
        }
        ctx.setMessage(null);
        focusId('s08-state');
      }
      conditions.push(C.button({ id: 's08-withdraw', text: t('TXT-S08-E23'), textId: 'TXT-S08-E23', onClick: function () {
        const cur = findLot(ctx.store.get().world, lot.id);
        if (!cur || cur.state !== 'on_auction' || (cur.bids || []).length) { withdraw(); return; }
        C.confirmDialog({
          title: t('TXT-S08-E23-CONFIRM', [cur.number]),
          body: [],
          returnTo: function () { return document.getElementById('s08-withdraw'); },
          buttons: [
            { text: t('TXT-S08-E23-YES'), kind: 'primary', onClick: function (close) { close(); withdraw(); } },
            { text: t('TXT-COM-CANCEL') }
          ]
        });
      } }));
    } else if (buyLine) conditions.push(buyLine);
    if (conditions.length) out.push(h('div', { class: 'block-gap stack', id: 's08-conditions' }, conditions));

    // E05, E20: вопросы и ответы. Вопрос, скрытый сотрудником, продавец не видит, ответ — тоже (FR-QNA-012; О-59).
    const questions = visibleQuestions(lot);
    const authors = questionLabels(lot);
    function segmentsNode(segments) {
      return segments.map(function (s) {
        if (s.type === 'contact') return C.reportMark('TXT-S08-E05-HIDDEN-1');
        if (s.type === 'address') return C.reportMark('TXT-S08-E05-HIDDEN-2');
        return s.text;
      });
    }
    function questionItem(q) {
      const textId = 'q-' + q.id + '-text';
      const key = 'answer-' + q.id;
      const mine = m.answer && m.answer.qid === q.id ? m.answer : null;
      const children = [
        P('TXT-S08-E05-AUTHOR', [authors[q.authorId]]),
        h('p', { class: 'qa-text', id: textId }, segmentsNode(q.segments || []))
      ];
      if (q.answer) {
        children.push(h('div', { class: 'qa-answer', id: 'q-' + q.id + '-answer', tabindex: '-1' }, h('p', null, segmentsNode(q.answer.segments || []))));
        if (m.answered === q.id && m.hidden) children.push(h('div', { class: 'box', id: 's08-answer-hidden', role: 'status', tabindex: '-1' }, P('TXT-S08-E20-HIDDEN')));
      }
      const open = !q.answer && trading;
      let errText = null;
      let errId = null;
      if (mine && ANSWER_ERR[mine.reason]) {
        errId = ANSWER_ERR[mine.reason];
        errText = errId === 'TXT-S08-E20-LONG' ? t(errId, [count(mine.n)]) : t(errId);
      }
      if (open) {
        const f = ctx.bindField(key);
        // Поле подписано видимо (TXT-S08-E20-FIELD) и связано с текстом вопроса; пустой ответ — TXT-S08-E20-EMPTY у поля, исчезает, как
        // только в поле появился текст (замечания SC-10, SP-07).
        children.push(C.field({ key: key, value: f.value, multiline: true, label: t('TXT-S08-E20-FIELD'), labelTextId: 'TXT-S08-E20-FIELD', describedBy: textId,
          hint: t('TXT-S08-E20-HINT'), hintTextId: 'TXT-S08-E20-HINT',
          onInput: function (v) {
            f.onInput(v);
            // Любая ошибка ответа (пустой, длиннее предела) снимается, как только человек начал править поле (CMP-09; замечание LC-10).
            if (mine) { C.fieldError(C.fieldId(key), null); ctx.setMessage(null, { quiet: true }); }
          }, error: errText, errorTextId: errId, invalid: !!mine }));
        children.push(C.button({ id: 'answer-' + q.id, text: t('TXT-S08-E20'), textId: 'TXT-S08-E20', onClick: function () {
          const text = document.getElementById(C.fieldId(key)).value;
          // Прежняя ошибка стирается до изменения мира: перерисовка после принятого ответа не должна показать старый отказ (SC-01).
          ctx.setMessage(null, { quiet: true });
          const r = Actions.answerQuestion(ctx.store, { lotId: lot.id, questionId: q.id, sellerId: ctx.store.get().session.userId, text: text });
          if (r.ok) {
            f.clear();
            ctx.setMessage(r.hidden ? { answered: q.id, hidden: true } : null);
            focusId(r.hidden ? 's08-answer-hidden' : 'q-' + q.id + '-answer');
            return;
          }
          ctx.setMessage({ answer: { qid: q.id, reason: r.reason, n: r.n } });
          if (document.getElementById(C.fieldId(key))) focusId(C.fieldId(key)); else focusId('q-' + q.id + '-err');
        } }));
      } else if (errText && mine.reason !== 'too_long' && mine.reason !== 'empty') {
        // Поля уже нет (ответ появился или торги закончились, пока экран был открыт) — причина отказа строкой у вопроса. Отказ
        // «длиннее 1 000 знаков» относится к полю: поля нет — нет и отказа (замечание SC-01).
        children.push(C.refusalBlock([h('p', { 'data-text-id': errId, text: errText })], null, 'q-' + q.id + '-err'));
      }
      return h('li', { 'data-question': q.id }, children);
    }
    out.push(C.section({ title: t('TXT-S08-E05-H'), titleTextId: 'TXT-S08-E05-H', children: questions.length
      ? h('ul', { class: 'qa-list', id: 's08-questions' }, questions.map(questionItem))
      : P('TXT-S08-E05-EMPTY') }));

    // E09: отчёт — только просмотр (CMP-23, published).
    const answers = (lot.report && lot.report.answers) || {};
    const category = nodeTitle(CATALOG, lot.categoryId);
    const meta = [lot.district ? C.para('TXT-S06-E05-1', [category, PROTOCOL.title, lot.district]) : C.para('TXT-PROTO-S06-NODIST', [category, PROTOCOL.title])];
    if (lot.publishedAt !== undefined && lot.publishedAt !== null) {
      const d = mskParts(lot.publishedAt);
      meta.push(C.para('TXT-S06-E05-3', [d.d, monthWord(d.mo), d.y]));
    }
    out.push(h('div', { class: 'block-gap' }, [
      P('TXT-S08-E09', null, { class: 'field-hint' }),
      C.lotReport({ id: 's08-report', items: reportItems(PROTOCOL, answers), meta: meta, published: true,
        mediaSrc: function (x) { const it = ctx.media.get(x.mediaId); return it ? it.url : null; } })
    ]));
    return out;
  }
};
