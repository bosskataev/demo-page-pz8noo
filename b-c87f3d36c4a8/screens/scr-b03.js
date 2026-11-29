// SCR-B03. Ставка и «купить сейчас» — окно подтверждения (screens.yaml; UF-B01, UF-B02; задание TB3). Шаг Б2.
//
// Адрес — #/scr-b03/<лот>; SCR-B02 открывает его с сообщением { mode: 'bid' } («Сделать ставку») или { mode: 'buy' } («Купить сейчас за …»).
// Режим хранится и полем экрана: после ссылки «Какие четыре случая» (SCR-V03) и «назад» окно открывается в том же режиме.
// Вид — окно на весь экран (CMP-18): заголовок, содержание, сведения перед первой ставкой или покупкой, блок обязательства (CMP-17),
// отметка «куплено как есть» (CMP-07) и кнопки в конце содержания.
// - Ставка: h1 «Ставка» (TXT-B03-T-BID); E01 — поле «Ваша ставка, ₽» (CMP-08, цифровая клавиатура) с подсказкой «от {мин_ставка} до {потолок}»
//   (TXT-B03-E01-HINT), а у цены у потолка — TXT-B03-HINT-CEIL вместо неё (FR-AUC-029, FR-AUC-030); E02 — «При победе будет списано …»
//   (TXT-B03-E02, сумма к списанию крупно, по снимку этих торгов, FR-AUC-010, FR-ADM-023) и правило комиссии (TXT-B03-E02-RULE) — в блоке
//   обязательства, обновляются на месте при вводе; без суммы на месте E02 — TXT-B03-E02-EMPTY (шаг Г2), кнопка недоступна (states.empty);
//   E05 — «Ставку не отозвать…» (вид к пилоту). Пока нет отметки E04 — под недоступной кнопкой TXT-B03-E04-REQ; не число — TXT-B03-ERR-NAN.
// - «Купить сейчас»: h1 TXT-B03-T-BUY; E03 — «Будет списано …» (FR-AUC-012); E06 — «торги закончатся, покупка обязательна» (вид к пилоту).
// - E07 (вид к пилоту, FR-AUC-049…FR-AUC-051): перед первой ставкой (нет ни одной принятой ставки) или первой покупкой по цене «купить
//   сейчас» — сроки и последствия по параметрам в момент показа: окно оплаты, срок вывоза (самому или «продавец привезёт сам», если он
//   отметил это в лоте), невывоз — комиссия {комиссия} не вернётся (та же сумма, что в E02 или E03; у ставки — после ввода суммы), окно
//   претензии и четыре случая явного обмана (TXT-COM-FRAUD-1…4), отметка о срыве и блокировка при пороге; объяснения слов — TXT-COM-TERM-8,
//   TXT-COM-TERM-7. В остальных окнах случаи — ссылкой «Какие четыре случая» (TXT-B03-E04-LINK) на правила SCR-V03.
// - E04 — отметка «Принимаю правило «куплено как есть»» с подсказкой (TXT-B03-E04, -HINT): у каждой ставки и покупки, заранее не стоит —
//   отметка живёт в сообщении экрана, а не в поле (новое открытие окна — без неё). E20/E21 — «Подтвердить ставку»/«Подтвердить покупку»
//   (главная, недоступна без суммы и без отметки), E22 — «Отмена» (обычная): окно закрывается, ставки нет (FR-AUC-008); кнопки отзыва
//   отправленной ставки нет (FR-AUC-007).
// Действие — только Actions.placeBid / buyNow (время — момент нажатия; запрет заблокированному, отозвавшему согласие и без допуска — в
// правиле, rules/live.js). Ответ: ставка принята — окно закрыто, на карточке лота «Ставка принята. Вы лидируете в торгах.» (TXT-B03-OK-BID,
// states.other); итог «выкуп» или «достигнут потолок» — окно победы SCR-B05 сделки на месте окна. Отказ суммы (ниже стартовой, ниже
// наименьшей, та же сумма уже пришла, выше потолка, с копейками — TXT-B03-ERR-START, -MIN, -SAME, -MAX, -KOP) — у поля, связан с ним,
// фокус на поле, снимается, как только сумма исправлена; остальные отказы (поздно — TXT-B03-ERR-LATE-BID, -BUY; цена дошла до «купить
// сейчас» — TXT-B03-ERR-BUYNOW; скрыт, свой лот, блокировка, отзыв согласия — как SCR-B02) — блоком CMP-10 под заголовком с фокусом.
// no_access: без допуска — «Нужен допуск к торгам. Не хватает: …» (TXT-COM-NOT-ADMITTED; оба шага — TXT-COM-NOT-ADMITTED-BOTH); заблокирован, отозвал согласие — TXT-COM-BLOCKED, TXT-COM-REVOKED (при обоих — блокировка); формы нет, «Отмена» есть.
// loading, offline (обрыв связи после отправки) без сервера не возникают (prototype.md, 10.2). guard: лота нет, снят, скрыт или торги уже не
// идут — карточка лота SCR-B02; «купить сейчас» у лота без этой цены — тоже.

import * as Actions from '../actions.js';
import { findLot, newLotRefusal } from '../rules/lots.js';
import { lotAccess, admittedBuyer, admissionSteps, firstBidInfo, firstBuyInfo } from '../rules/live.js';
import { minAllowedBid, currentPrice, parseRubles } from '../rules/auction.js';
import { priceCeiling, commission, totalToPay } from '../rules/money.js';
import { FRAUD_CASES } from '../rules/deals.js';
import { capitalize } from '../ui/text.js';
import { durationText, percentText } from '../ui/values.js';

// Отказы суммы — у поля (CMP-09): причина правила → номер текста; «та же сумма» — по самой сумме (FR-AUC-019).
const FIELD_ERR = Object.freeze({ below_start: 'TXT-B03-ERR-START', below_min: 'TXT-B03-ERR-MIN', above_ceiling: 'TXT-B03-ERR-MAX', not_whole_rubles: 'TXT-B03-ERR-KOP' });
// Остальные отказы — блоком (CMP-10). ended — своим номером на действие (TXT-B03-ERR-LATE-BID, -BUY).
const ACT_ERR = Object.freeze({ price_reached: 'TXT-B03-ERR-BUYNOW', hidden: 'TXT-B02-ERR-HIDDEN', own_lot: 'TXT-B02-ERR-OWN', blocked: 'TXT-COM-BLOCKED', revoked: 'TXT-COM-REVOKED' });
const STEP_WORD = Object.freeze({ rules: 'TXT-COM-NOT-ADMITTED-RULES', mark: 'TXT-COM-NOT-ADMITTED-MARK' });

let fieldsRoute = null;

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || null;
}

function modeOf(ctx) {
  const m = ctx.message || {};
  const fields = (ctx.state.ui.fields || {})[ctx.routeOf('SCR-B03', ctx.args[0])] || {};
  return m.mode || fields.mode || 'bid';
}

export default {
  id: 'SCR-B03',
  stable: true,
  guard: function (ctx) {
    const s = ctx.state;
    const id = ctx.args[0];
    const lot = findLot(s.world, id);
    const view = lotAccess(s.world, id, s.session.userId);
    if (!lot || view.access === 'gone' || lot.state !== 'on_auction') return { route: ctx.routeOf('SCR-B02', id) };
    if (modeOf(ctx) === 'buy' && (lot.buyNowK === null || lot.buyNowK === undefined)) return { route: ctx.routeOf('SCR-B02', id) };
    return null;
  },
  watch: function (scope, ctx) {
    if ((scope.lotIds || []).indexOf(ctx.args[0]) >= 0) return true;
    const me = ctx.state.session.userId;
    return !!me && (scope.userIds || []).indexOf(me) >= 0;
  },
  // Уход из окна — набранная сумма и режим стираются: новое открытие окна — без них. Ссылка «Какие четыре случая» (SCR-V03) — не уход.
  leave: function (next, store) {
    if (next && next.screenId === 'SCR-V03') return;
    const key = fieldsRoute;
    if (!key) return;
    store.update(function (st) { if (st.ui.fields && st.ui.fields[key]) delete st.ui.fields[key]; }, { quiet: true });
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const s = ctx.state;
    const me = s.session.userId;
    const user = userOf(s.world, me);
    const lotId = ctx.args[0];
    const lot = findLot(s.world, lotId);
    const m = ctx.message || {};
    fieldsRoute = ctx.routeOf('SCR-B03', lotId);
    const fMode = ctx.bindField('mode');
    const mode = modeOf(ctx);
    if (m.mode && fMode.value !== m.mode) fMode.onInput(m.mode);
    const buyMode = mode === 'buy';
    const fA = ctx.bindField('amount');
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    // Сообщение экрана — от последнего сохранённого (отметку «куплено как есть» экран пишет тихо, без перерисовки): отказ после нажатия
    // не снимает отметку, которую человек поставил.
    function msg(patch) {
      const saved = ctx.store.get().ui.message;
      const base = saved && saved.route === fieldsRoute ? saved.data || {} : m;
      const next = Object.assign({}, base, patch);
      Object.keys(next).forEach(function (k) { if (next[k] === null || next[k] === undefined) delete next[k]; });
      return next;
    }
    function focusId(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!/^(INPUT|TEXTAREA|BUTTON|A)$/.test(n.tagName) && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
      n.focus();
    }
    const lotRoute = ctx.routeOf('SCR-B02', lotId);
    const title = buyMode ? 'TXT-B03-T-BUY' : 'TXT-B03-T-BID';
    const out = [h('h1', { tabindex: '-1', 'data-text-id': title, text: t(title) })];
    const cancel = C.button({ id: 'b03-cancel', text: t('TXT-B03-E22'), textId: 'TXT-B03-E22', onClick: function () {
      fA.clear();
      fMode.clear();
      ctx.back(lotRoute);
    } });
    if (!lot) return out.concat([h('div', { class: 'btn-group block-gap' }, cancel)]);

    // no_access и отказы, после которых форма не нужна: блокировка и отзыв согласия, свой лот, без допуска, торги не идут.
    function denied(lines, id) { return out.concat([C.refusalBlock(lines, null, id || 'b03-denied'), h('div', { class: 'btn-group block-gap' }, cancel)]); }
    const refusal = newLotRefusal(user);
    if (refusal) return denied([P(ACT_ERR[refusal])]);
    if (lot.sellerId === me) return denied([P('TXT-B02-ERR-OWN')]);
    if (!user || !admittedBuyer(user)) {
      const st = admissionSteps(user);
      const missing = (st.rules ? [] : ['rules']).concat(st.mark ? [] : ['mark']);
      // Не хватает обоих шагов — {шаги} своим текстом TXT-COM-NOT-ADMITTED-BOTH (texts.yaml 2026-11-29; замечание BA-04): два текста не
      // склеиваются.
      if (!missing.length) return denied([]);
      return denied([P('TXT-COM-NOT-ADMITTED', [t(missing.length === 2 ? 'TXT-COM-NOT-ADMITTED-BOTH' : STEP_WORD[missing[0]])])]);
    }
    const trading = lot.state === 'on_auction' && !lot.hidden && ctx.now < lot.endsAt;
    // Торги закончились или лот скрыт, пока окно открыто (лот перерисовал экран), — тот же отказ, что после нажатия (states.error).
    if (!trading) return denied([P(lot.hidden ? 'TXT-B02-ERR-HIDDEN' : (buyMode ? 'TXT-B03-ERR-LATE-BUY' : 'TXT-B03-ERR-LATE-BID'))], 'b03-msg');

    const snap = lot.snapshot || ctx.params;
    const ceiling = priceCeiling(snap);
    const first = buyMode ? firstBuyInfo(s.world, me) : firstBidInfo(s.world, me);

    // Отказ действия (не суммы) — блоком под заголовком, фокус на нём.
    if (m.act) {
      const id = m.act === 'ended' ? (buyMode ? 'TXT-B03-ERR-LATE-BUY' : 'TXT-B03-ERR-LATE-BID') : ACT_ERR[m.act];
      if (id) out.push(C.refusalBlock([P(id, id === 'TXT-B03-ERR-BUYNOW' ? [C.formatMoney(m.showK)] : null)], null, 'b03-msg'));
    }

    // Сумма из поля: копейки или null (пусто или не число).
    function amountOf(v) {
      const r = parseRubles(v);
      return r.ok ? r.kop : null;
    }
    function wholeAmount(v) {
      const k = amountOf(v);
      return k !== null && k > 0 && k % 100 === 0 ? k : null;
    }
    // Что сейчас не так с суммой по правилам торгов (тем же, что у правила; для снятия ошибки у поля, когда сумма исправлена).
    function problemOf(v) {
      const k = amountOf(v);
      const cur = findLot(ctx.store.get().world, lotId) || lot;
      if (k === null) return 'not_number';
      if (k % 100 !== 0) return 'not_whole_rubles';
      if (k > priceCeiling(cur.snapshot || snap)) return 'above_ceiling';
      if (k < minAllowedBid(cur)) return (cur.bids || []).length ? 'below_min' : 'below_start';
      return null;
    }

    // E01: поле ставки.
    let field = null;
    if (!buyMode) {
      const min = minAllowedBid(lot);
      const ceilOnly = min === ceiling;
      const hintId = ceilOnly ? 'TXT-B03-HINT-CEIL' : 'TXT-B03-E01-HINT';
      let errText = null;
      let errId = null;
      if (m.field) {
        // Не число или пусто — TXT-B03-ERR-NAN у поля (screens.yaml, SCR-B03 states.error, 2026-11-29; замечание BA-09).
        errId = m.field.reason === 'not_number' ? 'TXT-B03-ERR-NAN' : m.field.same ? 'TXT-B03-ERR-SAME' : FIELD_ERR[m.field.reason];
        errText = errId === 'TXT-B03-ERR-KOP' || errId === 'TXT-B03-ERR-NAN' ? t(errId) : t(errId, [C.formatMoney(m.field.showK)]);
      }
      field = C.field({ key: fA.key, value: fA.value, inputmode: 'numeric', label: t('TXT-B03-E01'), labelTextId: 'TXT-B03-E01',
        hint: ceilOnly ? t(hintId, [C.formatMoney(ceiling)]) : t(hintId, [C.formatMoney(min), C.formatMoney(ceiling)]), hintTextId: hintId,
        error: errText, errorTextId: errId, invalid: !!m.field,
        onInput: function (v) {
          fA.onInput(v);
          fillSum(v);
          sync();
          // Ошибка у поля снимается, как только сумма исправлена (CMP-09); новая — только при следующем нажатии.
          const cur = ctx.store.get().ui.message;
          const fm = cur && cur.data && cur.data.field;
          if (fm && problemOf(v) !== fm.reason) {
            C.fieldError(C.fieldId('amount'), null);
            ctx.setMessage(msg({ field: null, act: null }), { quiet: true });
          }
        } });
      out.push(h('div', { class: 'block-gap' }, field));
    }

    // E07: сведения перед первой ставкой или первой покупкой (вид к пилоту).
    const e073 = h('div', { id: 'b03-e07-3' });
    if (first) {
      const p = ctx.params;
      out.push(h('section', { class: 'box block-gap', id: 'b03-first', 'data-pilot': '', 'aria-labelledby': 'b03-first-h' }, [
        h('h2', { id: 'b03-first-h', 'data-text-id': buyMode ? 'TXT-B03-E07-H-BUY' : 'TXT-B03-E07-H-BID', text: t(buyMode ? 'TXT-B03-E07-H-BUY' : 'TXT-B03-E07-H-BID') }),
        P('TXT-B03-E07-1', [durationText(p.payLinkWindowMs)]),
        P(lot.sellerDelivers === true ? 'TXT-B03-E07-2-SELLER' : 'TXT-B03-E07-2-SELF', [durationText(p.pickupMs)]),
        e073,
        // Объяснение слова «явный обман» — перед строкой, где оно появляется; строка кончается двоеточием, за ней сразу перечень случаев.
        P('TXT-COM-TERM-8', null, { class: 'field-hint' }),
        P('TXT-B03-E07-4', [durationText(p.claimWindowMs)]),
        h('ul', { class: 'plain-list' }, FRAUD_CASES.map(function (id) { return h('li', { 'data-text-id': id, text: capitalize(t(id)) }); })),
        P('TXT-B03-E07-5', [p.strikeThreshold]),
        P('TXT-COM-TERM-7', null, { class: 'field-hint' })
      ]));
    }

    // E02 / E03, E05 / E06 — блок обязательства (CMP-17) над отметкой и кнопками.
    const sum = h('div', { class: 'box commit-box block-gap', id: 'b03-sum' });
    function fillSum(v) {
      while (sum.firstChild) sum.removeChild(sum.firstChild);
      while (e073.firstChild) e073.removeChild(e073.firstChild);
      if (buyMode) {
        const c = commission(lot.buyNowK, snap);
        sum.appendChild(C.para('TXT-B03-E03', [C.money(totalToPay(lot.buyNowK, snap), true), C.money(lot.buyNowK), C.money(c)]));
        sum.appendChild(P('TXT-B03-E06', null, { 'data-pilot': '' }));
        e073.appendChild(P('TXT-B03-E07-3', [C.formatMoney(c)]));
        return;
      }
      const k = wholeAmount(v);
      if (k !== null) {
        const c = commission(k, snap);
        sum.appendChild(C.para('TXT-B03-E02', [C.money(totalToPay(k, snap), true), C.money(k), C.money(c)]));
        e073.appendChild(P('TXT-B03-E07-3', [C.formatMoney(c)]));
      } else {
        // Суммы ещё нет — на её месте TXT-B03-E02-EMPTY (CMP-17, состояние «суммы ещё нет»; шаг Г2, замечание BA-09).
        sum.appendChild(P('TXT-B03-E02-EMPTY'));
      }
      sum.appendChild(P('TXT-B03-E02-RULE', [percentText(snap.commissionRateBp), C.formatMoney(snap.commissionMinK)]));
      sum.appendChild(P('TXT-B03-E05', null, { 'data-pilot': '' }));
    }
    fillSum(fA.value);
    out.push(sum);

    // E04: «куплено как есть» — заранее не стоит; ссылка на четыре случая, если их нет в E07.
    const asIs = C.check({ id: 'b03-asis', label: t('TXT-B03-E04'), textId: 'TXT-B03-E04', checked: !!m.asIs, describedBy: 'b03-asis-hint',
      onChange: function (v) { ctx.setMessage(msg({ asIs: v ? true : null }), { quiet: true }); sync(); } });
    out.push(h('div', { class: 'block-gap' }, [
      asIs,
      P('TXT-B03-E04-HINT', null, { id: 'b03-asis-hint', class: 'field-hint' }),
      first ? null : C.linkRow({ id: 'b03-cases', text: t('TXT-B03-E04-LINK'), textId: 'TXT-B03-E04-LINK', href: ctx.routeOf('SCR-V03'),
        onClick: function (e) { e.preventDefault(); ctx.go(ctx.routeOf('SCR-V03')); } })
    ]));

    // E20 / E21, E22.
    const confirm = C.button({ id: 'b03-confirm', kind: 'primary', text: t(buyMode ? 'TXT-B03-E21' : 'TXT-B03-E20'), textId: buyMode ? 'TXT-B03-E21' : 'TXT-B03-E20',
      describedBy: 'b03-asis-hint', onClick: function () { send(); } });
    // Пока нет отметки «куплено как есть», под недоступной кнопкой — почему (TXT-B03-E04-REQ; CMP-03; шаг Г2), связано с кнопкой.
    const reqBox = h('div', { id: 'b03-req-box' });
    function sync() {
      const checked = asIs.querySelector('input').checked;
      const amount = buyMode ? true : !!String((field ? field.querySelector('input').value : '') || '').trim();
      confirm.disabled = !(checked && amount);
      const has = !!reqBox.firstChild;
      if (!checked && !has) reqBox.appendChild(P('TXT-B03-E04-REQ', null, { id: 'b03-req', class: 'field-hint' }));
      if (checked && has) reqBox.removeChild(reqBox.firstChild);
      confirm.setAttribute('aria-describedby', checked ? 'b03-asis-hint' : 'b03-req b03-asis-hint');
    }
    sync();
    out.push(h('div', { class: 'btn-group block-gap' }, [confirm, reqBox, cancel]));

    function send() {
      const checked = document.getElementById('b03-asis').checked;
      let r;
      let amountK = null;
      if (buyMode) {
        r = Actions.buyNow(ctx.store, { lotId: lotId, buyerId: me, asIs: checked });
      } else {
        const v = document.getElementById(C.fieldId('amount')).value;
        amountK = amountOf(v);
        // Не число: слов для такой ошибки в texts.yaml нет — поле отмечено неверным, фокус на нём (missing_texts).
        if (amountK === null) { ctx.setMessage(msg({ field: { reason: 'not_number' }, act: null })); focusId(C.fieldId('amount')); return; }
        r = Actions.placeBid(ctx.store, { lotId: lotId, bidderId: me, amountK: amountK, asIs: checked });
      }
      if (r.ok) {
        fA.clear();
        fMode.clear();
        // Итог «выкуп» или «достигнут потолок» — сделка обязательна: окно победы на месте окна (SCR-B03 other; FR-AUC-024, FR-AUC-030).
        if (r.dealId) { ctx.go(ctx.routeOf('SCR-B05', r.dealId), { replace: true }); return; }
        // Ставка принята — окно закрывается, итог показывает карточка лота (CMP-18; TXT-B03-OK-BID).
        ctx.store.update(function (st) { st.ui.message = { route: lotRoute, data: { bidOk: true } }; }, { quiet: true });
        ctx.back(lotRoute);
        return;
      }
      if (!buyMode && FIELD_ERR[r.reason]) {
        const cur = r.lot ? currentPrice(r.lot) : null;
        ctx.setMessage(msg({ field: { reason: r.reason, showK: r.showK, same: r.reason === 'below_min' && cur !== null && amountK === cur }, act: null }));
        focusId(C.fieldId('amount'));
        return;
      }
      ctx.setMessage(msg({ act: r.reason, showK: r.showK, field: null }));
      focusId(document.getElementById('b03-msg') ? 'b03-msg' : 'b03-denied');
    }
    return out;
  }
};
