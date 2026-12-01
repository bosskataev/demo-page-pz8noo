// SCR-S09. Решение по ставке (screens.yaml; UF-S05, UF-C03; начало задания TS6).
// E01 — сумма лучшей ставки, «Участник N» и до какого времени решать — «МСК» с остатком (CMP-21, CMP-12; FR-LOT-033).
// E03 — без решения за срок ставка считается отклонённой (FR-LOT-036). E02 — что значит каждое решение — одним блоком над парой
// (CMP-17): «Принять» — сделка обязательна, «Отклонить» — «Не продан», срывом не считается (FR-LOT-034, FR-LOT-035, FR-LOT-037).
// E20, E21 — пара равного веса (CMP-05; DP-02), подписана заголовком. «Принять» — сделка с основанием «согласие продавца»,
// экран сделки SCR-S12; «Отклонить» — «Не продан», экран непроданного лота SCR-S10 (UF-S05, UF-S06).
// Состояния: error — срок прошёл (нажатие в момент срока или после) — TXT-S09-ERR-LATE с фокусом; лот уже «Не продан» по сроку —
// та же строка без кнопок; решение перенесено на другую ставку — TXT-S09-ERR-MOVED над E01 (FR-REG-063, FR-BLK-029); единственная
// ставка аннулирована — TXT-S09-ERR-NONE (FR-REG-070, FR-BLK-030). no_access — продавец отозвал согласие: лот «Закрыт» без сделки
// (FR-REG-061) — TXT-COM-REVOKED и метка состояния; продавца заблокировали — лот «Закрыт» без сделки (FR-BLK-017; кнопка ведущего 66 —
// по правилам блокировки, О-71) — TXT-COM-BLOCKED и метка состояния, «Принять» нет. loading, offline без сервера не возникают (10.2).
// Лот в другом состоянии (на торгах, в сделке, отклонён) — страница лота SCR-S08; чужой — кабинет SCR-S01 (guard).

import * as Actions from '../actions.js';
import { findLot } from '../rules/lots.js';
import { participantLabels } from '../rules/auction.js';
import { lotStateWord } from '../ui/text.js';

function view(lot) {
  if (lot.state === 'awaiting_seller' && lot.bids.length) return 'decide';
  if (lot.state === 'unsold' && lot.outcome && lot.outcome.kind === 'decision_expired') return 'late';
  if (lot.state === 'unsold' && lot.outcome && lot.outcome.kind === 'bids_annulled') return 'none';
  if (lot.state === 'closed' && lot.closedFrom === 'awaiting_seller' && lot.closedReason === 'consent_revoked') return 'revoked';
  if (lot.state === 'closed' && lot.closedFrom === 'awaiting_seller' && lot.closedReason === 'blocked') return 'blocked';
  return null;
}

export default {
  id: 'SCR-S09',
  guard: function (ctx) {
    const lot = findLot(ctx.state.world, ctx.args[0]);
    if (!lot || lot.sellerId !== ctx.state.session.userId) return { route: ctx.routeOf('SCR-S01') };
    if (!view(lot)) return { route: ctx.routeOf('SCR-S08', lot.id) };
    return null;
  },
  watch: function (scope, ctx) {
    return (scope.lotIds || []).indexOf(ctx.args[0]) >= 0;
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const lot = findLot(ctx.state.world, ctx.args[0]);
    const m = ctx.message || {};
    function P(id, params) { return h('p', { 'data-text-id': id, text: t(id, params) }); }
    function box(id, lines) { return h('div', { class: 'box', id: id, role: 'status', tabindex: '-1' }, lines); }
    const title = h('h1', { id: 's09-title', tabindex: '-1', 'data-text-id': 'TXT-S09-T', text: t('TXT-S09-T') });
    const v = lot ? view(lot) : null;
    // states.error: под «срок решения прошёл» и «единственная ставка аннулирована» — ссылка «К лоту» на экран непроданного лота SCR-S10
    // (TXT-S09-E22; замечание SP-05: у экрана есть следующий шаг).
    function toLot() {
      const href = ctx.routeOf('SCR-S10', ctx.args[0]);
      return h('div', { class: 'block-gap' }, C.linkRow({ id: 's09-to-lot', text: t('TXT-S09-E22'), textId: 'TXT-S09-E22', href: href,
        onClick: function (e) { e.preventDefault(); ctx.go(href); } }));
    }
    // Пока экран перерисовывается после своего решения (сразу затем — переход), у лота уже другое состояние.
    if (!v) return [title];
    if (v === 'late') return [title, box('s09-late', P('TXT-S09-ERR-LATE')), toLot()];
    if (v === 'none') return [title, box('s09-none', P('TXT-S09-ERR-NONE')), toLot()];
    if (v === 'revoked') return [title, C.refusalBlock([P('TXT-COM-REVOKED'), h('p', null, C.chip(lotStateWord(lot.state)))], null, 's09-closed')];
    if (v === 'blocked') return [title, C.refusalBlock([P('TXT-COM-BLOCKED'), h('p', null, C.chip(lotStateWord(lot.state)))], null, 's09-closed')];

    const best = lot.bids[lot.bids.length - 1];
    const label = participantLabels(lot)[best.bidderId];
    function focus(id) { const n = document.getElementById(id) || document.querySelector('#main h1'); if (n) n.focus(); }
    function decide(accept) {
      const r = Actions.sellerDecide(ctx.store, { lotId: lot.id, accept: accept });
      if (r.ok) {
        if (accept) {
          const deals = (ctx.store.get().world.deals || []).filter(function (d) { return d.lotId === lot.id; });
          ctx.go(ctx.routeOf('SCR-S12', deals[deals.length - 1].id));
        } else {
          ctx.go(ctx.routeOf('SCR-S10', lot.id));
        }
        return;
      }
      // Срок прошёл, а итог ещё не посчитан (телефон спал): строка ERR-LATE с фокусом (FR-LOT-036). Лот уже не ждёт решения или
      // его нет — слов нет (возвращено автору текстов): экран как есть, фокус на заголовке.
      if (r.reason === 'late') { ctx.setMessage({ late: true }); focus('s09-late'); return; }
      ctx.setMessage(null);
      focus('s09-title');
    }
    const pair = C.equalGroup({
      labelId: 's09-title',
      buttons: [
        { id: 's09-accept', text: t('TXT-S09-E20'), textId: 'TXT-S09-E20', onClick: function () { decide(true); } },
        { id: 's09-reject', text: t('TXT-S09-E21'), textId: 'TXT-S09-E21', onClick: function () { decide(false); } }
      ]
    });
    return [
      title,
      m.late ? box('s09-late', P('TXT-S09-ERR-LATE')) : null,
      lot.decisionMovedAt ? box('s09-moved', C.para('TXT-S09-ERR-MOVED', [C.money(best.amountK)])) : null,
      C.deadline({ textId: 'TXT-S09-E01', params: [C.money(best.amountK), label, C.DL_DATE, C.DL_REMAINING], at: lot.decisionUntil, now: ctx.now }),
      C.deadline({ textId: 'TXT-S09-E03', params: [C.DL_DATE], at: lot.decisionUntil, now: ctx.now, noRemaining: true }),
      h('div', { class: 'block-gap' }, C.commitment([P('TXT-S09-E02-1'), P('TXT-S09-E02-2')], pair))
    ];
  }
};
