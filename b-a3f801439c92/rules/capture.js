// Съёмка по протоколу и отчёт перед публикацией (prototype.md, раздел 6; screens.yaml, SCR-S05, SCR-S06). Чистые функции
// без экрана: экран съёмки строится из данных протокола (ADR-0002; data/protocol.js — копия universal.yaml, версия 1).
//
// Ответ шага в черновике (README, «Черновик лота»): { option } — выбор; { text } — текст; { skipped, reasonText } — пропуск
// с причиной; { media: [{ kind, mediaId, source, seconds? }] } — снимки, source — 'page' | 'system' | 'gallery';
// { lost: true } — снимков этого шага больше нет в памяти вкладки (после перезагрузки; раздел 6, NFR-REL-003).
//
// - stepApplies, shownSteps — условие when (FR-PRT-003, FR-PRT-004): скрытые шаги не показываются, их ответы и файлы
//   хранятся в черновике (FR-PRT-006) и убираются при публикации (withoutHidden; FR-PRT-030);
// - stepDone, unfinishedRequired, protocolComplete — завершение протокола (FR-PRT-007, FR-PRT-008);
// - firstUnfinished — возврат к черновику (FR-PRT-022): первый показываемый шаг — обязательный без ответа и без причины
//   пропуска или шаг без файла (в продукте — недогруженный файл);
// - fileTooBig, videoTooLong, videoTooShort, needsSoundWarning — проверки файла (NFR-PERF-005, NFR-PERF-008,
//   FR-AI-014…FR-AI-016; длительность — prototype.md, раздел 6);
// - reportItems, reportHasVideo — отчёт (FR-RPT-003…FR-RPT-005, FR-PRT-027, FR-PRT-029, FR-PRT-032, FR-LOT-018);
// - setAnswer — ответ шага с отметкой изменения черновика (FR-LOT-045);
// - dropLostMedia — шаги без файлов после перезагрузки вкладки (раздел 6).

export const SHORT_VIDEO_SEC = 3;            // FR-AI-015: короче 3 секунд — предупреждение

function filled(s) {
  return typeof s === 'string' && s.trim().length > 0;
}

// FR-PRT-003: шаг с условием показывается, только если ответ на шаг из условия — в списке.
export function stepApplies(step, answers) {
  if (!step.when) return true;
  const a = (answers || {})[step.when.step];
  return !!(a && step.when.in.indexOf(a.option) >= 0);
}

export function shownSteps(protocol, answers) {
  return protocol.steps.filter(function (s) { return stepApplies(s, answers); });
}

// FR-PRT-008: причина пропуска — хотя бы один знак, кроме пробелов (и переводов строки).
export function skipReasonOk(text) {
  return filled(text);
}

export function canSkipWithReason(step) {
  return !!step.allow_skip_reason;
}

function hasMedia(answer) {
  return !!(answer && answer.media && answer.media.length);
}

// Шаг выполнен: выбран вариант протокола; текст не пустой; есть снимок; пропущен с причиной там, где протокол разрешает.
export function stepDone(step, answer) {
  if (!answer || answer.lost) return false;
  if (answer.skipped) return canSkipWithReason(step) && skipReasonOk(answer.reasonText);
  if (step.kind === 'single_choice') return (step.options || []).some(function (o) { return o.id === answer.option; });
  if (step.kind === 'text') return filled(answer.text);
  if (step.kind === 'photo' || step.kind === 'video') return hasMedia(answer) && answer.media.every(function (m) { return m.kind === step.kind; });
  return false;
}

// FR-PRT-007: обязательные показываемые шаги, которые не выполнены и не пропущены с причиной.
export function unfinishedRequired(protocol, answers) {
  const a = answers || {};
  return shownSteps(protocol, a).filter(function (s) { return s.required && !stepDone(s, a[s.id]); });
}

export function protocolComplete(protocol, answers) {
  return unfinishedRequired(protocol, answers).length === 0;
}

// FR-PRT-022: первый по порядку протокола показываемый шаг, который не выполнен, — обязательный без ответа и без причины
// пропуска или шаг, файла которого нет (в прототипе так после перезагрузки: снимки живут только в памяти вкладки). Нет такого — null.
export function firstUnfinished(protocol, answers) {
  const a = answers || {};
  return shownSteps(protocol, a).filter(function (s) {
    const ans = a[s.id];
    return (ans && ans.lost) || (s.required && !stepDone(s, ans));
  })[0] || null;
}

// SCR-S05-E02: «Шаг N из M» — по показываемым сейчас шагам. Скрытый шаг — null.
export function stepPosition(protocol, answers, stepId) {
  const shown = shownSteps(protocol, answers);
  const i = shown.map(function (s) { return s.id; }).indexOf(stepId);
  return i < 0 ? null : { n: i + 1, m: shown.length };
}

function neighbour(protocol, answers, stepId, d) {
  const shown = shownSteps(protocol, answers);
  const i = shown.map(function (s) { return s.id; }).indexOf(stepId);
  if (i < 0) return null;
  return shown[i + d] || null;
}

export function nextShown(protocol, answers, stepId) {
  return neighbour(protocol, answers, stepId, 1);
}

export function prevShown(protocol, answers, stepId) {
  return neighbour(protocol, answers, stepId, -1);
}

// NFR-PERF-005, NFR-PERF-008: видео больше 200 МБ и фото больше 25 МБ не принимаются; ровно предел — принимается.
export function fileTooBig(kind, bytes, p) {
  const limit = p.fileLimitBytes[kind === 'video' ? 'video' : 'photo'];
  return bytes > limit;
}

// FR-AI-014: длительность, округлённая вниз до целых секунд, больше предела шага. Длительность неизвестна — видео
// принимается (prototype.md, раздел 6; журнал встречи это записывает).
export function videoTooLong(seconds, maxSec) {
  if (typeof seconds !== 'number' || !isFinite(seconds) || typeof maxSec !== 'number') return false;
  return Math.floor(seconds) > maxSec;
}

// Запись на странице (FR-PRT-019, FR-AI-014; замечание SB-10): запись, которую страница остановила сама на пределе шага
// (reason 'limit'), длиннее предела не считается, даже если событие остановки пришло с опозданием; остановленная кнопкой
// или иначе — по videoTooLong.
export function pageVideoTooLong(seconds, maxSec, reason) {
  if (reason === 'limit') return false;
  return videoTooLong(seconds, maxSec);
}

// Раздел 6 (решение оркестратора О-49): у черновика есть шаги, чьи снимки пропали после перезагрузки вкладки ({ lost: true }).
export function hasLostMedia(answers) {
  return Object.keys(answers || {}).some(function (k) { return !!(answers[k] && answers[k].lost); });
}

// FR-AI-015: короче 3 секунд — предупреждение, «оставить» или «переснять».
export function videoTooShort(seconds) {
  return typeof seconds === 'number' && isFinite(seconds) && seconds < SHORT_VIDEO_SEC;
}

// FR-AI-016: предупреждение о звуке — только на шаге с проверкой звука и только если браузер ответил «нет»
// (prototype.md, раздел 6: нет ответа — нет предупреждения; в Safari на iPhone ответа нет).
export function needsSoundWarning(step, verdict) {
  return verdict === 'no' && (step.ai_checks || []).indexOf('audio_present') >= 0;
}

export function mediaIdsOf(answer) {
  return hasMedia(answer) ? answer.media.map(function (m) { return m.mediaId; }).filter(Boolean) : [];
}

// Отчёт (FR-RPT-003…FR-RPT-005): выполненные показываемые шаги в порядке протокола, под названием для покупателя или
// названием шага; пропущенный обязательный — «Пропущено» с причиной; выбор и текст — «со слов продавца»; у файла из галереи
// и с обычной камеры — «загружено из галереи» (FR-PRT-027, FR-PRT-029, FR-PRT-032). Скрытые условные шаги не входят (FR-PRT-006).
export function reportItems(protocol, answers) {
  const a = answers || {};
  return shownSteps(protocol, a).filter(function (s) { return stepDone(s, a[s.id]); }).map(function (s) {
    const ans = a[s.id];
    const item = { step: s, label: s.buyer_label || s.title };
    if (ans.skipped) return Object.assign(item, { kind: 'skipped', reason: ans.reasonText, fromSeller: true });
    if (s.kind === 'single_choice') {
      return Object.assign(item, { kind: 'choice', option: s.options.filter(function (o) { return o.id === ans.option; })[0], fromSeller: true });
    }
    if (s.kind === 'text') return Object.assign(item, { kind: 'text', text: ans.text, fromSeller: true });
    return Object.assign(item, {
      kind: 'media', fromSeller: false,
      media: ans.media.map(function (m) { return Object.assign({}, m, { fromGallery: m.source === 'gallery' || m.source === 'system' }); })
    });
  });
}

// FR-LOT-018: в отчёте есть видео — напоминание проверить, что в нём нет людей, документов и разговоров посторонних.
export function reportHasVideo(protocol, answers) {
  return reportItems(protocol, answers).some(function (i) { return i.kind === 'media' && i.step.kind === 'video'; });
}

// Ответ шага черновика: answer === null — ответа нет. Изменение черновика — отметка времени (FR-LOT-045, AT-LOT-093).
// Лот не черновик — null: съёмка идёт только по черновику.
export function setAnswer(lot, stepId, answer, at) {
  if (!lot || lot.state !== 'draft') return null;
  const answers = Object.assign({}, (lot.report && lot.report.answers) || {});
  if (answer === null || answer === undefined) delete answers[stepId]; else answers[stepId] = answer;
  // Как rules/lots.js, touchDraft: срок хранения черновика — от этого изменения.
  return Object.assign({}, lot, { report: Object.assign({}, lot.report, { answers: answers }), changedAt: at });
}

// FR-PRT-006, FR-PRT-030: при публикации ответы и файлы скрытых условных шагов из лота убираются. mediaIds — к удалению
// из памяти вкладки.
export function withoutHidden(protocol, answers) {
  const a = answers || {};
  const out = {};
  let mediaIds = [];
  Object.keys(a).forEach(function (k) {
    const step = protocol.steps.filter(function (s) { return s.id === k; })[0];
    if (step && !stepApplies(step, a)) mediaIds = mediaIds.concat(mediaIdsOf(a[k]));
    else out[k] = a[k];
  });
  return { answers: out, mediaIds: mediaIds };
}

// Раздел 6 (NFR-REL-003): после перезагрузки вкладки снимков черновика в памяти нет — такие шаги отмечаются { lost: true }
// (невыполненными, с просьбой снять заново); ответы остальных шагов сохраняются. has(mediaId) — есть ли файл в памяти.
// lost — по черновикам: шаги без файла в порядке протокола. Лоты не в состоянии «Черновик» не трогаются.
export function dropLostMedia(world, has, protocol) {
  const lost = [];
  const order = protocol ? protocol.steps.map(function (s) { return s.id; }) : null;
  const lots = (world.lots || []).map(function (l) {
    if (l.state !== 'draft' || !l.report || !l.report.answers) return l;
    const answers = Object.assign({}, l.report.answers);
    const steps = [];
    Object.keys(answers).forEach(function (k) {
      const a = answers[k];
      if (hasMedia(a) && a.media.some(function (m) { return !has(m.mediaId); })) {
        answers[k] = { lost: true };
        steps.push(k);
      }
    });
    if (!steps.length) return l;
    if (order) steps.sort(function (x, y) { return order.indexOf(x) - order.indexOf(y); });
    lost.push({ lotId: l.id, stepIds: steps });
    return Object.assign({}, l, { report: Object.assign({}, l.report, { answers: answers }) });
  });
  return { world: lost.length ? Object.assign({}, world, { lots: lots }) : world, lost: lost };
}
