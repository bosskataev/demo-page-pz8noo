// Камера и запись видео на странице (prototype.md, раздел 6). Код — копия пробной страницы съёмки
// prototype/capture-check/app.js (сама пробная страница не меняется), без её отчёта и журнала:
//   - запрос камеры: задняя камера, желаемое разрешение 1920 × 1080, со звуком; без звука, если микрофон недоступен
//     (кроме отказа в доступе) — requestCamera;
//   - фото — кадр окна камеры на холсте, JPEG — takePhoto;
//   - запись порциями по 1000 мс, файл собирается из порций в порядке получения после события stop; если запись уже
//     inactive — ожидание stop не дольше 2 с; нет события start за 1,5 с — отсчёт от нажатия; остановка на пределе шага
//     по часам страницы; пустые порции в файл не идут (Safari 18) — startRecording (capture-check.md, раздел 9, пункт 21);
//   - просьба не гасить экран на время записи, снова после возврата на страницу, отпустить в конце — wake;
//   - уход страницы с экрана во время записи — onHidden (журнал встречи, раздел 8.5); запись не останавливается;
//   - выбор файла: capture="environment" — обычная камера телефона, без него — галерея — filePicker;
//   - длительность файла из галереи и с обычной камеры — по свойствам файла, при бесконечности — перемоткой в конец
//     (И12) — measureVideo; у записи на странице длительность — по часам страницы (Safari сообщает у такого файла
//     бессмыслицу, около 83 суток).
//   - видеодорожка: ended не от страницы — камера погасла, mute и unmute — кадр перестал и снова стал приходить (watchTrack;
//     пробная страница: watchTracks, watchEnd); живой ли кадр для «Снять» — frameUsable; камера погасла во время записи —
//     session.lost() (cameraLost пробной страницы); выбор файла отменён — onCancel у filePicker (признак пробной страницы);
//   - отличие от пробной страницы: у остановки на пределе часы записи кончаются в момент остановки, а не в момент события
//     stop (замечание SB-10).
//   - лестница способов записи (решение оркестратора О-104; prototype.md, раздел 6): камера на шаге с видео — с кадром и частотой ступени
//     (requestCamera(video)), запись — с настройками ступени (options); сведения для итога ступени — onOutcome; порядок ступеней по строке
//     браузера — recorderSupport. Какая ступень и что записать в память лестницы, решает экран съёмки по правилам capture/logic.js.
// testing — только для проверок прототипа (tests.html): подмена ответа браузера на запрос камеры, записи, измерения
// длительности и предела шага, чтобы не ждать 60 секунд. На встрече всё это — null.

import * as L from './logic.js';

// userAgent — подмена строки браузера (порядок лестницы способов записи, раздел 6) только для проверок.
export const testing = { getUserMedia: null, MediaRecorder: null, measureVideo: null, limitSec: null, userAgent: null };

// Прежний запрос камеры (до 2026-12-01 — на всех шагах; с лестницей способов записи — на шагах с фото и у ступеней A1, A6, S1).
const VIDEO_CONSTRAINTS = L.cameraVideo(null);

const open = [];

function track(stream) {
  if (stream && open.indexOf(stream) < 0) open.push(stream);
}

// Сколько потоков камеры сейчас включено страницей (для проверок: уход с экрана съёмки выключает камеру).
export function activeStreams() {
  return open.filter(function (s) { return s.getTracks().some(function (t) { return t.readyState === 'live'; }); }).length;
}

export function hasCamera() {
  return !!testing.getUserMedia || !!(typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');
}

function gum(constraints) {
  if (testing.getUserMedia) return testing.getUserMedia(constraints);
  return navigator.mediaDevices.getUserMedia(constraints);
}

export function recorderCtor() {
  if (testing.MediaRecorder) return testing.MediaRecorder;
  return typeof window !== 'undefined' && typeof window.MediaRecorder === 'function' ? window.MediaRecorder : null;
}

export function canRecord() {
  return !!recorderCtor();
}

// Что браузер умеет для лестницы способов записи (раздел 6; О-104): порядок ступеней и неподдерживаемые ступени по строке браузера и
// isTypeSupported (L.ladderSetup), формат по нынешнему списку И6 для ступеней S (chosen; null — браузер не признал ни одного или не отвечает).
export function recorderSupport() {
  const Ctor = recorderCtor();
  const isSup = Ctor && typeof Ctor.isTypeSupported === 'function' ? function (t) { return Ctor.isTypeSupported(t); } : null;
  const ua = testing.userAgent || (typeof navigator !== 'undefined' && navigator.userAgent ? navigator.userAgent : '');
  return { setup: L.ladderSetup(ua, isSup), chosen: isSup ? L.pickRecorderType(isSup).chosen : null };
}

export function errName(e) {
  if (e && e.name) return String(e.name);
  return String(e);
}

// Запрос камеры со звуком; если звук недоступен — без звука. video — кадр и частота кадров (L.cameraVideo: ступень на шаге с видео); не задан —
// прежний запрос. Ответ: { ok, stream, name, kind }.
export async function requestCamera(video) {
  const v = video || VIDEO_CONSTRAINTS;
  let name = null;
  let stream = null;
  if (!hasCamera()) return { ok: false, stream: null, name: null, kind: L.cameraErrorKind(null, false) };
  try {
    stream = await gum({ video: v, audio: true });
  } catch (e) {
    name = errName(e);
    if (name !== 'NotAllowedError' && name !== 'SecurityError') {
      try {
        stream = await gum({ video: v, audio: false });
        name = null;
      } catch (e2) {
        name = errName(e2);
      }
    }
  }
  if (stream) {
    track(stream);
    return { ok: true, stream: stream, name: null, kind: null };
  }
  return { ok: false, stream: null, name: name, kind: L.cameraErrorKind(name, true) };
}

// Дорожки, которые остановила сама страница (отметка byPage — как на пробной странице: событие ended от своей остановки
// не считается «камера погасла»).
export function stopTracks(stream) {
  if (!stream) return;
  stream.getTracks().forEach(function (t) {
    t.byPage = true;
    try { t.stop(); } catch (e) { /* уже остановлена */ }
  });
  const i = open.indexOf(stream);
  if (i >= 0) open.splice(i, 1);
}

export function streamLive(stream) {
  return !!stream && stream.getVideoTracks().some(function (t) { return t.readyState === 'live'; });
}

// Видеодорожка камеры: ended — камера погасла сама (не страница её выключила); mute и unmute — кадр перестал и снова
// стал приходить (capture-check/app.js, watchTracks и watchEnd; capture-check.md, раздел 9, пункт 15, И22).
// h: { ended(), mute(), unmute() }.
export function watchTrack(stream, h) {
  const vt = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
  if (!vt) return;
  vt.addEventListener('ended', function () { if (!vt.byPage && h.ended) h.ended(); });
  vt.addEventListener('mute', function () { if (!vt.byPage && h.mute) h.mute(); });
  vt.addEventListener('unmute', function () { if (!vt.byPage && h.unmute) h.unmute(); });
}

// Кадр в окне камеры живой: дорожка идёт и не заглушена, у окна есть размер кадра и текущий кадр. Застывший (дорожка
// закончилась или заглушена) и пустой кадр «Снять» не принимает (замечание SB-01).
export function frameUsable(v, stream) {
  if (!v || !stream || !streamLive(stream)) return false;
  const vt = stream.getVideoTracks()[0];
  if (vt && vt.muted) return false;
  return v.videoWidth > 0 && v.videoHeight > 0 && v.readyState >= 2;
}

// Окно камеры: без звука, внутри страницы (playsinline — иначе iPhone открывает видео на весь экран).
export function previewElement() {
  const v = document.createElement('video');
  v.setAttribute('playsinline', '');
  v.setAttribute('webkit-playsinline', '');
  v.setAttribute('muted', '');
  v.setAttribute('autoplay', '');
  v.muted = true;
  v.playsInline = true;
  v.className = 'cam-preview';
  return v;
}

export function attach(v, stream) {
  if (!v || !stream) return;
  if (v.srcObject !== stream) v.srcObject = stream;
  const pr = v.play();
  if (pr && pr.catch) pr.catch(function () { /* показ начнётся сам */ });
}

export function detach(v) {
  if (!v) return;
  try { v.pause(); } catch (e) { /* нет */ }
  try { v.srcObject = null; } catch (e) { /* нет */ }
}

// Фото — кадр окна камеры целиком, JPEG.
export function takePhoto(v) {
  return new Promise(function (resolve) {
    const w = v.videoWidth;
    const hgt = v.videoHeight;
    if (!w || !hgt) { resolve(null); return; }
    let canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = hgt;
    canvas.getContext('2d').drawImage(v, 0, 0, w, hgt);
    canvas.toBlob(function (blob) {
      canvas.width = 0;
      canvas.height = 0;
      canvas = null;
      resolve(blob || null);
    }, 'image/jpeg');
  });
}

// ---------------------------------------------------------------- просьба не гасить экран (О-32; раздел 9, пункт 18)

function hasWakeLock() {
  return typeof navigator !== 'undefined' && !!(navigator.wakeLock && typeof navigator.wakeLock.request === 'function');
}

function releaseSentinel(sentinel) {
  try {
    const r = sentinel.release();
    if (r && r.catch) r.catch(function () { /* уже отпущена */ });
  } catch (e) { /* уже отпущена */ }
}

function wakeRequest(session) {
  if (!hasWakeLock()) return;
  let pr;
  try {
    pr = navigator.wakeLock.request('screen');
  } catch (e) {
    return;
  }
  Promise.resolve(pr).then(function (sentinel) {
    // Ответ пришёл после конца записи — просьба сразу отпускается.
    if (session.finalized || session.abandoned) releaseSentinel(sentinel);
    else session.sentinels.push(sentinel);
  }, function () { /* отклонённая просьба запись не останавливает */ });
}

// ---------------------------------------------------------------- запись видео на странице

// o: { options, limitSec, onTick(seconds), onStart(), onHidden(), onOutcome(info), onFinal({ blob, seconds, reason, error }) }.
// options — настройки new MediaRecorder ступени лестницы (L.recorderOptions; null — без настроек, как раньше). reason: 'button' | 'limit' |
// 'error' | 'lost'. onOutcome — при каждом конце записи, и брошенной уходом с шага тоже, до onFinal: сведения для итога ступени
// (L.attemptOutcome): { error, errorVisible, hidden, camEnded, cameraLost, abandoned, requested, bytes }.
// Ответ — сессия { stop(), lost(), abandon() } или { error, startFailed } — запись не началась (ошибка new MediaRecorder или start).
export function startRecording(stream, o) {
  const Ctor = recorderCtor();
  if (!Ctor) return { error: 'unsupported' };
  const opts = o.options || null;
  let rec;
  try {
    rec = opts ? new Ctor(stream, opts) : new Ctor(stream);
  } catch (e) {
    return { error: errName(e), startFailed: true };
  }
  const type = opts && opts.mimeType ? opts.mimeType : null;
  const session = {
    rec: rec, chunks: [], tCall: performance.now(), tStart: null, fallbackStart: false, requested: null, requestedT: null, error: null,
    finalized: false, abandoned: false, limit: o.limitSec || null, limitTimer: null, counterTimer: null, startCheck: null,
    stopWait: null, sentinels: [], hiddenSeen: false, onVisibility: null, bytes: 0, errorVisible: false, camEnded: false, onTrackEnded: null
  };
  // Камера погасла сама за попытку (дорожка закончилась не по воле страницы) — ошибка и пустой файл ступени не засчитываются (раздел 6).
  const vt = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
  function trackGone() { return !!vt && vt.readyState === 'ended' && !vt.byPage; }
  if (vt) {
    session.onTrackEnded = function () { if (!vt.byPage) session.camEnded = true; };
    vt.addEventListener('ended', session.onTrackEnded);
  }

  function begin(t, fromEvent) {
    if (session.finalized || session.abandoned) return;
    if (session.tStart !== null) {
      if (!(fromEvent && session.fallbackStart)) return;
      clearTimeout(session.limitTimer);
      clearInterval(session.counterTimer);
    }
    session.fallbackStart = !fromEvent;
    session.tStart = t;
    if (session.requested) return;
    if (session.limit) {
      const tick = function () {
        if (L.limitReached(session.tStart, performance.now(), session.limit)) requestStop('limit');
        else session.limitTimer = setTimeout(tick, Math.min(session.tStart + session.limit * 1000 - performance.now(), 1000));
      };
      session.limitTimer = setTimeout(tick, Math.min(session.limit * 1000, 1000));
    }
    session.counterTimer = setInterval(function () {
      if (o.onTick) o.onTick(Math.floor(L.elapsedSeconds(session.tStart, performance.now())));
    }, 250);
    if (o.onStart) o.onStart();
  }

  function finalize(atT) {
    if (session.finalized) return;
    session.finalized = true;
    // Остановка на пределе: часы записи кончаются в момент, когда страница её остановила, — событие stop может прийти
    // позже (тормоза, сон телефона), а запись от этого длиннее предела не становится (замечание SB-10).
    const tStop = session.requested === 'limit' && session.requestedT !== null ? session.requestedT : typeof atT === 'number' ? atT : performance.now();
    clearTimeout(session.limitTimer);
    clearInterval(session.counterTimer);
    clearTimeout(session.startCheck);
    clearTimeout(session.stopWait);
    session.sentinels.forEach(releaseSentinel);
    session.sentinels = [];
    document.removeEventListener('visibilitychange', session.onVisibility);
    if (vt) vt.removeEventListener('ended', session.onTrackEnded);
    if (trackGone()) session.camEnded = true;
    const seconds = session.tStart !== null ? L.elapsedSeconds(session.tStart, tStop) : null;
    const t = rec.mimeType || type || '';
    let blob = null;
    try {
      blob = t ? new Blob(session.chunks, { type: t }) : new Blob(session.chunks);
    } catch (e) {
      blob = new Blob(session.chunks);
    }
    session.chunks = [];
    // Итог ступени лестницы (раздел 6): и у записи, брошенной уходом с шага, — до того как экран покажет итог записи.
    if (o.onOutcome) {
      o.onOutcome({
        error: session.error, errorVisible: session.errorVisible, hidden: session.hiddenSeen, camEnded: session.camEnded,
        cameraLost: session.requested === 'lost', abandoned: session.abandoned, requested: session.requested, bytes: session.bytes
      });
    }
    if (session.abandoned) return;
    const reason = session.requested && !session.error ? session.requested : 'error';
    o.onFinal({ blob: blob, seconds: seconds, reason: reason, error: session.error });
  }

  // Порядок один для всех путей остановки (раздел 9, пункт 21): запись идёт — остановить и собрать файл после stop;
  // уже inactive — ждать stop не дольше 2 с, затем собрать из того, что пришло.
  function endOrAwaitStop() {
    if (session.finalized) return;
    let state;
    try { state = rec.state; } catch (e) { state = undefined; }
    if (L.endAction(state) === 'stop') {
      try { rec.stop(); } catch (e) { finalize(); }
      return;
    }
    if (session.stopWait) return;
    const waitT = performance.now();
    session.stopWait = setTimeout(function () { if (!session.finalized) finalize(waitT); }, L.STOP_EVENT_WAIT_SECONDS * 1000);
  }

  function requestStop(reason) {
    if (session.requested || session.finalized) return;
    session.requested = reason;
    session.requestedT = performance.now();
    endOrAwaitStop();
  }

  rec.ondataavailable = function (e) {
    if (session.finalized) return;
    const d = e && e.data;
    if (d && d.size) { session.chunks.push(d); session.bytes += d.size; }
  };
  rec.onstart = function () { begin(performance.now(), true); };
  rec.onerror = function (ev) {
    if (session.abandoned) return;
    const err = ev && ev.error;
    session.error = err && err.name ? String(err.name) : 'error';
    // Для лестницы (раздел 6): была ли страница на экране и жива ли камера в момент ошибки.
    session.errorVisible = typeof document === 'undefined' || document.visibilityState !== 'hidden';
    if (trackGone()) session.camEnded = true;
    endOrAwaitStop();
  };
  rec.onstop = function () { finalize(); };

  session.onVisibility = function () {
    if (session.finalized || session.abandoned) return;
    if (document.visibilityState === 'hidden') {
      if (!session.hiddenSeen && o.onHidden) o.onHidden();
      session.hiddenSeen = true;
    } else {
      wakeRequest(session);
    }
  };
  document.addEventListener('visibilitychange', session.onVisibility);

  try {
    // Порциями по 1000 мс — обход ошибки Safari с записью video/mp4 одним куском (E-187; D-238).
    rec.start(L.CHUNK_MS);
  } catch (e) {
    document.removeEventListener('visibilitychange', session.onVisibility);
    if (vt) vt.removeEventListener('ended', session.onTrackEnded);
    return { error: errName(e), startFailed: true };
  }
  wakeRequest(session);
  session.startCheck = setTimeout(function () {
    if (session.tStart === null && !session.finalized && rec.state === 'recording') begin(session.tCall, false);
  }, L.START_EVENT_WAIT_SECONDS * 1000);

  return {
    stop: function () { requestStop('button'); },
    // Камера погасла во время записи: запись останавливается, как на пробной странице (cameraLost); итог — reason 'lost'.
    lost: function () { requestStop('lost'); },
    // Уход с шага во время записи: запись останавливается, файл не собирается и не показывается.
    abandon: function () {
      if (session.finalized) return;
      session.abandoned = true;
      clearTimeout(session.limitTimer);
      clearInterval(session.counterTimer);
      clearTimeout(session.startCheck);
      requestStop('button');
    },
    seconds: function () { return session.tStart === null ? 0 : Math.floor(L.elapsedSeconds(session.tStart, performance.now())); },
    limit: session.limit
  };
}

// ---------------------------------------------------------------- выбор файла

// Скрытый выбор файла; capture="environment" — обычная камера телефона, без него — галерея. Элемент стоит в DOM экрана:
// иначе на части iPhone выбор файла не открывается.
// onCancel — человек вернулся без файла (копия признака пробной страницы, capture-check/app.js, picker): событие cancel
// есть только с Safari 16.4 и Chrome 113; запасной признак — страница снова видна или окно получило фокус, а за 1 секунду
// файл не пришёл. Нужен, чтобы снова включить камеру страницы, выключенную перед выбором файла (О-51; замечание SB-01).
export function filePicker(id, accept, capture, onFile, onCancel) {
  const input = document.createElement('input');
  input.type = 'file';
  input.id = id;
  input.accept = accept;
  input.className = 'file-input';
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  if (capture) input.setAttribute('capture', 'environment');
  let watch = null;
  function disarm() {
    if (!watch) return;
    clearTimeout(watch.timer);
    window.removeEventListener('focus', watch.back);
    document.removeEventListener('visibilitychange', watch.back);
    watch = null;
  }
  function cancelled() { if (onCancel) onCancel(); }
  input.addEventListener('change', function () {
    disarm();
    const file = input.files && input.files[0];
    if (file) onFile(file); else cancelled();
  });
  input.addEventListener('cancel', function () { disarm(); cancelled(); });
  input.armReturnCheck = function () {
    disarm();
    const w = { timer: 0, back: null };
    w.back = function () {
      if (watch !== w) return;
      if (!input.isConnected) { disarm(); return; }
      if (document.visibilityState === 'hidden') return;
      clearTimeout(w.timer);
      w.timer = setTimeout(function () {
        if (watch !== w) return;
        disarm();
        if (input.isConnected) cancelled();
      }, 1000);
    };
    window.addEventListener('focus', w.back);
    document.addEventListener('visibilitychange', w.back);
    watch = w;
  };
  return input;
}

export function openPicker(input) {
  try { input.value = ''; } catch (e) { /* нет */ }
  if (input.armReturnCheck) input.armReturnCheck();
  input.click();
}

export function kindOk(file, prefix) {
  return !file.type || file.type.indexOf(prefix) === 0;
}

// Длительность видео по свойствам файла (И12): сразу по loadedmetadata; бесконечность или не число — перемотка в конец и
// ожидание durationchange не дольше 10 с. done({ seconds }) — seconds: число или null (длительность узнать не удалось).
// Ответ — функция отмены.
export function measureVideo(url, done) {
  if (testing.measureVideo) return testing.measureVideo(url, done);
  const v = document.createElement('video');
  v.muted = true;
  v.preload = 'metadata';
  v.setAttribute('playsinline', '');
  let finished = false;
  let timer = null;
  function finish(sec) {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    try { v.removeAttribute('src'); v.load(); } catch (e) { /* нет */ }
    done({ seconds: typeof sec === 'number' && isFinite(sec) ? sec : null });
  }
  timer = setTimeout(function () { finish(null); }, L.DURATION_WAIT_MS);
  v.addEventListener('loadedmetadata', function () {
    const d = v.duration;
    if (typeof d === 'number' && isFinite(d)) { finish(d); return; }
    v.addEventListener('durationchange', function () {
      if (typeof v.duration === 'number' && isFinite(v.duration)) finish(v.duration);
    });
    try { v.currentTime = 1e101; } catch (e) { finish(null); }
  }, { once: true });
  v.addEventListener('error', function () { finish(null); });
  v.src = url;
  return function () { finished = true; clearTimeout(timer); };
}

// Звуковая дорожка видео по признакам браузера (И14): onVerdict('yes' | 'no' | null) — когда итог меняется.
export function watchAudio(player, onVerdict) {
  const seen = { yes: false, no: false };
  let last = null;
  function add(sig) {
    const s = L.audioSignal(sig);
    if (s === 'yes') seen.yes = true;
    if (s === 'no') seen.no = true;
    const v = L.audioVerdict([seen.yes ? 'yes' : null, seen.no ? 'no' : null]);
    if (v !== last) { last = v; onVerdict(v); }
  }
  function tracks() {
    if (player.audioTracks && typeof player.audioTracks.length === 'number') add({ kind: 'tracks', n: player.audioTracks.length });
  }
  function played() {
    let s = 0;
    try { for (let i = 0; i < player.played.length; i++) s += player.played.end(i) - player.played.start(i); } catch (e) { /* нет */ }
    return s;
  }
  player.addEventListener('loadedmetadata', function () {
    tracks();
    if (typeof player.mozHasAudio === 'boolean') add({ kind: 'moz', value: player.mozHasAudio });
  }, { once: true });
  player.addEventListener('playing', tracks, { once: true });
  if (typeof player.webkitAudioDecodedByteCount === 'number') {
    const check = function () {
      if (seen.yes) return;
      add({ kind: 'webkit', audio: player.webkitAudioDecodedByteCount, video: player.webkitVideoDecodedByteCount, played: played() });
    };
    player.addEventListener('timeupdate', check);
    player.addEventListener('pause', check);
    player.addEventListener('ended', check);
  }
}
