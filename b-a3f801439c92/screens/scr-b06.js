// SCR-B06. Оплата по ссылке (screens.yaml; UF-B05). Шаг Б2.
//
// Адрес — #/scr-b06/<сделка>: со ссылки «К оплате по ссылке» на SCR-B05 и из уведомлений «Списание не прошло…», «Оплатить … по ссылке
// нужно до …», «Оплата пришла после отмены…» (TXT-C02-N045, N046, N090). Отдельный экран: ссылку открывают и после отмены (FR-PAY-106).
// E01 — «Учебная оплата — деньги не списываются» первым блоком (CMP-19; FR-PAY-058); h1 — «Оплата по ссылке» (TXT-B06-T).
// Пока сделка ждёт оплаты по ссылке (Deals.buyerPayState — «Нужна оплата покупателем»):
// - E02 — «Списание с карты не прошло: {причина}. Оплата — «Нужна оплата покупателем».» (причина — «банк отказал», TXT-B06-E02-WHY-BANK:
//   единственная, которую даёт исход ведущего, prototype.md, 8.3); после неудачной оплаты по ссылке вместо неё — «Оплата не прошла: …
//   Оплатить снова можно до …» (TXT-B06-ERR, states.error; FR-PAY-010) — одна причина, одно сообщение;
// - E03 — сумма к оплате: цена сделки и комиссия по снимку торгов, та же, что перед ставкой (FR-AUC-044), и E04 — до какого времени
//   (конец окна оплаты с остатком, CMP-12; FR-PAY-008) — в блоке обязательства (CMP-17) над кнопкой;
// - E20 — «Оплатить {итого}» (главная) → Actions.payByLink: учебная оплата ждёт исхода (ведущий, FR-PAY-057); пока ответа нет — «Оплата
//   отправлена. Ответ ещё не пришёл…» (TXT-B06-WAIT, states.loading) без кнопки оплаты (FR-PAY-071).
// Оплата прошла — «Оплата прошла — «На балансе сделки».» (TXT-B06-OTH-OK; FR-PAY-009). Окно прошло — «Окно оплаты закончилось…»
// (TXT-B06-OTH-LATE; FR-PAY-011, FR-DEAL-007). Сделка отменена иначе — «Сделка отменена — оплатить её нельзя.» (TXT-B06-DENY, no_access;
// FR-PAY-104, FR-PAY-106). Оплата пришла после отмены — «Оплата пришла после отмены сделки. «Возврат отправлен»: {сумма}.»
// (TXT-B06-OTH-AFTER; FR-PAY-033, FR-NTF-090). E21 — «К сделке» (обычная) → SCR-B07 — всегда.
// Списание ещё ждёт ответа (ссылки на оплату нет) — guard: окно победы SCR-B05. offline не возникает (prototype.md, 10.2).
// watch — своя сделка, её лот и вошедший.

import * as Actions from '../actions.js';
import { findDeal, buyerPayState, linkPending, linkDeclined, isCancelled, dealMovedOn } from '../rules/deals.js';
import { findLot } from '../rules/lots.js';
import { payLinkAmount } from '../rules/money.js';

export default {
  id: 'SCR-B06',
  guard: function (ctx) {
    const d = findDeal(ctx.state.world, ctx.args[0]);
    if (!d || d.buyerId !== ctx.state.session.userId || !findLot(ctx.state.world, d.lotId)) return { route: ctx.routeOf('SCR-B10') };
    if (buyerPayState(d) === 'charging') return { route: ctx.routeOf('SCR-B05', d.id) };
    // По старому уведомлению, когда способ уже выбран или сделка ушла дальше «Ожидает передачи», — экран сделки (замечание BB-02,
    // решение оркестратора О-93; texts.yaml, заметка TXT-B06-E21). Отменённая сделка остаётся здесь: «оплатить нельзя» (FR-PAY-106).
    if (!isCancelled(d.state) && dealMovedOn(d)) return { route: ctx.routeOf('SCR-B07', d.id) };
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
    const deal = findDeal(ctx.state.world, ctx.args[0]);
    const out = [C.trainingLine(['TXT-COM-TRAIN-2']), h('h1', { tabindex: '-1', 'data-text-id': 'TXT-B06-T', text: t('TXT-B06-T') })];
    if (!deal) return out;
    const me = ctx.state.session.userId;
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function focusId(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!/^(INPUT|TEXTAREA|BUTTON|A)$/.test(n.tagName) && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
      n.focus();
    }
    const pay = buyerPayState(deal);
    const state = h('div', { class: 'block-gap', id: 'b06-state', role: 'status', tabindex: '-1' });
    out.push(state);

    if (isCancelled(deal.state)) {
      // Окно прошло — «Не оплачено» (TXT-B06-OTH-LATE); отменена иначе — оплатить нельзя (TXT-B06-DENY). Деньги пришли после отмены —
      // «Возврат отправлен» и сумма (TXT-B06-OTH-AFTER).
      state.appendChild(P(deal.cancel && deal.cancel.cause === 'pay_expired' ? 'TXT-B06-OTH-LATE' : 'TXT-B06-DENY'));
      if (deal.lateRefund) state.appendChild(C.para('TXT-B06-OTH-AFTER', [C.money(deal.lateRefund.amountK)]));
    } else if (pay === 'balance') {
      state.appendChild(P('TXT-B06-OTH-OK'));
    } else if (pay === 'needs_buyer') {
      const amount = payLinkAmount(deal.priceK, deal.snapshot || ctx.params);
      if (linkPending(deal)) {
        state.appendChild(P('TXT-B06-WAIT'));
      } else if (linkDeclined(deal)) {
        const err = C.errorBlock([C.deadline({ textId: 'TXT-B06-ERR', params: [t('TXT-B06-E02-WHY-BANK'), C.DL_DATE, C.DL_REMAINING], at: deal.payLinkUntil, now: now })]);
        err.id = 'b06-err';
        state.appendChild(err);
      } else {
        state.appendChild(P('TXT-B06-E02', [t('TXT-B06-E02-WHY-BANK')]));
      }
      const commit = h('div', { class: 'box commit-box', id: 'b06-commit' }, [
        // Сделка из «купить сейчас» — «…та же сумма, что перед покупкой» (TXT-B06-E03-BUY; screens.yaml, SCR-B06-E03; замечание LA-02),
        // по ставке — «…что перед ставкой» (TXT-B06-E03).
        C.para(deal.basis === 'buyout' ? 'TXT-B06-E03-BUY' : 'TXT-B06-E03', [C.money(amount.totalK, true), C.money(amount.priceK), C.money(amount.commissionK)]),
        C.deadline({ textId: 'TXT-B06-E04', params: [C.DL_DATE, C.DL_REMAINING], at: deal.payLinkUntil, now: now })
      ]);
      const group = [commit];
      if (!linkPending(deal)) {
        // Сумма — с неразрывными пробелами (C.formatMoney): на кнопке она не разрывается переносом.
        group.push(C.button({ id: 'b06-pay', kind: 'primary', text: t('TXT-B06-E20', [C.formatMoney(amount.totalK)]), textId: 'TXT-B06-E20', onClick: function () {
          // Принято — «Оплата отправлена…»; окно прошло или сделка отменена, пока экран был открыт, — экран в новом виде. Фокус — на состоянии.
          Actions.payByLink(ctx.store, { dealId: deal.id, buyerId: me });
          ctx.setMessage(null);
          focusId('b06-state');
        } }));
      }
      out.push(h('div', { class: 'commit block-gap' }, group));
    }
    out.push(h('div', { class: 'btn-group block-gap' }, C.button({ id: 'b06-deal', text: t('TXT-B06-E21'), textId: 'TXT-B06-E21', onClick: function () { ctx.go(ctx.routeOf('SCR-B07', deal.id)); } })));
    return out;
  }
};
