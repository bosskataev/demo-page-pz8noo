// Страница прототипа (prototype.md, раздел 12): связывает оболочку (shell.js) с адресом, историей и таймерами
// браузера. Сеть закрыта: страница ничего не загружает и не отправляет (раздел 11, пункт 2).

import { createStore, STORAGE_KEY } from './state.js';
import { phoneNow } from './time.js';
import { createShell } from './shell.js';

// Хранилище этой вкладки; если браузер его не даёт — только память вкладки. Работает ли запись, проверяется на своём ключе
// techprice-prototype, а не на отдельном служебном (prototype.md, раздел 11, пункт 16.9; замечание LD-05): прежнее состояние
// записывается обратно как было, пустой ключ после пробы снова пуст.
function tabStorage() {
  try {
    const s = window.sessionStorage;
    const kept = s.getItem(STORAGE_KEY);
    if (kept === null) {
      s.setItem(STORAGE_KEY, '');
      s.removeItem(STORAGE_KEY);
    } else {
      s.setItem(STORAGE_KEY, kept);
    }
    return s;
  } catch (e) {
    const m = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      setItem: function (k, v) { m[k] = String(v); },
      removeItem: function (k) { delete m[k]; }
    };
  }
}

const store = createStore({ storage: tabStorage(), urlApi: URL, phoneNow: phoneNow });

const nav = {
  hash: function () { return location.hash; },
  go: function (route, opts) { if (opts && opts.replace) location.replace(route); else location.hash = route; },
  // Запись истории с тем же адресом для открытого окна: «назад» закрывает окно (раздел 11, пункт 15).
  push: function () { history.pushState({ dialog: true }, ''); },
  back: function () { history.back(); },
  onRoute: function (fn) { window.addEventListener('hashchange', fn); },
  onPop: function (fn) { window.addEventListener('popstate', fn); }
};

const shell = createShell({
  store: store,
  appEl: document.getElementById('app'),
  leadEl: document.getElementById('lead'),
  nav: nav,
  phoneNow: phoneNow,
  // Заголовок вкладки (TXT-COM-TITLE; замечание LC-08): оболочка ставит его при каждой смене экрана.
  setTitle: function (v) { document.title = v; },
  timers: {
    set: function (fn, ms) { return window.setTimeout(fn, ms); },
    clear: function (id) { window.clearTimeout(id); }
  }
});

// Вкладка снова на экране: телефон мог усыпить таймеры — сверка со временем площадки сразу.
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible') shell.tick();
});

shell.start();
