// SCR-S01. Кабинет продавца (screens.yaml; UF-S03 — черновик в кабинете и «Продолжить съёмку»; UF-S05, UF-S06).
// E01 — лоты продавца: категория, состояние словом и с какого момента (FR-CAB-001; rules/lots.js, lotStateSince).
// E02 — «Ожидает решения продавца» первыми, от ближайшего срока решения (FR-CAB-002): лучшая ставка, «Решите до …» с
// остатком, что значат «Принять» и «Отклонить» (FR-LOT-037; CMP-17 над парой CMP-05); E20, E21 — actions.sellerDecide.
// E03 — черновик: когда удалится по сроку хранения, «МСК» и остаток (FR-LOT-045); E22 «Продолжить съёмку» — экран съёмки
// этого черновика #/scr-s05/<лот> (FR-PRT-022: первый незаконченный шаг выбирает SCR-S05), а если все обязательные шаги
// сделаны — отчёт SCR-S06 (решение оркестратора О-52); E23 «Удалить черновик» — окно подтверждения (CMP-18; выбор автора
// экранов), затем actions.deleteDraft (FR-LOT-044).
// E04 — сделки: номер лота, категория, цена, состояние, способ получения (TXT-S01-E04-WAY-SELF, -SELLER, пока не выбран —
// -NONE; ui/text.js, handoverWord), ближайший идущий срок с названием (FR-CAB-003; rules/deadlines.js, nearestDealDeadline;
// названия продавца TXT-DL-NAME-… без «-B»); нет идущих сроков — без хвоста « · {название срока} — до …» (texts.yaml,
// placeholders). Срок «продавец забирает технику» после подтверждённого обмана (FR-CAB-009) — «забрать технику у покупателя»
// (TXT-DL-NAME-FRAUD-PICKUP; О-61). E20, E21: лот уже не ждёт решения — TXT-S01-ERR-NOTAWAIT; срок прошёл — TXT-S09-ERR-LATE (О-63).
// E05 — заблокированному: что заблокировано и что ещё можно (FR-REG-044, FR-BLK-022), без красного.
// E06 — после «Продолжить позже» на SCR-S05 (О-52): вверху, под заголовком, одна строка «Черновик сохранён…»
// (TXT-S05-E24-DONE) без цвета, фокус на ней; сообщение экрана — при уходе с кабинета стирается, при следующем открытии её нет.
// E24 «Продать технику» — SCR-S02; заблокированному и отозвавшему согласие — отказ под заголовком (FR-REG-071,
// FR-REG-072; CMP-10). Тот же отказ приходит сюда с SCR-S02…S04 (их guard).
// E25 — строка лота ведёт на SCR-S08 (у лота «Не продан» — на SCR-S10, UF-S06), строка сделки — на SCR-S12. У строки лота «Ожидает решения продавца» со своими
// кнопками — отдельная строка-ссылка «Открыть» под ними (TXT-S01-E25, подпись TXT-S01-E25-A11Y; CMP-31). У черновика
// «Открыть» нет: внутрь ведёт E22.
// Состояния: empty — «Лотов пока нет.» и E24; loading, error, offline без сервера не возникают (prototype.md, 10.2).
// watch: свои лоты и сделки, удалённый черновик, всё, что пришло этому участнику (README, раздел 5).

import * as Actions from '../actions.js';
import { sellerLots, sellerDeals, lotStateSince, draftDeleteAt, findLot, newLotRefusal } from '../rules/lots.js';
import { nodeTitle } from '../rules/catalog.js';
import { nearestDealDeadline } from '../rules/deadlines.js';
import { protocolComplete } from '../rules/capture.js';
import { CATALOG } from '../data/catalog.js';
import { PROTOCOL } from '../data/protocol.js';
import { lotStateWord, dealStateWord, deadlineName, hasDeadlineName, handoverWord, cutFrom, raw } from '../ui/text.js';
import { formatMoment } from '../time.js';
import { REFUSAL_TEXT, currentUser } from './new-lot.js';

// TXT-S01-E04: номер подстановки {название срока} по порядку подстановок (тест «Порядок подстановок»).
const DEADLINE_PART = 5;

export default {
  id: 'SCR-S01',
  watch: function (scope, ctx) {
    const me = ctx.state.session.userId;
    if (!me) return false;
    const w = ctx.state.world;
    if ((scope.userIds || []).indexOf(me) >= 0) return true;
    if ((scope.lotIds || []).some(function (id) { const l = findLot(w, id); return !l || l.sellerId === me; })) return true;
    return (scope.dealIds || []).some(function (id) { return (w.deals || []).some(function (d) { return d.id === id && d.sellerId === me; }); });
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const me = ctx.state.session.userId;
    const w = ctx.state.world;
    const user = currentUser(ctx.state) || {};
    const m = ctx.message || {};
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function go(route) { return function (e) { e.preventDefault(); ctx.go(route); }; }
    // E25: строка лота — страница лота SCR-S08; у лота «Не продан» — экран непроданного лота SCR-S10 (UF-S06: «start: … или
    // кабинет», дальше — SCR-S10; у SCR-S08 сценария UF-S06 нет; шаг С5, отступление названо в отчёте).
    function lotRoute(lot) { return ctx.routeOf(lot.state === 'unsold' ? 'SCR-S10' : 'SCR-S08', lot.id); }

    function head(lot) {
      return C.para('TXT-S01-E01-ROW', [nodeTitle(CATALOG, lot.categoryId), lotStateWord(lot.state), C.dateText(formatMoment(lotStateSince(lot), ctx.now))],
        { id: 'lot-head-' + lot.id, class: 'row-title' });
    }

    // E20, E21: ответ действия (README, раздел 6; замечание SA-09). Принято или отклонено — экран перерисован (watch), фокус —
    // на строке этого лота: кнопок решения больше нет. Срок решения прошёл, а телефон спал и итог ещё не посчитан (late) —
    // строка TXT-S09-ERR-LATE (FR-LOT-036; те же слова, что у этого отказа на SCR-S09), фокус на ней. Лот уже не ждёт решения
    // (not_awaiting) или его нет — слов для этого в texts.yaml нет (возвращено автору текстов): экран показывает лот как он
    // есть, фокус на его строке или на заголовке.
    function decide(lot, accept) {
      const r = Actions.sellerDecide(ctx.store, { lotId: lot.id, accept: accept });
      // Лот уже не ждёт решения (решено с другого экрана, закрыт из-за блокировки или отзыва согласия, ставка аннулирована) —
      // TXT-S01-ERR-NOTAWAIT со словом нынешнего состояния (texts.yaml 2026-11-29), фокус на строке; срок прошёл — TXT-S09-ERR-LATE (О-63).
      if (!r.ok && (r.reason === 'late' || r.reason === 'not_awaiting')) {
        ctx.setMessage({ decide: r.reason, lotId: lot.id });
        const box = document.getElementById('s01-decide-msg');
        if (box) box.focus();
        return;
      }
      if (!r.ok) ctx.setMessage(null);
      const now = findLot(ctx.store.get().world, lot.id);
      const row = document.querySelector('main a.list-row[href="' + (now ? lotRoute(now) : ctx.routeOf('SCR-S08', lot.id)) + '"]');
      const h1 = document.querySelector('#main h1');
      if (row) row.focus(); else if (h1) h1.focus();
    }

    function decision(lot) {
      const best = lot.bids[lot.bids.length - 1];
      const text = C.deadline({ textId: 'TXT-S01-E02', params: [C.money(best.amountK), C.DL_DATE, C.DL_REMAINING], at: lot.decisionUntil, now: ctx.now });
      const pair = C.equalGroup({
        labelId: 'lot-head-' + lot.id,
        buttons: [
          { id: 'decide-accept-' + lot.id, text: t('TXT-S01-E20'), textId: 'TXT-S01-E20', onClick: function () { decide(lot, true); } },
          { id: 'decide-reject-' + lot.id, text: t('TXT-S01-E21'), textId: 'TXT-S01-E21', onClick: function () { decide(lot, false); } }
        ]
      });
      // E25 (CMP-31): строка с кнопками — не ссылка; «Открыть» — отдельной строкой-ссылкой под парой, подпись читается с лотом.
      const open = ctx.routeOf('SCR-S08', lot.id);
      const link = C.linkRow({ id: 'lot-open-' + lot.id, text: t('TXT-S01-E25'), textId: 'TXT-S01-E25', href: open,
        onClick: function (e) { e.preventDefault(); ctx.go(open); } });
      link.setAttribute('aria-label', t('TXT-S01-E25-A11Y', [lot.number, nodeTitle(CATALOG, lot.categoryId)]));
      return h('div', { class: 'list-card' }, [head(lot), C.commitment([text], pair), link]);
    }

    function removeDraft(lot) {
      C.confirmDialog({
        title: t('TXT-S01-E23-CONFIRM'),
        body: [],
        returnTo: function () { return document.getElementById('draft-delete-' + lot.id); },
        buttons: [
          { text: t('TXT-S01-E23-YES'), kind: 'primary', onClick: function (close) {
            close();
            Actions.deleteDraft(ctx.store, { lotId: lot.id, sellerId: me });
            const h1 = document.querySelector('#main h1');
            if (h1) h1.focus();
          } },
          { text: t('TXT-COM-CANCEL') }
        ]
      });
    }

    // E22 (FR-PRT-022; О-52): все обязательные шаги черновика сделаны — отчёт SCR-S06; иначе экран съёмки откроет первый
    // незаконченный шаг. Состояние черновика — на момент нажатия.
    function continueDraft(id) {
      const cur = findLot(ctx.store.get().world, id);
      const done = !!cur && protocolComplete(PROTOCOL, (cur.report && cur.report.answers) || {});
      ctx.go(ctx.routeOf(done ? 'SCR-S06' : 'SCR-S05', id));
    }

    function draft(lot) {
      return h('div', { class: 'list-card' }, [
        head(lot),
        C.deadline({ textId: 'TXT-S01-E03', params: [C.DL_DATE, C.DL_REMAINING], at: draftDeleteAt(lot, ctx.params), now: ctx.now }),
        h('div', { class: 'btn-group' }, [
          C.button({ id: 'draft-continue-' + lot.id, text: t('TXT-S01-E22'), textId: 'TXT-S01-E22', onClick: function () { continueDraft(lot.id); } }),
          C.button({ id: 'draft-delete-' + lot.id, text: t('TXT-S01-E23'), textId: 'TXT-S01-E23', onClick: function () { removeDraft(lot); } })
        ])
      ]);
    }

    function lotRow(lot) {
      if (lot.state === 'awaiting_seller' && lot.bids.length) return decision(lot);
      if (lot.state === 'draft') return draft(lot);
      const href = lotRoute(lot);
      return C.listRow({ href: href, onClick: go(href), children: head(lot) });
    }

    function dealRow(d) {
      const lot = findLot(w, d.lotId) || {};
      const near = nearestDealDeadline(d, ctx.params);
      const tpl = raw('TXT-S01-E04');
      const base = [lot.number, nodeTitle(CATALOG, lot.categoryId), C.money(d.priceK), dealStateWord(d.state), handoverWord(d.method || null)];
      // Срок без названия (FR-CAB-009, «продавец забирает технику» — слов тексты ещё не выбрали) — строка без части срока.
      const named = near && hasDeadlineName(near.kind);
      const content = named
        ? C.deadline({ textId: 'TXT-S01-E04', params: base.concat([deadlineName(near.kind), C.DL_DATE, C.DL_REMAINING]), at: near.at, now: ctx.now })
        : C.para('TXT-S01-E04', base, null, cutFrom(tpl, DEADLINE_PART));
      const href = ctx.routeOf('SCR-S12', d.id);
      return C.listRow({ href: href, onClick: go(href), children: content });
    }

    // E24 у заблокированного (screens.yaml, SCR-S01-E24; замечание LA-04): на экране уже стоит E05 «Учётная запись заблокирована…» — она и
    // есть объяснение; отдельной строки отказа над ней нет, фокус — на E05. Отозвавшему согласие — строка отказа, как прежде.
    function sell() {
      const cur = currentUser(ctx.store.get());
      const r = newLotRefusal(cur);
      if (!r) { ctx.go(ctx.routeOf('SCR-S02')); return; }
      if (r === 'blocked' && cur && cur.blocked && document.getElementById('s01-blocked')) {
        if (ctx.message && ctx.message.refusal) ctx.setMessage(null);
        document.getElementById('s01-blocked').focus();
        return;
      }
      ctx.setMessage({ refusal: r });
      const box = document.getElementById('s01-refusal');
      if (box) box.focus();
    }

    // Категория лота — категория, раздел или подраздел (FR-CAT-007): название — nodeTitle. Лота, чьего узла нет в каталоге
    // (учебный мир так не собирается — тест «SA-01»), строки нет: экран не падает (замечание SA-01).
    function known(lot) { return !!(lot && nodeTitle(CATALOG, lot.categoryId)); }
    const lots = sellerLots(w, me).filter(known);
    const deals = sellerDeals(w, me, ctx.params).filter(function (d) { return known(findLot(w, d.lotId)); });

    // E06: после перехода с SCR-S05 — фокус на строке «Черновик сохранён…» (data-autofocus: оболочка ставит фокус на неё, а не на
    // h1; программа чтения экрана её читает). Один раз: при перерисовке кабинета фокус на неё больше не переносится.
    const savedFirst = !!m.saved && !m.savedFocused;
    if (savedFirst) ctx.setMessage(Object.assign({}, m, { savedFocused: true }), { quiet: true });

    return [
      h('h1', { tabindex: '-1', 'data-text-id': 'TXT-S01-T', text: t('TXT-S01-T') }),
      m.saved ? h('div', { class: 'box', id: 's01-saved', role: 'status', tabindex: '-1', 'data-autofocus': savedFirst ? '' : null }, P('TXT-S05-E24-DONE')) : null,
      // Отказ в новом лоте (E24 или переход с SCR-S02…S04) — без красного, под заголовком. Отказ по блокировке, когда на экране стоит E05, —
      // не отдельной строкой: фокус при переходе — на E05 (LA-04).
      m.refusal && REFUSAL_TEXT[m.refusal] && !(m.refusal === 'blocked' && user.blocked)
        ? h('div', { class: 'box', id: 's01-refusal', role: 'status', tabindex: '-1' }, P(REFUSAL_TEXT[m.refusal])) : null,
      // Решение после конца срока (E20, E21; FR-LOT-036) — без красного, под заголовком.
      m.decide === 'late' ? h('div', { class: 'box', id: 's01-decide-msg', role: 'status', tabindex: '-1' }, P('TXT-S09-ERR-LATE')) : null,
      m.decide === 'not_awaiting' && findLot(w, m.lotId) ? h('div', { class: 'box', id: 's01-decide-msg', role: 'status', tabindex: '-1' },
        P('TXT-S01-ERR-NOTAWAIT', [lotStateWord(findLot(w, m.lotId).state)])) : null,
      // E05: учётная запись заблокирована. После отказа по блокировке при переходе с SCR-S02…S04 — фокус на ней (data-autofocus; LA-04).
      user.blocked ? (function () {
        const b = C.refusalBlock([P('TXT-S01-E05')], null, 's01-blocked');
        b.setAttribute('tabindex', '-1');
        if (m.refusal === 'blocked') b.setAttribute('data-autofocus', '');
        return b;
      })() : null,
      lots.length ? h('ul', { class: 'task-list', 'data-lots': '' }, lots.map(function (l) { return h('li', null, lotRow(l)); })) : P('TXT-S01-EMPTY'),
      deals.length ? h('ul', { class: 'task-list', 'data-deals': '' }, deals.map(function (d) { return h('li', null, dealRow(d)); })) : null,
      h('div', { class: 'block-gap' }, C.button({ id: 's01-sell', text: t('TXT-S01-E24'), textId: 'TXT-S01-E24', onClick: sell }))
    ];
  }
};
