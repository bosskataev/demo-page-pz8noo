// Состояние прототипа и хранение (prototype.md, раздел 11, пункт 6; раздел 8.1).
// Учебный мир, введённое участником, сдвиг времени и журнал встречи — в памяти вкладки и в хранилище
// этой вкладки, чтобы пережить перезагрузку. Снимки и видео — только в памяти вкладки: в хранилище
// попадают лишь их номера, сами файлы — никогда (раздел 6). Закрытие вкладки и «Начать встречу заново»
// стирают всё. Постоянного хранилища браузера прототип не использует.

import { buildWorld } from './data/world.js';
import { PARAMS } from './data/params.js';
import { createClock, roundUpToMinute } from './time.js';
import { dropLostMedia } from './rules/capture.js';
import { PROTOCOL } from './data/protocol.js';
import { normalizeLadder, ladderOnOpen } from './capture/logic.js';

export const STORAGE_KEY = 'techprice-prototype';
// Номер версии устройства состояния (раздел 11, пункт 6). Поднимается при каждом изменении того, как устроено состояние: новое или
// убранное поле, другой смысл поля, новое состояние лота или сделки, другая форма записи. Правило — app/README.md, раздел 4.
// 3 — шаг Г5: у напоминания о сроке вывоза (pickup_reminder) поле method — способ получения снимком (замечание LA-03).
// 4 — шаг Г6: поле ladder — память лестницы способов записи видео (решение оркестратора О-104; prototype.md, раздел 6; capture/logic.js).
export const STATE_VERSION = 4;
const JOURNAL_LIMIT = 500;

// Начальное состояние встречи: экран SCR-V01 без входа, мир — начальный (раздел 4.5), сдвиг 0,
// исход платежей «сразу прошло», пометки вида к пилоту выключены (разделы 8.3, 8.6).
export function createInitialState(meetingStart) {
  return {
    v: STATE_VERSION,
    meetingStart: meetingStart,
    clock: { offsetMs: 0 },
    session: { phone: null, userId: null },
    codes: {},
    // fields — набранное в полях экранов: { адрес экрана: { ключ поля: значение } } (раздел 11, пункт 13);
    // message — сообщение экрана после действия { route, data } (ctx.message), стирается при переходе на другой экран;
    // newLot — новый лот до черновика (SCR-S02…S04; README, «Черновик лота»). Сам черновик — лот учебного мира в
    // состоянии 'draft' (rules/lots.js), а не отдельное поле состояния.
    ui: { route: '#/scr-v01', context: null, fields: {}, message: null, newLot: null },
    world: buildWorld(meetingStart, PARAMS),
    // Раздел 8.6: переключатели «пустая лента» (TXT-VED-68) и «ошибка проверки адреса» (TXT-VED-69) выключены;
    // refusal — последний отказ правил действию ведущего (TXT-VED-72).
    lead: { payMode: 'auto', pilotMarks: false, addressCheckError: false, emptyFeed: false, lastEvents: [], refusal: null },
    journal: [],
    // Память лестницы способов записи видео (решение оркестратора О-104; prototype.md, раздел 6 и раздел 11, пункты 6 и 16.9): порядок, последний
    // итог каждой ступени и одна открытая попытка — { order, results, open } (capture/logic.js). Данных участника в ней нет. null — пусто: первая
    // запись встречи идёт первой поддерживаемой ступенью. Стирается вместе со всем состоянием («Начать встречу заново», закрытие вкладки).
    ladder: null
  };
}

export function serialize(state) {
  return JSON.stringify(state);
}

export function deserialize(text) {
  try {
    const s = JSON.parse(text);
    if (!s || s.v !== STATE_VERSION || !s.world || !s.ui || !s.clock) return null;
    // Испорченная память лестницы не принимается — она начнётся заново; остальное состояние остаётся.
    s.ladder = normalizeLadder(s.ladder);
    return s;
  } catch (e) {
    return null;
  }
}

// Снимки и видео в памяти вкладки. urlApi — URL браузера (createObjectURL, revokeObjectURL).
export function createMediaStore(urlApi) {
  const items = new Map();
  const nonce = Math.random().toString(36).slice(2, 8);
  let n = 0;
  return {
    put: function (blob, meta) {
      n += 1;
      const id = 'm-' + nonce + '-' + n;
      items.set(id, { blob: blob, url: urlApi.createObjectURL(blob), meta: meta || {} });
      return id;
    },
    get: function (id) { return items.get(id) || null; },
    has: function (id) { return items.has(id); },
    remove: function (id) {
      const it = items.get(id);
      if (it) { urlApi.revokeObjectURL(it.url); items.delete(id); }
    },
    clear: function () {
      items.forEach(function (it) { urlApi.revokeObjectURL(it.url); });
      items.clear();
    },
    count: function () { return items.size; }
  };
}

// Хранилище состояния. env: { storage, urlApi, phoneNow }.
export function createStore(env) {
  const storage = env.storage;
  const phoneNow = env.phoneNow;
  const media = createMediaStore(env.urlApi);
  const listeners = [];
  let state = null;

  function save() {
    try {
      storage.setItem(STORAGE_KEY, serialize(state));
    } catch (e) {
      // Хранилище вкладки недоступно или полно — прототип работает дальше в памяти вкладки.
    }
  }

  // opts.quiet — изменение без перерисовки (например, ввод в поле или адрес экрана).
  // opts.scope — что затронуто: { lotIds, dealIds, userIds, lead }. По нему оболочка решает, перерисовывать ли
  // экран участника (раздел 11, пункт 13). Без scope — своё действие экрана: экран перерисовывается.
  function emit(opts) {
    listeners.slice().forEach(function (fn) { fn(state, opts || {}); });
  }

  function journal(entry) {
    state.journal.push(Object.assign({ phoneAt: phoneNow() }, entry));
    if (state.journal.length > JOURNAL_LIMIT) state.journal.splice(0, state.journal.length - JOURNAL_LIMIT);
  }

  // Начало встречи — момент открытия или сброса, вверх до целой минуты (раздел 5; решение оркестратора по PR-04):
  // окончания учебных лотов приходятся на целую минуту.
  function meetingStartNow() {
    return roundUpToMinute(phoneNow());
  }

  // Раздел 11, пункт 6 (и 16.8): состояние другой версии устройства (или испорченное) не принимается — встреча начинается заново, как после
  // «Начать встречу заново»: удаляется только свой ключ, начальное состояние, discarded — оболочка открывает первую страницу SCR-V01.
  let stored = null;
  try { stored = storage.getItem(STORAGE_KEY); } catch (e) { stored = null; }
  const restored = stored ? deserialize(stored) : null;
  const discarded = !!stored && !restored;
  if (discarded) {
    try { storage.removeItem(STORAGE_KEY); } catch (e) { /* хранилище недоступно */ }
  }
  if (restored) {
    state = restored;
    journal({ type: 'reload' });       // раздел 8.5: перезагрузки вкладки
    // Раздел 6 (NFR-REL-003): снимков черновика в памяти новой вкладки нет — такие шаги невыполненные, с просьбой снять
    // заново; ответы остальных шагов сохраняются. Журнал — шаги без снимков (TXT-VED-74).
    const lostMedia = dropLostMedia(state.world, function (id) { return media.has(id); }, PROTOCOL);
    state.world = lostMedia.world;
    lostMedia.lost.forEach(function (x) { journal({ type: 'media_missing', lotId: x.lotId, stepIds: x.stepIds }); });
    // Раздел 6 (О-104): открытая попытка записи в памяти лестницы — страница закрылась, пока шла запись. «Скрывалась: нет» — ступень «не сработал»,
    // «да» — итог не меняется; попытка снимается и сразу записывается в хранилище вкладки (save ниже). Новых записей журнала нет (раздел 6).
    ladderOnOpen(state.ladder);
    save();
  } else {
    state = createInitialState(meetingStartNow());
  }

  const clock = createClock({
    getOffset: function () { return state.clock.offsetMs; },
    setOffset: function (v) { state.clock.offsetMs = v; save(); },
    phoneNow: phoneNow
  });

  return {
    get: function () { return state; },
    update: function (fn, opts) {
      fn(state);
      save();
      emit(opts);
    },
    // Журнал встречи (раздел 8.5): только на экране ведущего; запись не перерисовывает экран участника.
    journal: function (entry) {
      journal(entry);
      save();
      emit({ quiet: true });
    },
    subscribe: function (fn) {
      listeners.push(fn);
      return function () { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
    },
    // «Начать встречу заново» (раздел 8.1): стирает учебный мир, введённое, снимки, журнал, сдвиг
    // времени и хранилище вкладки.
    reset: function () {
      media.clear();
      try { storage.removeItem(STORAGE_KEY); } catch (e) { /* хранилище недоступно */ }
      state = createInitialState(meetingStartNow());
      emit({ quiet: true });
    },
    // Снимки, номера которых есть в состоянии, а файлов в памяти вкладки уже нет (после перезагрузки).
    missingMedia: function (ids) {
      return ids.filter(function (id) { return !media.has(id); });
    },
    media: media,
    clock: clock,
    // В хранилище было состояние, которое не принято (другая версия устройства или испорчено), — встреча начата заново.
    discarded: discarded
  };
}
