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
