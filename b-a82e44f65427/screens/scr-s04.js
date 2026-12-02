// SCR-S04. Сроки и условия перед съёмкой (screens.yaml; вид к пилоту целиком — prototype.md, 2.3; UF-S01; задание TS2).
// Перед каждым новым лотом (screens.yaml, open), после принятого адреса (FR-LOT-072). Числа — из набора параметров,
// длительности без «МСК» (deadline_display): E01 — длительность торгов, срок решения, срок вывоза, окно претензии, когда
// приходят деньги (FR-LOT-072); E02 — когда продажа обязательна (FR-LOT-073); E03 — срыв и блокировка (FR-LOT-080);
// E04 — кто придёт и кто увидит телефон и адрес, блоком «кто увидит» (CMP-20; FR-LOT-074); E05 — право распоряжаться
// (FR-LOT-078); E06 — помощник (FR-REG-093); E07 — «Бесплатно площадка технику не забирает» со ссылкой на правила, без
// утилизации и её цены (FR-REG-080, FR-UTL-005); E08 — блок указателя (CMP-36; FR-REG-087, FR-REG-088).
// Объяснения слов TXT-COM-TERM-3…7 — после строки, где слово стоит (texts.yaml, at).
// E20 «Начать съёмку» — вне блока указателя, после него (D-209), закреплена внизу экрана (CMP-38), пока блок указателя
// целиком ниже окна; блок хотя бы частично в окне — кнопка в потоке после него (О-54; ui/components.js, fixedBar); создаёт черновик
// (FR-LOT-069, actions.js, createDraft) и открывает экран съёмки этого черновика #/scr-s05/<лот> (FR-PRT-001). Повторное
// нажатие второго черновика не создаёт (AT-LOT-164). Над кнопкой одна строка TXT-S04-E20-HINT: съёмку можно прервать, черновик,
// который не меняли {хранение_черновика} («30 дней», TXT-DL-DAY-…; ui/values.js, daysText), удаляется (FR-PRT-022, FR-LOT-045;
// замечание SA-03). Строка — в потоке страницы, после блока указателя и «Назад», сразу над полосой кнопки: в закреплённой
// полосе только кнопка, без текста (CMP-38).
// E21 «Назад» (TXT-COM-BACK) — на SCR-S03. Состояния: loading, error, offline без сервера не возникают (10.2); no_access —
// как SCR-S03 (guard и проверка в момент нажатия; FR-REG-044, FR-REG-071, FR-REG-072); other (FR-LOT-071) — не
// показывается (pilot_hidden). Без принятого адреса экран открывает SCR-S03 на своём месте (guard; FR-LOT-068).

import * as Actions from '../actions.js';
import { durationText, daysText } from '../ui/values.js';
import { findLot } from '../rules/lots.js';
import { refusalGuard, refuseNow, forgetAddress, leaveNewLot } from './new-lot.js';

export default {
  id: 'SCR-S04',
  // Ушёл со сроков не на адрес, не на съёмку и не на правила — принятый адрес стирается (NFR-PDN-024: «ни принятый адрес, с
  // которым продавец не перешёл к первому шагу протокола»; замечание SA-08; screens/new-lot.js, leaveNewLot).
  leave: function (next, store) { leaveNewLot('SCR-S04', next, store); },
  guard: function (ctx) {
    const r = refusalGuard(ctx);
    if (r) return r;
    const nl = ctx.state.ui.newLot || {};
    const draft = nl.draftId ? findLot(ctx.state.world, nl.draftId) : null;
    if (draft && draft.state === 'draft') return null;
    if (nl.categoryId && nl.address && nl.address.result === 'accepted') return null;
    return { route: ctx.routeOf('SCR-S03') };
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const p = ctx.params;
    function P(id, params) { return h('p', { 'data-text-id': id, text: t(id, params) }); }
    function hint(id) { return h('p', { class: 'term-hint', 'data-text-id': id, text: t(id) }); }
    function part(children) { return h('div', { class: 'part' }, children); }
    const claim = durationText(p.claimWindowMs);
    const rules = ctx.routeOf('SCR-V03');

    function start() {
      if (refuseNow(ctx)) return;
      const r = Actions.createDraft(ctx.store, { sellerId: ctx.store.get().session.userId });
      if (!r.ok) {
        if (!refuseNow(ctx)) ctx.go(ctx.routeOf('SCR-S03'), { replace: true });
        return;
      }
      ctx.store.update(function (st) { forgetAddress(st); }, { quiet: true });
      ctx.go(ctx.routeOf('SCR-S05', r.lot.id));
    }

    return h('div', { class: 'has-fixed-bar', 'data-pilot': '' }, [
      h('h1', { 'data-text-id': 'TXT-S04-T', text: t('TXT-S04-T') }),
      // E01: сроки по параметрам; деньги — только после подтверждения получения или конца окна претензии.
      part([
        P('TXT-S04-E01-1', [durationText(p.auctionDurationMs)]),
        P('TXT-S04-E01-2', [durationText(p.sellerDecisionMs)]),
        P('TXT-S04-E01-3', [durationText(p.pickupMs)]),
        hint('TXT-COM-TERM-5'),
        P('TXT-S04-E01-4', [claim]),
        hint('TXT-COM-TERM-6'),
        P('TXT-S04-E01-5', [claim])
      ]),
      // E02: когда продажа обязательна.
      part([P('TXT-S04-E02-1'), hint('TXT-COM-TERM-3'), hint('TXT-COM-TERM-4'), P('TXT-S04-E02-2'), P('TXT-S04-E02-3')]),
      // E03: срыв и блокировка — порог из параметров.
      part([P('TXT-S04-E03', [p.strikeThreshold]), hint('TXT-COM-TERM-7')]),
      // E04: кто придёт и кто увидит телефон и адрес — одной мыслью (CMP-20).
      C.whoSees([P('TXT-S04-E04-1'), P('TXT-S04-E04-2')]),
      // E05, E06: право распоряжаться; помощник.
      part([P('TXT-S04-E05'), P('TXT-S04-E06')]),
      // E07: «Бесплатно площадка технику не забирает» и ссылка на правила рядом.
      part([P('TXT-S04-E07'), C.linkRow({ text: t('TXT-COM-RULES'), textId: 'TXT-COM-RULES', href: rules, onClick: function (e) { e.preventDefault(); ctx.go(rules); } })]),
      // E08: блок указателя — без кнопок; кнопки экрана — после него, отступ не меньше 24 точек.
      C.pointerBlock(),
      h('div', { class: 'block-gap' }, C.button({ id: 's04-back', text: t('TXT-COM-BACK'), textId: 'TXT-COM-BACK', onClick: function () { ctx.back(ctx.routeOf('SCR-S03')); } })),
      h('p', { class: 'block-gap', id: 's04-start-hint', 'data-text-id': 'TXT-S04-E20-HINT', text: t('TXT-S04-E20-HINT', [daysText(p.draftKeepMs)]) }),
      C.fixedBar(C.button({ id: 's04-start', text: t('TXT-S04-E20'), textId: 'TXT-S04-E20', kind: 'primary', describedBy: 's04-start-hint', onClick: start }))
    ]);
  }
};
