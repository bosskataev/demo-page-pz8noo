// SCR-S10. Непроданный лот (screens.yaml; UF-S06; задание TS9). Открывается из кабинета продавца (строка лота «Не продан»), после
// «Отклонить» на SCR-S09 и из уведомлений о непроданном лоте (UF-S06: SCR-C02 → SCR-S10).
// Заголовок — «Не продан» (TXT-S10-T; без красного, DP-04); под ним — номер и категория лота (E04, TXT-S10-E04). E01 — почему лот не
// продан, своим номером по причине (WHY_TEXT ниже; texts.yaml 2026-11-29). E02 — если ставок не было (торги закончились с итогом «без ставок»), сколько разных покупателей отметили лот «только на
// утилизацию», в том числе ноль (FR-LOT-032; FR-AUC-035 — в других случаях числа нет). E03 — когда лот закроется сам, «МСК» с
// остатком (FR-LOT-043; CMP-12; rules/lots.js, unsoldCloseAt).
// E20 «Выставить снова» — SCR-S07 в режиме выставления; E21 «Закрыть» — лот «Закрыт», кабинет SCR-S01 (UF-S06); E22 «Заказать
// вывоз на утилизацию» — SCR-S11, только если категория принимается на утилизацию и цена задана (FR-UTL-003, FR-UTL-004). Три кнопки
// одного вида столбцом, в порядке screens.yaml, «Заказать вывоз» последней (CMP-05; DP-02; a11y), группа подписана заголовком.
// no_access: заблокированному и отозвавшему согласие «Выставить снова» и «Заказать вывоз» не принимаются — отказ без красного под
// заголовком с фокусом (FR-BLK-018, FR-REG-071, FR-REG-072, FR-REG-044, FR-REG-012; CMP-10); «Закрыть» им не запрещено.
// error «цены вне пределов» (TXT-S10-ERR) показывает SCR-S07 у своих полей; параметры в прототипе не меняются, поэтому цена лота,
// принятая при публикации, в пределах. loading, offline без сервера не возникают (prototype.md, 10.2).
// Лот сменил состояние, пока экран открыт (закрыт по сроку, FR-LOT-043), — заголовком стоит слово нового состояния, действий нет.
// Чужой лот — SCR-S01; лот не «Не продан» — страница лота SCR-S08 (guard). «Этот лот» экрана ведущего — из адреса (LOT_SCREENS).

import * as Actions from '../actions.js';
import { findLot, unsoldCloseAt, newLotRefusal } from '../rules/lots.js';
import { utilCountFor } from '../rules/auction.js';
import { nodeTitle } from '../rules/catalog.js';
import { utilizationOffer } from '../rules/utilization.js';
import { CATALOG } from '../data/catalog.js';
import * as CatalogFlags from '../data/catalog-flags.js';
import { LOT_STATE_TEXT, lotStateWord } from '../ui/text.js';
import { REFUSAL_TEXT, currentUser } from './new-lot.js';

// E01: почему лот не продан — по причине перехода в «Не продан» (lot.outcome.kind), у каждой свой номер (TXT-S10-E01-1…7;
// замечание SD-05): без ставок (FR-LOT-031), отклонил (FR-LOT-035), не решил в срок (FR-LOT-036), единственная ставка аннулирована
// (FR-BLK-030, FR-REG-070), отмена без вины сторон (FR-DEAL-015), новые торги не начались из-за отзыва согласия (FR-LOT-066) или
// блокировки (FR-LOT-067).
const WHY_TEXT = Object.freeze({
  no_bids: 'TXT-S10-E01-1', seller_rejected: 'TXT-S10-E01-2', decision_expired: 'TXT-S10-E01-3', bids_annulled: 'TXT-S10-E01-4',
  no_fault: 'TXT-S10-E01-5', relaunch_revoked: 'TXT-S10-E01-6', relaunch_blocked: 'TXT-S10-E01-7'
});

export default {
  id: 'SCR-S10',
  guard: function (ctx) {
    const lot = findLot(ctx.state.world, ctx.args[0]);
    if (!lot || lot.sellerId !== ctx.state.session.userId || !nodeTitle(CATALOG, lot.categoryId)) return { route: ctx.routeOf('SCR-S01') };
    if (lot.state !== 'unsold') return { route: ctx.routeOf('SCR-S08', lot.id) };
    return null;
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const lot = findLot(ctx.state.world, ctx.args[0]);
    const m = ctx.message || {};
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    if (!lot) return [h('h1', { tabindex: '-1' })];
    if (lot.state !== 'unsold') {
      return [h('h1', { id: 's10-title', tabindex: '-1', 'data-text-id': LOT_STATE_TEXT[lot.state], text: lotStateWord(lot.state) })];
    }
    const title = h('h1', { id: 's10-title', tabindex: '-1', 'data-text-id': 'TXT-S10-T', text: t('TXT-S10-T') });
    function focus(id) { const n = document.getElementById(id) || document.querySelector('#main h1'); if (n) n.focus(); }

    // Отказ заблокированному и отозвавшему согласие — по состоянию в момент нажатия (FR-REG-044: заблокировали, пока экран открыт).
    function refused() {
      const r = newLotRefusal(currentUser(ctx.store.get()));
      if (!r) return false;
      ctx.setMessage({ refusal: r });
      focus('s10-refusal');
      return true;
    }
    function relist() {
      if (refused()) return;
      ctx.go(ctx.routeOf('SCR-S07', lot.id));
    }
    function close() {
      const r = Actions.closeLot(ctx.store, { lotId: lot.id, sellerId: ctx.store.get().session.userId });
      if (r.ok) { ctx.go(ctx.routeOf('SCR-S01'), { replace: true }); return; }
      // Лот уже не «Не продан» или его нет — слов для этого нет (возвращено автору текстов): экран как есть, фокус на заголовке.
      ctx.setMessage(null);
      focus('s10-title');
    }
    function order() {
      if (refused()) return;
      ctx.go(ctx.routeOf('SCR-S11', lot.id));
    }

    const count = utilCountFor(lot, 'seller');
    const closeAt = unsoldCloseAt(lot, ctx.params);
    const buttons = [
      { id: 's10-relist', text: t('TXT-S10-E20'), textId: 'TXT-S10-E20', onClick: relist },
      { id: 's10-close', text: t('TXT-S10-E21'), textId: 'TXT-S10-E21', onClick: close }
    ];
    if (utilizationOffer(lot, { p: ctx.params, catalog: CATALOG, flags: CatalogFlags })) {
      buttons.push({ id: 's10-order', text: t('TXT-S10-E22'), textId: 'TXT-S10-E22', onClick: order });
    }
    const why = lot.outcome ? WHY_TEXT[lot.outcome.kind] : null;
    return [
      title,
      // E04: о каком лоте речь — номер и категория (TXT-S10-E04), сразу под заголовком.
      P('TXT-S10-E04', [lot.number, nodeTitle(CATALOG, lot.categoryId)], { id: 's10-lot' }),
      m.refusal && REFUSAL_TEXT[m.refusal] ? h('div', { class: 'box', id: 's10-refusal', role: 'status', tabindex: '-1' }, P(REFUSAL_TEXT[m.refusal])) : null,
      why ? P(why, null, { id: 's10-why' }) : null,
      count !== null ? P('TXT-S10-E02', [count]) : null,
      closeAt !== null ? C.deadline({ textId: 'TXT-S10-E03', params: [C.DL_DATE, C.DL_REMAINING], at: closeAt, now: ctx.now }) : null,
      h('div', { class: 'block-gap' }, (function () {
        const group = C.equalGroup({ labelId: 's10-title', buttons: buttons });
        // «Закрыть» для программы чтения экрана — «Закрыть лот № …»: одно слово звучит как закрытие окна; видимое слово то же
        // (screens.yaml, SCR-S10 a11y; TXT-S10-E21-A11Y; замечание LC-15).
        const closeBtn = group.querySelector('#s10-close');
        if (closeBtn) closeBtn.setAttribute('aria-label', t('TXT-S10-E21-A11Y', [lot.number]));
        return group;
      })())
    ];
  }
};
