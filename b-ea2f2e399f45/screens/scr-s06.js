// SCR-S06. Отчёт перед публикацией (screens.yaml; UF-S01; задания TS3, TS4): отчёт ровно так, как его увидит допущенный
// покупатель (FR-RPT-001, DP-08) — тот же компонент, что в карточке лота (CMP-23, C.lotReport).
// E01 — шаги в порядке протокола под названием для покупателя или названием шага (FR-RPT-003); скрытые условные шаги в отчёт
// не входят (FR-PRT-006). E02 — «со слов продавца» у выбора и текста (FR-RPT-005). E03 — «загружено из галереи» у файлов из
// галереи и с обычной камеры телефона, у снимков со страницы пометки нет (FR-PRT-027, FR-PRT-029, FR-PRT-032; DP-07).
// E04 — пропущенный обязательный шаг на своём месте: «Пропущено» и причина (FR-RPT-004). E05 — категория, название
// протокола, район и «Дата публикации появится после публикации.» (FR-RPT-008). E06 — в отчёте есть видео — напоминание над
// отчётом (FR-LOT-018). E07 — предварительной цены нет и о ней не пишется (FR-AI-026). Над заголовком отчёта — объяснение
// слова «отчёт» (TXT-COM-TERM-2, D-194).
// E20 «Переснять шаг» — под каждым шагом, за рамкой шага, обычная: экран съёмки на этом шаге. E21 «Дальше» — SCR-S07.
// Состояния: error — файл шага не открылся — строка у шага (CMP-23). loading, offline без сервера не возникают (10.2).
// Протокол не завершён (после перезагрузки снимков нет) — экран съёмки (draftGuard); лот опубликован — SCR-S08.

import * as Cap from '../rules/capture.js';
import { findLot } from '../rules/lots.js';
import { nodeTitle } from '../rules/catalog.js';
import { CATALOG } from '../data/catalog.js';
import { PROTOCOL } from '../data/protocol.js';
import { draftGuard } from './new-lot.js';

// E05: «{категория} · {название протокола} · район {район}» (TXT-S06-E05-1). У учебного адреса без района (адрес на самой МКАД,
// prototype.md, 4.4) вместо неё — TXT-PROTO-S06-NODIST «… · адрес на самой МКАД, район в учебных данных не указан»: района не
// выдумываем (выбор 22 раздела 13).

export default {
  id: 'SCR-S06',
  guard: function (ctx) { return draftGuard(ctx, true); },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const lot = findLot(ctx.state.world, ctx.args[0]);
    const answers = lot.report.answers || {};
    const items = Cap.reportItems(PROTOCOL, answers);
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function retake(stepId) {
      // Экран съёмки откроется на этом шаге (а не на первом незаконченном).
      ctx.store.update(function (st) { st.ui.capture = { lotId: lot.id, stepId: stepId, jump: true }; }, { quiet: true });
      ctx.go(ctx.routeOf('SCR-S05', lot.id));
    }
    const category = nodeTitle(CATALOG, lot.categoryId);
    const meta = !category ? null : lot.district
      ? C.para('TXT-S06-E05-1', [category, PROTOCOL.title, lot.district])
      : C.para('TXT-PROTO-S06-NODIST', [category, PROTOCOL.title]);
    const next = ctx.routeOf('SCR-S07', lot.id);

    return [
      h('h1', { tabindex: '-1', 'data-text-id': 'TXT-S06-T', text: t('TXT-S06-T') }),
      h('p', { class: 'term-hint', 'data-text-id': 'TXT-COM-TERM-2', text: t('TXT-COM-TERM-2') }),
      // E06: напоминание — над отчётом, только если в нём есть видео (FR-LOT-018).
      Cap.reportHasVideo(PROTOCOL, answers) ? h('div', { class: 'box' }, P('TXT-S06-E06')) : null,
      C.lotReport({
        id: 's06-report',
        items: items,
        // Категория — nodeTitle (раздел тоже, FR-CAT-007); узла нет в каталоге — строки E05-1 нет, экран не падает (SA-01).
        meta: [meta, P('TXT-S06-E05-2')].filter(Boolean),
        mediaSrc: function (m) { const it = ctx.media.get(m.mediaId); return it ? it.url : null; },
        after: function (item) {
          const b = C.button({
            id: 's06-retake-' + item.step.id, text: t('TXT-S06-E20'), textId: 'TXT-S06-E20', onClick: function () { retake(item.step.id); }
          });
          // Для программы чтения экрана кнопка называет свой шаг — «Переснять шаг «Фото спереди»» (TXT-S06-E20-A11Y; screens.yaml, SCR-S06 a11y;
          // замечание LC-05): кнопки стоят под рамкой шага, и одинаковые имена при переходе по кнопкам не различить.
          b.setAttribute('aria-label', t('TXT-S06-E20-A11Y', [item.step.title]));
          return h('div', { class: 'report-after' }, b);
        }
      }),
      h('div', { class: 'block-gap' }, C.button({ id: 's06-next', kind: 'primary', text: t('TXT-S06-E21'), textId: 'TXT-S06-E21', onClick: function () { ctx.go(next); } }))
    ];
  }
};
