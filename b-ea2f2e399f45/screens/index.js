// Список экранов и переходы (prototype.md, разделы 2.2 и 12). Экраны — из screens.yaml (data/screens.js):
// в прототипе те, у которых in_prototype — «да» или «частично» (31 экран); панели сотрудника нет.
//
// Адрес экрана: #/<номер экрана строчными>[/<лот или сделка>], например #/scr-b02/L1, #/scr-s12/D1.
// Экран ведущего — #vedushchiy (раздел 8.1).
//
// Как добавить экран — prototype/app/README.md, раздел «Как написать экран»: файл screens/scr-xNN.js с
//   export default { id: 'SCR-XNN', render(ctx) { return узел; }, stable?: true, watch?(scope, ctx) }
// и строки import и register(...) ниже. Пока экран не зарегистрирован, на его месте — заготовка с номером и
// рабочим названием из screens.yaml.

import { SCREENS } from '../data/screens.js';
import { h } from '../ui/dom.js';
import scrV01 from './scr-v01.js';
import scrV02 from './scr-v02.js';
import scrV03 from './scr-v03.js';
import scrV04 from './scr-v04.js';
import scrC01 from './scr-c01.js';
import scrC04 from './scr-c04.js';
import scrS01 from './scr-s01.js';
import scrS02 from './scr-s02.js';
import scrS03 from './scr-s03.js';
import scrS04 from './scr-s04.js';
import scrS05 from './scr-s05.js';
import scrS06 from './scr-s06.js';
import scrS07 from './scr-s07.js';
import scrS08 from './scr-s08.js';
import scrS09 from './scr-s09.js';
import scrS10 from './scr-s10.js';
import scrS11 from './scr-s11.js';
import scrC02 from './scr-c02.js';
import scrC03 from './scr-c03.js';
import scrS12 from './scr-s12.js';
import scrS13 from './scr-s13.js';
import scrB01 from './scr-b01.js';
import scrB02 from './scr-b02.js';
import scrB03 from './scr-b03.js';
import scrB04 from './scr-b04.js';
import scrB05 from './scr-b05.js';
import scrB06 from './scr-b06.js';
import scrB07 from './scr-b07.js';
import scrB08 from './scr-b08.js';
import scrB09 from './scr-b09.js';
import scrB10 from './scr-b10.js';

export const LEAD_HASH = '#vedushchiy';

const REGISTERED = {};

export function register(def) {
  REGISTERED[def.id] = def;
}

[scrV01, scrV02, scrV03, scrV04, scrC01, scrC02, scrC03, scrC04, scrS01, scrS02, scrS03, scrS04, scrS05, scrS06, scrS07, scrS08, scrS09, scrS10, scrS11, scrS12, scrS13, scrB01, scrB02, scrB03, scrB04, scrB05, scrB06, scrB07, scrB08, scrB09, scrB10].forEach(register);

// Экраны, у адреса которых второй частью идёт лот или сделка: от них экран ведущего берёт «этот лот»
// и «эту сделку» (раздел 8.2).
export const LOT_SCREENS = ['SCR-S08', 'SCR-S09', 'SCR-S10', 'SCR-S11', 'SCR-B02', 'SCR-B03'];
export const DEAL_SCREENS = ['SCR-S12', 'SCR-S13', 'SCR-B05', 'SCR-B06', 'SCR-B07', 'SCR-B08', 'SCR-B09'];

// Пункты меню (screens.yaml, common, NAV; design-system.md, CMP-02): экран и подпись, в этом порядке.
export const NAV_ITEMS = Object.freeze([
  ['SCR-C04', 'TXT-COM-NAV-1'],
  ['SCR-S01', 'TXT-COM-NAV-2'],
  ['SCR-B10', 'TXT-COM-NAV-3'],
  ['SCR-C02', 'TXT-COM-NAV-4'],
  ['SCR-C01', 'TXT-COM-NAV-5']
]);

// Роль экрана — буква номера (screens.yaml, формат id): V — посетитель, C — общие экраны пользователя,
// S — продавец, B — покупатель. Что буква совпадает с полем role у каждого экрана, сверяет тест.
function roleLetter(id) {
  return String(id).charAt(4);
}

// Какой пункт меню отмечен «— вы здесь» (design-system.md, CMP-02, выбор автора 2026-11-29): на экране меню —
// его пункт как текущая страница (aria-current="page"); на экранах продавца SCR-S02…S13 — «Продаю», покупателя
// SCR-B01…B09 — «Покупаю», как текущий раздел (aria-current="true"). На SCR-C03 и экранах посетителя — ничего.
export function navMark(id) {
  if (NAV_ITEMS.some(function (n) { return n[0] === id; })) return { item: id, current: 'page' };
  if (!isRoutable(id)) return null;
  if (roleLetter(id) === 'S') return { item: 'SCR-S01', current: 'true' };
  if (roleLetter(id) === 'B') return { item: 'SCR-B10', current: 'true' };
  return null;
}

// Нужен ли вход (FR-REG-007: без входа — только открытая страница, вход, правила и политика; screens.yaml,
// states.no_access «Не вошёл — экран входа»; FR-CAB-022). Без входа открываются только экраны посетителя.
export function needsLogin(id) {
  return roleLetter(id) !== 'V';
}

export function screenMeta(id) {
  return SCREENS.filter(function (s) { return s.id === id; })[0] || null;
}

export function prototypeScreens() {
  return SCREENS.filter(function (s) { return s.prototype; });
}

export function isRoutable(id) {
  const m = screenMeta(id);
  return !!(m && m.prototype);
}

export function routeOf(id, arg) {
  return '#/' + id.toLowerCase() + (arg ? '/' + encodeURIComponent(arg) : '');
}

// Разбор адреса: { lead: true } | { screenId, args } | null (адрес пустой или чужой).
export function parseRoute(hash) {
  if (hash === LEAD_HASH) return { lead: true };
  const m = /^#\/(scr-[vcsba]\d\d)(?:\/([^/]+))?\/?$/.exec(hash || '');
  if (!m) return null;
  const id = m[1].toUpperCase();
  if (!isRoutable(id)) return null;
  return { screenId: id, args: m[2] ? [decodeURIComponent(m[2])] : [] };
}

// «Этот лот» и «эта сделка» по адресу экрана.
export function contextOf(route) {
  if (!route || !route.args || !route.args.length) return null;
  if (LOT_SCREENS.indexOf(route.screenId) >= 0) return { lotId: route.args[0] };
  if (DEAL_SCREENS.indexOf(route.screenId) >= 0) return { dealId: route.args[0] };
  return null;
}

// Заготовка: номер и рабочее название экрана из screens.yaml. Наполняет следующая часть.
function stub(meta) {
  return {
    id: meta.id,
    stub: true,
    render: function () {
      return h('section', { class: 'stub-screen', 'data-stub': 'screen', 'data-screen': meta.id }, [
        h('h1', { tabindex: '-1' }, [h('code', { text: meta.id }), ' ', meta.title])
      ]);
    }
  };
}

export function screenFor(id) {
  if (REGISTERED[id]) return REGISTERED[id];
  const meta = screenMeta(id);
  return meta ? stub(meta) : null;
}
