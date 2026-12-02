// SCR-B08. Получение техники (screens.yaml; UF-B01, UF-B06; задание TB4). Шаг Б3. Правила — rules/deals.js, действия — actions.js.
//
// Адрес — #/scr-b08/<сделка>: «К получению» на SCR-B07, уведомления «Передал покупателю» и «до конца окна претензии час» (N049, N080-B),
// дело «Подтвердить получение» в «Требуют действия». Не покупатель этой сделки — SCR-B10.
// h1 — TXT-B08-T. E01 — «Если что-то не так, заявить о явном обмане можно до …» с остатком (окно претензии, FR-HND-011) в «Получена».
// E03 — в «Ожидает передачи» с выбранным способом: подтвердить можно, не дожидаясь отметки продавца (FR-HND-012).
// E20 «Получил, претензий нет» и E21 «Есть проблема» — пара одного вида (CMP-05; FR-HND-014, DP-02), рядом E02 «После подтверждения деньги
// уходят продавцу.»; E20 — окно подтверждения (CMP-18) с последствием TXT-B08-E20-CONFIRM → «Исполнена» (FR-HND-013), затем экран сделки
// SCR-B07 с заменой записи: действий здесь больше нет (вопрос в отчёте шага). E21 — открывает на этом экране E22: «Что случилось» и только
// доступные варианты одного вида, ни один не выбран (Deals.problemOptions; AT-HND-029): «Отказаться принять технику» с пояснением (→ SCR-B09,
// путь отказа), «Заявить о явном обмане» (→ SCR-B09, путь претензии), «Техника мне не передана» — окно TXT-B08-E22-3-CONFIRM, затем
// states.other — «Сделка — «Разбор срыва». Ситуацию разберёт сотрудник площадки до …» (TXT-B08-OTH-NOTGIVEN). Доступных вариантов нет —
// E21 не показывается. «Заявить о повреждении при доставке» — вне первой версии (доставки нет).
// states.error: сделка исполнена — TXT-B08-ERR-DONE; окно претензии прошло (или действие опоздало) — TXT-B08-ERR-WINDOW.
// no_access: заблокирован — над действиями TXT-B07-DENY-BLOCK; подтвердить получение и подать претензию можно (FR-BLK-022). «Техника мне не
// передана» FR-BLK-022 не называет — заблокированному не предлагается (вопрос в отчёте шага). loading, offline без сервера не возникают.
// Открытый выбор E22 — в сообщении экрана: уход с экрана его закрывает. watch — сделка, её лот, вошедший.

import * as Actions from '../actions.js';
import { findDeal, canConfirmReceipt, problemOptions } from '../rules/deals.js';
import { findLot } from '../rules/lots.js';

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || {};
}

export default {
  id: 'SCR-B08',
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
    const out = [h('h1', { tabindex: '-1', 'data-text-id': 'TXT-B08-T', text: t('TXT-B08-T') })];
    if (!deal) return out;
    const me = ctx.state.session.userId;
    const blocked = !!userOf(w, me).blocked;
    const m = ctx.message || {};
    const s = deal.state;
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function focus(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!/^(INPUT|TEXTAREA|BUTTON|A)$/.test(n.tagName) && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
      n.focus();
    }
    // Отказ правил: окно претензии прошло — TXT-B08-ERR-WINDOW с фокусом; иначе (состояние сменилось) — экран как есть, фокус на заголовке.
    function refused(r) {
      ctx.setMessage(r.reason === 'late' ? { err: 'window' } : null);
      focus(r.reason === 'late' ? 'b08-err' : null);
    }

    // states.error и states.other.
    const windowPassed = s === 'received' && now >= deal.claimUntil;
    if (s === 'completed') out.push(C.refusalBlock([P('TXT-B08-ERR-DONE')], null, 'b08-err'));
    else if (windowPassed || m.err === 'window') out.push(C.refusalBlock([P('TXT-B08-ERR-WINDOW')], null, 'b08-err'));
    if (s === 'failure_review' && deal.reviewFrom === 'not_received') {
      out.push(h('div', { class: 'box block-gap', id: 'b08-notgiven-done', role: 'status', tabindex: '-1' },
        C.deadline({ textId: 'TXT-B08-OTH-NOTGIVEN', params: [C.DL_DATE, C.DL_REMAINING], at: deal.reviewUntil, now: now })));
    }
    if (!canConfirmReceipt(deal) || windowPassed) return out;

    if (blocked && deal.paid) out.push(C.refusalBlock([P('TXT-B07-DENY-BLOCK')], null, 'b08-blocked'));
    // E01, E03.
    if (s === 'received') out.push(h('div', { class: 'block-gap', id: 'b08-window' }, C.deadline({ textId: 'TXT-B08-E01', params: [C.DL_DATE, C.DL_REMAINING], at: deal.claimUntil, now: now })));
    else out.push(P('TXT-B08-E03', null, { class: 'block-gap', id: 'b08-e03' }));

    // E20, E21 и пояснение E02 (CMP-05, CMP-17).
    const options = problemOptions(deal, now).filter(function (o) { return !(blocked && o === 'not_received'); });
    const pair = [{ id: 'b08-ok', text: t('TXT-B08-E20'), textId: 'TXT-B08-E20', onClick: function () {
      C.confirmDialog({
        title: t('TXT-B08-E20'),
        body: [C.commitment([P('TXT-B08-E20-CONFIRM')], null)],
        returnTo: function () { return document.getElementById('b08-ok'); },
        buttons: [
          { text: t('TXT-B08-E20'), kind: 'primary', onClick: function (close) {
            close();
            const r = Actions.confirmReceipt(ctx.store, { dealId: deal.id, buyerId: me });
            if (r.ok) { ctx.go(ctx.routeOf('SCR-B07', deal.id), { replace: true }); return; }
            refused(r);
          } },
          { text: t('TXT-COM-CANCEL') }
        ]
      });
    } }];
    if (options.length) {
      pair.push({ id: 'b08-problem', text: t('TXT-B08-E21'), textId: 'TXT-B08-E21', onClick: function () {
        ctx.setMessage({ problem: true });
        const first = document.querySelector('#b08-options button');
        if (first) first.focus();
      } });
    }
    const pairGroup = C.equalGroup({ labelId: 'b08-e02', buttons: pair });
    // E21 сообщает, раскрыт ли выбор, и связана с блоком, который раскрывает; блок до нажатия скрыт, а не отсутствует (screens.yaml,
    // SCR-B08-E21; замечание LC-11; как фильтр категорий SCR-B01-E20).
    const problemBtn = pairGroup.querySelector('#b08-problem');
    if (problemBtn) {
      problemBtn.setAttribute('aria-expanded', m.problem ? 'true' : 'false');
      problemBtn.setAttribute('aria-controls', 'b08-options');
    }
    out.push(h('div', { class: 'block-gap' }, [P('TXT-B08-E02', null, { id: 'b08-e02', class: 'field-hint' }), pairGroup]));

    // E22: варианты одного вида (CMP-05), только доступные.
    if (options.length) {
      const buttons = [];
      options.forEach(function (o) {
        if (o === 'refuse') {
          buttons.push(C.button({ id: 'b08-refuse', text: t('TXT-B08-E22-1'), textId: 'TXT-B08-E22-1', describedBy: 'b08-refuse-hint',
            onClick: function () { ctx.go(ctx.routeOf('SCR-B09', deal.id), { message: { path: 'refusal' } }); } }));
          buttons.push(P('TXT-B08-E22-1-HINT', null, { id: 'b08-refuse-hint', class: 'field-hint' }));
        }
        if (o === 'claim') {
          buttons.push(C.button({ id: 'b08-claim', text: t('TXT-B08-E22-2'), textId: 'TXT-B08-E22-2',
            onClick: function () { ctx.go(ctx.routeOf('SCR-B09', deal.id), { message: { path: 'claim' } }); } }));
        }
        if (o === 'not_received') {
          buttons.push(C.button({ id: 'b08-notgiven', text: t('TXT-B08-E22-3'), textId: 'TXT-B08-E22-3', onClick: function () {
            C.confirmDialog({
              title: t('TXT-B08-E22-3'),
              body: [C.commitment([P('TXT-B08-E22-3-CONFIRM')], null)],
              returnTo: function () { return document.getElementById('b08-notgiven'); },
              buttons: [
                { text: t('TXT-B08-E22-3'), kind: 'primary', onClick: function (close) {
                  close();
                  const r = Actions.notReceived(ctx.store, { dealId: deal.id, buyerId: me });
                  if (r.ok) { ctx.setMessage(null); focus('b08-notgiven-done'); return; }
                  refused(r);
                } },
                { text: t('TXT-COM-CANCEL') }
              ]
            });
          } }));
        }
      });
      out.push(h('div', { class: 'block-gap', id: 'b08-options', role: 'group', 'aria-labelledby': 'b08-options-h', hidden: !m.problem }, [
        h('h2', { id: 'b08-options-h', 'data-text-id': 'TXT-B08-E22-H', text: t('TXT-B08-E22-H') }),
        h('div', { class: 'btn-group' }, buttons)
      ]));
    }
    return out;
  }
};
