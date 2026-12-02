// SCR-V01. Открытая страница о площадке (screens.yaml; вид к пилоту целиком — prototype.md, 2.3; D-206).
// Порядок разделов — screens.yaml, open: что это → чего не делает → сколько стоит → правила и сроки → где и что
// принимается → помощник → «только для взрослых» → другие способы → кто стоит → указатель. Кнопка входа — после
// первого раздела и в конце, вне блока указателя (a11y; D-209). Числа — из набора параметров (FR-REG-079, FR-REG-081).
// E10 «Кто ведёт площадку» (TXT-V01-H-WHO) — в прототипе учебные сведения целиком строкой TXT-PROTO-WHO; строка продукта
// TXT-V01-E10 с подстановками ждёт настоящих сведений к пилоту (D-198; screens.yaml, SCR-V01, open).
// Чего нет: лотов, фото, чисел активности (E12, FR-REG-086); состояний loading и error — числа берутся на телефоне, без сервера
// (prototype.md, 10.2). Обещание площадки TXT-V01-PROMISE — вторым абзацем E01, как предлагает texts.yaml (D-192).
// Подсказки-определения TXT-COM-TERM-… — обычным абзацем сразу после строки, где стоит слово. Перечень непринимаемой техники —
// со строчной буквы через «; » в порядке каталога (ui/values.js, excludedCategoriesText).

import { durationText, percentText, excludedCategoriesText } from '../ui/values.js';
import { capitalize } from '../ui/text.js';
import * as Flags from '../data/catalog-flags.js';
import { CATALOG } from '../data/catalog.js';

export default {
  id: 'SCR-V01',
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const p = ctx.params;
    function P(id, params) { return h('p', { 'data-text-id': id, text: t(id, params) }); }
    function hint(id) { return h('p', { class: 'term-hint', 'data-text-id': id, text: t(id) }); }
    function link(id, screen) {
      const href = ctx.routeOf(screen);
      return C.linkRow({ text: t(id), textId: id, href: href, onClick: function (e) { e.preventDefault(); ctx.go(href); } });
    }
    function enter() {
      return C.button({ text: t('TXT-V01-E20'), textId: 'TXT-V01-E20', kind: 'primary', onClick: function () { ctx.go(ctx.routeOf('SCR-V02')); } });
    }
    function sec(titleId, children) { return C.section({ title: t(titleId), titleTextId: titleId, children: children }); }
    const fraud = h('ul', { class: 'plain-list' }, [1, 2, 3, 4].map(function (n) {
      const id = 'TXT-COM-FRAUD-' + n;
      return h('li', { 'data-text-id': id, text: capitalize(t(id)) });
    }));
    const claim = durationText(p.claimWindowMs);

    return h('div', { 'data-pilot': '' }, [
      h('h1', { lang: 'en', 'data-text-id': 'TXT-V01-T', text: t('TXT-V01-T') }),
      // E01: что это за площадка (FR-REG-076); второй абзац — обещание (D-192).
      P('TXT-V01-E01-1'),
      P('TXT-V01-E01-2'),
      P('TXT-V01-PROMISE'),
      hint('TXT-COM-TERM-2'),
      h('div', { class: 'block-gap' }, enter()),
      // E02: чего площадка не делает (FR-REG-077).
      sec('TXT-V01-H-NOT', P('TXT-V01-E02')),
      // E04, E05: сколько стоит (FR-REG-079); «Бесплатно площадка технику не забирает» со ссылкой на правила (FR-REG-080).
      sec('TXT-V01-H-PRICE', [
        P('TXT-V01-E04', [percentText(p.commissionRateBp), C.formatMoney(p.commissionMinK)]),
        P('TXT-V01-E05'),
        link('TXT-COM-RULES', 'SCR-V03')
      ]),
      // E06: правила заранее, длительности без «МСК» (FR-REG-081, FR-DSP-002).
      sec('TXT-V01-H-RULES', C.kvList([
        P('TXT-V01-E06-1', [durationText(p.auctionDurationMs)]),
        [P('TXT-V01-E06-2'), hint('TXT-COM-TERM-3'), hint('TXT-COM-TERM-4')],
        P('TXT-V01-E06-3', [durationText(p.sellerDecisionMs)]),
        P('TXT-V01-E06-4', [durationText(p.payLinkWindowMs)]),
        [P('TXT-V01-E06-5', [durationText(p.pickupMs)]), hint('TXT-COM-TERM-5')],
        [P('TXT-V01-E06-6', [claim]), hint('TXT-COM-TERM-6'), hint('TXT-COM-TERM-8'), fraud],
        P('TXT-V01-E06-7', [claim])
      ])),
      // E03: где и что принимается (FR-REG-078); «Лот» — у первого появления слова.
      sec('TXT-V01-H-WHERE', [
        P('TXT-V01-E03-1'),
        hint('TXT-COM-TERM-1'),
        P('TXT-V01-E03-2', [excludedCategoriesText(Flags, CATALOG)])
      ]),
      // E07: помощник (FR-REG-093).
      sec('TXT-V01-H-HELPER', P('TXT-V01-E07')),
      // E08: «Площадка только для взрослых» (FR-REG-082); E09: другие способы (FR-REG-085).
      P('TXT-V01-E08'),
      P('TXT-OTHER-1'),
      // E10: кто стоит за площадкой — учебные сведения (FR-REG-094, D-198).
      sec('TXT-V01-H-WHO', P('TXT-PROTO-WHO')),
      // E11: указатель (FR-REG-087, FR-REG-088) — блок без кнопок; кнопка входа — после него, отступ 24 точки.
      C.pointerBlock(),
      enter(),
      // E22: политика обработки персональных данных.
      link('TXT-COM-POLICY', 'SCR-V04')
    ]);
  }
};
