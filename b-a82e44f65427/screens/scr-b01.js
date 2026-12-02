// SCR-B01. Лента лотов (screens.yaml; UF-B01; задания TB1, TB5). Шаг Б1.
//
// h1 — TXT-B01-T. E01 — только лоты «На торгах», без скрытых по жалобе (FR-LOT-020, FR-LOT-048; rules/live.js, feedLots: в момент окончания
// лота в ленте уже нет, AT-LOT-033). E02 — карточка CMP-29: фото внешнего вида (первое видимое по порядку отчёта; скрытое итогом «медиафайл
// скрыт» заменяет следующее; других нет — «Фото внешнего вида нет»; FR-LOT-019, FR-LOT-086, О-72), «категория · район» (TXT-B01-E02;
// категория — nodeTitle, FR-CAT-007); вся карточка — ссылка на SCR-B02 (E22) с подписью TXT-B01-A11Y-CARD. E03 — до допуска (и
// заблокированному, и отозвавшему согласие: они не допущены, FR-REG-059) — что скрыто и что откроется (CMP-30). E04 (подписка) — к пилоту,
// не показывается (pilot_hidden FR-NTF-031).
// E20 — «Категории» (TXT-B01-E20) открывает перечень разделов, подразделов и категорий отметками (CMP-07; исключённые не показаны,
// FR-CAT-002); лоты выбранных узлов и их подкатегорий (FR-LOT-021); «Сбросить фильтр» (TXT-B01-E20-RESET), пока что-то выбрано.
// E21 — «Порядок»: отметка «Скоро закончатся» (FR-LOT-022); выключена — по времени публикации, новые сверху (допущение, SCR-B01 open).
// states.empty — TXT-B01-EMPTY; с фильтром — TXT-B01-EMPTY-FILTER и сброс. Переключатель ведущего «Показывать ленту лотов пустой»
// (TXT-VED-68; lead.emptyFeed) — пустая лента TXT-B01-EMPTY, учебный мир не меняется. loading, error, offline не возникают (prototype.md,
// 10.2). Выбор фильтра и порядка — поля экрана (bindField): переживают перерисовку и возврат на ленту.
// watch — лента меняется от любого лота (новый, закончился, скрыт), от переключателя ведущего и от допуска вошедшего (README, раздел 5).

import { feedLots, feedPhoto, exteriorPhotos, buyerAdmitted } from '../rules/live.js';
import { nodeTitle, sections, visibleChildren } from '../rules/catalog.js';
import { CATALOG } from '../data/catalog.js';
import * as CatalogFlags from '../data/catalog-flags.js';
import { PROTOCOL } from '../data/protocol.js';

function stepLabel(id) {
  const s = PROTOCOL.steps.filter(function (x) { return x.id === id; })[0];
  return s ? (s.buyer_label || s.title) : id;
}

// Строки блока «что скрыто» (SCR-B01-E03, SCR-B02-E01): у недопущенного — обещание допуска (idle — TXT-B01-E03 или TXT-B02-E01); у
// заблокированного и отозвавшего согласие — причина (screens.yaml 2026-11-29; замечание BQ-08). Общая для ленты и карточки лота.
export function previewLines(user, P, idle) {
  const blocked = !!(user && user.blocked);
  const revoked = !!(user && user.consentRevoked);
  if (blocked) return [P('TXT-B01-E03-BLOCK'), revoked ? P('TXT-COM-REVOKED') : null].filter(Boolean);
  if (revoked) return [P('TXT-B01-E03-REVOKED')];
  return [P(idle)];
}

// Все узлы перечня фильтра по порядку каталога: раздел, его подразделы и категории (FR-LOT-021: «по разделам или категориям»).
function filterNodes() {
  const out = [];
  (function walk(nodes, depth) {
    nodes.forEach(function (n) { out.push({ id: n.id, title: n.title, depth: depth, node: n }); walk(visibleChildren(n, CatalogFlags), depth + 1); });
  })(sections(CATALOG, CatalogFlags), 0);
  return out;
}

// Число лотов после смены фильтра или порядка (screens.yaml, SCR-B01 a11y; TXT-B01-A11Y-COUNT; замечание LC-14): живая область — один и
// тот же элемент на всех перерисовках, иначе программа чтения экрана новую строку не объявит. Текст ставится после перерисовки своего выбора;
// при новом заходе на ленту (сообщение экрана без отметки counted) — пусто.
const live = { node: null };
function countNode(h) {
  if (!live.node) live.node = h('p', { id: 'b01-count', class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  return live.node;
}

export default {
  id: 'SCR-B01',
  stable: true,
  watch: function (scope, ctx) {
    if (scope.lead) return true;
    if ((scope.lotIds || []).length) return true;
    const me = ctx.state.session.userId;
    return !!me && (scope.userIds || []).indexOf(me) >= 0;
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const s = ctx.state;
    const me = (s.world.users || []).filter(function (u) { return u.id === s.session.userId; })[0] || null;
    const m = ctx.message || {};
    const typed = (s.ui.fields || {})[s.ui.route] || {};
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    // Перерисовать после своего выбора: значение уже в состоянии (bindField); фокус — на ту же отметку (README, раздел 6: успех — фокус на
    // том, что осталось на месте нажатого).
    // Список изменился от фильтра или порядка — число лотов объявляется один раз (LC-14).
    function redraw(focusKey) {
      const count = countNode(h);
      count.textContent = '';
      ctx.setMessage(Object.assign({}, m, { counted: true }));
      const n = focusKey ? document.getElementById(C.fieldId(focusKey)) : null;
      if (n) n.focus();
      count.textContent = t('TXT-B01-A11Y-COUNT', [document.querySelectorAll('#b01-feed a.feed-card').length]);
    }
    const countLine = countNode(h);
    if (!m.counted) countLine.textContent = '';

    const out = [h('h1', { tabindex: '-1', 'data-text-id': 'TXT-B01-T', text: t('TXT-B01-T') })];

    // E03: до допуска — что скрыто и что откроется (CMP-30; DP-14, SOL-B03). Заблокированному и отозвавшему согласие допуска не получить
    // (FR-REG-059): причина словами — TXT-B01-E03-BLOCK или -REVOKED, при обоих — BLOCK и под ней TXT-COM-REVOKED (FR-CAB-019; шаг Г2, BQ-08).
    if (!buyerAdmitted(me)) out.push(C.hiddenUntilAdmitted(previewLines(me, P, 'TXT-B01-E03'), 'b01-preview'));

    // E20: фильтр по разделам и категориям.
    const nodes = filterNodes();
    const chosen = nodes.filter(function (n) { return typed['cat-' + n.id] === '1'; }).map(function (n) { return n.id; });
    const open = !!m.filter;
    const toggle = C.button({ id: 'b01-filter', text: t('TXT-B01-E20'), textId: 'TXT-B01-E20', onClick: function () {
      ctx.setMessage(Object.assign({}, m, { filter: !open }));
      const b = document.getElementById('b01-filter');
      if (b) b.focus();
    } });
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-controls', 'b01-cats');
    function reset() {
      nodes.forEach(function (n) { if (typed['cat-' + n.id] === '1') ctx.bindField('cat-' + n.id).onInput(''); });
      redraw();
      const b = document.getElementById('b01-filter');
      if (b) b.focus();
    }
    const resetBtn = function (id) { return C.button({ id: id, text: t('TXT-B01-E20-RESET'), textId: 'TXT-B01-E20-RESET', onClick: reset }); };
    const filterBlock = [toggle];
    if (open) {
      // Перечень — деревом: раздел, внутри — подразделы и категории (тот же порядок, что в каталоге).
      const tree = (function build(list, depth) {
        return h('ul', { class: 'filter-tree' }, list.map(function (n) {
          const f = ctx.bindField('cat-' + n.id);
          const kids = visibleChildren(n, CatalogFlags);
          return h('li', null, [
            C.check({ key: f.key, label: n.title, checked: f.value === '1', onChange: function (v) { f.onInput(v ? '1' : ''); redraw(f.key); } }),
            kids.length ? build(kids, depth + 1) : null
          ]);
        }));
      })(sections(CATALOG, CatalogFlags), 0);
      filterBlock.push(h('div', { id: 'b01-cats', class: 'block-gap-s' }, tree));
    }
    if (chosen.length) filterBlock.push(resetBtn('b01-reset'));
    out.push(h('div', { class: 'block-gap stack', id: 'b01-filter-block' }, filterBlock));

    // E21: «Порядок» — переключатель «Скоро закончатся».
    const soon = ctx.bindField('soon');
    out.push(h('fieldset', { class: 'block-gap', id: 'b01-order' }, [
      h('legend', { 'data-text-id': 'TXT-B01-E21-H', text: t('TXT-B01-E21-H') }),
      C.check({ key: soon.key, label: t('TXT-B01-E21-2'), textId: 'TXT-B01-E21-2', checked: soon.value === '1', onChange: function (v) { soon.onInput(v ? '1' : ''); redraw(soon.key); } })
    ]));
    out.push(countLine);

    // E01, E02, E22: лента.
    const empty = !!s.lead.emptyFeed;
    const lots = empty ? [] : feedLots(s.world, { now: ctx.now, filter: chosen, soon: soon.value === '1', catalog: CATALOG })
      .filter(function (l) { return !!nodeTitle(CATALOG, l.categoryId); });
    if (!lots.length) {
      out.push(h('div', { class: 'block-gap', id: 'b01-empty' }, [
        empty || !chosen.length ? P('TXT-B01-EMPTY') : P('TXT-B01-EMPTY-FILTER'),
        !empty && chosen.length ? resetBtn('b01-reset-empty') : null
      ]));
      return out;
    }
    // data-focus-list (шаг Г1, замечание BA-06): лот, на карточке которого стоял фокус, ушёл из ленты при фоновой перерисовке — оболочка
    // ставит фокус на соседнюю карточку (shell.js), а не в начало страницы.
    out.push(h('ul', { class: 'feed-list block-gap', id: 'b01-feed', 'data-focus-list': '' }, lots.map(function (l) {
      const photo = feedPhoto(l);
      let src = null;
      if (photo && photo.mediaId) {
        const it = ctx.media.get(photo.mediaId);
        src = it ? it.url : null;
      }
      const category = nodeTitle(CATALOG, l.categoryId);
      const href = ctx.routeOf('SCR-B02', l.id);
      // Снимок участника, которого после перезагрузки нет в памяти вкладки, показать нечем — место фото без снимка (prototype.md, раздел 6).
      // Фото из шага с несколькими фото — с номером «N из M» по порядку шага (TXT-S06-A11Y-PHOTO-N; замечание LC-15).
      const same = photo ? exteriorPhotos(l).filter(function (x) { return x.stepId === photo.stepId; }) : [];
      const frame = C.photoFrame({ photo: photo && (!photo.mediaId || src) ? photo : null, label: photo ? stepLabel(photo.stepId) : null, src: src,
        n: photo ? photo.pos + 1 : null, m: same.length });
      return h('li', null, C.lotCard({ href: href, lotId: l.id, frame: frame, category: category, district: l.district || null,
        onClick: function (e) { e.preventDefault(); ctx.go(href); } }));
    })));
    return out;
  }
};
