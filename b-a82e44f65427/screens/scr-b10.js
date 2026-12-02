// SCR-B10. Кабинет покупателя (screens.yaml; UF-B04 и UF-C04 в части кабинета; задания TB3, TB4). Шаг Б3.
//
// h1 — TXT-B10-T. E03 — шаги допуска, если допуска нет (CMP-34): блок с заголовком TXT-B04-T, строки TXT-B04-E01-1-YES / -NO и -2-YES / -NO,
// под -2-NO — TXT-B04-E01-3, под шагами — «К допуску» (TXT-B02-E26) на SCR-B04 (FR-CAB-019, FR-REG-017). Допущенному блока нет.
// Заблокированному вместо блока — E04 (TXT-B10-E04: что не принимается и что ещё можно; FR-REG-044, FR-BLK-022, FR-DEAL-030), шагов нет
// (AT-REG-192); если он ещё и отозвал согласие — под ней TXT-COM-REVOKED. Отозвавшему согласие — TXT-COM-REVOKED (AT-CAB-049).
// E01 — «Мои ставки»: торги, где он ставил и которые идут (Live.buyerBidLots; FR-CAB-006): строка TXT-B10-E01-ROW-LEAD или -NOLEAD — лот,
// текущая цена, его наибольшая ставка, лидирует ли, окончание «МСК» с остатком; вся строка — ссылка «Открыть» (E20, TXT-B10-E20) на
// карточку лота (CMP-31). Минимальной цены и чужих номеров в строке нет (AT-CAB-014, AT-CAB-015).
// E02 — «Мои сделки» (Deals.buyerDeals; FR-CAB-007): строка TXT-B10-E02-ROW — лот, цена, состояние, ближайший срок с названием покупателя
// (deadlineName(kind, 'buyer'); CMP-13), концом и остатком; прошедший срок разбора срыва — «срок наступил», пока сделка в «Разборе срыва»
// (О-75); сроков нет — без хвоста « · {название срока} — до …». Строка — ссылка «Открыть» на экран сделки SCR-B07.
// Шаги Г1, Г2 (замечания BB-01, BQ-05): торги со ставкой покупателя, которые уже не идут, из «Моих ставок» не пропадают (FR-CAB-006 —
// без условия «идут»; Live.buyerBidResultLots). Строка — исход словом, по номеру на исход (texts.yaml 2026-11-29): ждёт решения продавца —
// TXT-B10-E01-ROW-WAIT (момент окончания и срок решения с остатком), не победила — -LOST (цена торгов), победила — -WON (ссылка на сделку
// SCR-B07), сделки не будет — -NODEAL-1 (отклонил), -2 (не решил в срок), -3 (лот закрыт; с шага Г4 у всех трёх — момент окончания торгов,
// NP-07), торги отменены — -CANCEL, ставка аннулирована —
// -ANNUL, лот скрыт по жалобе — -HIDDEN (строка не ссылка). Остальные строки — ссылка «Открыть» на карточку лота SCR-B02. Порядок: идущие —
// по окончанию от ближайшего, затем закончившиеся — от последнего (screens.yaml, SCR-B10-E01).
// empty — ни одной ставки (ни в идущих, ни в закончившихся, ни в отменённых торгах, ни аннулированной — Live.firstBidInfo) и ни одной
// сделки: «Вы ещё не делали ставок.» (TXT-B10-EMPTY; заметка texts.yaml 2026-11-29) и E21.
// E06 — «Мои жалобы на лоты» (Live.buyerComplaintLots; FR-ADM-019, FR-NTF-038; appeal_deadlines): на проверке — TXT-B10-E06-ROW со сроком,
// после решения — итог TXT-B10-E06-DONE-1…4; нет — TXT-B10-E06-EMPTY. Строки не ссылки: лот на проверке скрыт от покупателей (FR-LOT-048).
// E05 — «Карты — в профиле» → SCR-C01; E21 — «Смотреть лоты» → SCR-B01. loading, error, offline без сервера не возникают (prototype.md, 10.2).
// watch — вошедший, лоты с его ставками и жалобами, его сделки (README, раздел 5).

import { buyerBidLots, buyerBidResultLots, buyerComplaintLots, admissionSteps, buyerAdmitted, firstBidInfo } from '../rules/live.js';
import { buyerDeals } from '../rules/deals.js';
import { nearestDealDeadline } from '../rules/deadlines.js';
import { currentPrice } from '../rules/auction.js';
import { findLot } from '../rules/lots.js';
import { nodeTitle } from '../rules/catalog.js';
import { CATALOG } from '../data/catalog.js';
import { dealStateWord, deadlineName, hasDeadlineName, cutFrom, raw } from '../ui/text.js';
import { formatMoment } from '../time.js';

// TXT-B10-E02-ROW: номер подстановки {название срока} по порядку подстановок (тест «Порядок подстановок»).
const DEADLINE_PART = 4;
// E06: итог проверки жалобы → номер строки (TXT-B10-E06-DONE-1…4; те же слова, что TXT-C02-N038-1…4).
const DONE_TEXT = Object.freeze({ lot_removed: 'TXT-B10-E06-DONE-1', media_hidden: 'TXT-B10-E06-DONE-2', question_hidden: 'TXT-B10-E06-DONE-3', rejected: 'TXT-B10-E06-DONE-4' });
// E01: исход закончившихся торгов → номер строки (у nodeal — по причине).
const RESULT_TEXT = Object.freeze({ wait: 'TXT-B10-E01-ROW-WAIT', lost: 'TXT-B10-E01-ROW-LOST', won: 'TXT-B10-E01-ROW-WON', cancel: 'TXT-B10-E01-ROW-CANCEL',
  annul: 'TXT-B10-E01-ROW-ANNUL', hidden: 'TXT-B10-E01-ROW-HIDDEN' });
const NODEAL_TEXT = Object.freeze({ rejected: 'TXT-B10-E01-ROW-NODEAL-1', expired: 'TXT-B10-E01-ROW-NODEAL-2', closed: 'TXT-B10-E01-ROW-NODEAL-3' });

export default {
  id: 'SCR-B10',
  watch: function (scope, ctx) {
    const me = ctx.state.session.userId;
    if (!me) return false;
    const w = ctx.state.world;
    if (scope.lead || (scope.userIds || []).indexOf(me) >= 0) return true;
    if ((scope.lotIds || []).some(function (id) {
      const l = findLot(w, id);
      return !l || (l.bids || []).some(function (b) { return b.bidderId === me; }) || (l.complaints || []).some(function (c) { return c.by === me; });
    })) return true;
    return (scope.dealIds || []).some(function (id) { return (w.deals || []).some(function (d) { return d.id === id && d.buyerId === me; }); });
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const now = ctx.now;
    const w = ctx.state.world;
    const me = ctx.state.session.userId;
    const user = (w.users || []).filter(function (u) { return u.id === me; })[0] || null;
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function go(route) { return function (e) { e.preventDefault(); ctx.go(route); }; }
    // Категория лота — категория, раздел или подраздел (FR-CAT-007): nodeTitle; лота без узла в каталоге строка не выводит.
    function cat(lot) { return lot ? nodeTitle(CATALOG, lot.categoryId) : null; }

    const out = [h('h1', { tabindex: '-1', 'data-text-id': 'TXT-B10-T', text: t('TXT-B10-T') })];

    // E03, E04.
    const blocked = !!(user && user.blocked);
    const revoked = !!(user && user.consentRevoked);
    if (blocked) out.push(C.refusalBlock([P('TXT-B10-E04'), revoked ? P('TXT-COM-REVOKED') : null].filter(Boolean), null, 'b10-blocked'));
    else if (revoked) out.push(C.refusalBlock([P('TXT-COM-REVOKED')], null, 'b10-revoked'));
    else if (user && !buyerAdmitted(user)) {
      const st = admissionSteps(user);
      out.push(h('div', { class: 'box block-gap', id: 'b10-admission' }, [
        h('h2', { 'data-text-id': 'TXT-B04-T', text: t('TXT-B04-T') }),
        C.admissionStepsList([
          P(st.rules ? 'TXT-B04-E01-1-YES' : 'TXT-B04-E01-1-NO'),
          [P(st.mark ? 'TXT-B04-E01-2-YES' : 'TXT-B04-E01-2-NO'), st.mark ? null : P('TXT-B04-E01-3')]
        ], 'b10-steps'),
        C.button({ id: 'b10-admit', text: t('TXT-B02-E26'), textId: 'TXT-B02-E26', onClick: function () { ctx.go(ctx.routeOf('SCR-B04')); } })
      ]));
    }

    // E01: мои ставки.
    const bids = buyerBidLots(w, me).filter(function (x) { return cat(x.lot); });
    const results = buyerBidResultLots(w, me).filter(function (x) { return cat(x.lot) && (x.kind !== 'wait' || x.lot.decisionUntil); });
    function resultId(x) { return x.kind === 'nodeal' ? NODEAL_TEXT[x.reason] : RESULT_TEXT[x.kind]; }
    function resultLine(x) {
      const id = resultId(x);
      const head = [x.lot.number, cat(x.lot)];
      const moment = x.endedAt ? C.dateText(formatMoment(x.endedAt, now)) : null;
      if (x.kind === 'wait') return C.deadline({ textId: id, params: head.concat([C.money(x.myMaxK), moment, C.DL_DATE, C.DL_REMAINING]), at: x.lot.decisionUntil, now: now });
      if (x.kind === 'lost') return C.para(id, head.concat([C.money(x.priceK), C.money(x.myMaxK), moment]));
      // -WON и с 2026-11-29 -NODEAL-1…3 (NP-07): «ваша ставка …» и «торги закончились {момент}».
      if (x.kind === 'won' || x.kind === 'nodeal') return C.para(id, head.concat([C.money(x.myMaxK), moment]));
      return C.para(id, head.concat([C.money(x.myMaxK)]));
    }
    function wonDeal(x) {
      const list = (w.deals || []).filter(function (d) { return d.lotId === x.lot.id && d.buyerId === me; });
      return list.length ? list[list.length - 1] : null;
    }
    if (bids.length || results.length) {
      out.push(h('h2', { class: 'block-gap', 'data-text-id': 'TXT-B10-E01-H', text: t('TXT-B10-E01-H') }));
      const rows = bids.map(function (x) {
        const href = ctx.routeOf('SCR-B02', x.lot.id);
        const line = C.deadline({ textId: x.leading ? 'TXT-B10-E01-ROW-LEAD' : 'TXT-B10-E01-ROW-NOLEAD',
          params: [x.lot.number, cat(x.lot), C.money(currentPrice(x.lot)), C.money(x.myMaxK), C.DL_DATE, C.DL_REMAINING], at: x.lot.endsAt, now: now });
        return h('li', null, C.listRow({ href: href, onClick: go(href), children: line, openText: t('TXT-B10-E20'), openTextId: 'TXT-B10-E20' }));
      }).concat(results.map(function (x) {
        // Торги уже не идут: исход словом (см. шапку файла). Лот скрыт по жалобе — строка не ссылка (FR-LOT-048); победила — на сделку.
        const line = resultLine(x);
        if (x.kind === 'hidden') return h('li', null, h('div', { class: 'list-card' }, line));
        const deal = x.kind === 'won' ? wonDeal(x) : null;
        const href = deal ? ctx.routeOf('SCR-B07', deal.id) : ctx.routeOf('SCR-B02', x.lot.id);
        return h('li', null, C.listRow({ href: href, onClick: go(href), children: line, openText: t('TXT-B10-E20'), openTextId: 'TXT-B10-E20' }));
      }));
      out.push(h('ul', { class: 'task-list', id: 'b10-bids' }, rows));
    }

    // E02: мои сделки.
    const deals = buyerDeals(w, me, ctx.params).filter(function (d) { return cat(findLot(w, d.lotId)); });
    if (deals.length) {
      out.push(h('h2', { class: 'block-gap', 'data-text-id': 'TXT-B10-E02-H', text: t('TXT-B10-E02-H') }));
      out.push(h('ul', { class: 'task-list', id: 'b10-deals' }, deals.map(function (d) {
        const lot = findLot(w, d.lotId);
        const near = nearestDealDeadline(d, ctx.params);
        const base = [lot.number, cat(lot), C.money(d.priceK), dealStateWord(d.state)];
        const line = near && hasDeadlineName(near.kind)
          // Название срока покупателя; срок вывоза при «продавец привезёт сам» — «получить технику» (TXT-DL-NAME-PICKUP-B-SELLER; LA-03).
          ? C.deadline({ textId: 'TXT-B10-E02-ROW', params: base.concat([deadlineName(near.kind, 'buyer', d.method || null), C.DL_DATE, C.DL_REMAINING]), at: near.at, now: now })
          : C.para('TXT-B10-E02-ROW', base, null, cutFrom(raw('TXT-B10-E02-ROW'), DEADLINE_PART));
        const href = ctx.routeOf('SCR-B07', d.id);
        return h('li', null, C.listRow({ href: href, onClick: go(href), children: line, openText: t('TXT-B10-E20'), openTextId: 'TXT-B10-E20' }));
      })));
    }
    // states.empty — только если ставок не было вовсе (в том числе закончившихся, отменённых и аннулированных) и сделок нет (BB-01, BB-07).
    if (!(w.deals || []).some(function (d) { return d.buyerId === me; }) && firstBidInfo(w, me)) out.push(P('TXT-B10-EMPTY', null, { class: 'block-gap', id: 'b10-empty' }));

    // E06: мои жалобы на лоты.
    const complaints = buyerComplaintLots(w, me).filter(function (x) { return cat(x.lot); });
    out.push(h('h2', { class: 'block-gap', 'data-text-id': 'TXT-B10-E06-H', text: t('TXT-B10-E06-H') }));
    out.push(complaints.length
      ? h('ul', { class: 'task-list', id: 'b10-complaints' }, complaints.map(function (x) {
        const c = x.complaint;
        const line = c.result
          ? P(DONE_TEXT[c.result], [x.lot.number, cat(x.lot)])
          : C.deadline({ textId: 'TXT-B10-E06-ROW', params: [x.lot.number, cat(x.lot), C.DL_DATE, C.DL_REMAINING], at: c.until, now: now });
        return h('li', null, h('div', { class: 'list-card' }, line));
      }))
      : P('TXT-B10-E06-EMPTY', null, { id: 'b10-complaints' }));

    // E05, E21.
    out.push(h('div', { class: 'block-gap' }, C.linkRow({ id: 'b10-cards', text: t('TXT-B10-E05'), textId: 'TXT-B10-E05', href: ctx.routeOf('SCR-C01'), onClick: go(ctx.routeOf('SCR-C01')) })));
    out.push(h('div', { class: 'block-gap' }, C.button({ id: 'b10-feed', text: t('TXT-B10-E21'), textId: 'TXT-B10-E21', onClick: function () { ctx.go(ctx.routeOf('SCR-B01')); } })));
    return out;
  }
};
