// Камера и запись: чистые правила без DOM (prototype.md, раздел 6). Копия кода пробной страницы съёмки
// prototype/capture-check/logic.js (сама пробная страница не меняется): запись порциями по 1000 мс, ожидание события
// stop, ожидание события start, выбор формата записи, виды ошибок камеры, признаки звуковой дорожки. Слов отчёта пробной
// страницы здесь нет: экран съёмки берёт слова из texts.yaml.

// Длина порции записи на странице, мс (capture-check.md, раздел 9, пункт 21; E-187; D-238).
export const CHUNK_MS = 1000;
// Если запись уже inactive (браузер остановил её сам), файл собирается после события stop; не пришло за 2 с — из того, что пришло.
export const STOP_EVENT_WAIT_SECONDS = 2;
// Нет события start за 1,5 с после нажатия — отсчёт и предел от нажатия (раздел 9, пункт 13).
export const START_EVENT_WAIT_SECONDS = 1.5;
// Сколько ждать длительность у файла (loadedmetadata, durationchange после перемотки), мс (И12).
export const DURATION_WAIT_MS = 10000;

export function endAction(recorderState) {
  return recorderState === 'recording' || recorderState === 'paused' ? 'stop' : 'wait';
}

// FR-PRT-019: предел записи шага — max_duration_sec протокола (60 с у видео включения, 90 с у видео поломки). override —
// подмена предела только для проверки прототипа (camera.js, testing.limitSec), чтобы не ждать 60 секунд.
export function stepLimitSec(step, override) {
  if (!step || step.kind !== 'video' || typeof step.max_duration_sec !== 'number') return null;
  return typeof override === 'number' && override > 0 ? override : step.max_duration_sec;
}

// Секунды записи по часам страницы (performance.now): от события start до конца записи (prototype.md, раздел 6).
export function elapsedSeconds(tStart, tNow) {
  return (tNow - tStart) / 1000;
}

export function limitReached(tStart, tNow, limitSec) {
  return tNow - tStart >= limitSec * 1000;
}

// Формат записи (И6): первый поддерживаемый из списка, как на пробной странице.
export const RECORDER_CANDIDATES = [
  'video/mp4',
  'video/mp4;codecs=avc1,mp4a',
  'video/webm',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=h264,opus'
];

export function pickRecorderType(isSupported) {
  const supported = [];
  for (let i = 0; i < RECORDER_CANDIDATES.length; i++) {
    let yes = false;
    try { yes = !!isSupported(RECORDER_CANDIDATES[i]); } catch (e) { yes = false; }
    if (yes) supported.push(RECORDER_CANDIDATES[i]);
  }
  return { supported: supported, chosen: supported.length ? supported[0] : null };
}

// ---------------------------------------------------------------- лестница способов записи (prototype.md, раздел 6; 9.23)
// Решение оркестратора О-104 (замечание NS-01): теми же способами и в том же порядке, что пробная страница съёмки (capture-check.md, раздел 9,
// пункт 28; prototype/capture-check/logic.js — RUNGS, LADDER_ORDERS, ladderSetup, currentRung, stepVideo, recorderOptions, attemptOutcome,
// ladderOnOpen; копия упрощённая). Не перенесены: описания ступеней и тексты пробной страницы (TXT-CAP-…), перечни попыток и поля отчёта
// (closed, failed, notCounted, этап, порции, время отметок), признак выгрузки вкладки и тип открытия страницы. Память лестницы — порядок, итог
// каждой ступени и одна открытая попытка { rung, step, hidden }; без данных участника. Хранится частью состояния встречи (state.js, поле ladder).

// Ступень — формат записи (mime; null у S — «формат по списку И6»), желаемый кадр камеры, поток (bps) и частота кадров (fps); null — «как даёт
// браузер», не задаётся. Числа — таблица пункта 28 (тест сверяет с пробной страницей).
export const RUNGS = Object.freeze({
  A1: { mime: 'video/webm;codecs=vp8,opus', width: 1920, height: 1080, bps: null, fps: null },
  A2: { mime: 'video/webm;codecs=vp8,opus', width: 1280, height: 720, bps: null, fps: null },
  A3: { mime: 'video/webm;codecs=vp8,opus', width: 1280, height: 720, bps: 2500000, fps: 24 },
  A4: { mime: 'video/webm;codecs=vp8,opus', width: 640, height: 480, bps: 1000000, fps: 24 },
  A5: { mime: 'video/mp4', width: 1280, height: 720, bps: null, fps: null },
  A6: { mime: 'video/mp4', width: 1920, height: 1080, bps: null, fps: null },
  S1: { mime: null, width: 1920, height: 1080, bps: null, fps: null },
  S2: { mime: null, width: 1280, height: 720, bps: null, fps: null },
  S3: { mime: null, width: 640, height: 480, bps: 1000000, fps: 24 }
});
export const LADDER_ORDERS = Object.freeze({ A: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'], S: ['S1', 'S2', 'S3'] });

function isPlainObject(x) {
  return !!x && typeof x === 'object' && Object.prototype.toString.call(x) !== '[object Array]';
}

// Ступени порядка, формат которых браузер сам не признал (ответ «нет» или ошибка проверки). У порядка S ступени не пропускаются.
export function unsupportedFor(order, isSupported) {
  if (order !== 'A') return [];
  return LADDER_ORDERS.A.filter(function (id) {
    if (typeof isSupported !== 'function') return true;
    let yes = false;
    try { yes = !!isSupported(RUNGS[id].mime); } catch (e) { yes = false; }
    return !yes;
  });
}

// Порядок (раздел 6, «Какой порядок»): в строке браузера есть «Android» — A; иначе S. Нет isTypeSupported или он не признал ни одного формата
// A1–A6 — S. Ответ: { order, unsupported }.
export function ladderSetup(ua, isSupported) {
  if (/Android/.test(String(ua || '')) && typeof isSupported === 'function') {
    const un = unsupportedFor('A', isSupported);
    if (un.length < LADDER_ORDERS.A.length) return { order: 'A', unsupported: un };
  }
  return { order: 'S', unsupported: [] };
}

export function newLadder(order) {
  return { order: order === 'A' ? 'A' : 'S', results: {}, open: null };
}

// Память лестницы из состояния: что-то не так — null (память начнётся заново). Итоги — только ступеней своего порядка, «ok» или «fail».
export function normalizeLadder(raw) {
  if (!isPlainObject(raw) || !LADDER_ORDERS[raw.order] || !isPlainObject(raw.results)) return null;
  const ids = LADDER_ORDERS[raw.order];
  const mem = newLadder(raw.order);
  ids.forEach(function (id) { if (raw.results[id] === 'ok' || raw.results[id] === 'fail') mem.results[id] = raw.results[id]; });
  const o = raw.open;
  if (isPlainObject(o) && ids.indexOf(o.rung) >= 0 && typeof o.step === 'string') mem.open = { rung: o.rung, step: o.step, hidden: o.hidden === true };
  return mem;
}

// Память для этого телефона: в памяти другой порядок (или её нет) — память начинается заново.
export function ladderForOrder(mem, order) {
  const o = order === 'A' ? 'A' : 'S';
  if (mem && mem.order === o) return mem;
  return newLadder(o);
}

// Какая ступень сейчас (раздел 6): первая по порядку, формат которой браузер не отверг и у которой последний итог не «не сработал». Таких нет —
// снова первая поддерживаемая (exhausted: ступени кончились), итоги не стираются.
export function currentRung(mem, unsupported) {
  const m = mem || newLadder('S');
  const un = unsupported || [];
  const ids = LADDER_ORDERS[m.order].filter(function (id) { return un.indexOf(id) < 0; });
  if (!ids.length) return { id: LADDER_ORDERS[m.order][0], exhausted: false };
  for (let i = 0; i < ids.length; i++) if (m.results[ids[i]] !== 'fail') return { id: ids[i], exhausted: false };
  return { id: ids[0], exhausted: true };
}

// Запрос камеры (раздел 6, «Камера под ступень»): на шаге с видео — кадр и частота кадров ступени; шаги с фото (rung null) — всегда прежний
// запрос (тот же, что у S1). Порядок свойств один: у A1, A6 и S1 запрос совпадает с прежним байт в байт.
export function cameraVideo(rung) {
  const r = rung && RUNGS[rung] ? RUNGS[rung] : RUNGS.S1;
  const v = { facingMode: { ideal: 'environment' }, width: { ideal: r.width }, height: { ideal: r.height } };
  if (r.fps !== null) v.frameRate = { ideal: r.fps };
  return v;
}

export function videoKey(video) {
  return JSON.stringify(video || null);
}

// Настройки new MediaRecorder: формат ступени (у S — первый поддерживаемый по списку И6, chosenType), поток, если задан. null — без настроек,
// new MediaRecorder(stream), как раньше.
export function recorderOptions(rung, chosenType) {
  const r = RUNGS[rung] || RUNGS.S1;
  const o = {};
  const mime = r.mime || chosenType || null;
  if (mime) o.mimeType = mime;
  if (r.bps !== null) o.videoBitsPerSecond = r.bps;
  return Object.keys(o).length ? o : null;
}

// Открытая попытка — до new MediaRecorder (раздел 6, «Что хранится и где»).
export function ladderOpen(mem, a) {
  mem.open = { rung: a.rung, step: a.step, hidden: false };
}

// Страница скрылась при открытой попытке: «скрывалась: да». true — отметка поставлена сейчас (её нужно записать).
export function ladderHidden(mem) {
  if (!mem || !mem.open || mem.open.hidden) return false;
  mem.open.hidden = true;
  return true;
}

// Попытка снимается своей записью (та же ступень и тот же шаг). true — снята.
export function ladderClose(mem, rung, step) {
  if (!mem || !mem.open || mem.open.rung !== rung || mem.open.step !== step) return false;
  mem.open = null;
  return true;
}

// Итог попытки (раздел 6, «Когда способ не сработал», 2–4, «Когда способ сработал»; копия attemptOutcome пробной страницы).
// o: startFailed — new MediaRecorder или rec.start бросили ошибку (error — её название); error — название ошибки записи; errorVisible — страница
// была на экране, когда пришла ошибка; hidden — страница скрывалась за попытку; camEnded — видеодорожка закончилась не по воле страницы;
// cameraLost — страница сама остановила запись из-за камеры; abandoned — брошена уходом с шага; requested — остановка самой страницей ('limit',
// 'button'); bytes — сумма порций. Ответ: { result: 'ok' } · { result: 'fail', kind } · null — итог не меняется.
export function attemptOutcome(o) {
  if (o.startFailed) return { result: 'fail', kind: 'start' };
  const camGone = !!(o.camEnded || o.cameraLost);
  if (o.error !== null && o.error !== undefined) {
    if (o.errorVisible && !o.hidden && !camGone) return { result: 'fail', kind: 'error' };
    return null;
  }
  if (o.requested && !o.cameraLost && o.bytes > 0) return { result: 'ok' };
  if (!(o.bytes > 0) && !o.abandoned && !o.hidden && !camGone) return { result: 'fail', kind: 'empty' };
  return null;
}

// Записать итог попытки: последний итог ступени. Итога нет (null) или ступень не этого порядка — ничего.
export function ladderRecord(mem, rung, outcome) {
  if (!mem || !outcome || LADDER_ORDERS[mem.order].indexOf(rung) < 0) return;
  mem.results[rung] = outcome.result === 'ok' ? 'ok' : 'fail';
}

// При открытии вкладки (раздел 6, «Когда способ не сработал», 1): открытая попытка значит, что страница закрылась, пока она шла. «Скрывалась:
// нет» — ступень «не сработал» ('counted'); «да» — итог не меняется ('notCounted'). Попытка снимается в любом случае; не было — null.
export function ladderOnOpen(mem) {
  if (!mem || !mem.open) return null;
  const o = mem.open;
  mem.open = null;
  if (o.hidden) return 'notCounted';
  mem.results[o.rung] = 'fail';
  return 'counted';
}

// Вид ошибки камеры по названию ошибки браузера (И8).
export function cameraErrorKind(name, hasGetUserMedia) {
  if (!hasGetUserMedia) return 'unsupported';
  if (name === 'NotAllowedError') return 'denied';
  if (name === 'NotFoundError') return 'notfound';
  if (name === 'NotReadableError') return 'busy';
  return 'other';
}

function isNum(x) {
  return typeof x === 'number' && isFinite(x);
}

// И14: признаки звуковой дорожки. tracks — video.audioTracks.length: ноль ответом «нет» не считается (CAP-01).
// moz — mozHasAudio. webkit — webkitAudioDecodedByteCount (audio) и webkitVideoDecodedByteCount (video) в один момент и
// сколько секунд проиграно (played): ноль звука — «нет», только если проиграно не меньше 2 секунд, а счётчик картинки больше нуля.
export const AUDIO_PLAYED_SECONDS = 2;
export function audioSignal(o) {
  if (!o) return null;
  if (o.kind === 'tracks') return isNum(o.n) && o.n > 0 ? 'yes' : null;
  if (o.kind === 'moz') return o.value === true ? 'yes' : (o.value === false ? 'no' : null);
  if (o.kind === 'webkit') {
    if (!isNum(o.audio)) return null;
    if (o.audio > 0) return 'yes';
    if (isNum(o.video) && o.video > 0 && isNum(o.played) && o.played >= AUDIO_PLAYED_SECONDS) return 'no';
    return null;
  }
  return null;
}

// Итог по всем признакам: хоть один «есть» — 'yes'; иначе хоть один «нет» — 'no'; иначе null (браузер не ответил).
export function audioVerdict(signals) {
  const list = signals || [];
  if (list.indexOf('yes') >= 0) return 'yes';
  if (list.indexOf('no') >= 0) return 'no';
  return null;
}
