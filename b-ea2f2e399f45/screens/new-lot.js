// Общее у экранов нового лота SCR-S02…SCR-S04 (UF-S01, UF-S02): кто продавец, отказ заблокированному и отозвавшему
// согласие, начало нового лота. Слов здесь нет — только номера текстов.
//
// Новый лот до черновика — state.ui.newLot (README, «Как написать экран», раздел «Черновик лота»):
//   { categoryId }                                    — техника выбрана на SCR-S02;
//   { categoryId, address, floor, liftFits, sellerDelivers } — адрес принят на SCR-S03 («Дальше»);
//   { draftId }                                       — черновик создан на SCR-S04 («Начать съёмку»).

import { newLotRefusal, findLot } from '../rules/lots.js';
import { protocolComplete } from '../rules/capture.js';
import { PROTOCOL } from '../data/protocol.js';

// SCR-S05…SCR-S07 (адрес #/scr-s05/<черновик>): экран открывается только для своего черновика. Чужой или удалённый лот —
// кабинет SCR-S01; лот уже не черновик (опубликован) — страница своего лота SCR-S08: съёмки, отчёта перед публикацией и
// условий у опубликованного лота нет. needComplete — отчёт и условия только после завершённого протокола (FR-RPT-001,
// FR-PRT-007, AT-LOT-023): иначе — экран съёмки, он откроет первый незаконченный шаг (FR-PRT-022).
// allowUnsold — экран условий SCR-S07 открывается и для своего лота «Не продан»: режим «Выставить снова» (SCR-S07-E21; FR-LOT-039);
// отчёт у такого лота уже опубликован и не меняется (FR-RPT-002), протокол не проверяется.
export function draftGuard(ctx, needComplete, allowUnsold) {
  const lot = findLot(ctx.state.world, ctx.args[0]);
  if (!lot || lot.sellerId !== ctx.state.session.userId) return { route: ctx.routeOf('SCR-S01') };
  if (allowUnsold && lot.state === 'unsold') return null;
  if (lot.state !== 'draft') return { route: ctx.routeOf('SCR-S08', lot.id) };
  if (needComplete && !protocolComplete(PROTOCOL, (lot.report && lot.report.answers) || {})) return { route: ctx.routeOf('SCR-S05', lot.id) };
  return null;
}

// Отказ — словами TXT-COM-BLOCKED или TXT-COM-REVOKED (FR-REG-071, FR-REG-072; при обоих — блокировка, AT-REG-141).
export const REFUSAL_TEXT = Object.freeze({ blocked: 'TXT-COM-BLOCKED', revoked: 'TXT-COM-REVOKED' });

export function currentUser(state) {
  const me = state.session.userId;
  return state.world.users.filter(function (u) { return u.id === me; })[0] || null;
}

// SCR-S02…S04, no_access: «экран не открывается, отказ с объяснением на SCR-S01» (FR-REG-071, FR-REG-072).
export function refusalGuard(ctx) {
  const r = newLotRefusal(currentUser(ctx.state));
  return r ? { route: ctx.routeOf('SCR-S01'), message: { refusal: r } } : null;
}

// То же в момент нажатия, по состоянию на это мгновение (FR-REG-044: заблокировали, пока человек читал экран).
export function refuseNow(ctx) {
  const r = newLotRefusal(currentUser(ctx.store.get()));
  if (!r) return false;
  const to = ctx.routeOf('SCR-S01');
  ctx.store.update(function (st) { st.ui.message = { route: to, data: { refusal: r } }; }, { quiet: true });
  ctx.go(to, { replace: true });
  return true;
}

// Адрес экрана адреса — '#/scr-s03' (screens/index.js, routeOf). Здесь — строкой: leave() зовётся без ctx.
const S03_ROUTE = '#/scr-s03';

// Набранное на экране адреса и итог его проверки стираются (NFR-PDN-024: адрес не хранится, пока нет черновика;
// SCR-S03, other: «Ушёл с экрана — адрес не сохраняется»). Принятый адрес, этаж, лифт и «привезу сам» в ui.newLot — тоже;
// выбранная техника остаётся.
export function forgetAddress(st) {
  if (st.ui.fields) delete st.ui.fields[S03_ROUTE];
  if (st.ui.message && st.ui.message.route === S03_ROUTE) st.ui.message = null;
  const nl = st.ui.newLot;
  if (nl && !nl.draftId && (nl.address || 'floor' in nl || 'liftFits' in nl || 'sellerDelivers' in nl)) st.ui.newLot = { categoryId: nl.categoryId };
}

// Уход с экрана адреса или экрана сроков (leave(next, store); замечание SA-08, NFR-PDN-024). Адрес остаётся, только пока
// человек идёт по шагам нового лота: адрес ↔ сроки (кнопки «Дальше» и «Назад», «назад» браузера), политика с экрана адреса,
// правила с экрана сроков и возврат с них; сроки → съёмка (черновик уже создан). Любой другой переход — адрес стирается.
// next — { screenId } экрана, куда ушли; null — встреча сброшена или оболочка остановлена: ничего не трогаем.
const KEEP_ADDRESS = Object.freeze({
  'SCR-S03': ['SCR-S03', 'SCR-S04', 'SCR-V04'],
  'SCR-S04': ['SCR-S03', 'SCR-S04', 'SCR-S05', 'SCR-V03'],
  'SCR-V03': ['SCR-S04'],
  'SCR-V04': ['SCR-S03']
});
export function leaveNewLot(from, next, store) {
  if (!next || !store) return;
  if ((KEEP_ADDRESS[from] || []).indexOf(next.screenId) >= 0) return;
  const st = store.get();
  const nl = st.ui.newLot;
  const has = (st.ui.fields && st.ui.fields[S03_ROUTE]) || (nl && !nl.draftId && (nl.address || 'floor' in nl));
  if (has) store.update(function (s) { forgetAddress(s); }, { quiet: true });
}

// Выбрана техника (SCR-S02-E20, E21): новый лот с этой категорией, прежний адрес не переносится; дальше — SCR-S03.
// Поиск и раскрытые разделы экрана каталога стираются (README, раздел 5: после успешного действия поля очищаются; SA-07):
// при следующем «Продать технику» — дерево и перечень E03 (SCR-S02, states.empty).
export function startNewLot(ctx, categoryId) {
  const s02 = ctx.routeOf('SCR-S02');
  ctx.store.update(function (st) {
    st.ui.newLot = { categoryId: categoryId };
    forgetAddress(st);
    if (st.ui.fields) delete st.ui.fields[s02];
  }, { quiet: true });
  ctx.go(ctx.routeOf('SCR-S03'));
}
