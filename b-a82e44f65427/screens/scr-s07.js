// SCR-S07. Условия лота, правила и публикация (screens.yaml; UF-S01; задание TS4). Вид к пилоту — E03 и E08 (prototype.md, 2.3).
// E01 — минимальная цена по желанию, целыми рублями, покупатели её не видят; пояснение со стартовой ценой; потолок называется
// только в ошибке (FR-LOT-006, FR-LOT-007, FR-LOT-011). E02 — «купить сейчас» по желанию (FR-LOT-008). Объяснения слов —
// TXT-COM-TERM-3, TXT-COM-TERM-4 (D-194). E03 — что делает продажу обязательной, тем же шрифтом, что поля (FR-LOT-079; вид к
// пилоту). E04 — стартовая цена и длительность торгов из параметров, длительность без «МСК» (FR-AUC-004, FR-AUC-001).
// E05 — для продавца бесплатно, комиссию платит покупатель, залога и штрафа нет (FR-LOT-013, FR-BLK-023). E06 — торги без
// ставок (SOL-S15). E07 — отметка «Принимаю правила площадки» и ссылка на правила — только при первом лоте (FR-LOT-014,
// FR-REG-042). E08 — отметка «Я вправе распоряжаться техникой этого лота», без документов, покупатели её не видят (вид к
// пилоту, FR-LOT-075…FR-LOT-077). E09 — предварительной цены нет (FR-AI-026). E20 «Опубликовать» — главная, над ней блок
// обязательства (CMP-17): сколько идут торги и что станет обязательным (DP-01); лот «На торгах» — SCR-S08 этого лота на месте
// записи (FR-LOT-015). E22 «Вернуться к отчёту» — SCR-S06.
// Ошибки — у своих полей и отметок (CMP-09): «купить сейчас» ниже минимальной, ниже стартовой, выше потолка (FR-LOT-009…
// FR-LOT-011, FR-LOT-061 — по параметрам в момент нажатия), правила не приняты, нет отметки о праве (FR-LOT-076). Отказ
// заблокированному и отозвавшему согласие — без красного, под заголовком (FR-REG-044, FR-REG-071, FR-REG-072; CMP-10);
// категория исключена — отказ и строка о других способах (FR-LOT-017). Не возникают без сервера (10.2): ожидание отправки,
// «нет связи», загрузка файлов (FR-LOT-016), смена параметров (TXT-S07-ERR-CHANGED: параметры в прототипе не меняются).
// Цена не целым числом рублей («6 000,50») или не число — у своего поля TXT-S07-ERR-WHOLE, введённое остаётся (FR-LOT-006,
// FR-LOT-008, AT-LOT-008, AT-LOT-010).
// Режим «Выставить снова» (E21; шаг С5; UF-S06) — тот же экран у своего лота «Не продан» (адрес #/scr-s07/<лот>, с SCR-S10-E20):
// в полях — цены лота, их можно изменить по правилам создания лота (FR-LOT-040; AT-LOT-136 — «не меняя цен»); кнопка «Выставить
// снова» на месте «Опубликовать», с той же строкой обязательства над ней (CMP-17); отметки о праве распоряжаться техникой нет
// (E08 «при «Выставить снова» не спрашивается», FR-LOT-084); правила — при новой версии, как при публикации (FR-LOT-014).
// «Вернуться к отчёту» (E22) в этом режиме нет: отчёт перед публикацией SCR-S06 — только в UF-S01, у опубликованного лота отчёт не
// меняется (FR-RPT-002; AT-LOT-075); назад — кнопкой «назад» браузера на SCR-S10 (вопрос автору экранов). Новые торги — страница
// лота SCR-S08 с фокусом на «На торгах» (UF-S06: «Новые торги — UF-S01 с SCR-S08»); отказ заблокированному и отозвавшему
// согласие — как у публикации (FR-BLK-018, FR-REG-012, FR-REG-044).
// Строка у «Опубликовать» (E20) — по ценам, заданным в полях сейчас: обе — TXT-S07-E20-NEAR, только минимальная — -NEAR-MIN,
// только «купить сейчас» — -NEAR-NOMIN, ни одной — -NEAR-FREE (screens.yaml, SCR-S07-E20); меняется на месте при вводе.
// У ссылки на правила (E07) — версия и дата правил TXT-V03-E01-1 (texts.yaml, TXT-S07-E07; prototype.md, 4.3).

import * as Actions from '../actions.js';
import { findLot, needsRules, parsePriceInput } from '../rules/lots.js';
import { priceCeiling } from '../rules/money.js';
import { durationText, rulesVersionParams } from '../ui/values.js';
import { REFUSAL_TEXT, currentUser, draftGuard } from './new-lot.js';

const PRICE_ERROR_TEXT = Object.freeze({
  buy_now_below_min: 'TXT-S07-ERR-BUYNOW', below_start: 'TXT-S07-ERR-LOW', above_ceiling: 'TXT-S07-ERR-HIGH',
  not_whole_rubles: 'TXT-S07-ERR-WHOLE', not_a_number: 'TXT-S07-ERR-WHOLE'
});

// Цена «задана» — в поле есть число (пустое поле — не задана, rules/lots.js, parsePriceInput).
function priceSet(input) {
  const r = parsePriceInput(input);
  return !r.ok || r.k !== null;
}

function nearTextId(minInput, buyInput) {
  const min = priceSet(minInput);
  const buy = priceSet(buyInput);
  if (min && buy) return 'TXT-S07-E20-NEAR';
  if (min) return 'TXT-S07-E20-NEAR-MIN';
  if (buy) return 'TXT-S07-E20-NEAR-NOMIN';
  return 'TXT-S07-E20-NEAR-FREE';
}

export default {
  id: 'SCR-S07',
  stable: true,
  guard: function (ctx) { return draftGuard(ctx, true, true); },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const p = ctx.params;
    const lot = findLot(ctx.state.world, ctx.args[0]);
    const user = currentUser(ctx.state) || {};
    const m = ctx.message || {};
    const errors = m.errors || [];
    const fMin = ctx.bindField('min');
    const fBuy = ctx.bindField('buynow');
    const fRules = ctx.bindField('rules');
    const fRight = ctx.bindField('right');
    // «Выставить снова»: в полях — цены лота, пока человек их не правил (набранное хранится по адресу экрана, README, раздел 5).
    const relist = !!lot && lot.state === 'unsold';
    const typed = (ctx.state.ui.fields || {})[ctx.state.ui.route] || {};
    function initial(f, k) {
      if (!relist || Object.prototype.hasOwnProperty.call(typed, f.key)) return f.value;
      return k === null || k === undefined ? '' : String(k / 100);
    }
    const minVal = initial(fMin, lot ? lot.minPriceK : null);
    const buyVal = initial(fBuy, lot ? lot.buyNowK : null);
    const start = C.formatMoney(p.startPriceK);
    const duration = durationText(p.auctionDurationMs);
    const showRules = needsRules(user, p);
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function errorOf(field) { return errors.filter(function (e) { return e.field === field; })[0] || null; }
    function priceError(field) {
      const e = errorOf(field);
      if (!e || !PRICE_ERROR_TEXT[e.reason]) return null;
      const id = PRICE_ERROR_TEXT[e.reason];
      if (id === 'TXT-S07-ERR-LOW') return { id: id, text: t(id, [start]) };
      if (id === 'TXT-S07-ERR-HIGH') return { id: id, text: t(id, [C.formatMoney(priceCeiling(p)), C.formatMoney(p.paymentLimitK)]) };
      return { id: id, text: t(id) };
    }
    // E20: строка у кнопки — по ценам в полях; при вводе меняется на месте (экран с полями не перерисовывается).
    const near0 = nearTextId(minVal, buyVal);
    const nearP = h('p', { id: 's07-near', 'data-text-id': near0, text: t(near0, [duration]) });
    function updateNear() {
      const id = nearTextId(value('min'), value('buynow'));
      if (nearP.getAttribute('data-text-id') === id) return;
      nearP.setAttribute('data-text-id', id);
      nearP.textContent = t(id, [duration]);
    }
    function priceField(f, labelId, hint, field, value) {
      const e = priceError(field);
      return C.field({
        key: f.key, label: t(labelId), labelTextId: labelId, hint: hint.text, hintTextId: hint.id, value: value, inputmode: 'numeric',
        // Ошибка цены снимается, как только человек начал править поле (CMP-09; замечание LC-10): строку снимает компонент поля, здесь — из
        // сообщения экрана, чтобы перерисовка её не вернула; новая проверка — при «Опубликовать» или «Выставить снова».
        onInput: function (v) {
          f.onInput(v);
          updateNear();
          const cur = ctx.store.get().ui.message;
          const list = cur && cur.data && cur.data.errors;
          if (list && list.some(function (x) { return x.field === field; })) {
            ctx.setMessage(Object.assign({}, cur.data, { errors: list.filter(function (x) { return x.field !== field; }) }), { quiet: true });
          }
        }, error: e ? e.text : null, errorTextId: e ? e.id : null, invalid: !!errorOf(field)
      });
    }
    function value(key) {
      const n = document.getElementById(C.fieldId(key));
      return n ? (n.type === 'checkbox' ? n.checked : n.value) : null;
    }
    function focusFirstError(r) {
      const order = ['min', 'buyNow', 'rules', 'right'];
      const keys = { min: 'min', buyNow: 'buynow', rules: 'rules', right: 'right' };
      const first = order.filter(function (k) { return r.errors.some(function (e) { return e.field === k; }); })[0];
      const n = first ? document.getElementById(C.fieldId(keys[first])) : null;
      if (n) n.focus();
    }
    function publish() {
      const r = Actions.publishLot(ctx.store, {
        lotId: lot.id, sellerId: ctx.store.get().session.userId,
        minInput: value('min'), buyNowInput: value('buynow'), rulesChecked: !!value('rules'), rightChecked: !!value('right')
      });
      if (r.ok) {
        fMin.clear(); fBuy.clear(); fRules.clear(); fRight.clear();
        // TS4 (SQ-02): на странице лота фокус встанет на «На торгах» — человек слышит, что лот опубликован (SCR-S08-E01).
        ctx.go(ctx.routeOf('SCR-S08', lot.id), { replace: true, message: { published: true } });
        return;
      }
      if (r.reason === 'invalid') { ctx.setMessage({ errors: r.errors }); focusFirstError(r); return; }
      if (r.reason === 'blocked' || r.reason === 'revoked') { ctx.setMessage({ refusal: r.reason }); const b = document.getElementById('s07-refusal'); if (b) b.focus(); return; }
      if (r.reason === 'category_unavailable') { ctx.setMessage({ category: true }); const b = document.getElementById('s07-refusal'); if (b) b.focus(); return; }
      if (r.reason === 'protocol_incomplete') { ctx.go(ctx.routeOf('SCR-S05', lot.id)); return; }
      if (r.reason === 'not_draft') { ctx.go(ctx.routeOf('SCR-S08', lot.id), { replace: true }); return; }
      ctx.go(ctx.routeOf('SCR-S01'), { replace: true });
    }
    // E21 «Выставить снова» (FR-LOT-039, FR-LOT-040, FR-LOT-061, FR-LOT-084, FR-BLK-018): отметка о праве не передаётся.
    function relistNow() {
      const r = Actions.relistLot(ctx.store, {
        lotId: lot.id, sellerId: ctx.store.get().session.userId, minInput: value('min'), buyNowInput: value('buynow'), rulesChecked: !!value('rules')
      });
      if (r.ok) {
        fMin.clear(); fBuy.clear(); fRules.clear();
        ctx.go(ctx.routeOf('SCR-S08', lot.id), { replace: true, message: { published: true } });
        return;
      }
      if (r.reason === 'invalid') { ctx.setMessage({ errors: r.errors }); focusFirstError(r); return; }
      if (r.reason === 'blocked' || r.reason === 'revoked') { ctx.setMessage({ refusal: r.reason }); const b = document.getElementById('s07-refusal'); if (b) b.focus(); return; }
      // Лот уже не «Не продан» (выставлен, закрыт по сроку) — страница лота скажет его состояние словом.
      if (r.reason === 'not_unsold') { ctx.go(ctx.routeOf('SCR-S08', lot.id), { replace: true }); return; }
      ctx.go(ctx.routeOf('SCR-S01'), { replace: true });
    }
    const rulesRoute = ctx.routeOf('SCR-V03');
    function focusable(node) { node.setAttribute('tabindex', '-1'); return node; }

    return [
      h('h1', { tabindex: '-1', 'data-text-id': 'TXT-S07-T', text: t('TXT-S07-T') }),
      // Отказ — с фокусом (README, раздел 6): блоку нужен tabindex, иначе фокус на него не встанет.
      m.refusal && REFUSAL_TEXT[m.refusal] ? focusable(C.refusalBlock([P(REFUSAL_TEXT[m.refusal])], null, 's07-refusal')) : null,
      m.category ? focusable(C.refusalBlock([P('TXT-S07-ERR-CAT')], t('TXT-OTHER-1'), 's07-refusal')) : null,
      // E01, E02: цены по желанию; рядом — что они значат (TXT-COM-TERM-3, -4).
      priceField(fMin, 'TXT-S07-E01', { id: 'TXT-S07-E01-HINT', text: t('TXT-S07-E01-HINT', [start]) }, 'min', minVal),
      h('p', { class: 'term-hint', 'data-text-id': 'TXT-COM-TERM-3', text: t('TXT-COM-TERM-3') }),
      priceField(fBuy, 'TXT-S07-E02', { id: 'TXT-S07-E02-HINT', text: t('TXT-S07-E02-HINT') }, 'buyNow', buyVal),
      h('p', { class: 'term-hint', 'data-text-id': 'TXT-COM-TERM-4', text: t('TXT-COM-TERM-4') }),
      // E03 (вид к пилоту): тем же шрифтом, что поля, не свёрнуто (DP-05).
      P('TXT-S07-E03', null, { 'data-pilot': '' }),
      h('div', { class: 'part' }, [P('TXT-S07-E04', [start, duration]), P('TXT-S07-E05'), P('TXT-S07-E06')]),
      // E07: при первом лоте — отметка правил и ссылка на правила отдельной строкой (CMP-07, CMP-04).
      showRules ? C.check({
        key: fRules.key, label: t('TXT-S07-E07'), textId: 'TXT-S07-E07', checked: fRules.value === '1',
        onChange: function (on) { fRules.onInput(on ? '1' : ''); },
        error: errorOf('rules') ? t('TXT-S07-ERR-RULES') : null, errorTextId: 'TXT-S07-ERR-RULES'
      }) : null,
      showRules ? C.linkRow({ id: 's07-rules', text: t('TXT-COM-RULES'), textId: 'TXT-COM-RULES', href: rulesRoute, onClick: function (e) { e.preventDefault(); ctx.go(rulesRoute); } }) : null,
      showRules ? P('TXT-V03-E01-1', rulesVersionParams(p.rulesVersion), { id: 's07-rules-version' }) : null,
      // E08 (вид к пилоту): отдельной строкой, не вместе с правилами (FR-LOT-075); без документов (FR-LOT-077). При «Выставить
      // снова» не спрашивается (FR-LOT-084).
      relist ? null : h('div', { 'data-pilot': '' }, [
        C.check({
          key: fRight.key, label: t('TXT-S07-E08'), textId: 'TXT-S07-E08', checked: fRight.value === '1', describedBy: 's07-right-hint',
          onChange: function (on) { fRight.onInput(on ? '1' : ''); },
          error: errorOf('right') ? t('TXT-S07-ERR-RIGHT') : null, errorTextId: 'TXT-S07-ERR-RIGHT'
        }),
        P('TXT-S07-E08-HINT', null, { id: 's07-right-hint', class: 'field-hint' })
      ]),
      // E20 (E21 при «Выставить снова») с блоком обязательства сразу над кнопкой (CMP-17); кнопка не закрепляется (CMP-38).
      h('div', { class: 'block-gap' }, C.commitment([nearP], relist
        ? C.button({ id: 's07-relist', kind: 'primary', text: t('TXT-S07-E21'), textId: 'TXT-S07-E21', onClick: relistNow })
        : C.button({ id: 's07-publish', kind: 'primary', text: t('TXT-S07-E20'), textId: 'TXT-S07-E20', onClick: publish }))),
      relist ? null : h('div', { class: 'block-gap' }, C.button({ id: 's07-back', text: t('TXT-S07-E22'), textId: 'TXT-S07-E22', onClick: function () { ctx.back(ctx.routeOf('SCR-S06', lot.id)); } }))
    ];
  }
};
