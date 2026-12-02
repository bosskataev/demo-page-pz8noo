// SCR-S05. Шаг съёмки (screens.yaml; UF-S01, UF-S03; задание TS3 — «инструкция за 15 минут», ведущий ничего не нажимает).
// Экран строится из данных протокола (ADR-0002; data/protocol.js — копия universal.yaml, версия 1): одно указание на экран,
// под отдельный шаг экран не рисуется (CMP-24). Адрес — #/scr-s05/<черновик>; черновик — лот в состоянии «Черновик».
//
// Порядок сверху вниз (CMP-24): строка учебного режима E03 (FR-PRT-028; пока она стоит, E04 не показывается — DP-15),
// «Шаг N из M» E02 (M — показываемые сейчас шаги), заголовок и указание E01, затем по виду шага:
//   - single_choice — варианты (CMP-06), ничего не выбрано заранее; «Дальше» — после выбора;
//   - photo, video — окно камеры E05 (CMP-25) со строкой ожидания, пока картинка не пошла; «Снять» или «Начать запись» E20 —
//     главная; во время записи на её месте «Остановить», прибор записи E06 счётом вверх (CMP-26), запасные пути недоступны;
//     запасные пути видны сразу: E21 обычная камера телефона, E22 галерея, E23 пропуск с причиной — где протокол разрешает
//     (FR-PRT-008), у необязательного шага — «Пропустить» без причины; после снимка — снимок, «Дальше», «Переснять», при
//     multiple — «Добавить ещё кадр» (E25);
//   - text — поле, «Дальше»; у необязательного шага — «Пропустить» без причины;
//   «Продолжить позже» E24 — на каждом шаге, ведёт в кабинет SCR-S01 со строкой «Черновик сохранён…» там (О-52); «Назад» E25 — к предыдущему показываемому шагу; ссылка на политику E08
//   (FR-REG-014). На последнем шаге вместо «Дальше» — «Завершить» E26: обязательные шаги не выполнены — список со ссылками
//   (CMP-28, FR-PRT-007), иначе — отчёт SCR-S06.
// Состояния: loading — «Камера включается…», запасные пути уже доступны; error — доступ запрещён (FR-PRT-021: как разрешить в
// настройках, повторить, галерея), запись не удалась (FR-PRT-020), видео длиннее предела (FR-AI-014), короче 3 секунд и без
// звука — «Оставить» и «Переснять» равного веса (FR-AI-015, FR-AI-016; CMP-27), файл больше 200 МБ или 25 МБ (NFR-PERF-008);
// на шаге с фото камера не включилась не из-за запрета (TXT-S05-ERR-CAM-PHOTO); файл не того вида (TXT-S05-ERR-TYPE-PHOTO, -VIDEO);
// other — возврат к черновику открывает первый незаконченный шаг со строкой об этом (FR-PRT-022); строки нет, пока у черновика
// есть шаги с пропавшими снимками (О-49) и когда незаконченных шагов нет (SB-02; завершённый черновик кабинет открывает
// отчётом SCR-S06, О-52). Без сервера не возникают
// (prototype.md, 10.2): доля загрузки E07, обрыв связи, продолжение загрузки — загрузка не изображается (раздел 7): снятый или
// выбранный файл сразу принят. offline «файл на телефоне недоступен» — в прототипе после перезагрузки вкладки (раздел 6).
// Снимки и видео — только в памяти вкладки (ctx.media); в черновике — их номера. Длительность записи на странице — по часам
// страницы, у файла — по свойствам файла; неизвестная — видео принято (раздел 6). Журнал встречи (раздел 8.5): первый
// обязательный шаг, камера, способ снимка, пропуск с причиной, уход страницы с экрана во время записи, неизвестная длительность,
// отклонённый файл; «завершён последний обязательный шаг» — actions.js, leaveStep, при уходе с шага (SB-06).
// Камера (О-51, как на пробной странице): между шагами с фото включённая камера остаётся; выключается перед выбором файла,
// перед показом видео, на текстовых шагах и при уходе с экрана; погасла сама — запрашивается снова, идущая запись
// останавливается; застывший или пустой кадр «Снять» не принимает (SB-01).
// Экран от посторонних событий не перерисовывается (оболочка; раздел 11, пункт 13): окно камеры и идущая запись не
// пропадают. Своё действие — перерисовка; окно камеры — один и тот же элемент, камера включается после отрисовки.
// Уход с экрана (leave) — камера выключается, идущая запись бросается.
// Запись видео — лестницей способов, как на пробной странице (решение оркестратора О-104; prototype.md, раздел 6): ступень — по памяти лестницы
// в состоянии встречи (ladderNow), камера на шаге с видео — под ступень (wantedKey), открытая попытка — в хранилище вкладки до new MediaRecorder,
// итог ступени — при конце записи (ladderSettle). Слов на экране от этого не прибавилось.

import * as Actions from '../actions.js';
import * as Cap from '../rules/capture.js';
import * as Camera from '../capture/camera.js';
import { stepLimitSec } from '../capture/logic.js';
import * as Ladder from '../capture/logic.js';
import { findLot } from '../rules/lots.js';
import { PROTOCOL } from '../data/protocol.js';
import { draftGuard } from './new-lot.js';
import { secondWord } from '../ui/values.js';

function freshView() {
  return { retake: false, more: false, skipOpen: false, skipError: false, error: null, notice: null, unfinished: false };
}

// Память вкладки экрана съёмки: камера, запись, вид шага. В хранилище вкладки — только шаг (ui.capture) и ответы в черновике.
const rt = {
  ctx: null, entered: false, lotId: null,
  // streamKey, reqKey — с каким кадром и частотой кадров запрошена включённая камера и камера, которую ждём (лестница способов записи, раздел 6).
  stream: null, preview: null, cam: 'off', camError: null, requesting: false, camToken: 0, poll: null, picking: false, visWatch: false,
  streamKey: null, reqKey: null,
  session: null, live: null, liveTimer: null, focusWhenReady: false, view: freshView(), kept: {}, noSound: {}, cancelMeasure: null
};

// Строка-объявление очищается через несколько секунд после объявления и при смене шага: прежняя фраза не должна звучать в конце
// следующего шага или в другом черновике (screens.yaml, SCR-S05 a11y; design-system.md, CMP-24; замечание LC-06).
const LIVE_CLEAR_MS = 3000;

function stepById(id) {
  return PROTOCOL.steps.filter(function (s) { return s.id === id; })[0] || null;
}

function el(id) {
  return document.getElementById(id);
}

function isMedia(step) {
  return step && (step.kind === 'photo' || step.kind === 'video');
}

function live(text) {
  if (!rt.live) return;
  clearTimeout(rt.liveTimer);
  rt.live.textContent = text;
  rt.liveTimer = setTimeout(function () { if (rt.live && rt.live.textContent === text) rt.live.textContent = ''; }, LIVE_CLEAR_MS);
}

function liveClear() {
  clearTimeout(rt.liveTimer);
  rt.liveTimer = null;
  if (rt.live) rt.live.textContent = '';
}

// Фокус после действия (screens.yaml, SCR-S05 a11y; design-system.md, CMP-25; замечание LC-02): нажатая кнопка пропала — фокус на новой
// главной кнопке, на странице целиком он не остаётся. «Снять» и «Начать запись» недоступны, пока камера не дала кадр (а недоступная
// кнопка фокус не принимает): до того фокус — на заголовке шага, а когда камера готова — на кнопке.
function focusNext() {
  focusId(el('s05-next') ? 's05-next' : 's05-finish');
}

function focusPrimary() {
  const b = el('s05-shoot') || el('s05-rec');
  if (b && !b.disabled) { rt.focusWhenReady = false; b.focus(); return; }
  rt.focusWhenReady = true;
  focusId('s05-title');
}

// После остановки записи: совет о видео (CMP-27) появился — фокус на его первой строке, иначе — на «Дальше».
function focusAfterVideo() {
  const advice = el('s05-advice');
  if (advice) { advice.setAttribute('tabindex', '-1'); advice.focus(); return; }
  focusNext();
}

// ---------------------------------------------------------------- состояние экрана

function current() {
  const ctx = rt.ctx;
  const s = ctx.store.get();
  const lot = findLot(s.world, rt.lotId);
  const answers = lot && lot.report ? lot.report.answers : {};
  const cap = s.ui.capture || {};
  const step = stepById(cap.stepId);
  return { ctx: ctx, s: s, lot: lot, answers: answers, step: step };
}

function rerender() {
  rt.ctx.store.update(function () {});
}

function journal(entry) {
  rt.ctx.store.journal(Object.assign({ lotId: rt.lotId }, entry));
}

function journalOnce(type, extra) {
  const has = rt.ctx.store.get().journal.some(function (j) { return j.type === type && j.lotId === rt.lotId; });
  if (!has) journal(Object.assign({ type: type }, extra || {}));
}

function focusMain() {
  const h1 = document.querySelector('main h1');
  if (h1) h1.focus();
  if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo(0, 0);
}

function focusId(id) {
  const n = el(id);
  if (n) n.focus();
}

// ---------------------------------------------------------------- камера

function stopCamera() {
  rt.camToken += 1;
  clearInterval(rt.poll);
  rt.poll = null;
  if (rt.stream) Camera.stopTracks(rt.stream);
  rt.stream = null;
  rt.streamKey = null;
  rt.reqKey = null;
  Camera.detach(rt.preview);
  rt.cam = 'off';
  rt.camError = null;
  rt.requesting = false;
}

// ---------------------------------------------------------------- лестница способов записи (prototype.md, раздел 6; решение оркестратора О-104)
// Порядок ступеней — по строке браузера (Android — A1…A6, иначе S1…S3), ступень — первая поддерживаемая, у которой последний итог не «не сработал»
// (capture/logic.js). Память лестницы — поле ladder состояния встречи (state.js): каждая отметка записывается в хранилище вкладки сразу
// (store.update с quiet — запись без перерисовки). Номер ступени на экране не показывается, новых слов нет.

function ladderNow() {
  const sup = Camera.recorderSupport();
  const mem = Ladder.ladderForOrder(rt.ctx.store.get().ladder, sup.setup.order);
  return { sup: sup, rung: Ladder.currentRung(mem, sup.setup.unsupported).id };
}

// Какой запрос камеры нужен шагу: шаг с видео — кадр и частота кадров ступени; шаг с фото — прежний запрос.
function wantedKey(step) {
  return Ladder.videoKey(Ladder.cameraVideo(step && step.kind === 'video' && Camera.canRecord() ? ladderNow().rung : null));
}

function ladderWrite(store, order, fn) {
  store.update(function (st) {
    st.ladder = Ladder.ladderForOrder(st.ladder, order);
    fn(st.ladder);
  }, { quiet: true });
}

// Конец попытки: снимается только своя открытая попытка (та же ступень и шаг) и тогда же пишется итог ступени. Попытки уже нет (например,
// «Начать встречу заново» стёрла память) — ничего. store — хранилище, в котором попытка открыта.
function ladderSettle(store, order, rung, stepId, outcome) {
  const mem = store.get().ladder;
  if (!mem || mem.order !== order || !mem.open || mem.open.rung !== rung || mem.open.step !== stepId) return;
  store.update(function (st) {
    if (Ladder.ladderClose(st.ladder, rung, stepId)) Ladder.ladderRecord(st.ladder, rung, outcome);
  }, { quiet: true });
}

function abandonRecording() {
  if (rt.session) {
    const s = rt.session;
    rt.session = null;
    s.abandon();
  }
}

function needsCamera(step, answers) {
  if (!isMedia(step)) return false;
  if (step.kind === 'video' && !Camera.canRecord()) return false;
  return mode(step, answers[step.id]) === 'camera';
}

// О-51 (как на пробной странице, где камера шла от шага 2 до шага 7): уже включённая камера между шагами с фото не
// выключается — на шаге с фото после снимка и на шаге выбора. Выключается перед показом видео (шаг видео после записи),
// на текстовых шагах, перед выбором файла и при уходе с экрана.
function keepsCamera(step) {
  return !!step && (step.kind === 'photo' || step.kind === 'single_choice');
}

// Камера погасла сама (дорожка закончилась — звонок, другое приложение, блокировка экрана; замечание SB-01): идущая
// запись останавливается, как на пробной странице (cameraLost), иначе камера выключается и экран запрашивает её снова.
function cameraGone(token) {
  if (token !== rt.camToken) return;
  if (rt.session) { rt.session.lost(); return; }
  stopCamera();
  if (rt.entered) rerender();
}

// Кадр перестал приходить (mute) — «Снять» и «Начать запись» недоступны, пока кадр не пошёл снова (unmute). Во время
// записи ничего не меняется: уход страницы с экрана только пишется в журнал (раздел 6).
function framePaused(token) {
  if (token !== rt.camToken || rt.session || rt.cam !== 'ready') return;
  rt.cam = 'waiting';
  if (rt.entered) rerender();
}

function frameBack(token) {
  if (token !== rt.camToken || rt.cam !== 'waiting' || !rt.stream) return;
  watchPicture(token);
}

// Камеру не запрашивать, пока страница не на экране: запрос — когда она снова видна.
function watchVisibility() {
  if (rt.visWatch || typeof document === 'undefined') return;
  rt.visWatch = true;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden' && rt.entered && rt.cam === 'off' && !rt.stream && !rt.requesting) syncCamera();
  });
}

// Картинка пошла (у окна есть размер кадра) — «Снять» и «Начать запись» доступны (capture-check.md, раздел 9, пункт 15).
function watchPicture(token) {
  clearInterval(rt.poll);
  rt.poll = setInterval(function () {
    if (token !== rt.camToken) { clearInterval(rt.poll); return; }
    if (rt.preview && rt.preview.videoWidth > 0) {
      clearInterval(rt.poll);
      rt.poll = null;
      rt.cam = 'ready';
      journalOnce('camera_open');
      rerender();
      // Фокус ждал камеру («Переснять» на шаге с видео): кнопка стала доступна — фокус на неё, если человек его никуда не увёл.
      if (rt.focusWhenReady) {
        rt.focusWhenReady = false;
        const a = document.activeElement;
        if (!a || a === document.body || a.id === 's05-title') focusPrimary();
      }
    }
  }, 150);
}

function requestCamera(stepId, key) {
  rt.requesting = true;
  rt.cam = 'waiting';
  rt.reqKey = key;
  const token = ++rt.camToken;
  Camera.requestCamera(JSON.parse(key)).then(function (r) {
    if (token !== rt.camToken || !rt.entered) {
      if (r.ok) Camera.stopTracks(r.stream);
      return;
    }
    rt.requesting = false;
    if (r.ok) {
      rt.stream = r.stream;
      rt.streamKey = key;
      Camera.watchTrack(r.stream, {
        ended: function () { cameraGone(token); },
        mute: function () { framePaused(token); },
        unmute: function () { frameBack(token); }
      });
      Camera.attach(rt.preview, rt.stream);
      watchPicture(token);
      return;
    }
    rt.cam = r.kind === 'denied' ? 'denied' : 'error';
    rt.camError = r.name;
    journal({ type: 'camera_error', stepId: stepId, error: r.name || r.kind });
    rerender();
  });
}

// После каждой отрисовки: камера нужна — включить (или подключить окно к уже включённой); не нужна — выключить, кроме
// шагов, где включённая камера остаётся (О-51, keepsCamera). Пока выбирается файл, камера выключена и не запрашивается.
function syncCamera() {
  if (!rt.entered) return;
  const c = current();
  if (!c.lot || !c.step) return;
  if (rt.session) { Camera.attach(rt.preview, rt.stream); return; }
  if (rt.picking) return;
  if (!needsCamera(c.step, c.answers)) {
    if ((rt.stream || rt.requesting) && !(keepsCamera(c.step) && rt.cam === 'ready')) stopCamera();
    return;
  }
  if (rt.cam === 'denied' || rt.cam === 'error') return;
  // Камера под ступень (раздел 6, О-104): включённая или запрошенная камера с другим кадром или частотой кадров, чем нужно шагу (шаг с видео —
  // ступень, шаг с фото — прежний запрос), выключается и запрашивается заново; пока картинки нет — «Камера включается…», кнопка недоступна.
  // У ступеней A1, A6, S1 запрос прежний — камера с шага с фото переходит на шаг с видео без нового запроса (О-51).
  const key = wantedKey(c.step);
  if ((rt.stream && rt.streamKey !== key) || (rt.requesting && rt.reqKey !== key)) stopCamera();
  if (rt.stream) { Camera.attach(rt.preview, rt.stream); return; }
  watchVisibility();
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  if (!rt.requesting) requestCamera(c.step.id, key);
}

// Перед выбором файла (обычная камера телефона, галерея) камера страницы выключается (О-51; замечание SB-01): на Android
// камеру занимает кто-то один, на iPhone дорожка страницы может прерваться. «Снять» и «Начать запись» — недоступны на месте,
// без перерисовки: выбор файла должен остаться в DOM экрана. Вернулся без файла — перерисовка, камера включается снова.
function pickFile(input) {
  stopCamera();
  rt.picking = true;
  ['s05-shoot', 's05-rec'].forEach(function (id) { const b = el(id); if (b) b.disabled = true; });
  Camera.openPicker(input);
}

function pickDone() {
  rt.picking = false;
}

function pickCancelled() {
  if (!rt.picking) return;
  rt.picking = false;
  if (rt.entered) rerender();
}

// ---------------------------------------------------------------- переходы между шагами

// Уход с шага: журнал встречи «Завершён последний обязательный шаг», если протокол полон (один раз на черновик; SB-06).
function noteStepLeft() {
  if (rt.ctx && rt.lotId) Actions.leaveStep(rt.ctx.store, { lotId: rt.lotId });
}

function goStep(stepId) {
  abandonRecording();
  if (rt.cancelMeasure) { rt.cancelMeasure(); rt.cancelMeasure = null; }
  noteStepLeft();
  rt.view = freshView();
  rt.picking = false;
  rt.focusWhenReady = false;
  liveClear();
  if (rt.cam === 'denied' || rt.cam === 'error') stopCamera();
  rt.ctx.store.update(function (st) { st.ui.capture = { lotId: rt.lotId, stepId: stepId }; });
  focusMain();
}

function goNext() {
  const c = current();
  const next = Cap.nextShown(PROTOCOL, c.answers, c.step.id);
  if (next) goStep(next.id);
}

function finish() {
  const c = current();
  const left = Cap.unfinishedRequired(PROTOCOL, c.answers);
  if (left.length) {
    rt.view.unfinished = true;
    rerender();
    focusId('s05-unfinished');
    return;
  }
  noteStepLeft();
  stopCamera();
  rt.ctx.go(rt.ctx.routeOf('SCR-S06', rt.lotId));
}

// ---------------------------------------------------------------- снимки

function hasShot(answer) {
  return !!(answer && !answer.lost && answer.media && answer.media.length);
}

function mode(step, answer) {
  return hasShot(answer) && !rt.view.retake && !rt.view.more ? 'result' : 'camera';
}

function sourceJournal(source) {
  return source === 'system' ? 'shot_system' : source === 'gallery' ? 'shot_gallery' : 'shot_page';
}

// Снимок принят сразу (раздел 7): при «Добавить ещё кадр» — к прежним, при «Переснять» — вместо последнего, иначе — один.
function commitMedia(step, item) {
  const c = current();
  const prev = c.answers[step.id];
  const old = prev && !prev.lost && prev.media ? prev.media.slice() : [];
  let media;
  if (step.kind === 'photo' && step.multiple && rt.view.more) media = old.concat([item]);
  else if (step.kind === 'photo' && step.multiple && rt.view.retake && old.length) media = old.slice(0, -1).concat([item]);
  else media = [item];
  rt.view.retake = false;
  rt.view.more = false;
  rt.view.error = null;
  rt.view.skipOpen = false;
  rt.view.notice = null;
  journal({ type: sourceJournal(item.source), stepId: step.id });
  Actions.saveAnswer(rt.ctx.store, { lotId: rt.lotId, stepId: step.id, answer: { media: media } });
}

function reject(step, errorId, type) {
  rt.view.error = errorId;
  journal({ type: type, stepId: step.id });
  rerender();
  focusId('s05-error');
}

// «Снять» не принимает застывший и пустой кадр (замечание SB-01): дорожка закончилась или заглушена, у окна нет кадра —
// камера выключается и запрашивается снова (строка «Камера включается…»), снимок не принимается.
function shoot(step) {
  if (rt.cam !== 'ready') return;
  if (!Camera.frameUsable(rt.preview, rt.stream)) { cameraGone(rt.camToken); return; }
  const token = rt.camToken;
  Camera.takePhoto(rt.preview).then(function (blob) {
    if (!rt.entered) return;
    if (!blob || !blob.size) { cameraGone(token); return; }
    if (Cap.fileTooBig('photo', blob.size, rt.ctx.params)) { reject(step, 'TXT-S05-ERR-BIG-PHOTO', 'too_big'); return; }
    const mediaId = rt.ctx.media.put(blob, { kind: 'photo' });
    commitMedia(step, { kind: 'photo', mediaId: mediaId, source: 'page' });
    // «Фото снято» — один раз, фокус на «Дальше» (TXT-S05-A11Y-PHOTO-OK; screens.yaml, SCR-S05 a11y; замечание LC-02).
    live(rt.ctx.t('TXT-S05-A11Y-PHOTO-OK'));
    focusNext();
  });
}

// Файл с обычной камеры телефона (system) или из галереи (gallery). Видео: длительность по свойствам файла (FR-AI-014);
// не удалось узнать — принято, в журнал (раздел 6, 8.5).
// Пока длительность меряется, файл в памяти вкладки; измерение отменено (другой файл, другой шаг, уход с экрана) — файл
// стирается из памяти (замечание SB-05).
function onFile(step, source, file) {
  pickDone();
  // Файл не того вида (видео на шаге с фото и наоборот) не принимается, шаг как был; сказано, какой нужен (texts.yaml,
  // TXT-S05-ERR-TYPE-PHOTO, TXT-S05-ERR-TYPE-VIDEO; FR-PRT-017). Журнала для этого случая в разделе 8.5 нет.
  if (!Camera.kindOk(file, step.kind === 'video' ? 'video/' : 'image/')) {
    rt.view.error = step.kind === 'video' ? 'TXT-S05-ERR-TYPE-VIDEO' : 'TXT-S05-ERR-TYPE-PHOTO';
    rerender();
    focusId('s05-error');
    return;
  }
  if (Cap.fileTooBig(step.kind, file.size, rt.ctx.params)) {
    reject(step, step.kind === 'video' ? 'TXT-S05-ERR-BIG-VIDEO' : 'TXT-S05-ERR-BIG-PHOTO', 'too_big');
    return;
  }
  const mediaId = rt.ctx.media.put(file, { kind: step.kind });
  // Файл принят — кнопка выбора пропала, фокус на «Дальше» (или на совете о видео), не на странице целиком (LC-02).
  if (step.kind === 'photo') { commitMedia(step, { kind: 'photo', mediaId: mediaId, source: source }); focusNext(); return; }
  const limit = stepLimitSec(step, Camera.testing.limitSec);
  const item = rt.ctx.media.get(mediaId);
  if (rt.cancelMeasure) rt.cancelMeasure();
  let stopMeasure = null;
  rt.cancelMeasure = function () {
    if (stopMeasure) stopMeasure();
    rt.ctx.media.remove(mediaId);
  };
  stopMeasure = Camera.measureVideo(item.url, function (r) {
    rt.cancelMeasure = null;
    if (!rt.entered) { rt.ctx.media.remove(mediaId); return; }
    if (Cap.videoTooLong(r.seconds, limit)) { rt.ctx.media.remove(mediaId); reject(step, 'TXT-S05-ERR-LONG', 'too_long'); return; }
    if (r.seconds === null) journal({ type: 'duration_unknown', stepId: step.id });
    commitMedia(step, { kind: 'video', mediaId: mediaId, source: source, seconds: r.seconds });
    focusAfterVideo();
  });
}

// ---------------------------------------------------------------- запись видео на странице

function startRecording(step) {
  if (rt.cam !== 'ready' || rt.session || !rt.stream) return;
  // Ступень лестницы — в момент нажатия (раздел 6, «Какая ступень сейчас»). Камера запрошена не под неё — запросить заново, записи нет.
  const lad = ladderNow();
  const rung = lad.rung;
  const order = lad.sup.setup.order;
  if (rt.streamKey !== Ladder.videoKey(Ladder.cameraVideo(rung))) { stopCamera(); rerender(); return; }
  const limit = stepLimitSec(step, Camera.testing.limitSec);
  rt.view.error = null;
  const store = rt.ctx.store;
  // Открытая попытка — в хранилище вкладки сразу, до new MediaRecorder: если страница закроется во время записи, при открытии вкладки это
  // будет видно (state.js; «не сработал», если страница не скрывалась).
  ladderWrite(store, order, function (mem) { Ladder.ladderOpen(mem, { rung: rung, step: step.id }); });
  const session = Camera.startRecording(rt.stream, {
    options: Ladder.recorderOptions(rung, lad.sup.chosen),
    limitSec: limit,
    onTick: function (sec) { rt.ctx.C.setRecordMeter(el('s05-counter'), sec, limit); },
    onHidden: function () {
      // «Страница скрывалась: да» — сразу в хранилище вкладки (раздел 6): закрытие скрытой страницы ступени не засчитывается.
      store.update(function (st) { if (st.ladder) Ladder.ladderHidden(st.ladder); }, { quiet: true });
      journal({ type: 'left_during_record', stepId: step.id });
    },
    onOutcome: function (info) { ladderSettle(store, order, rung, step.id, Ladder.attemptOutcome(info)); },
    onFinal: function (res) { finishRecording(step, limit, res); }
  });
  if (session.error) {
    // Ошибка new MediaRecorder или start — ступень «не сработал», попытка снята; на экране — «запись не удалась», как раньше.
    ladderSettle(store, order, rung, step.id, Ladder.attemptOutcome({ startFailed: true, error: session.error }));
    rt.view.error = 'TXT-S05-ERR-REC';
    rerender();
    focusId('s05-error');
    return;
  }
  rt.session = session;
  // «Переснять» видео: прежнее видео шага стирается из памяти вкладки до новой записи (capture-check.md, раздел 9, пункт 3;
  // замечание SB-04) — вернуться к нему на экране нельзя, а память нужна новой записи.
  const prev = current().answers[step.id];
  if (prev && !prev.lost && prev.media && prev.media.length) {
    Actions.saveAnswer(rt.ctx.store, { lotId: rt.lotId, stepId: step.id, answer: null, quiet: true });
  }
  rerender();
  live(rt.ctx.t('TXT-S05-A11Y-REC-ON'));
}

// Перед показом записи камера и микрофон выключаются (capture-check.md, раздел 9, пункт 12). Длительность — по часам страницы.
// Камера погасла во время записи (reason 'lost') — как «запись не удалась» (FR-PRT-020): запасные пути и новая запись.
// Остановленная страницей на пределе (reason 'limit') длиннее предела не считается (SB-10).
function finishRecording(step, limit, res) {
  rt.session = null;
  stopCamera();
  if (!rt.entered) return;
  // «Запись остановлена. Длина записи: {N} {слово_с}» — слово по числу (TXT-DL-SEC-…; ui/values.js, secondWord).
  const sec = Math.floor(res.seconds || 0);
  live(rt.ctx.t('TXT-S05-A11Y-REC-OFF', [sec, secondWord(sec)]));
  if (res.reason === 'error' || res.reason === 'lost' || !res.blob || !res.blob.size) {
    rt.view.error = 'TXT-S05-ERR-REC';
    rerender();
    focusId('s05-error');
    return;
  }
  if (Cap.fileTooBig('video', res.blob.size, rt.ctx.params)) { reject(step, 'TXT-S05-ERR-BIG-VIDEO', 'too_big'); return; }
  if (Cap.pageVideoTooLong(res.seconds, limit, res.reason)) { reject(step, 'TXT-S05-ERR-LONG', 'too_long'); return; }
  const mediaId = rt.ctx.media.put(res.blob, { kind: 'video' });
  commitMedia(step, { kind: 'video', mediaId: mediaId, source: 'page', seconds: res.seconds });
  // «Остановить» пропала — фокус на «Дальше» или на первой строке совета о видео (LC-02).
  focusAfterVideo();
}

// ---------------------------------------------------------------- отрисовка

function lastShown(answers) {
  const shown = Cap.shownSteps(PROTOCOL, answers);
  return shown[shown.length - 1];
}

function hasAnyAnswer(answers) {
  return Object.keys(answers || {}).some(function (k) { return !!answers[k]; });
}

// Вход на экран: возврат к черновику — первый незаконченный шаг (FR-PRT-022); со строки «Переснять шаг» отчёта (jump) или
// после ссылки на политику (keep) — тот шаг, с которого ушли.
function enter(ctx, lot) {
  const answers = lot.report.answers || {};
  const cap = ctx.state.ui.capture || {};
  rt.entered = true;
  rt.lotId = lot.id;
  rt.view = freshView();
  rt.focusWhenReady = false;
  liveClear();
  let stepId;
  if (cap.lotId === lot.id && (cap.jump || cap.keep) && stepById(cap.stepId)) {
    stepId = cap.stepId;
  } else {
    const first = Cap.firstUnfinished(PROTOCOL, answers);
    stepId = (first || lastShown(answers)).id;
    // «…Остальные ответы и файлы сохранены» — только если это правда: пока у черновика есть шаги, чьи снимки пропали после
    // перезагрузки, строки нет, у каждого такого шага — TXT-S05-ERR-FILE (решение оркестратора О-49; замечание SB-03).
    // «…это первый незаконченный шаг» — только если такой шаг есть (замечание SB-02): у черновика, где все обязательные шаги
    // сделаны, возврат из кабинета открывает отчёт SCR-S06 (О-52; SCR-S01-E22), а сюда попадают кнопкой «назад» с отчёта —
    // тогда открыт последний шаг без этой строки.
    if (first && hasAnyAnswer(answers) && !Cap.hasLostMedia(answers)) rt.view.notice = 'return';
  }
  ctx.store.update(function (st) { st.ui.capture = { lotId: lot.id, stepId: stepId }; }, { quiet: true });
  return stepId;
}

function render(ctx) {
  rt.ctx = ctx;
  const h = ctx.h;
  const t = ctx.t;
  const C = ctx.C;
  const lot = findLot(ctx.state.world, ctx.args[0]);
  if (!lot || lot.state !== 'draft') {
    // Черновик удалили по сроку хранения или опубликовали, пока экран был открыт: проверка входа отправит на свой экран.
    Promise.resolve().then(function () { ctx.go(ctx.routeOf('SCR-S01'), { replace: true }); });
    return [];
  }
  if (!rt.entered || rt.lotId !== lot.id) enter(ctx, lot);
  const answers = lot.report.answers || {};
  let step = stepById((ctx.store.get().ui.capture || {}).stepId);
  if (!step || !Cap.stepPosition(PROTOCOL, answers, step.id)) {
    // Шаг скрылся (сменился ответ о состоянии) — ближайший показываемый.
    step = Cap.firstUnfinished(PROTOCOL, answers) || Cap.shownSteps(PROTOCOL, answers)[0];
    ctx.store.update(function (st) { st.ui.capture = { lotId: lot.id, stepId: step.id }; }, { quiet: true });
  }
  const answer = answers[step.id];
  const pos = Cap.stepPosition(PROTOCOL, answers, step.id);
  const next = Cap.nextShown(PROTOCOL, answers, step.id);
  const prev = Cap.prevShown(PROTOCOL, answers, step.id);
  const recording = !!rt.session;
  const firstRequired = PROTOCOL.steps.filter(function (s) { return s.required; })[0];
  // Журнал встречи (8.5; D-225): открыт первый обязательный шаг — один раз на черновик. Запись журнала экран не перерисовывает.
  if (firstRequired && step.id === firstRequired.id) journalOnce('first_step');
  if (!rt.live) rt.live = h('p', { id: 's05-live', class: 'sr-only', 'aria-live': 'polite' });
  function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
  // Во время записи кнопки недоступны и связаны со строкой «Пока идёт запись…» (TXT-S05-E20-REC-HINT; screens.yaml, SCR-S05 a11y;
  // замечание LC-13): программа чтения экрана говорит не только «недоступно», но и почему.
  function btn(id, textId, kind, onClick, extra) {
    const o = Object.assign({ id: id, text: t(textId), textId: textId, kind: kind, onClick: onClick, disabled: recording }, extra || {});
    if (recording) o.describedBy = [o.describedBy, 's05-rec-hint'].filter(Boolean).join(' ');
    return C.button(o);
  }
  function nextButton(kind) {
    return next ? btn('s05-next', 'TXT-S05-E25-NEXT', kind || 'primary', goNext) : btn('s05-finish', 'TXT-S05-E26', kind || 'primary', finish);
  }

  const out = [];
  // «Шаг N из M» читается вместе с заголовком шага, на который при переходе встаёт фокус (screens.yaml, SCR-S05 a11y; LC-06).
  out.push(P('TXT-S05-E02', [pos.n, pos.m], { class: 'step-count', id: 's05-count' }));
  out.push(h('h1', { id: 's05-title', tabindex: '-1', 'data-step-title': step.id, 'aria-describedby': 's05-count', text: step.title }));
  out.push(h('p', { id: 's05-instr', text: step.instruction }));
  if (rt.view.notice === 'return') out.push(h('div', { class: 'box', role: 'status', id: 's05-notice', tabindex: '-1' }, P('TXT-S05-OTH-RETURN', [step.title])));
  // NFR-REL-003, раздел 6: снимка этого шага в памяти вкладки больше нет (вкладку перезагрузили) — снять заново.
  if (answer && answer.lost) out.push(C.errorBlock([P('TXT-S05-ERR-FILE')]));

  if (step.kind === 'single_choice') {
    out.push(C.choiceGroup({
      key: 'choice-' + step.id, labelledBy: 's05-title',
      options: step.options.map(function (o) { return { value: o.id, text: o.label }; }),
      value: answer && answer.option ? answer.option : null,
      onChange: function (v) {
        // Число показываемых шагов изменилось (шаги о поломке появились или скрылись, FR-PRT-004, FR-PRT-006) — объявляется один раз
        // (TXT-S05-A11Y-STEPS; screens.yaml, SCR-S05 a11y; замечание LC-06).
        const before = Cap.shownSteps(PROTOCOL, (findLot(ctx.store.get().world, lot.id).report || {}).answers || {}).length;
        Actions.saveAnswer(ctx.store, { lotId: lot.id, stepId: step.id, answer: { option: v } });
        const after = Cap.shownSteps(PROTOCOL, (findLot(ctx.store.get().world, lot.id).report || {}).answers || {}).length;
        if (after !== before) live(t('TXT-S05-A11Y-STEPS', [after]));
      }
    }));
    if (answer && answer.option) out.push(nextButton());
  } else if (step.kind === 'text') {
    out.push(C.field({
      key: 'text-' + step.id, labelledBy: 's05-title s05-instr', multiline: true, value: answer && answer.text ? answer.text : '',
      onInput: function (v) { Actions.saveAnswer(ctx.store, { lotId: lot.id, stepId: step.id, answer: v.trim() ? { text: v } : null, quiet: true }); }
    }));
    out.push(h('div', { class: 'btn-group' }, [
      nextButton(),
      !step.required && next ? btn('s05-pass', 'TXT-PRT-SKIPPED-TEXT', 'secondary', function () {
        Actions.saveAnswer(ctx.store, { lotId: lot.id, stepId: step.id, answer: null, quiet: true });
        goNext();
      }) : null
    ]));
  } else {
    out.push(mediaBody(ctx, lot, step, answer, next, recording, P, btn, nextButton));
  }

  out.push(h('div', { class: 'btn-group block-gap' }, [
    // E24 «Продолжить позже» (О-52; FR-PRT-022): черновик уже сохранён (ответы пишутся сразу) — кабинет продавца, где вверху
    // одна строка «Черновик сохранён…» (SCR-S01-E06; сообщение экрана кабинета). Уход с экрана выключает камеру (leave).
    btn('s05-later', 'TXT-S05-E24', 'secondary', function () {
      ctx.go(ctx.routeOf('SCR-S01'), { message: { saved: true } });
    }),
    prev ? btn('s05-prev', 'TXT-S05-E25-PREV', 'secondary', function () { goStep(prev.id); }) : null
  ]));
  const policy = ctx.routeOf('SCR-V04');
  out.push(h('div', { class: 'block-gap' }, C.linkRow({ text: t('TXT-COM-POLICY'), textId: 'TXT-COM-POLICY', href: policy, onClick: function (e) {
    e.preventDefault();
    ctx.store.update(function (st) { st.ui.capture = Object.assign({}, st.ui.capture, { keep: true }); }, { quiet: true });
    ctx.go(policy);
  } })));
  out.push(rt.live);
  Promise.resolve().then(syncCamera);
  // Строка учебного режима — первым блоком под шапкой (CMP-19, DP-15), над «Шаг N из M».
  return [ctx.params.trainingMode ? C.trainingLine(['TXT-COM-TRAIN-1']) : null, h('div', { id: 's05', 'data-step': step.id }, out)];
}

function mediaBody(ctx, lot, step, answer, next, recording, P, btn, nextButton) {
  const h = ctx.h;
  const t = ctx.t;
  const C = ctx.C;
  const parts = [];
  const isVideo = step.kind === 'video';
  // Строка «в кадре не должно быть людей и документов» — только без строки учебного режима (DP-15; screens.yaml, E04).
  if (!ctx.params.trainingMode) parts.push(h('div', { class: 'box' }, P('TXT-S05-E04')));
  if (mode(step, answer) === 'result') {
    parts.push(resultBody(ctx, lot, step, answer, next, P, btn, nextButton));
    return h('div', { class: 'cam-area' }, parts);
  }
  if (rt.view.error) {
    const params = rt.view.error === 'TXT-S05-ERR-LONG' ? [stepLimitSec(step, Camera.testing.limitSec)] : [];
    const box = C.errorBlock([P(rt.view.error, params)]);
    box.id = 's05-error';
    parts.push(box);
  }
  const canRecord = Camera.canRecord();
  if (rt.cam === 'denied') {
    // FR-PRT-021: на месте окна — как разрешить доступ в настройках, повторить запрос; галерея — ниже, доступна.
    parts.push(C.errorBlock([
      h('h2', { 'data-text-id': 'TXT-S05-ERR-CAM-H', text: t('TXT-S05-ERR-CAM-H') }),
      P('TXT-S05-ERR-CAM-1'), P('TXT-S05-ERR-CAM-IOS'), P('TXT-S05-ERR-CAM-AND'),
      btn('s05-cam-retry', 'TXT-S05-ERR-CAM-RETRY', 'secondary', function () {
        rt.cam = 'off';
        rerender();
      })
    ]));
  } else if (isVideo && (!canRecord || rt.cam === 'error') && rt.view.error !== 'TXT-S05-ERR-REC') {
    // FR-PRT-020: запись на странице не поддерживается или камера не включилась — снять обычной камерой или из галереи.
    parts.push(C.errorBlock([P('TXT-S05-ERR-REC')]));
  } else if (!isVideo && rt.cam === 'error') {
    // Шаг с фото, камера на странице не включилась не из-за запрета (нет камеры, занята, браузер не умеет): что снять на
    // странице не получилось; под строкой — обычная камера телефона и галерея (TXT-S05-ERR-CAM-PHOTO; FR-PRT-017, FR-PRT-020).
    parts.push(C.errorBlock([P('TXT-S05-ERR-CAM-PHOTO')]));
  } else if (rt.cam !== 'error') {
    if (!rt.preview) rt.preview = Camera.previewElement();
    // Готова — картинка пошла у камеры, запрошенной так, как нужно этому шагу (раздел 6, «Камера под ступень»); иначе камера сейчас
    // запрашивается заново — «Камера включается…», кнопка недоступна.
    const ready = rt.cam === 'ready' && rt.streamKey === wantedKey(step);
    parts.push(h('div', { class: 'cam-window', id: 's05-window', role: 'img', 'aria-labelledby': 's05-title' }, [
      rt.preview,
      ready ? null : h('p', { class: 'cam-wait', 'data-text-id': 'TXT-S05-WAIT-CAM', text: t('TXT-S05-WAIT-CAM') })
    ]));
    if (isVideo) {
      const limit = stepLimitSec(step, Camera.testing.limitSec);
      // Предел записи шага — читаемой строкой над «Начать запись», до записи и во время неё, на одном месте (TXT-S05-E06-LIMIT; screens.yaml,
      // SCR-S05-E06; design-system.md, CMP-26; замечание LC-03). Оставшиеся секунды вслух не объявляются (ETH-01).
      parts.push(P('TXT-S05-E06-LIMIT', [limit, secondWord(limit)], { id: 's05-limit' }));
      parts.push(C.button({
        id: 's05-rec', kind: 'primary', text: t(recording ? 'TXT-S05-E20-STOP' : 'TXT-S05-E20-REC'), textId: recording ? 'TXT-S05-E20-STOP' : 'TXT-S05-E20-REC',
        disabled: !ready && !recording,
        onClick: function () { if (rt.session) rt.session.stop(); else startRecording(step); }
      }));
      if (recording) parts.push(C.recordMeter({ id: 's05-counter', seconds: rt.session.seconds(), limit: limit }));
    } else {
      const shootBtn = C.button({ id: 's05-shoot', kind: 'primary', text: t('TXT-S05-E20-PHOTO'), textId: 'TXT-S05-E20-PHOTO', disabled: !ready, onClick: function () { shoot(step); } });
      // Подпись для программы чтения экрана — «Снять фото»; видимое слово «Снять» входит в неё (TXT-S05-E20-PHOTO-A11Y; замечание LC-15).
      shootBtn.setAttribute('aria-label', t('TXT-S05-E20-PHOTO-A11Y'));
      parts.push(shootBtn);
    }
  }
  // Во время записи — почему остальные кнопки недоступны (TXT-S05-E20-REC-HINT), над запасными путями; связана с каждой из них (btn).
  if (recording) parts.push(P('TXT-S05-E20-REC-HINT', null, { id: 's05-rec-hint', class: 'field-hint' }));
  // Запасные пути — видны сразу, обычные кнопки одного вида (DP-09); во время записи недоступны.
  const accept = isVideo ? 'video/*' : 'image/*';
  const sys = Camera.filePicker('s05-file-system', accept, true, function (f) { onFile(step, 'system', f); }, pickCancelled);
  const gal = Camera.filePicker('s05-file-gallery', accept, false, function (f) { onFile(step, 'gallery', f); }, pickCancelled);
  parts.push(h('div', { class: 'btn-group fallbacks' }, [
    btn('s05-system', 'TXT-S05-E21', 'secondary', function () { pickFile(sys); }, { describedBy: 's05-system-hint' }),
    h('p', { class: 'field-hint', id: 's05-system-hint', 'data-text-id': 'TXT-S05-E21-HINT', text: t('TXT-S05-E21-HINT') }),
    btn('s05-gallery', 'TXT-S05-E22', 'secondary', function () { pickFile(gal); }, { describedBy: 's05-gallery-hint' }),
    h('p', { class: 'field-hint', id: 's05-gallery-hint', 'data-text-id': 'TXT-S05-E22-HINT', text: t('TXT-S05-E22-HINT') }),
    sys, gal
  ]));
  // О-50 (замечание SB-09): после «Переснять» и «Добавить ещё кадр» у шага, где снимок уже есть, — «Дальше» с прежним снимком
  // (обычная: главная на виду одна — «Снять» или «Начать запись», design-system.md, CMP-03); пропуска нет — шаг уже снят.
  // «Пропустить с причиной» и «Пропустить» — только у шага без снимков.
  if (hasShot(answer)) parts.push(nextButton('secondary'));
  else if (Cap.canSkipWithReason(step)) parts.push(skipBlock(ctx, lot, step, P, btn));
  else if (!step.required && next) {
    parts.push(btn('s05-pass', 'TXT-S05-E23-SKIP', 'secondary', function () { goNext(); }));
  }
  return h('div', { class: 'cam-area' }, parts);
}

// E23 (FR-PRT-008): пропуск с причиной — поле причины; причина пустая или из пробелов — ошибка у поля.
function skipBlock(ctx, lot, step, P, btn) {
  const h = ctx.h;
  const t = ctx.t;
  const C = ctx.C;
  if (!rt.view.skipOpen) {
    return btn('s05-skip-open', 'TXT-S05-E23', 'secondary', function () {
      rt.view.skipOpen = true;
      rerender();
      focusId(C.fieldId('skip-' + step.id));
    });
  }
  const f = ctx.bindField('skip-' + step.id);
  return h('div', { class: 'skip-block block-gap' }, [
    C.field({
      key: f.key, label: t('TXT-S05-E23-FIELD'), labelTextId: 'TXT-S05-E23-FIELD', hint: t('TXT-S05-E23-HINT'), hintTextId: 'TXT-S05-E23-HINT',
      // Пустая причина: ошибка снимается, как только человек начал писать (CMP-09; замечание LC-10), и перерисовка её не вернёт.
      value: f.value, multiline: true, onInput: function (v) { f.onInput(v); rt.view.skipError = false; },
      error: rt.view.skipError ? t('TXT-S05-E23-ERR') : null, errorTextId: 'TXT-S05-E23-ERR'
    }),
    btn('s05-skip', 'TXT-S05-E23-SKIP', 'secondary', function () {
      const input = document.getElementById(C.fieldId(f.key));
      const reason = input ? input.value : '';
      if (!Cap.skipReasonOk(reason)) {
        rt.view.skipError = true;
        rerender();
        focusId(C.fieldId(f.key));
        return;
      }
      f.clear();
      journal({ type: 'skipped', stepId: step.id, reason: reason });
      Actions.saveAnswer(ctx.store, { lotId: lot.id, stepId: step.id, answer: { skipped: true, reasonText: reason }, quiet: true });
      const nx = Cap.nextShown(PROTOCOL, findLot(ctx.store.get().world, lot.id).report.answers, step.id);
      if (nx) goStep(nx.id); else rerender();
    })
  ]);
}

// После снимка или записи: снятое на месте окна, «Дальше» и «Переснять», при multiple — «Добавить ещё кадр» (CMP-25).
// Видео короче 3 секунд или без звука — совет «Оставить» или «Переснять» равного веса (CMP-27).
function resultBody(ctx, lot, step, answer, next, P, btn, nextButton) {
  const h = ctx.h;
  const C = ctx.C;
  const shots = answer.media.map(function (m) {
    const it = ctx.media.get(m.mediaId);
    const url = it ? it.url : null;
    if (m.kind === 'video') {
      const v = h('video', { class: 'shot', src: url, controls: true, playsinline: true, preload: 'metadata', 'aria-labelledby': 's05-title' });
      v.playsInline = true;
      Camera.watchAudio(v, function (verdict) {
        if (Cap.needsSoundWarning(step, verdict) && !rt.noSound[m.mediaId]) {
          rt.noSound[m.mediaId] = true;
          if (rt.entered && (ctx.store.get().ui.capture || {}).stepId === step.id) {
            // Совет появился на месте «Дальше»: если фокус стоял на ней и пропал — на первую строку совета (LC-02).
            const had = document.activeElement && (document.activeElement.id === 's05-next' || document.activeElement.id === 's05-finish');
            rerender();
            if (had && (!document.activeElement || document.activeElement === document.body)) focusAfterVideo();
          }
        }
      });
      return v;
    }
    return h('img', { class: 'shot', src: url, alt: step.title });
  });
  const parts = [h('div', { id: 's05-shots' }, shots)];
  const lastVideo = step.kind === 'video' ? answer.media[answer.media.length - 1] : null;
  const advise = [];
  if (lastVideo && !rt.kept[lastVideo.mediaId]) {
    if (Cap.videoTooShort(lastVideo.seconds)) advise.push('TXT-S05-ERR-SHORT');
    if (rt.noSound[lastVideo.mediaId]) advise.push('TXT-S05-ERR-NOSOUND');
  }
  // «Переснять» и «Добавить ещё кадр» — фокус на новой главной кнопке «Снять» или «Начать запись» (LC-02).
  function retake() {
    rt.view.retake = true;
    rerender();
    focusPrimary();
  }
  if (advise.length) {
    parts.push(C.videoAdvice(advise, [
      { id: 's05-keep', text: ctx.t('TXT-S05-ERR-KEEP'), textId: 'TXT-S05-ERR-KEEP', onClick: function () { rt.kept[lastVideo.mediaId] = true; rerender(); focusId(next ? 's05-next' : 's05-finish'); } },
      { id: 's05-advice-retake', text: ctx.t('TXT-S05-E25-RETAKE'), textId: 'TXT-S05-E25-RETAKE', onClick: retake }
    ], 's05-advice'));
    return h('div', null, parts);
  }
  parts.push(h('div', { class: 'btn-group' }, [
    nextButton(),
    btn('s05-retake', 'TXT-S05-E25-RETAKE', 'secondary', retake),
    step.kind === 'photo' && step.multiple ? btn('s05-more', 'TXT-S05-E25-MORE', 'secondary', function () { rt.view.more = true; rerender(); focusPrimary(); }) : null
  ]));
  return h('div', null, parts);
}

function unfinishedBlock(ctx) {
  const c = current();
  return ctx.C.unfinishedList({
    id: 's05-unfinished', href: ctx.routeOf('SCR-S05', rt.lotId),
    steps: Cap.unfinishedRequired(PROTOCOL, c.answers).map(function (s) { return { id: s.id, title: s.title }; }),
    onPick: function (id) { goStep(id); }
  });
}

export default {
  id: 'SCR-S05',
  guard: function (ctx) { return draftGuard(ctx, false); },
  render: function (ctx) {
    const nodes = render(ctx);
    // Список невыполненных шагов (CMP-28) — над «Завершить» на последнем шаге (вид text у универсального протокола).
    const root = nodes.length ? nodes[nodes.length - 1] : null;
    const finishBtn = root && root.querySelector ? root.querySelector('#s05-finish') : null;
    if (finishBtn && rt.view.unfinished) finishBtn.parentNode.insertBefore(unfinishedBlock(ctx), finishBtn);
    return nodes;
  },
  // Уход с экрана: камера выключается, идущая запись бросается (её файл не собирается), вид шага сбрасывается.
  leave: function () {
    abandonRecording();
    if (rt.cancelMeasure) { rt.cancelMeasure(); rt.cancelMeasure = null; }
    if (rt.entered) noteStepLeft();
    stopCamera();
    rt.entered = false;
    rt.picking = false;
    rt.focusWhenReady = false;
    liveClear();
    rt.view = freshView();
  }
};
