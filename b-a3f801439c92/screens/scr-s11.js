// SCR-S11. Заказ утилизации (учебный) (screens.yaml; UF-S06; задание TS9). Открывается с SCR-S10 («Заказать вывоз на утилизацию»).
// Строки учебного режима нет: ни FR-PRT-028, ни FR-PAY-058 этот экран не называют (design-system.md, раздел 6).
// E01 — условия услуги отдельным разделом, до оформления (FR-UTL-009; CMP-37): исполнитель — учебная строка TXT-PROTO-UTL-WHO (на месте
// TXT-S11-E01-1, без выдуманного наименования), цена с разбивкой (E02), «техника передаётся на утилизацию без возврата» (TXT-S11-E01-2),
// у «Светильников и люстр» и «Фонарей» — без ламп и батареек (TXT-S11-E01-LAMP; заметка FR-UTL-002), порядок отмены и претензий —
// учебные строки TXT-PROTO-UTL-CANCEL, -CLAIM (на месте TXT-S11-E01-3, -4; замечание SD-08), кто исполняет (E03; D-199), политика (E05).
// E02 — разбивка (CMP-15): цена утилизации по классу габарита (TXT-S11-E02-1: группа {…} — одно место суммы, placeholderGroup; у
// лота-раздела — класс узла или раздела выше, заметка FR-CAT-007), этажный сбор — «сумма, этаж N, лифта нет» (TXT-S11-E02-2) или
// «0 ₽» (-E02-2-ZERO), итог (TXT-S11-E02-3). Сбор и итог — только когда их можно посчитать (FR-UTL-055): выбрано «откуда», а при «Из
// квартиры» известно всё нужное для сбора; меняются на месте при каждом ответе (экран с полями не перерисовывается).
// E04 — адрес, этаж и лифт из лота; чего в лоте нет, в строке не стоит (TXT-S11-E04-1…6; FR-UTL-011).
// E06 — только при «Из квартиры» и только недостающее для сбора (FR-UTL-054; D-244, пункт 2): поле этажа
// (TXT-S03-E03-1, цифровая клавиатура) и вопрос о лифте (TXT-S03-E03-2, «Да» / «Нет»), над ними TXT-S11-E06-HINT. Ответ лот не меняет.
// E20, E21 — «Из квартиры» и «От подъезда», ничего не выбрано заранее (CMP-06; DP-02). E22 — удобные дни (TXT-S11-E22, подпись дня
// TXT-S11-E22-DAY или -DAY-Y) и время выезда — интервалы из параметров (TXT-S11-E22-TIMES, TXT-S11-E22-INT; О-70), два списка отметок.
// E23 «Оформить заказ» — главная; над ней — итог и «Техника не возвращается.» (TXT-S11-E23-NEAR), пока итог посчитан. E24 — на SCR-S10.
// states.error — после «Оформить заказ» у каждого поля, где не хватает ответа, своя строка (TXT-S11-ERR-WHERE, -DAYS, -TIMES,
// -FLOORLIFT, -FLOOR-EMPTY, -LIFT-EMPTY, TXT-S03-ERR-FLOOR), фокус — на первом поле с ошибкой; строка исчезает сразу, как только её поле
// заполнено (О-58; замечания SP-02, SP-04; ui/components.js, fieldError). other — «Заказ учебный…» (TXT-S11-OTH) на месте формы, поля
// стёрты; заказ не создаётся (FR-ADM-046). no_access — guard (SCR-S10 с отказом) или отказ под заголовком, если заблокировали, пока
// экран открыт (FR-REG-044, FR-REG-012). loading, offline без сервера не возникают (prototype.md, 10.2).
// Лот не «Не продан» — SCR-S08; заказ не предлагается — SCR-S10; чужой лот — SCR-S01.

import * as Actions from '../actions.js';
import { findLot, newLotRefusal } from '../rules/lots.js';
import { nodeTitle } from '../rules/catalog.js';
import { utilizationOffer, utilizationPrice, utilizationDays, utilizationAsk, utilizationMissing, needsLampLine } from '../rules/utilization.js';
import { CATALOG } from '../data/catalog.js';
import * as CatalogFlags from '../data/catalog-flags.js';
import { placeholderGroup } from '../ui/text.js';
import { clear } from '../ui/dom.js';
import { mskParts, monthWord } from '../time.js';
import { REFUSAL_TEXT, currentUser } from './new-lot.js';

const FROM = ['apartment', 'entrance'];
const LIFT = ['yes', 'no'];

// Ошибка поля → номер текста и id поля, у которого она стоит (порядок — порядок полей на экране).
const ERROR_AT = Object.freeze({
  from: ['TXT-S11-ERR-WHERE', 'f-from'], floorlift: ['TXT-S11-ERR-FLOORLIFT', 's11-ask'], floor: ['TXT-S11-ERR-FLOOR-EMPTY', 'f-floor'],
  floor_format: ['TXT-S03-ERR-FLOOR', 'f-floor'], lift: ['TXT-S11-ERR-LIFT-EMPTY', 'f-lift'], days: ['TXT-S11-ERR-DAYS', 'f-days'],
  times: ['TXT-S11-ERR-TIMES', 'f-times']
});
const ERROR_ORDER = ['from', 'floorlift', 'floor', 'floor_format', 'lift', 'days', 'times'];

// E04: что из этажа и лифта указано в лоте (TXT-S11-E04-1…6).
function addressLine(addr) {
  const floor = addr.floor !== null && addr.floor !== undefined;
  if (floor && addr.liftFits === true) return 'TXT-S11-E04-1';
  if (floor && addr.liftFits === false) return 'TXT-S11-E04-2';
  if (floor) return 'TXT-S11-E04-3';
  if (addr.liftFits === true) return 'TXT-S11-E04-4';
  if (addr.liftFits === false) return 'TXT-S11-E04-5';
  return 'TXT-S11-E04-6';
}

function env(ctx) {
  return { p: ctx.params, catalog: CATALOG, flags: CatalogFlags };
}

export default {
  id: 'SCR-S11',
  stable: true,
  guard: function (ctx) {
    const lot = findLot(ctx.state.world, ctx.args[0]);
    if (!lot || lot.sellerId !== ctx.state.session.userId || !nodeTitle(CATALOG, lot.categoryId)) return { route: ctx.routeOf('SCR-S01') };
    if (lot.state !== 'unsold') return { route: ctx.routeOf('SCR-S08', lot.id) };
    const r = newLotRefusal(currentUser(ctx.state));
    if (r) return { route: ctx.routeOf('SCR-S10', lot.id), message: { refusal: r } };
    if (!utilizationOffer(lot, env(ctx))) return { route: ctx.routeOf('SCR-S10', lot.id) };
    return null;
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const lot = findLot(ctx.state.world, ctx.args[0]);
    const m = ctx.message || {};
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function focus(id) { const n = document.getElementById(id) || document.querySelector('#main h1'); if (n) n.focus(); }
    const title = h('h1', { id: 's11-title', tabindex: '-1', 'data-text-id': 'TXT-S11-T', text: t('TXT-S11-T') });
    const back = h('div', { class: 'block-gap' }, C.button({ id: 's11-back', text: t('TXT-COM-BACK'), textId: 'TXT-COM-BACK',
      onClick: function () { ctx.back(ctx.routeOf('SCR-S10', ctx.args[0])); } }));
    const refusal = m.refusal && REFUSAL_TEXT[m.refusal] ? h('div', { class: 'box', id: 's11-refusal', role: 'status', tabindex: '-1' }, P(REFUSAL_TEXT[m.refusal])) : null;

    // other: заказ учебный — на месте формы (CMP-11), фокус на сообщении один раз.
    if (m.ordered) {
      const first = !m.orderedFocused;
      if (first) ctx.setMessage(Object.assign({}, m, { orderedFocused: true }), { quiet: true });
      return [title, h('div', { class: 'box', id: 's11-done', role: 'status', tabindex: '-1', 'data-autofocus': first ? '' : null }, P('TXT-S11-OTH')), back];
    }
    if (!lot || lot.state !== 'unsold' || !utilizationOffer(lot, env(ctx))) return [title, refusal, back];

    const fFrom = ctx.bindField('from');
    const fFloor = ctx.bindField('floor');
    const fLift = ctx.bindField('lift');
    const addr = lot.address || {};
    // Пока человек ещё не нажимал «Оформить заказ», ошибок нет (states.empty). После — у полей стоят ошибки, которые показало нажатие;
    // при исправлении они снимаются на месте, а новые появляются только после следующего нажатия (О-58). Ответы про этаж и лифт — одно
    // место E06: «не хватает этажа и лифта» уточняется до «не хватает этажа» или «лифта» по ответу.
    let shownErrors = [];
    const E06 = ['floorlift', 'floor', 'lift', 'floor_format'];

    function fromNow() {
      const v = FROM.filter(function (x) { const n = document.getElementById(C.fieldId('from') + '-' + x); return !!n && n.checked; })[0];
      return v || null;
    }
    function answersNow() {
      const out = {};
      const floorEl = document.getElementById(C.fieldId('floor'));
      if (floorEl && !floorEl.closest('[hidden]') && String(floorEl.value).trim() !== '') out.floorInput = floorEl.value;
      const lift = LIFT.filter(function (x) { const n = document.getElementById(C.fieldId('lift') + '-' + x); return !!n && n.checked && !n.closest('[hidden]'); })[0];
      if (lift) out.liftFits = lift === 'yes';
      return out;
    }
    function checked(sel) { return Array.prototype.filter.call(document.querySelectorAll('main ' + sel), function (n) { return n.checked; }); }
    function errorsOf(from, answers, dayCount, timeCount) {
      const out = [];
      if (!from) out.push('from');
      const miss = utilizationMissing(lot, from, answers);
      if (miss) out.push(miss);
      if (!dayCount) out.push('days');
      if (!timeCount) out.push('times');
      return out;
    }
    function errorsNow() {
      return errorsOf(fromNow(), answersNow(), checked('input[data-day]').length, checked('input[data-time]').length);
    }
    // Ошибки у полей (CMP-09): у каждого поля — своя строка (ui/components.js, fieldError). root — узел, ещё не вставленный на страницу.
    function showErrors(list, root) {
      shownErrors = list.slice();
      const places = {};
      list.forEach(function (k) { places[ERROR_AT[k][1]] = k; });
      ERROR_ORDER.forEach(function (k) {
        const at = ERROR_AT[k];
        if (places[at[1]] === k) C.fieldError(at[1], t(at[0]), at[0], root);
        else if (!places[at[1]]) C.fieldError(at[1], null, null, root);
      });
    }
    // После исправления: остаются только те показанные ошибки, которых ещё не исправили (E06 — уточняется), новых нет.
    function settle() {
      if (!shownErrors.length) return;
      const now0 = errorsNow();
      const e06 = shownErrors.some(function (k) { return E06.indexOf(k) >= 0; });
      showErrors(now0.filter(function (k) { return shownErrors.indexOf(k) >= 0 || (e06 && E06.indexOf(k) >= 0); }));
      ctx.setMessage(shownErrors.length ? { invalid: shownErrors.slice() } : null, { quiet: true });
    }

    // E02 и итог у кнопки — по выбору «откуда» и ответам; при выборе меняются на месте. Строка итога (TXT-S11-E02-3) — область role=status,
    // один и тот же элемент: когда итог появился или пересчитан, программа чтения экрана произносит его один раз (screens.yaml, SCR-S11 a11y;
    // замечание LC-14). Итога ещё нет — строка скрыта (states.empty).
    const priceNode = C.breakdown({ id: 's11-price', rows: [], total: null });
    const priceList = priceNode.querySelector('ul');
    const totalLive = h('div', { id: 's11-total', role: 'status' });
    const totalRow = h('li', { class: 'kv-row breakdown-total' }, totalLive);
    priceList.appendChild(totalRow);
    function priceBox(from, answers) {
      const q = utilizationPrice(lot, from, env(ctx), answers);
      const rows = [C.para('TXT-S11-E02-1', [C.money(q.priceK)], null, placeholderGroup('TXT-S11-E02-1'))];
      if (q.floorLine) rows.push(C.para('TXT-S11-E02-2', [C.money(q.floorFeeK), q.floor]));
      else if (q.floorFeeK === 0) rows.push(P('TXT-S11-E02-2-ZERO'));
      Array.prototype.slice.call(priceList.children).forEach(function (li) { if (li !== totalRow) priceList.removeChild(li); });
      rows.forEach(function (r) { priceList.insertBefore(h('li', { class: 'kv-row' }, r), totalRow); });
      const text = q.totalK !== null ? t('TXT-S11-E02-3', [C.formatMoney(q.totalK)]) : '';
      if (totalLive.textContent !== text) {
        clear(totalLive);
        if (q.totalK !== null) totalLive.appendChild(C.para('TXT-S11-E02-3', [C.money(q.totalK, true)]));
      }
      totalRow.hidden = q.totalK === null;
      return { node: priceNode, totalK: q.totalK };
    }
    const from0 = FROM.indexOf(fFrom.value) >= 0 ? fFrom.value : null;
    const answers0 = {};
    if (fFloor.value) answers0.floorInput = fFloor.value;
    if (LIFT.indexOf(fLift.value) >= 0) answers0.liftFits = fLift.value === 'yes';
    let price = priceBox(from0, answers0);
    const orderBtn = C.button({ id: 's11-order', kind: 'primary', text: t('TXT-S11-E23'), textId: 'TXT-S11-E23', onClick: submit });
    const commit = C.commitment([], orderBtn);
    const nearBox = commit.querySelector('.commit-box');
    function setNear(totalK) {
      clear(nearBox);
      nearBox.hidden = totalK === null;
      if (totalK !== null) nearBox.appendChild(C.para('TXT-S11-E23-NEAR', [C.money(totalK)]));
    }
    setNear(price.totalK);

    // E06: поля этажа и лифта — только при «Из квартиры» и только недостающее (utilizationAsk).
    const floorField = C.field({ key: fFloor.key, value: fFloor.value, inputmode: 'numeric', label: t('TXT-S03-E03-1'), labelTextId: 'TXT-S03-E03-1', onInput: function (v) { fFloor.onInput(v); update(); } });
    const liftGroup = C.choiceGroup({ key: fLift.key, legend: t('TXT-S03-E03-2'), legendTextId: 'TXT-S03-E03-2',
      options: [{ value: 'yes', text: t('TXT-S03-E03-YES'), textId: 'TXT-S03-E03-YES' }, { value: 'no', text: t('TXT-S03-E03-NO'), textId: 'TXT-S03-E03-NO' }],
      value: LIFT.indexOf(fLift.value) >= 0 ? fLift.value : null, onChange: function (v) { fLift.onInput(v); update(); } });
    const ask = h('div', { class: 'block-gap stack', id: 's11-ask', tabindex: '-1' }, [P('TXT-S11-E06-HINT', null, { class: 'field-hint' }), floorField, liftGroup]);
    function placeAsk(from) {
      const need = utilizationAsk(lot, from);
      ask.hidden = !(need.floor || need.lift);
      floorField.hidden = !need.floor;
      liftGroup.hidden = !need.lift;
    }
    placeAsk(from0);

    function update() {
      const from = fromNow();
      placeAsk(from);
      price = priceBox(from, answersNow());
      setNear(price.totalK);
      settle();
    }

    const now = ctx.now;
    const year = mskParts(now).y;
    const days = utilizationDays(now);
    const dayChecks = days.map(function (d) {
      const f = ctx.bindField('day-' + d);
      const p = mskParts(d);
      // Подпись дня — «{день} {месяц}»; другой год, чем время площадки, — с годом (TXT-S11-E22-DAY, -DAY-Y).
      const label = p.y === year ? t('TXT-S11-E22-DAY', [p.d, monthWord(p.mo)]) : t('TXT-S11-E22-DAY-Y', [p.d, monthWord(p.mo), p.y]);
      return C.check({ key: f.key, label: label, textId: p.y === year ? 'TXT-S11-E22-DAY' : 'TXT-S11-E22-DAY-Y', checked: f.value === '1',
        onChange: function (on) { f.onInput(on ? '1' : ''); update(); }, inputAttrs: { 'data-day': String(d) } });
    });
    const intervals = ctx.params.utilizationIntervals || [];
    const timeChecks = intervals.map(function (x, i) {
      const f = ctx.bindField('time-' + i);
      return C.check({ key: f.key, label: t('TXT-S11-E22-INT', [x]), textId: 'TXT-S11-E22-INT', checked: f.value === '1',
        onChange: function (on) { f.onInput(on ? '1' : ''); update(); }, inputAttrs: { 'data-time': x } });
    });

    function submit() {
      const from = fromNow();
      const chosen = checked('input[data-day]').map(function (n) { return Number(n.getAttribute('data-day')); });
      const times = checked('input[data-time]').map(function (n) { return n.getAttribute('data-time'); });
      const r = Actions.orderUtilization(ctx.store, { lotId: lot.id, sellerId: ctx.store.get().session.userId, from: from, days: chosen, times: times, answers: answersNow() });
      if (r.ok) {
        Object.keys((ctx.store.get().ui.fields || {})[ctx.state.ui.route] || {}).forEach(function (k) { ctx.bindField(k).clear(); });
        ctx.setMessage({ ordered: true, orderedFocused: true });
        focus('s11-done');
        return;
      }
      if (r.reason === 'invalid') {
        ctx.setMessage({ invalid: r.errors }, { quiet: true });
        showErrors(r.errors);
        const firstKey = ERROR_ORDER.filter(function (k) { return r.errors.indexOf(k) >= 0; })[0];
        const target = ERROR_AT[firstKey][1];
        const el = document.getElementById(target);
        const input = el && (el.tagName === 'INPUT' ? el : Array.prototype.filter.call(el.querySelectorAll('input'), function (n) { return !n.closest('[hidden]'); })[0]);
        if (input) input.focus(); else focus(target);
        return;
      }
      if (r.reason === 'blocked' || r.reason === 'revoked') { ctx.setMessage({ refusal: r.reason }); focus('s11-refusal'); return; }
      // Лот уже не «Не продан» или заказ больше не предлагается — экран непроданного лота сам скажет, что с лотом (guard).
      ctx.go(ctx.routeOf('SCR-S10', lot.id), { replace: true });
    }

    const policy = ctx.routeOf('SCR-V04');
    const fromGroup = C.choiceGroup({
      key: fFrom.key, legend: t('TXT-S11-E20-H'), legendTextId: 'TXT-S11-E20-H', hint: t('TXT-S11-E21-HINT'), hintTextId: 'TXT-S11-E21-HINT',
      options: [{ value: 'apartment', text: t('TXT-S11-E20'), textId: 'TXT-S11-E20' }, { value: 'entrance', text: t('TXT-S11-E21'), textId: 'TXT-S11-E21' }],
      value: from0, onChange: function (v) { fFrom.onInput(v); update(); }
    });
    const form = h('div', null, [
      fromGroup,
      ask,
      h('fieldset', { class: 'choice-group', id: 'f-days' }, [h('legend', { 'data-text-id': 'TXT-S11-E22', text: t('TXT-S11-E22') }), dayChecks]),
      h('fieldset', { class: 'choice-group', id: 'f-times' }, [h('legend', { 'data-text-id': 'TXT-S11-E22-TIMES', text: t('TXT-S11-E22-TIMES') }), timeChecks])
    ]);
    // Перерисовка после «Оформить заказ» (своё действие, перезагрузка вкладки): показанные нажатием ошибки, которые ещё не исправлены, —
    // по значениям полей в состоянии.
    if (m.invalid && m.invalid.length) {
      const dayCount = days.filter(function (d) { return ctx.bindField('day-' + d).value === '1'; }).length;
      const timeCount = intervals.filter(function (x, i) { return ctx.bindField('time-' + i).value === '1'; }).length;
      const fromState = errorsOf(from0, answers0, dayCount, timeCount);
      const e06 = m.invalid.some(function (k) { return E06.indexOf(k) >= 0; });
      showErrors(fromState.filter(function (k) { return m.invalid.indexOf(k) >= 0 || (e06 && E06.indexOf(k) >= 0); }), form);
    }
    const out = [
      title,
      refusal,
      C.section({ title: t('TXT-S11-E01-H'), titleTextId: 'TXT-S11-E01-H', children: [
        P('TXT-PROTO-UTL-WHO'),
        price.node,
        P('TXT-S11-E01-2'),
        needsLampLine(lot.categoryId) ? P('TXT-S11-E01-LAMP') : null,
        P('TXT-PROTO-UTL-CANCEL'),
        P('TXT-PROTO-UTL-CLAIM'),
        P('TXT-S11-E03'),
        C.linkRow({ id: 's11-policy', text: t('TXT-COM-POLICY'), textId: 'TXT-COM-POLICY', href: policy, onClick: function (e) { e.preventDefault(); ctx.go(policy); } })
      ] }),
      P(addressLine(addr), [addr.text].concat(addr.floor !== null && addr.floor !== undefined ? [addr.floor] : []), { id: 's11-address' }),
      form,
      h('div', { class: 'block-gap' }, commit),
      back
    ];
    return out;
  }
};
