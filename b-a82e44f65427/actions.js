// Действия участника и другой стороны над учебным миром (prototype.md, раздел 11, пункт 14; замечание PR-05).
// Время действия — время площадки в момент вызова, то есть в момент нажатия: каждая функция сама берёт
// store.clock.now(). Экраны и экран ведущего не зовут правила ставки, «купить сейчас» и отметок напрямую и
// не передают момент отрисовки экрана — ставка, нажатая после окончания на экране, нарисованном до окончания,
// отклоняется как поздняя (FR-AUC-020, AT-AUC-011). Проверяет тест «PR-05».
//
// Ответ: { ok, reason?, showK?, lot, outcome? } — как у правил rules/auction.js. Мир меняется только при ok.

import * as Auction from './rules/auction.js';
import { loginAttempt } from './rules/access.js';
import { revokeConsent as revokeConsentWorld, blockUser as blockUserWorld, consentOnLogin } from './rules/consent.js';
import { applyOutcome } from './scheduler.js';
import * as Lots from './rules/lots.js';
import * as Capture from './rules/capture.js';
import * as Live from './rules/live.js';
import * as Deals from './rules/deals.js';
import * as Cards from './rules/cards.js';
import * as Util from './rules/utilization.js';
import { LEARNING_BUYER_ADDRESS, LEARNING_BUYERS } from './data/points.js';
import { findLot } from './rules/lots.js';
import { PARAMS } from './data/params.js';
import { TEST_NUMBERS } from './data/numbers.js';
import { PROTOCOL } from './data/protocol.js';
import { CATALOG } from './data/catalog.js';
import * as CatalogFlags from './data/catalog-flags.js';

function lotOf(world, id) {
  return world.lots.filter(function (l) { return l.id === id; })[0] || null;
}

// Применить ответ правила к миру: заменить лот; если итог делает сделку обязательной — создать сделку.
// Получатели новых уведомлений входят в scope: раздел уведомлений и кабинет получателя перерисовываются (README, раздел 5).
function commit(store, res, scope) {
  if (!res.ok) return res;
  const before = store.get().world;
  const next = res.outcome
    ? applyOutcome(before, res.lot, res.outcome, PARAMS)
    : Object.assign({}, before, { lots: before.lots.map(function (l) { return l.id === res.lot.id ? res.lot : l; }) });
  const userIds = [];
  (next.notifications || []).slice((before.notifications || []).length).forEach(function (n) {
    (n.to || []).forEach(function (u) { if (userIds.indexOf(u) < 0) userIds.push(u); });
  });
  store.update(function (s) { s.world = next; }, { scope: Object.assign({}, scope, { userIds: userIds }) });
  return res;
}

function run(store, lotId, rule) {
  const lot = lotOf(store.get().world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot', lot: null };
  const at = store.clock.now();
  return commit(store, rule(lot, at), { lotIds: [lotId] });
}

// Ставка и «купить сейчас» — через правила мира (шаг Б2; rules/live.js, bidByUser, buyNowByUser): запрет заблокированному и отозвавшему
// согласие, отказ без допуска с перечнем шагов (FR-REG-012, FR-REG-017, FR-REG-044, FR-REG-071, FR-REG-072), свой лот, затем правила торгов
// и согласие «куплено как есть» (FR-AUC-008, FR-AUC-009, FR-AUC-011, FR-AUC-044). Уведомления о перебитой ставке и продлении (FR-NTF-018,
// FR-NTF-019) ставит правило; итог, который делает сделку обязательной, — scheduler.applyOutcome (там же FR-NTF-020 «не победила»).
// asIs — отметка «куплено как есть» в окне SCR-B03 (true или false); учебные покупатели экрана ведущего и прежние проверки её не передают —
// у них согласие считается данным (это действие другой стороны, prototype.md, 8.4). Ответ: { ok, reason, showK, missing, lot, outcome, dealId }.
function runBid(store, rule, a) {
  const before = store.get().world;
  const r = rule(before, Object.assign({}, a, { at: store.clock.now(), asIs: a.asIs !== false }), PARAMS);
  if (!r.ok) return r;
  const next = r.outcome ? applyOutcome(r.world, r.lot, r.outcome, PARAMS) : r.world;
  const userIds = (r.userIds || []).slice();
  (next.notifications || []).slice((before.notifications || []).length).forEach(function (n) {
    (n.to || []).forEach(function (u) { if (userIds.indexOf(u) < 0) userIds.push(u); });
  });
  const made = r.outcome ? Deals.lastDealOfLot(next, r.lot.id) : null;
  store.update(function (s) { s.world = next; }, { scope: { lotIds: [r.lot.id], dealIds: made ? [made.id] : [], userIds: userIds } });
  return Object.assign({}, r, { dealId: made ? made.id : null });
}

// FR-AUC-003…FR-AUC-030, FR-AUC-045: ставка. a: { lotId, bidderId, amountK, asIs? }.
export function placeBid(store, a) { return runBid(store, Live.bidByUser, a); }

// FR-AUC-022…FR-AUC-025: «купить сейчас». a: { lotId, buyerId, asIs? }.
export function buyNow(store, a) { return runBid(store, Live.buyNowByUser, a); }

// FR-AUC-031…FR-AUC-034: отметка «только на утилизацию» и её снятие. a: { lotId, buyerId }. С шага Б1 — через правило мира
// (rules/live.js, markUtilization): запрет заблокированному и отозвавшему согласие и отказ без допуска — в самом правиле (FR-REG-044,
// FR-REG-012, FR-REG-071, FR-REG-072, FR-REG-018). Причины: no_lot, blocked, revoked, own_lot, not_admitted, hidden, ended, has_bid.
export function markUtil(store, a) { return runLive(store, Live.markUtilization, a); }

export function unmarkUtil(store, a) { return runLive(store, Live.unmarkUtilization, a); }

// FR-REG-042, FR-ADM-043 (SCR-B04-E20): принятие правил площадки при допуске к торгам. a: { userId }. Причины: no_user, blocked, revoked;
// ту же версию уже принял — { ok, already: true }, мир не меняется (rules/lots.js, acceptRules).
export function acceptRules(store, a) {
  const at = store.clock.now();
  const r = Lots.acceptRules(store.get().world, Object.assign({}, a, { at: at }), PARAMS);
  if (!r.ok || r.already) return r;
  store.update(function (s) { s.world = r.world; }, { scope: { userIds: r.userIds } });
  return r;
}

// FR-LOT-034, FR-LOT-036: решение продавца по лучшей ставке ниже минимальной цены. a: { lotId, accept }.
export function sellerDecide(store, a) {
  return run(store, a.lotId, function (lot, at) { return Auction.sellerDecide(lot, { accept: !!a.accept, at: at }); });
}

// Вход по тестовому номеру (SCR-V02; FR-REG-002, FR-REG-009, FR-REG-010, FR-REG-050, FR-REG-051, NFR-SEC-001).
// a: { phone, code, consent }. Счёт неверных кодов — в state.codes по номеру; время — в момент нажатия.
// При успехе — вход (session) и время согласия у пользователя (FR-REG-010; версии текста согласия в прототипе нет).
// Отозванное согласие вход с отметкой возвращает, а снятое при отзыве — нет: FR-REG-096, FR-REG-097 (rules/consent.js, consentOnLogin;
// замечание SA-10; решено D-244, пункт 1 (прочтение оркестратором ответа «все утверждаю»; владельцу названо)). Блокировка остаётся.
// Своё действие экрана — без scope: экран входа перерисовывается.
export function login(store, a) {
  const at = store.clock.now();
  const r = loginAttempt(a, { numbers: TEST_NUMBERS, codes: store.get().codes || {}, at: at, p: PARAMS });
  store.update(function (s) {
    if (!s.codes) s.codes = {};
    if (r.key && r.rec) s.codes[r.key] = r.rec;
    if (r.ok) {
      s.session = { phone: r.number.phone, userId: r.number.userId };
      s.world = consentOnLogin(s.world, r.number.userId, at);
    }
  });
  return r;
}

// «Выйти» и «Выйти на всех устройствах» (SCR-C01-E24, E25; FR-CAB-020, FR-CAB-021): вход стёрт. В прототипе других
// устройств нет, поэтому обе кнопки делают одно (prototype.md, 2.1, UF-C02). Экран после этого переходит на SCR-V02 с
// заменой записи (FR-CAB-022) — это делает экран через ctx.go; оболочка и сама откроет вход на месте экрана вошедшего.
export function logout(store) {
  store.update(function (s) { s.session = { phone: null, userId: null }; });
}

// Черновик нового лота (SCR-S04-E20 «Начать съёмку»; FR-LOT-069, FR-PRT-001). Берёт выбранную категорию и принятый адрес
// из state.ui.newLot (их кладут SCR-S02 и SCR-S03), время — в момент нажатия. a: { sellerId }.
// Повторное нажатие по тому же новому лоту второго черновика не создаёт (AT-LOT-164): ответ { ok, again: true, lot }.
// После создания ui.newLot = { draftId }: категории и адреса в нём больше нет — они в черновике (NFR-PDN-024).
// Причины отказа — rules/lots.js, createDraft: blocked, revoked, no_category, address_not_accepted.
export function createDraft(store, a) {
  const s = store.get();
  const nl = s.ui.newLot || {};
  const existing = nl.draftId ? findLot(s.world, nl.draftId) : null;
  if (existing && existing.state === 'draft' && existing.sellerId === a.sellerId) return { ok: true, again: true, lot: existing };
  const at = store.clock.now();
  const r = Lots.createDraft(s.world, {
    sellerId: a.sellerId, categoryId: nl.categoryId || null, address: nl.address || null, floor: nl.floor, liftFits: nl.liftFits,
    sellerDelivers: nl.sellerDelivers, at: at, protocol: { id: PROTOCOL.id, version: PROTOCOL.version }
  }, { p: PARAMS, catalog: CATALOG, flags: CatalogFlags });
  if (!r.ok) return r;
  store.update(function (st) {
    st.world = r.world;
    st.ui.newLot = { draftId: r.lot.id };
  }, { scope: { lotIds: [r.lot.id], userIds: [a.sellerId] } });
  return r;
}

// Продавец удаляет свой черновик (SCR-S01-E23; FR-LOT-044): черновик и его снимки и видео в памяти вкладки.
// a: { lotId, sellerId }. Причины отказа — rules/lots.js, deleteDraft.
export function deleteDraft(store, a) {
  const r = Lots.deleteDraft(store.get().world, a.lotId, a.sellerId);
  if (!r.ok) return r;
  r.mediaIds.forEach(function (id) { store.media.remove(id); });
  store.update(function (st) { st.world = r.world; }, { scope: { lotIds: [a.lotId], userIds: [a.sellerId] } });
  return r;
}

// Ответ шага съёмки (SCR-S05; FR-PRT-001, FR-LOT-045): a: { lotId, stepId, answer, quiet }. answer === null — ответа нет.
// Время изменения черновика — момент нажатия. Файлы прежнего ответа, которых нет в новом, стираются из памяти вкладки
// (снимок заменён, «Переснять»; capture-check.md, раздел 9, пункт 3). Журнала «последний обязательный шаг» здесь нет: его
// пишет leaveStep — при уходе с шага (замечание SB-06).
// quiet — без перерисовки (набор текста в поле шага). Своё действие экрана съёмки — без scope: экран перерисовывается.
export function saveAnswer(store, a) {
  const s = store.get();
  const lot = findLot(s.world, a.lotId);
  const next = Capture.setAnswer(lot, a.stepId, a.answer, store.clock.now());
  if (!next) return { ok: false, reason: lot ? 'not_draft' : 'no_lot' };
  const keep = Capture.mediaIdsOf(a.answer);
  Capture.mediaIdsOf(lot.report.answers[a.stepId]).forEach(function (id) { if (keep.indexOf(id) < 0) store.media.remove(id); });
  store.update(function (st) {
    st.world = Object.assign({}, st.world, { lots: st.world.lots.map(function (l) { return l.id === next.id ? next : l; }) });
  }, a.quiet ? { quiet: true } : undefined);
  return { ok: true, lot: next };
}

// Уход с шага съёмки («Дальше», «Назад», «Завершить», пропуск, уход с экрана; SCR-S05). Если все обязательные шаги
// выполнены, журнал встречи записывает «Завершён последний обязательный шаг съёмки» (prototype.md, 8.5; D-225) — один раз на
// черновик: не при наборе текста в поле и не снова, если человек стёр ответ и написал заново (замечание SB-06).
// a: { lotId }. Время записи — момент ухода с шага.
export function leaveStep(store, a) {
  const s = store.get();
  const lot = findLot(s.world, a.lotId);
  if (!lot || lot.state !== 'draft' || !Capture.protocolComplete(PROTOCOL, lot.report.answers)) return false;
  if (s.journal.some(function (j) { return j.type === 'last_step' && j.lotId === a.lotId; })) return false;
  store.journal({ type: 'last_step', lotId: a.lotId });
  return true;
}

// «Опубликовать» (SCR-S07-E20; FR-LOT-015, FR-LOT-014, FR-LOT-075; rules/lots.js, publishDraft). Время — момент нажатия.
// a: { lotId, sellerId, minInput, buyNowInput, rulesChecked, rightChecked }. Файлы скрытых условных шагов стираются из
// памяти вкладки (FR-PRT-030). scope — лот и продавец: кабинет и «Требуют действия» узнают о новом лоте на торгах.
export function publishLot(store, a) {
  const at = store.clock.now();
  const r = Lots.publishDraft(store.get().world, Object.assign({}, a, { at: at }), { p: PARAMS, protocol: PROTOCOL, catalog: CATALOG, flags: CatalogFlags });
  if (!r.ok) return r;
  r.mediaIds.forEach(function (id) { store.media.remove(id); });
  store.update(function (st) { st.world = r.world; }, { scope: { lotIds: [a.lotId], userIds: [a.sellerId] } });
  return r;
}

// ---------------------------------------------------------------- непроданный лот (SCR-S10, SCR-S07-E21, SCR-S11; UF-S06)
// Время — момент нажатия; scope — лот и продавец: кабинет и экраны лота перерисовываются по своим событиям (README, раздел 5).

// «Выставить снова» (SCR-S07-E21; FR-LOT-039, FR-LOT-040, FR-LOT-061, FR-LOT-084, FR-BLK-018; rules/lots.js, relistLot).
// a: { lotId, sellerId, minInput, buyNowInput, rulesChecked }. Отметка о праве распоряжаться техникой не передаётся и не нужна.
export function relistLot(store, a) {
  const at = store.clock.now();
  const r = Lots.relistLot(store.get().world, Object.assign({}, a, { at: at }), { p: PARAMS });
  if (!r.ok) return r;
  store.update(function (st) { st.world = r.world; }, { scope: { lotIds: [a.lotId], userIds: [a.sellerId] } });
  return r;
}

// «Закрыть» (SCR-S10-E21; FR-LOT-042; rules/lots.js, closeUnsold). a: { lotId, sellerId }.
export function closeLot(store, a) {
  const r = Lots.closeUnsold(store.get().world, Object.assign({}, a, { at: store.clock.now() }));
  if (!r.ok) return r;
  store.update(function (st) { st.world = r.world; }, { scope: { lotIds: [a.lotId], userIds: [a.sellerId] } });
  return r;
}

// «Оформить заказ» на утилизацию (SCR-S11-E23; FR-ADM-046, D-217; rules/utilization.js). a: { lotId, sellerId, from, days }.
// Пока оплата заказов на утилизацию выключена (раздел 4.3), заказ учебный: мир не меняется — ни заказа, ни оплаты, лот «Не продан».
export function orderUtilization(store, a) {
  return Util.orderUtilization(store.get().world, Object.assign({}, a, { at: store.clock.now() }), { p: PARAMS, catalog: CATALOG, flags: CatalogFlags });
}

// ---------------------------------------------------------------- лот на торгах (SCR-S08; UF-S04; rules/live.js)
// Вопросы, ответы, условия, снятие, жалоба и её итоги. Время — момент нажатия (store.clock.now()); scope — лот и получатели
// уведомлений: так экран лота, раздел уведомлений и кабинет перерисовываются по своим событиям (README, раздел 5).

function runLive(store, rule, a) {
  const at = store.clock.now();
  const r = rule(store.get().world, Object.assign({}, a, { at: at }), PARAMS);
  if (!r.ok) return r;
  store.update(function (s) { s.world = r.world; }, { scope: { lotIds: r.lotIds, userIds: r.userIds } });
  return r;
}

// FR-QNA-001…FR-QNA-013: вопрос по лоту. a: { lotId, authorId, text }. Ответ: { ok, reason?, n?, question, hidden }.
export function askQuestion(store, a) { return runLive(store, Live.askQuestion, a); }

// FR-QNA-005…FR-QNA-017: ответ продавца. a: { lotId, questionId, sellerId, text }. Ответ: { ok, reason?, n?, hidden }.
export function answerQuestion(store, a) { return runLive(store, Live.answerQuestion, a); }

// FR-LOT-027, FR-LOT-028: снизить или убрать минимальную цену. a: { lotId, sellerId, input } (пусто — убрать).
export function changeMinPrice(store, a) { return runLive(store, Live.changeMinPrice, a); }

// FR-LOT-029, FR-LOT-030: «купить сейчас», пока ставок нет. a: { lotId, sellerId, input } (пусто — убрать).
export function changeBuyNow(store, a) { return runLive(store, Live.changeBuyNow, a); }

// FR-LOT-024…FR-LOT-026: снять лот без ставок. a: { lotId, sellerId }.
export function withdrawLot(store, a) { return runLive(store, Live.withdrawLot, a); }

// FR-LOT-046…FR-LOT-052: жалоба на лот. a: { lotId, buyerId, reasonTextId }.
export function complain(store, a) { return runLive(store, Live.complain, a); }

// FR-ADM-033…FR-ADM-035, FR-LOT-051: итог проверки жалобы (решение сотрудника — на экране ведущего, 8.3).
// a: { lotId, result: 'lot_removed' | 'media_hidden' | 'question_hidden' | 'rejected', reasonTextId? }.
export function resolveComplaint(store, a) { return runLive(store, Live.resolveComplaint, a); }

// (Отметка «допущен» с экрана ведущего — lead.js, admitWorld: уведомление FR-NTF-094.)

// ---------------------------------------------------------------- сделка (SCR-S12, SCR-S13; шаг С4; rules/deals.js, rules/cards.js)
// Время — момент нажатия; scope — сделка, её лот и получатели уведомлений (README, раздел 5). Ответ — как у rules/deals.js.

function runDeal(store, rule, a) {
  const at = store.clock.now();
  const before = store.get().world;
  const r = rule(before, Object.assign({}, a, { at: at }), PARAMS);
  if (!r.ok) return r;
  const userIds = (r.userIds || []).slice();
  (r.world.notifications || []).slice((before.notifications || []).length).forEach(function (n) {
    (n.to || []).forEach(function (u) { if (userIds.indexOf(u) < 0) userIds.push(u); });
  });
  store.update(function (s) { s.world = r.world; }, { scope: { lotIds: r.lotIds, dealIds: r.dealIds, userIds: userIds } });
  return r;
}

// FR-PAY-057: исход учебного платежа (экран ведущего, TXT-VED-21…26). a: { paymentId, outcome: 'ok' | 'declined' }.
export function resolvePayment(store, a) { return runDeal(store, Deals.resolvePayment, a); }
// FR-PAY-006, FR-PAY-009: оплата по ссылке (покупатель, SCR-B06). a: { dealId, buyerId }.
export function payByLink(store, a) { return runDeal(store, Deals.payByLink, a); }
// FR-HND-001, FR-HND-002 (TXT-VED-45, 46): способ получения. a: { dealId, buyerId, method, address? }. Адрес учебного покупателя для
// «продавец привезёт сам» — data/points.js, LEARNING_BUYER_ADDRESS.
// Учебный адрес подставляется только учебному покупателю экрана ведущего (TXT-VED-46): участник-покупатель указывает адрес, этаж и лифт сам
// на SCR-B05-E05 (FR-HND-005; шаг Б2), без адреса правило отказывает.
export function chooseMethod(store, a) {
  const learning = LEARNING_BUYERS.indexOf(a.buyerId) >= 0;
  const address = a.method === 'seller_delivers' && !a.address && learning ? LEARNING_BUYER_ADDRESS : a.address;
  return runDeal(store, Deals.chooseMethod, Object.assign({}, a, { address: address || null }));
}
// FR-DEAL-008, FR-DEAL-053 (SCR-B05-E23): «Отказаться от оплаты» в «Ожидает оплаты» — «Отменена: не оплачена». a: { dealId, buyerId }.
export function refusePayment(store, a) { return runDeal(store, Deals.refusePayment, a); }
// FR-HND-009, FR-HND-010 (SCR-S12-E20): «Передал покупателю» с фото. a: { dealId, sellerId, media }.
export function markHandover(store, a) { return runDeal(store, Deals.markHandover, a); }
// FR-HND-013 (TXT-VED-47): «Получил, претензий нет». a: { dealId, buyerId }.
export function confirmReceipt(store, a) { return runDeal(store, Deals.confirmReceipt, a); }
// FR-DSP-001, FR-HND-025 (TXT-VED-48): претензия или отказ принять технику. a: { dealId, buyerId, caseTextId, media }.
export function fileClaim(store, a) { return runDeal(store, Deals.fileClaim, a); }
// FR-HND-017 (TXT-VED-50): «Техника мне не передана». a: { dealId, buyerId }.
export function notReceived(store, a) { return runDeal(store, Deals.notReceived, a); }
// FR-HND-020 (SCR-S12-E21, TXT-VED-49): предложить продление. a: { dealId, by }.
export function proposeExtension(store, a) { return runDeal(store, Deals.proposeExtension, a); }
// FR-HND-021, FR-HND-034 (SCR-S12-E22, E23): ответ на продление. a: { dealId, by, accept }.
export function answerExtension(store, a) { return runDeal(store, Deals.answerExtension, a); }
// FR-HND-018 (SCR-S12-E24, E25). a: { dealId, by, kind: 'no_show' | 'no_answer' }.
export function markOther(store, a) { return runDeal(store, Deals.markOther, a); }
// FR-DEAL-010 (SCR-S12-E26). a: { dealId, sellerId }.
export function sellerRefuse(store, a) { return runDeal(store, Deals.sellerRefuse, a); }
// Шаг Б3 — действия покупателя на SCR-B07…B09 (rules/deals.js). FR-DEAL-012, FR-DEAL-013 (SCR-B07-E26): «Отказаться от сделки». a: { dealId, buyerId }.
export function refuseDeal(store, a) { return runDeal(store, Deals.buyerRefuse, a); }
// FR-DSP-012, FR-DSP-018 (SCR-B09-E21): «Отозвать претензию». a: { dealId, buyerId }.
export function withdrawClaim(store, a) { return runDeal(store, Deals.withdrawClaim, a); }
// FR-DSP-016, FR-BLK-035 (SCR-B09-E22): «Продавец забрал технику». a: { dealId, buyerId }.
export function sellerTookBack(store, a) { return runDeal(store, Deals.sellerTookBack, a); }
// FR-DSP-010, FR-DSP-011, FR-DSP-018 (TXT-VED-32, 33). a: { dealId, confirm }.
export function decideDispute(store, a) { return runDeal(store, Deals.decideDispute, a); }
// FR-DEAL-022…FR-DEAL-025, FR-DEAL-035 (TXT-VED-34…38). a: { dealId, result }.
export function decideReview(store, a) { return runDeal(store, Deals.decideReview, a); }
// FR-HND-028 (SCR-S12-E27). a: { dealId, sellerId, handedAt, media }.
export function attachEvidence(store, a) { return runDeal(store, Deals.attachEvidence, a); }
// FR-DSP-007 (SCR-S13-E20, E21). a: { dealId, sellerId, text?, media? }.
export function addExplanation(store, a) { return runDeal(store, Deals.addExplanation, a); }
// FR-PAY-059, FR-PAY-024 (SCR-C03-E20). a: { userId, kind: 'pay' | 'payout' }. Ответ — и digits.
export function bindCard(store, a) { return runDeal(store, Cards.bindCard, a); }
// FR-REG-041 (SCR-C01-E21). a: { userId, digits }.
export function unbindCard(store, a) { return runDeal(store, Cards.unbindCard, a); }

// Отзыв согласия (SCR-C01-E28; FR-REG-011, FR-REG-055, FR-REG-058, FR-REG-060…FR-REG-064, FR-REG-069, FR-REG-070).
// a: { userId }. Тем же действием пользуется экран ведущего («Отозвать согласие участника», prototype.md, 8.6).
export function revokeConsent(store, a) {
  const at = store.clock.now();
  const r = revokeConsentWorld(store.get().world, a.userId, at);
  if (!r.ok) return r;
  store.update(function (s) { s.world = r.world; }, { scope: { lotIds: r.lotIds, userIds: r.userIds } });
  return r;
}

// Блокировка сотрудником (на экране ведущего — «Заблокировать учётную запись участника», TXT-VED-66, prototype.md, 8.6; решение
// оркестратора О-71): FR-BLK-008, FR-BLK-015…FR-BLK-017, FR-BLK-029, FR-BLK-030, FR-NTF-065 (rules/consent.js, blockUser).
// a: { userId, reasonTextId } — причина — номер текста TXT-COM-BLOCKED-WHY-…. Причины отказа: no_user, already_blocked.
export function blockUser(store, a) {
  const at = store.clock.now();
  const r = blockUserWorld(store.get().world, a.userId, at, a.reasonTextId);
  if (!r.ok) return r;
  store.update(function (s) { s.world = r.world; }, { scope: { lotIds: r.lotIds, userIds: r.userIds } });
  return r;
}
