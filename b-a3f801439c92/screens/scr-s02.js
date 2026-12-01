// SCR-S02. Каталог — выбор техники и поиск (screens.yaml; UF-S01, UF-S02; задания TS2, TS8).
// FR-CAT-001: дерево — раздел, подраздел, категория; раздел раскрывается на месте (кнопка с aria-expanded), категория —
// ссылка на SCR-S03. FR-CAT-002, FR-CAT-003: исключённых категорий нет ни в дереве, ни в результатах (rules/catalog.js).
// E01 — поиск по правилу prototype.md, 9.19 (D-243, D-146; FR-CAT-006, FR-CAT-015, FR-CAT-016; О-85, О-86): запрос делится на
// слова, служебные слова не учитываются рядом с неслужебным, слово сравнивается с начала и без окончания, привычные названия —
// из поля aliases данных каталога; показываются категории с наибольшим числом совпавших слов, названием из каталога
// (rules/catalog.js, catalogView). Нет ни одного слова от 2 символов — экран как до ввода (states.empty). Ненайденный запрос в
// прототипе никуда не записывается (states.other; FR-CAT-008 — к пилоту). Результаты меняются на месте при каждом вводе, без
// перерисовки экрана — поле, фокус и клавиатура остаются (раздел 11, пункт 13).
// Вид к пилоту (D-239): E03 — перечень непринимаемой техники (FR-CAT-013); E04 — пометка под результатами (FR-CAT-012);
// E05 — что принимает площадка, если поиск ничего не нашёл, с выбором раздела (FR-CAT-014, FR-CAT-007); E06 — строка о
// других способах рядом с E03, E04, E05, одна на экране (FR-REG-085). FR-LOT-071 не показывается (pilot_hidden).
// E21 «Моей техники нет в списке» — выбор раздела или подраздела категорией лота (FR-CAT-007).
// Состояния: empty — до ввода дерево и E03; loading, error, offline без сервера не возникают (prototype.md, 10.2);
// no_access — заблокированному и отозвавшему согласие экран не открывается, отказ на SCR-S01 (guard; FR-REG-071, 072).
// a11y: число найденного объявляется программой чтения экрана (TXT-S02-E20-A11Y), только число.

import { catalogView, sections, visibleChildren, sectionChoices, excludedTitles } from '../rules/catalog.js';
import { CATALOG } from '../data/catalog.js';
import * as Flags from '../data/catalog-flags.js';
import { refusalGuard, startNewLot } from './new-lot.js';
import { clear } from '../ui/dom.js';

export default {
  id: 'SCR-S02',
  stable: true,
  guard: refusalGuard,
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const fQ = ctx.bindField('q');
    const fOpen = ctx.bindField('open');
    const fPick = ctx.bindField('pick');
    const open = fOpen.value ? fOpen.value.split(',') : [];
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function nodeLink(node, attr) {
      const href = ctx.routeOf('SCR-S03');
      const a = C.linkRow({ text: node.title, href: href, onClick: function (e) { e.preventDefault(); startNewLot(ctx, node.id); } });
      a.setAttribute(attr, node.id);
      return a;
    }

    // E02: дерево каталога. Раскрытые разделы — в состоянии (поле open), чтобы пережить перерисовку.
    function treeList(nodes, root) {
      return h('ul', { class: 'tree', 'data-tree': root ? '' : null }, nodes.map(function (n) {
        if (!(n.children && n.children.length)) return h('li', null, nodeLink(n, 'data-node'));
        const listId = 'tree-' + n.id;
        const isOpen = open.indexOf(n.id) >= 0;
        const sub = treeList(visibleChildren(n, Flags), false);
        sub.id = listId;
        sub.hidden = !isOpen;
        const btn = h('button', {
          type: 'button', class: 'btn btn-secondary tree-toggle', 'data-node': n.id, 'aria-expanded': isOpen ? 'true' : 'false', 'aria-controls': listId,
          onclick: function () {
            const now = btn.getAttribute('aria-expanded') !== 'true';
            btn.setAttribute('aria-expanded', now ? 'true' : 'false');
            sub.hidden = !now;
            const list = (fOpen.value ? fOpen.value.split(',') : []).filter(function (x) { return x && x !== n.id; });
            if (now) list.push(n.id);
            fOpen.value = list.join(',');
            fOpen.onInput(fOpen.value);
          }
        }, n.title);
        return h('li', null, [btn, sub]);
      }));
    }

    // FR-CAT-007: выбор раздела или подраздела категорией лота — разделы, под каждым его подразделы.
    function picker() {
      return h('ul', { class: 'tree', 'data-picker': '' }, sectionChoices(CATALOG, Flags).map(function (s) {
        return h('li', null, [
          nodeLink(s, 'data-pick'),
          s.subsections.length ? h('ul', { class: 'tree' }, s.subsections.map(function (x) { return h('li', null, nodeLink(x, 'data-pick')); })) : null
        ]);
      }));
    }

    const count = h('p', { id: 'cat-count', class: 'sr-only', role: 'status', 'aria-live': 'polite' });
    const results = h('div', { 'data-results': '' });
    const treeWrap = h('div', { class: 'block-gap' }, treeList(sections(CATALOG, Flags), true));
    // E03 и рядом E06 — вид к пилоту; кнопок и ссылок в строках перечня нет (AT-CAT-034).
    const e03 = h('section', { class: 'block-gap', 'data-pilot': '', 'aria-labelledby': 'cat-excluded-h' }, [
      h('h2', { id: 'cat-excluded-h', 'data-text-id': 'TXT-S02-E03-H', text: t('TXT-S02-E03-H') }),
      h('ul', { class: 'plain-list' }, excludedTitles(Flags).map(function (c) { return h('li', { 'data-text-id': 'TXT-S02-E03-ROW', text: t('TXT-S02-E03-ROW', [c]) }); })),
      P('TXT-OTHER-1')
    ]);
    // E21: «Моей техники нет в списке» — пояснение и выбор раздела или подраздела.
    const e21Region = h('div', { id: 's02-e21-region', hidden: fPick.value !== '1' }, [P('TXT-S02-E21-HINT'), picker()]);
    const e21 = h('button', {
      type: 'button', id: 's02-e21', class: 'btn btn-secondary', 'data-text-id': 'TXT-S02-E21', 'aria-expanded': fPick.value === '1' ? 'true' : 'false', 'aria-controls': 's02-e21-region',
      onclick: function () {
        const now = e21.getAttribute('aria-expanded') !== 'true';
        e21.setAttribute('aria-expanded', now ? 'true' : 'false');
        e21Region.hidden = !now;
        fPick.onInput(now ? '1' : '');
      }
    }, t('TXT-S02-E21'));
    const e21Wrap = h('div', { class: 'block-gap' }, [e21, e21Region]);

    // Результаты при этом вводе (rules/catalog.js, catalogView) — на месте, без перерисовки экрана.
    function draw(q) {
      const v = catalogView(q, CATALOG, Flags);
      clear(results);
      const browse = v.mode === 'browse';
      treeWrap.hidden = !browse;
      e03.hidden = !browse;
      e21Wrap.hidden = v.empty;
      if (browse) { count.textContent = ''; return; }
      if (v.selectable.length) {
        results.appendChild(h('ul', { class: 'tree' }, v.selectable.map(function (c) { return h('li', null, nodeLink(c, 'data-node')); })));
      }
      const pilot = [];
      v.excluded.forEach(function (c) { pilot.push(P('TXT-S02-E04', [c])); });
      if (v.empty) pilot.push(P('TXT-S02-E05'), picker());
      if (v.other) pilot.push(P('TXT-OTHER-1'));
      if (pilot.length) results.appendChild(h('div', { class: 'block-gap', 'data-pilot': '' }, pilot));
      count.textContent = t('TXT-S02-E20-A11Y', [v.selectable.length]);
      C.decoratePilot(results, !!ctx.store.get().lead.pilotMarks);
    }

    // Поле поиска для телефона (screens.yaml, SCR-S02 a11y; замечание LC-17): на клавиатуре вместо «Ввод» — кнопка поиска; что она делает —
    // то же, что «Ввод».
    const field = C.field({
      key: fQ.key, label: t('TXT-S02-E01'), labelTextId: 'TXT-S02-E01', hint: t('TXT-S02-E01-HINT'), hintTextId: 'TXT-S02-E01-HINT',
      inputmode: 'search', enterkeyhint: 'search',
      value: fQ.value, onInput: function (v) { fQ.onInput(v); draw(v); }
    });
    draw(fQ.value);

    return [
      h('h1', { 'data-text-id': 'TXT-S02-T', text: t('TXT-S02-T') }),
      field,
      count,
      results,
      treeWrap,
      e21Wrap,
      e03
    ];
  }
};
