// SCR-B05. Победа, учебная оплата и способ получения (screens.yaml; UF-B01, UF-B02, UF-B05; задание TB3). Шаг Б2.
//
// Адрес — #/scr-b05/<сделка>: из окна SCR-B03 после «выкупа» или потолка, из уведомления «Покупка обязательна…» (TXT-C02-N039).
// E02 — «Учебная оплата — деньги не списываются» первым блоком (CMP-19; FR-PAY-058), h1 — TXT-S12-T, как у экрана сделки.
// E01 — итог без поздравлений по основанию сделки (FR-DEAL-001): обязательная ставка — TXT-B05-E01-WIN, выкуп — -BUYNOW, потолок — -CEIL,
// согласие продавца — -SELLER; цена, комиссия, итог — строками TXT-B05-E01-SUM-1…3 в блоке разбивки (CMP-15; итог последним, крупной
// суммой; шаг Г2, BB-10); срок вывоза с остатком — TXT-B05-E01-DL (FR-DEAL-004, CMP-12). Шаг Г2: пока видны поля адреса E05 — в блоке
// учебного режима ещё TXT-COM-TRAIN-1 (О-91); способ не выбран — TXT-B05-E04-ERR у группы; заблокирован, списание ждёт ответа —
// TXT-B07-DENY-BLOCK-3.
// E03 — состояние оплаты словом (Deals.buyerPayState): «Списание», ответа нет — TXT-B05-E03-1 (states.loading); «На балансе сделки» —
// TXT-B05-E03-2; «Нужна оплата покупателем» — TXT-B05-E03-3 со сроком окна оплаты и ссылкой «К оплате по ссылке» (TXT-B05-E03-LINK) на
// SCR-B06 (states.error; FR-PAY-006, FR-PAY-008).
// E04 — после поступления денег, пока способ не выбран: «Как вы заберёте технику» (CMP-06): «Самовывоз…» (E20) и «Продавец привезёт сам…»
// (E21; только если продавец отметил это в лоте, FR-HND-002; Deals.methodsFor) одного вида, ни один не выбран; доставки водителем нет
// (FR-HND-030). E05 — при «продавец привезёт сам»: адрес (TXT-B02-E24-F1), блок «кто увидит» (TXT-B05-E05, CMP-20), политика, этаж
// (TXT-S03-E03-1), лифт (TXT-S03-E03-2, «Да» / «Нет») — все три обязательны (Deals.buyerAddressInput): пустой адрес — TXT-B05-E05-ERR,
// этаж не числом — TXT-S03-ERR-FLOOR, нет этажа или ответа про лифт — TXT-B05-E05-ERR-FLOORLIFT у первого незаполненного; ошибки — у полей,
// фокус на первом, сняты, как только поле исправлено. Способ не выбран — TXT-B05-E04-ERR у группы. E06 — «Сменить способ потом будет нельзя.» над «Подтвердить способ» (E22, главная) → Actions.chooseMethod → SCR-B07.
// E23 — «Отказаться от оплаты» в «Ожидает оплаты» (обычная): окно подтверждения (CMP-18) с последствием TXT-B05-E23-CONFIRM в блоке
// обязательства при каждом нажатии (FR-DEAL-053, AT-DEAL-105), кнопки TXT-B05-E23 и «Отмена» → Actions.refusePayment → SCR-B07.
// no_access: заблокирован, сделка ждёт оплаты по ссылке — TXT-B07-DENY-BLOCK-2 со сроком (FR-DEAL-030); отозвал согласие — сделку можно
// довести (FR-REG-062), своих слов нет. Сделка отменена (окно оплаты прошло, продавец отказался) — состояние сделки словом и причина
// (TXT-S12-E01-…, TXT-S12-E01-WHY), без итога победы и без действий — пока экран открыт; переход на адрес отменённой сделки, сделки со
// способом или ушедшей дальше «Ожидает передачи» (старое уведомление) открывает SCR-B07 с заменой записи (guard, Deals.dealMovedOn;
// states.other, замечание BB-02, шаг Г1). «Платёж больше предела» (states.other) не возникает: потолок цены
// (prototype.md, 8.3). Поля — stable; watch — своя сделка, её лот и вошедший.

import * as Actions from '../actions.js';
import { findDeal, buyerPayState, methodsFor, buyerAddressInput, currentPickupEnd, isCancelled, dealMovedOn } from '../rules/deals.js';
import { findLot } from '../rules/lots.js';
import { nodeTitle } from '../rules/catalog.js';
import { commission, totalToPay } from '../rules/money.js';
import { CATALOG } from '../data/catalog.js';
import { DEAL_STATE_TEXT, dealStateWord, cancelReason } from '../ui/text.js';

const RESULT_TEXT = Object.freeze({ binding: 'TXT-B05-E01-WIN', buyout: 'TXT-B05-E01-BUYNOW', ceiling: 'TXT-B05-E01-CEIL', seller_consent: 'TXT-B05-E01-SELLER' });
const WAY_TEXT = Object.freeze({ pickup: 'TXT-B05-E20', seller_delivers: 'TXT-B05-E21' });
const LIFT = [['yes', 'TXT-S03-E03-YES'], ['no', 'TXT-S03-E03-NO']];
// Поля E05 на экране: ошибка правила → место и номер текста.
const ADDR_FIELD = Object.freeze({ address: 'b05-address', floor: 'b05-floor', lift: 'b05-lift' });
const ADDR_ERR = Object.freeze({ empty: 'TXT-B05-E05-ERR', floor_format: 'TXT-S03-ERR-FLOOR', floorlift: 'TXT-B05-E05-ERR-FLOORLIFT' });

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || {};
}

export default {
  id: 'SCR-B05',
  stable: true,
  // states.other (2026-11-29; замечание BB-02, решение оркестратора О-93): открыт по старому уведомлению, а способ уже выбран или сделка
  // уже не в «Ожидает оплаты» и не в «Ожидает передачи» (в том числе отменена) — сразу экран сделки SCR-B07 с заменой записи истории.
  guard: function (ctx) {
    const d = findDeal(ctx.state.world, ctx.args[0]);
    if (!d || d.buyerId !== ctx.state.session.userId || !findLot(ctx.state.world, d.lotId)) return { route: ctx.routeOf('SCR-B10') };
    if (dealMovedOn(d)) return { route: ctx.routeOf('SCR-B07', d.id) };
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
    const snap = deal.snapshot || ctx.params;
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function focusId(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!/^(INPUT|TEXTAREA|BUTTON|A)$/.test(n.tagName) && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
      n.focus();
    }
    // E02 (CMP-19): пока видны поля адреса E05 («продавец привезёт сам» выбран), в том же блоке над «Учебная оплата…» — «Используйте учебные
    // данные…» (TXT-COM-TRAIN-1; решение оркестратора О-91, замечание BB-09).
    const wayNow = ((ctx.state.ui.fields || {})[ctx.state.ui.route] || {}).way;
    const addressShown = deal.state === 'awaiting_handover' && !deal.method && wayNow === 'seller_delivers' && methodsFor(lot).indexOf('seller_delivers') >= 0;
    const out = [C.trainingLine(addressShown ? ['TXT-COM-TRAIN-1', 'TXT-COM-TRAIN-2'] : ['TXT-COM-TRAIN-2']),
      h('h1', { tabindex: '-1', 'data-text-id': 'TXT-S12-T', text: t('TXT-S12-T', [lot.number, nodeTitle(CATALOG, lot.categoryId)]) })];

    // Сделка отменена — состояние словом и причина (DP-04); итога победы и действий нет.
    if (isCancelled(deal.state)) {
      out.push(h('p', { id: 'b05-state', tabindex: '-1', 'data-text-id': DEAL_STATE_TEXT[deal.state] }, C.chip(dealStateWord(deal.state))));
      if (deal.cancel) out.push(P('TXT-S12-E01-WHY', [cancelReason(deal.cancel.cause, deal.cancel.fraudCaseTextId)]));
      return out;
    }

    // E01: итог, разбивка, срок вывоза.
    const c = commission(deal.priceK, snap);
    out.push(h('div', { class: 'block-gap', id: 'b05-result' }, [
      RESULT_TEXT[deal.basis] ? P(RESULT_TEXT[deal.basis]) : null,
      // Разбивка (CMP-15): цена сделки и комиссия — строками, итог — последней строкой, полужирным, крупной суммой (TXT-B05-E01-SUM-1…3;
      // шаг Г2, замечание BB-10).
      C.breakdown({ id: 'b05-sum', rows: [C.para('TXT-B05-E01-SUM-1', [C.money(deal.priceK)]), C.para('TXT-B05-E01-SUM-2', [C.money(c)])],
        total: C.para('TXT-B05-E01-SUM-3', [C.money(totalToPay(deal.priceK, snap), true)]) }),
      C.deadline({ textId: 'TXT-B05-E01-DL', params: [C.DL_DATE, C.DL_REMAINING], at: currentPickupEnd(deal), now: now })
    ]));

    // no_access: заблокирован, сделка ждёт оплаты по ссылке (FR-DEAL-030).
    const pay = buyerPayState(deal);
    if (user.blocked && deal.state === 'awaiting_payment' && pay === 'needs_buyer') {
      out.push(C.refusalBlock([C.deadline({ textId: 'TXT-B07-DENY-BLOCK-2', params: [C.DL_DATE, C.DL_REMAINING], at: deal.payLinkUntil, now: now })], null, 'b05-blocked'));
    }
    // Списание ещё ждёт ответа, окна оплаты нет — TXT-B07-DENY-BLOCK-3 (screens.yaml, SCR-B05 no_access, 2026-11-29).
    if (user.blocked && deal.state === 'awaiting_payment' && pay === 'charging') out.push(C.refusalBlock([P('TXT-B07-DENY-BLOCK-3')], null, 'b05-blocked'));

    // E03: состояние оплаты.
    const payBox = h('div', { class: 'block-gap', id: 'b05-pay', tabindex: '-1' });
    if (pay === 'charging') payBox.appendChild(P('TXT-B05-E03-1'));
    else if (pay === 'balance') payBox.appendChild(P('TXT-B05-E03-2'));
    else if (pay === 'needs_buyer') {
      payBox.appendChild(C.deadline({ textId: 'TXT-B05-E03-3', params: [C.DL_DATE, C.DL_REMAINING], at: deal.payLinkUntil, now: now }));
      payBox.appendChild(C.linkRow({ id: 'b05-paylink', text: t('TXT-B05-E03-LINK'), textId: 'TXT-B05-E03-LINK', href: ctx.routeOf('SCR-B06', deal.id),
        onClick: function (e) { e.preventDefault(); ctx.go(ctx.routeOf('SCR-B06', deal.id)); } }));
    }
    out.push(payBox);

    // E04…E06, E20…E22: способ получения — после поступления денег, пока не выбран.
    if (deal.state === 'awaiting_handover' && !deal.method) {
      const fw = ctx.bindField('way');
      const methods = methodsFor(lot);
      const errs = {};
      (m.invalid || []).forEach(function (e) { errs[e.field] = e.reason; });
      const wayGroup = C.choiceGroup({ key: fw.key, legend: t('TXT-B05-E04-H'), legendTextId: 'TXT-B05-E04-H', value: fw.value, invalid: !!errs.way,
        options: methods.map(function (k) { return { value: k, text: t(WAY_TEXT[k]), textId: WAY_TEXT[k] }; }),
        onChange: function (v) {
          fw.onInput(v);
          // E05 появляется при «продавец привезёт сам» — своё действие экрана: перерисовка, фокус остаётся на выбранном варианте.
          ctx.setMessage(Object.assign({}, m, { invalid: null }));
        } });
      const wayBox = h('div', null, wayGroup);
      // Способ не выбран — TXT-B05-E04-ERR у группы способов (screens.yaml, SCR-B05-E22, 2026-11-29), при отрисовке.
      if (errs.way) C.fieldError(C.fieldId('way'), t('TXT-B05-E04-ERR'), 'TXT-B05-E04-ERR', wayBox);
      const parts = [wayBox];
      if (fw.value === 'seller_delivers' && methods.indexOf('seller_delivers') >= 0) {
        const fa = ctx.bindField(ADDR_FIELD.address);
        const ff = ctx.bindField(ADDR_FIELD.floor);
        const fl = ctx.bindField(ADDR_FIELD.lift);
        function errOf(field) { return errs[field] ? t(ADDR_ERR[errs[field]]) : null; }
        function errIdOf(field) { return errs[field] ? ADDR_ERR[errs[field]] : null; }
        // Ошибка снимается, как только поле исправлено (CMP-09): адрес — появился текст; этаж — число или пусто, а «нет этажа» — когда этаж
        // указан; лифт — ответ выбран.
        function settle(field, ok) {
          if (!ok) return;
          C.fieldError(C.fieldId(ADDR_FIELD[field]), null);
          const cur = ctx.store.get().ui.message;
          const list = ((cur && cur.data && cur.data.invalid) || []).filter(function (e) { return e.field !== field; });
          ctx.setMessage(Object.assign({}, m, { invalid: list }), { quiet: true });
        }
        parts.push(h('div', { class: 'stack', id: 'b05-address-block' }, [
          C.field({ key: fa.key, value: fa.value, label: t('TXT-B02-E24-F1'), labelTextId: 'TXT-B02-E24-F1', describedBy: 'b05-who',
            error: errOf('address'), errorTextId: errIdOf('address'), invalid: !!errs.address,
            onInput: function (v) { fa.onInput(v); settle('address', !!String(v).trim()); } }),
          C.whoSees([P('TXT-B05-E05')], { id: 'b05-who' }),
          C.linkRow({ id: 'b05-policy', text: t('TXT-COM-POLICY'), textId: 'TXT-COM-POLICY', href: ctx.routeOf('SCR-V04'),
            onClick: function (e) { e.preventDefault(); ctx.go(ctx.routeOf('SCR-V04')); } }),
          C.field({ key: ff.key, value: ff.value, inputmode: 'numeric', label: t('TXT-S03-E03-1'), labelTextId: 'TXT-S03-E03-1',
            error: errOf('floor'), errorTextId: errIdOf('floor'), invalid: !!errs.floor,
            onInput: function (v) {
              ff.onInput(v);
              const p = buyerAddressInput({ text: 'x', floorInput: v, lift: 'yes' });
              const floorOk = !p.errors.some(function (e) { return e.field === 'floor'; });
              settle('floor', errs.floor === 'floor_format' ? !p.errors.some(function (e) { return e.reason === 'floor_format'; }) : floorOk);
            } }),
          C.choiceGroup({ key: fl.key, legend: t('TXT-S03-E03-2'), legendTextId: 'TXT-S03-E03-2', value: fl.value, invalid: !!errs.lift,
            options: LIFT.map(function (o) { return { value: o[0], text: t(o[1]), textId: o[1] }; }),
            onChange: function (v) { fl.onInput(v); settle('lift', true); } })
        ]));
        // Ошибка у группы лифта — строкой в конце группы (CMP-06), при отрисовке.
        if (errs.lift) C.fieldError(C.fieldId(ADDR_FIELD.lift), t(ADDR_ERR[errs.lift]), ADDR_ERR[errs.lift], parts[parts.length - 1]);
      }
      parts.push(P('TXT-B05-E06', null, { id: 'b05-e06', class: 'field-hint' }));
      parts.push(C.button({ id: 'b05-confirm', kind: 'primary', text: t('TXT-B05-E22'), textId: 'TXT-B05-E22', describedBy: 'b05-e06', onClick: function () {
        const fields = (ctx.store.get().ui.fields || {})[ctx.store.get().ui.route] || {};
        const way = fields.way || '';
        if (methods.indexOf(way) < 0) {
          ctx.setMessage(Object.assign({}, m, { invalid: [{ field: 'way', reason: 'none' }] }));
          focusId(C.fieldId('way') + '-' + methods[0]);
          return;
        }
        let address = null;
        if (way === 'seller_delivers') {
          const v = buyerAddressInput({ text: fields[ADDR_FIELD.address], floorInput: fields[ADDR_FIELD.floor], lift: fields[ADDR_FIELD.lift] });
          if (!v.ok) {
            ctx.setMessage(Object.assign({}, m, { invalid: v.errors }));
            const f0 = v.errors[0].field;
            focusId(C.fieldId(ADDR_FIELD[f0]) + (f0 === 'lift' ? '-yes' : ''));
            return;
          }
          address = v.address;
        }
        const r = Actions.chooseMethod(ctx.store, { dealId: deal.id, buyerId: me, method: way, address: address });
        if (!r.ok) { ctx.setMessage(null); focusId('b05-pay'); return; }
        fw.clear();
        [ADDR_FIELD.address, ADDR_FIELD.floor, ADDR_FIELD.lift].forEach(function (k) { ctx.bindField(k).clear(); });
        ctx.go(ctx.routeOf('SCR-B07', deal.id));
      } }));
      out.push(h('div', { class: 'block-gap stack', id: 'b05-way' }, parts));
    }

    // E23: «Отказаться от оплаты» — в «Ожидает оплаты», с окном подтверждения при каждом нажатии.
    // Оплата по ссылке может ждать ответа — отказаться всё равно можно; деньги, пришедшие после, вернутся (AT-DEAL-016; FR-PAY-033).
    if (deal.state === 'awaiting_payment') {
      out.push(h('div', { class: 'btn-group block-gap' }, C.button({ id: 'b05-refuse', text: t('TXT-B05-E23'), textId: 'TXT-B05-E23', onClick: function () {
        C.confirmDialog({
          title: t('TXT-B05-E23'),
          body: [C.commitment([P('TXT-B05-E23-CONFIRM')], null)],
          returnTo: function () { return document.getElementById('b05-refuse'); },
          buttons: [
            { text: t('TXT-B05-E23'), kind: 'primary', onClick: function (close) {
              close();
              const r = Actions.refusePayment(ctx.store, { dealId: deal.id, buyerId: me });
              if (r.ok) { ctx.go(ctx.routeOf('SCR-B07', deal.id), { replace: true }); return; }
              ctx.setMessage(null);
              focusId('b05-pay');
            } },
            { text: t('TXT-COM-CANCEL') }
          ]
        });
      } })));
    }
    return out;
  }
};
