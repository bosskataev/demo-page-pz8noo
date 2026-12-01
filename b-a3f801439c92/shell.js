// Оболочка прототипа (prototype.md, раздел 12): экраны по адресам #/…, шапка с меню (CMP-02), экран ведущего
// поверх экрана участника, пробуждения по времени (ticker.js). Без обращений к глобальному адресу и таймерам:
// их передаёт app.js (страница) или тест (поддельные), поэтому тот же код проверяется на странице tests.html.
//
// Перерисовка экрана участника (раздел 11, пункт 13; решение оркестратора по PS-03):
//   - своё действие экрана (store.update без scope), вход и выход — экран перерисовывается;
//   - событие со scope — только если оно касается лота или сделки экрана (ui.context), лота или сделки, на экран
//     которых ведёт ссылка на этом экране (RC-01), уведомления этому участнику, либо экран сам решает через
//     def.watch(scope, ctx);
//   - экраны с полями ввода (def.stable: true) и экран съёмки SCR-S05 от посторонних событий не
//     перерисовываются: уведомления и чужие лоты их не трогают;
//   - при перерисовке фокус возвращается на поле с тем же id (поле с key), значения полей — в состоянии.
// Остаток у сроков меняется на месте (C.refreshDeadlines), без перерисовки.
//
// Окно подтверждения и кнопка «назад» (раздел 11, пункт 15): открытое окно добавляет запись истории с тем же
// адресом; «назад» снимает её и закрывает окно, экран остаётся; кнопки окна снимают запись сами.
// Экран ведущего (RC-02): «Вернуться к экрану участника» снимает его запись истории или заменяет её; «Начать
// встречу заново» открывает SCR-V01 на месте записи экрана ведущего. Экран вошедшего без входа — экран входа
// SCR-V02 на его месте (loginRedirect).

import { createTicker } from './ticker.js';
import { PARAMS } from './data/params.js';
import { h, clear } from './ui/dom.js';
import * as C from './ui/components.js';
import * as T from './ui/text.js';
import { parseRoute, screenFor as registeredScreen, contextOf, routeOf, LEAD_HASH, NAV_ITEMS, navMark, needsLogin } from './screens/index.js';
import { renderLead } from './lead.js';

export { NAV_ITEMS };

const CORNER_TAPS = 5;
const CORNER_WINDOW_MS = 3000;

function has(list, v) {
  return !!(list && v && list.indexOf(v) >= 0);
}

function mergeScope(a, b) {
  if (!a) a = { all: false, lotIds: [], dealIds: [], userIds: [], lead: false };
  if (!b) return Object.assign({}, a, { all: true });
  return {
    all: a.all || !!b.all,
    lotIds: a.lotIds.concat(b.lotIds || []),
    dealIds: a.dealIds.concat(b.dealIds || []),
    userIds: a.userIds.concat(b.userIds || []),
    lead: a.lead || !!b.lead
  };
}

// env: { store, appEl, leadEl, nav, timers: { set, clear }, phoneNow(), screenFor?(id), scrollTop?(), setTitle?(text) }
// nav: { hash(), go(route, { replace }), push(), back(), onRoute(fn), onPop(fn) }.
export function createShell(env) {
  const store = env.store;
  const clock = store.clock;
  const nav = env.nav;
  const appEl = env.appEl;
  const leadEl = env.leadEl;
  let stopped = false;
  let renderedRoute = null;
  let currentDef = null;
  let pendingWhileLead = null;
  let menuOpen = false;
  let cornerTaps = [];
  let dialogEntry = false;
  let pendingBack = false;
  let queuedGo = null;
  // Экран ведущего открыт пятью нажатиями в углу — новой записью истории поверх экрана участника (RC-02).
  let leadFromCorner = false;
  // Лоты и сделки, на экраны которых ведут ссылки нарисованного экрана участника (RC-01): строка списка, карточка
  // ленты и уведомление ведут на экран своего лота или сделки, — их события этот экран перерисовывают.
  let shown = { lotIds: [], dealIds: [] };

  function screenFor(id) {
    return (env.screenFor && env.screenFor(id)) || registeredScreen(id);
  }

  function scrollTop() {
    if (env.scrollTop) env.scrollTop(); else if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- переходы и история окон

  // «Назад» экрана (SCR-V03-E20, SCR-V04-E20 «туда, откуда открыт»): если экран открыт переходом ctx.go с новой
  // записью истории с другого экрана участника, «назад» снимает эту запись (как кнопка «назад» браузера); иначе
  // (открыт по адресу, после перезагрузки или кнопкой «назад») — переход на запасной экран с заменой записи.
  let pushMark = null;
  let backTarget = null;

  function go(route, opts) {
    if (pendingBack) { queuedGo = [route, opts]; return; }
    pushMark = opts && opts.replace ? null : { from: nav.hash(), to: route };
    nav.go(route, opts);
  }

  C.setDialogHooks({
    opened: function () { nav.push(); dialogEntry = true; },
    closed: function (reason) {
      if (!dialogEntry) return;
      dialogEntry = false;
      if (reason === 'button') { pendingBack = true; nav.back(); }
    }
  });

  function onPop() {
    if (stopped) return;
    if (pendingBack) {
      pendingBack = false;
      if (queuedGo) { const q = queuedGo; queuedGo = null; go(q[0], q[1]); }
      return;
    }
    if (dialogEntry && C.dialogOpen()) { dialogEntry = false; C.closeDialog('pop'); }
  }

  // ---------------------------------------------------------------- шапка: невидимая область и меню

  function leadCorner() {
    return h('button', {
      type: 'button', class: 'lead-corner', 'aria-hidden': 'true', tabindex: '-1',
      onclick: function () {
        const now = env.phoneNow();
        cornerTaps = cornerTaps.filter(function (x) { return now - x < CORNER_WINDOW_MS; });
        cornerTaps.push(now);
        if (cornerTaps.length >= CORNER_TAPS) {
          cornerTaps = [];
          leadFromCorner = true;
          go(LEAD_HASH);
        }
      }
    });
  }

  // CMP-02: кнопка «Меню» — только у вошедшего; сообщает, открыто меню или закрыто.
  function navButton() {
    if (!store.get().session.userId) return null;
    return h('button', {
      type: 'button', class: 'btn btn-secondary nav-btn', 'aria-expanded': menuOpen ? 'true' : 'false', 'aria-controls': 'nav-menu',
      onclick: function () { if (menuOpen) closeMenu(); else openMenu(); }
    }, T.t('TXT-COM-MENU'));
  }

  // Экран меню: пять строк-ссылок в порядке NAV; пункт раздела, в котором человек сейчас, — словом «— вы здесь»
  // (CMP-02, navMark): на экране меню — текущая страница, пункт закрывает меню; на экране внутри раздела —
  // текущий раздел, пункт ведёт на экран меню раздела. Внизу — «Закрыть меню». Открывается сразу, без выезда.
  // У открытого меню — свой заголовок первого уровня «Меню» (TXT-COM-MENU; CMP-02; замечание LC-09): заголовок экрана в это время скрыт,
  // и без него на странице не было бы ни одного; меню подписано этим заголовком, при открытии фокус — на нём.
  function menuNode() {
    const route = parseRoute(nav.hash());
    const mark = route && !route.lead ? navMark(route.screenId) : null;
    return h('nav', { id: 'nav-menu', class: 'wrap nav-menu', 'aria-labelledby': 'nav-menu-h' }, [
      h('h1', { id: 'nav-menu-h', tabindex: '-1', 'data-text-id': 'TXT-COM-MENU', text: T.t('TXT-COM-MENU') }),
      h('ul', { class: 'nav-list' }, NAV_ITEMS.map(function (item) {
        const here = !!mark && mark.item === item[0];
        const page = here && mark.current === 'page';
        return h('li', null, h('a', {
          class: 'link-row nav-row' + (here ? ' nav-here' : ''), href: routeOf(item[0]), 'aria-current': here ? mark.current : null,
          onclick: function (e) {
            e.preventDefault();
            if (page) closeMenu(); else { menuOpen = false; go(routeOf(item[0])); }
          }
        }, here ? T.t('TXT-COM-MENU-HERE', [T.t(item[1])]) : T.t(item[1])));
      })),
      C.button({ text: T.t('TXT-COM-MENU-CLOSE'), onClick: function () { closeMenu(); } })
    ]);
  }

  function menuButtonEl() {
    return appEl.querySelector('[aria-controls="nav-menu"]');
  }

  function openMenu() {
    menuOpen = true;
    const main = appEl.querySelector('main');
    if (main) main.hidden = true;
    const old = appEl.querySelector('#nav-menu');
    if (old) old.parentNode.removeChild(old);
    const menu = menuNode();
    appEl.appendChild(menu);
    const b = menuButtonEl();
    if (b) b.setAttribute('aria-expanded', 'true');
    const head = menu.querySelector('h1');
    if (head) head.focus();
    updateTitle();
    scrollTop();
  }

  function closeMenu() {
    menuOpen = false;
    const menu = appEl.querySelector('#nav-menu');
    if (menu) menu.parentNode.removeChild(menu);
    const main = appEl.querySelector('main');
    if (main) main.hidden = false;
    const b = menuButtonEl();
    if (b) { b.setAttribute('aria-expanded', 'false'); b.focus(); }
    updateTitle();
  }

  // Заголовок вкладки (TXT-COM-TITLE; design-system.md, CMP-01; замечание LC-08): «{заголовок экрана} — TechPrice» при каждой смене экрана,
  // пока открыто меню — «Меню — TechPrice». Без заголовка экрана — только «TechPrice»; так же на первой странице, где заголовок экрана и есть
  // «TechPrice» (SCR-V01, TXT-V01-T), — чтобы не было «TechPrice — TechPrice». Окно подтверждения и экран ведущего заголовок не меняют.
  // Ставит его страница (env.setTitle; в проверках — подмена).
  function updateTitle() {
    if (!env.setTitle) return;
    const brand = T.t('TXT-V01-T');
    if (menuOpen) { env.setTitle(T.t('TXT-COM-TITLE', [T.t('TXT-COM-MENU')])); return; }
    const h1 = appEl.querySelector('main h1');
    const text = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
    env.setTitle(!text || text === brand ? brand : T.t('TXT-COM-TITLE', [text]));
  }

  // ---------------------------------------------------------------- контекст для экранов

  function makeCtx(route) {
    const s = store.get();
    const fieldsKey = nav.hash();
    return {
      store: store,
      state: s,
      clock: clock,
      // Момент отрисовки — только для показа. Время действия — момент нажатия: действия идут через actions.js,
      // который сам берёт clock.now() (раздел 11, пункт 14).
      now: clock.now(),
      params: PARAMS,
      route: route,
      args: route.args,
      // opts.message — сообщение экрана, на который идёт переход (его ctx.message там): так «Продолжить позже» на SCR-S05
      // показывает «Черновик сохранён…» в кабинете SCR-S01 (SCR-S01-E06, О-52). Стирается, когда человек уйдёт и с того экрана.
      go: function (r, opts) {
        if (opts && opts.message !== undefined) store.update(function (st) { st.ui.message = { route: r, data: opts.message }; }, { quiet: true });
        go(r, opts);
      },
      routeOf: routeOf,
      t: T.t,
      tChoice: T.tChoice,
      C: C,
      h: h,
      media: store.media,
      // Экран сообщает, какой лот или сделка открыты, — для кнопок экрана ведущего «этот лот» (раздел 8.2).
      setContext: function (c) { store.update(function (st) { st.ui.context = c; }, { quiet: true }); },
      // «Назад» экрана: туда, откуда экран открыт; если неизвестно — fallback (по умолчанию главный экран) с заменой записи.
      back: function (fallback) {
        if (backTarget && backTarget !== fieldsKey) { backTarget = null; nav.back(); return; }
        go(fallback || defaultRoute(), { replace: true });
      },
      // Сообщение экрана на время этого захода на адрес (ошибки и отказы после действия): переживает перерисовку и
      // перезагрузку, стирается при переходе на другой экран. setMessage(null) — убрать. Своё действие — перерисовка.
      message: s.ui.message && s.ui.message.route === fieldsKey ? s.ui.message.data : null,
      // opts.quiet — сохранить без перерисовки: экран сам обновил своё место на странице (итог проверки адреса SCR-S03).
      setMessage: function (data, opts) {
        store.update(function (st) { st.ui.message = data === null || data === undefined ? null : { route: fieldsKey, data: data }; },
          opts && opts.quiet ? { quiet: true } : undefined);
      },
      // Значение поля хранится в состоянии сразу при вводе (раздел 11, пункт 13): { key, value, onInput, clear }.
      // clear() — после успешного действия: значения нет ни в состоянии, ни в поле на экране (замечание RC-01).
      bindField: function (key) {
        const fields = (store.get().ui.fields || {})[fieldsKey] || {};
        function write(fn) {
          store.update(function (st) {
            if (!st.ui.fields) st.ui.fields = {};
            const mine = Object.assign({}, st.ui.fields[fieldsKey] || {});
            fn(mine);
            st.ui.fields[fieldsKey] = mine;
          }, { quiet: true });
        }
        return {
          key: key,
          value: Object.prototype.hasOwnProperty.call(fields, key) ? fields[key] : '',
          onInput: function (v) { write(function (mine) { mine[key] = v; }); },
          clear: function () {
            write(function (mine) { delete mine[key]; });
            const el = document.getElementById(C.fieldId(key));
            if (el && appEl.contains(el)) el.value = '';
          }
        };
      }
    };
  }

  // ---------------------------------------------------------------- отрисовка

  function defaultRoute() {
    return store.get().session.userId ? routeOf('SCR-C04') : routeOf('SCR-V01');
  }

  // def.leave(next, store) — экран уходит со страницы: next — разобранный адрес экрана, на который ушли ({ screenId, args });
  // null — «Начать встречу заново» или остановка оболочки. store — хранилище: так экраны адреса и сроков стирают адрес, если
  // человек ушёл с шагов нового лота (NFR-PDN-024; замечание SA-08).
  function leaveCurrent(next) {
    const def = currentDef;
    if (def && typeof def.leave === 'function') {
      try { def.leave(next || null, store); } catch (e) { /* экран уже ушёл */ }
    }
  }

  function isStable(def) {
    return !!(def && (def.stable || def.id === 'SCR-S05'));
  }

  // Экран вошедшего без входа (FR-REG-007; screens.yaml, states.no_access «Не вошёл — экран входа»; SCR-V02,
  // no_access; FR-CAB-022): на месте этого экрана — экран входа, запись истории заменяется. Так и после «Выйти»
  // кнопка «назад» к кабинету, сделке или профилю открывает экран входа. Экраны посетителя открываются всегда.
  function loginRedirect(route) {
    if (!route || route.lead || !needsLogin(route.screenId) || store.get().session.userId) return false;
    go(routeOf('SCR-V02'), { replace: true });
    return true;
  }

  // Проверка входа на экран (def.guard): экран, на который сейчас попасть нельзя, открывает другой на своём месте — запись
  // истории заменяется, как у экрана входа. guard(ctx) → null или { route, message }: message — сообщение экрана route
  // (ctx.message там), например отказ на SCR-S01 заблокированному (SCR-S02…S04, no_access; FR-REG-071, FR-REG-072), или
  // предыдущий шаг нового лота, если он не пройден (FR-LOT-068).
  function guardRedirect(route) {
    if (!route || route.lead) return false;
    const def = screenFor(route.screenId);
    if (!def || typeof def.guard !== 'function') return false;
    const g = def.guard(makeCtx(route));
    if (!g) return false;
    if (g.message) store.update(function (st) { st.ui.message = { route: g.route, data: g.message }; }, { quiet: true });
    go(g.route, { replace: true });
    return true;
  }

  // Лоты и сделки, на экраны которых ведут ссылки внутри экрана участника.
  function linkedContext(root) {
    const out = { lotIds: [], dealIds: [] };
    if (!root) return out;
    Array.prototype.forEach.call(root.querySelectorAll('a[href]'), function (a) {
      const c = contextOf(parseRoute(a.getAttribute('href')));
      if (c && c.lotId && out.lotIds.indexOf(c.lotId) < 0) out.lotIds.push(c.lotId);
      if (c && c.dealId && out.dealIds.indexOf(c.dealId) < 0) out.dealIds.push(c.dealId);
    });
    return out;
  }

  function touches(ids, list) {
    return ids.some(function (id) { return has(list, id); });
  }

  // Касается ли изменение экрана участника (раздел 11, пункт 13), по порядку: лот или сделка экрана (ui.context);
  // лоты и сделки, на которые ведут ссылки экрана (RC-01); своя логика экрана (def.watch); экраны с полями и
  // SCR-S05 дальше не перерисовываются; остальные — по уведомлению этому участнику.
  function relevant(scope) {
    if (!scope || scope.all) return true;
    const s = store.get();
    const c = s.ui.context || {};
    const def = currentDef;
    if (c.lotId && has(scope.lotIds, c.lotId)) return true;
    if (c.dealId && has(scope.dealIds, c.dealId)) return true;
    if (touches(shown.lotIds, scope.lotIds) || touches(shown.dealIds, scope.dealIds)) return true;
    if (def && typeof def.watch === 'function') {
      const route = parseRoute(nav.hash());
      return !!(route && !route.lead && def.watch(scope, makeCtx(route)));
    }
    if (isStable(def)) return false;
    return !!(s.session.userId && has(scope.userIds, s.session.userId));
  }

  function applyChrome() {
    const on = !!store.get().lead.pilotMarks;
    if (typeof document !== 'undefined') document.body.classList.toggle('pilot-marks', on);
    C.decoratePilot(appEl, on);
    C.decoratePilot(leadEl, on);
  }

  function renderParticipant(moveFocus) {
    const hash = nav.hash();
    const route = parseRoute(hash);
    if (!route || route.lead) return;
    const def = screenFor(route.screenId);
    // Уход на другой адрес: прежний экран отпускает то, что держит, — экран съёмки выключает камеру и бросает запись (leave).
    if (renderedRoute !== hash) leaveCurrent(route);
    const ctx = makeCtx(route);
    const active = document.activeElement;
    const keep = !moveFocus && active && appEl.contains(active) && active.id ? active : null;
    const keepId = keep ? keep.id : null;
    // Фокус на заголовке экрана (h1 без id) после фоновой перерисовки возвращается на новый заголовок, а не уходит в начало
    // страницы (замечание SD-06; NFR-UX-009).
    const keepH1 = !moveFocus && !keepId && !!active && appEl.contains(active) && active.tagName === 'H1' && !!active.closest('main');
    const sel = keep && typeof keep.selectionStart === 'number' ? [keep.selectionStart, keep.selectionEnd] : null;
    // Шаг Г1 (замечание BA-06; NFR-UX-009): элемент с фокусом стоит в списке с пометкой data-focus-list (лента SCR-B01) — запомнить список
    // и место: если после перерисовки элемента с тем же id нет (лот ушёл из ленты), фокус встаёт на соседний элемент списка.
    const keepList = keep ? keep.closest('[data-focus-list]') : null;
    const keepListId = keepList && keepList.id ? keepList.id : null;
    const keepIndex = keepList ? Array.prototype.indexOf.call(keepList.querySelectorAll('[data-focus-item]'), keep) : -1;
    const content = def.render(ctx);
    clear(appEl);
    appEl.appendChild(C.header({ nav: navButton(), corner: leadCorner() }));
    const main = h('main', { class: 'wrap', id: 'main', hidden: menuOpen }, content);
    appEl.appendChild(main);
    if (menuOpen) appEl.appendChild(menuNode());
    currentDef = def;
    renderedRoute = hash;
    shown = linkedContext(main);
    C.decoratePilot(appEl, !!store.get().lead.pilotMarks);
    updateTitle();
    if (moveFocus) {
      // Фокус при переходе — на h1; если экран пометил блок data-autofocus (строка итога, которую нужно прочесть сразу, —
      // «Черновик сохранён…» на SCR-S01-E06), — на него.
      const h1 = appEl.querySelector('main h1');
      const auto = appEl.querySelector('main [data-autofocus]');
      if (auto) { if (!auto.hasAttribute('tabindex')) auto.setAttribute('tabindex', '-1'); auto.focus(); }
      else if (h1) { if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1'); h1.focus(); }
      scrollTop();
    } else if (keepId) {
      const el = document.getElementById(keepId);
      if (el && appEl.contains(el)) {
        el.focus();
        if (sel && el.setSelectionRange) { try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* поле без выделения */ } }
      } else if (keepListId && keepIndex >= 0) {
        // Элемента больше нет: соседний в том же списке (тот, что встал на его место, или последний), а список пуст — заголовок экрана.
        // Без прокрутки: фокус меняется не по действию человека (BA-06).
        const list = document.getElementById(keepListId);
        const items = list && appEl.contains(list) ? list.querySelectorAll('[data-focus-item]') : [];
        const next = items.length ? items[Math.min(keepIndex, items.length - 1)] : appEl.querySelector('main h1');
        if (next) {
          if (next.tagName === 'H1' && !next.hasAttribute('tabindex')) next.setAttribute('tabindex', '-1');
          next.focus({ preventScroll: true });
        }
      }
    } else if (keepH1) {
      const h1 = appEl.querySelector('main h1');
      if (h1) { if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1'); h1.focus(); }
    }
    ticker.schedule();
  }

  function renderLeadView() {
    renderLead(leadEl, {
      store: store,
      clock: clock,
      phoneNow: env.phoneNow,
      back: backFromLead,
      reset: resetMeeting
    });
    C.decoratePilot(leadEl, !!store.get().lead.pilotMarks);
  }

  // «Вернуться к экрану участника» (раздел 8.1; RC-02): экран ведущего, открытый нажатиями в углу, снимает свою
  // запись истории — «назад» на экране участника уже не ведёт на экран ведущего. Открытый по адресу #vedushchiy
  // заменяет свою запись экраном участника.
  function backFromLead() {
    if (leadFromCorner) {
      leadFromCorner = false;
      nav.back();
      return;
    }
    go(store.get().ui.route || defaultRoute(), { replace: true });
  }

  // «Начать встречу заново» (раздел 8.1): всё стёрто, прототип открывается на SCR-V01 без входа — на месте записи
  // экрана ведущего (RC-02). Хранилище вкладки остаётся пустым, пока в новой встрече ничего не изменилось (PQ-02).
  function resetMeeting() {
    leaveCurrent();
    store.reset();
    renderedRoute = null;
    currentDef = null;
    shown = { lotIds: [], dealIds: [] };
    menuOpen = false;
    pendingWhileLead = null;
    leadFromCorner = false;
    backTarget = null;
    go(routeOf('SCR-V01'), { replace: true });
  }

  function onRoute() {
    if (stopped) return;
    const hash = nav.hash();
    const route = parseRoute(hash);
    if (!route) {
      go(defaultRoute(), { replace: true });
      return;
    }
    if (!route.lead) leadFromCorner = false;
    if (loginRedirect(route)) return;
    if (guardRedirect(route)) return;
    C.closeDialog('route');
    applyChrome();
    if (route.lead) {
      appEl.hidden = true;
      leadEl.hidden = false;
      pendingWhileLead = mergeScope(null, { lead: true });
      renderLeadView();
      const first = leadEl.querySelector('h1, [tabindex="-1"]');
      if (first) first.focus();
      scrollTop();
      return;
    }
    leadEl.hidden = true;
    clear(leadEl);
    appEl.hidden = false;
    const s = store.get();
    const ctxFromRoute = contextOf(route) || null;
    if (hash !== renderedRoute) backTarget = pushMark && pushMark.to === hash && pushMark.from === renderedRoute ? pushMark.from : null;
    pushMark = null;
    // Адрес пишется в состояние, только если он изменился: после сброса хранилище не заполняется само (PQ-02).
    // Другой экран — сообщение прежнего экрана стирается (ctx.message); сообщение, оставленное для этого экрана
    // (guard: отказ на SCR-S01), остаётся.
    if (s.ui.route !== hash || JSON.stringify(s.ui.context || null) !== JSON.stringify(ctxFromRoute)) {
      const moved = s.ui.route !== hash;
      store.update(function (st) {
        st.ui.route = hash;
        st.ui.context = ctxFromRoute;
        if (moved && st.ui.message && st.ui.message.route !== hash) st.ui.message = null;
      }, { quiet: true });
    }
    // Возврат с экрана ведущего на тот же экран: перерисовка — только если за это время случилось то, что его
    // касается; иначе тот же экран с тем же набранным текстом и снимками.
    const pending = pendingWhileLead;
    pendingWhileLead = null;
    if (renderedRoute === hash && appEl.firstChild && !(pending && relevant(pending))) {
      C.refreshDeadlines(appEl, clock.now());
      ticker.schedule();
      return;
    }
    menuOpen = false;
    renderParticipant(true);
  }

  const unsubscribe = store.subscribe(function (s, opts) {
    if (stopped || (opts && opts.quiet)) return;
    applyChrome();
    if (!leadEl.hidden) {
      pendingWhileLead = mergeScope(pendingWhileLead, opts ? opts.scope : null);
      renderLeadView();
      return;
    }
    const route = parseRoute(nav.hash());
    if (!route || route.lead) return;
    if (loginRedirect(route)) return;
    if (relevant(opts ? opts.scope : null)) renderParticipant(false);
    else { C.refreshDeadlines(appEl, clock.now()); ticker.schedule(); }
  });

  // ---------------------------------------------------------------- действия по времени (раздел 5)

  const ticker = createTicker({
    params: PARAMS,
    now: function () { return clock.now(); },
    getWorld: function () { return store.get().world; },
    applyDue: function (res, scope) {
      // Черновик удалён по сроку хранения — вместе с его снимками и видео в памяти вкладки (FR-LOT-045).
      res.events.forEach(function (e) { (e.mediaIds || []).forEach(function (id) { store.media.remove(id); }); });
      store.update(function (s) { s.world = res.world; }, { scope: scope });
    },
    deadlines: function () { return leadEl.hidden ? C.deadlinesOn(appEl) : []; },
    refresh: function (now) { C.refreshDeadlines(appEl, now); },
    setTimer: function (fn, ms) { return env.timers.set(function () { if (!stopped) fn(); }, ms); },
    clearTimer: function (id) { env.timers.clear(id); }
  });

  return {
    start: function () {
      nav.onRoute(onRoute);
      nav.onPop(onPop);
      ticker.tick();
      // Состояние прежней вкладки другой версии отброшено (state.js, discarded; prototype.md, раздел 11, пункты 6 и 16.8): встреча с первой
      // страницы SCR-V01 на месте открытого адреса, как после «Начать встречу заново».
      const first = routeOf('SCR-V01');
      if (store.discarded && nav.hash() !== first) go(first, { replace: true });
      else onRoute();
    },
    stop: function () {
      stopped = true;
      leaveCurrent();
      ticker.stop();
      unsubscribe();
      C.closeDialog('route');
      C.setDialogHooks(null);
    },
    tick: function () { if (!stopped) ticker.tick(); },
    resetMeeting: resetMeeting,
    go: go
  };
}
