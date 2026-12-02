// Экран ведущего (prototype.md, раздел 8): инструмент встречи, а не экран продукта. Открывается поверх
// экрана участника; подписи — TXT-VED-NN из раздела 8.7 (data/lead-texts.js), дословно.
//
// Сделано: возврат к экрану участника, «Начать встречу заново» с подтверждением (8.1); время площадки и сдвиги
// вперёд, к окончанию торгов «этого лота», список того, что произошло (8.2); «Отметить «допущен»» — только для
// учебного покупателя 03 — и переключатель исхода платежей (8.3); «Закончить торги этого лота» (8.4); журнал
// встречи (8.5); раздел «Для проверки прототипа» — пометки вида к пилоту, блокировка, отзыв согласия, пустая
// лента, ошибка проверки адреса (8.6). Отказ правил — строкой TXT-VED-72 с причиной TXT-VED-87…99 (8.7).
// Шаг С3: другая сторона на лоте участника-продавца — 41…44 (ставка, «купить сейчас», вопрос, жалоба); итоги жалобы 28…31;
// точки «Лот на торгах» (60) и «Торги закончились» с выбором исхода (61). Все — через actions.js.
// Шаг С4: сделка участника-продавца — исходы платежей 21…26 и переключатель 27, спор 32, 33, разбор срыва 34…38, покупатель 45…50,
// «К концу ближайшего срока по сделке» (16), точка «Претензия покупателя» (62); правила — rules/deals.js через actions.js.
// Шаг С5: точка «Без ставок» (63) — лот участника без ставок кончается «Не продан» с одной отметкой «только на утилизацию».
// Шаг Ф2б (решения оркестратора О-57, О-59, О-67): точки 60…63 — свой лот, если годится, иначе новый учебный «лот участника» (runPoint;
// prototype.md, 4.5, 8.4), у 61 — три кнопки исхода 104…106, строка «от какого лота» (107, 108); кнопки 101…103; отказы 109…114.
// Шаг Б1 (экраны покупателя до ставки): 52 «Продавец ответил на вопрос» (sellerAnswer; отказы 87, 116, 89), 65 «Лот у потолка» — новый
// лот (ceilingLot), итоги жалобы 28…31 без открытого лота — по лоту последней жалобы участника на проверке (complaintTarget; 8.3), «Лот
// снят» у лота «В сделке» — причина 115; переключатель 68 читает лента SCR-B01 (lead.emptyFeed).
// Шаг Б2 (ставка, победа, оплата): 51 «Учебный участник перебивает ставку» (outbidParticipant), 53 и 54 — решение продавца по лучшей
// ставке (sellerDecision; срок решения прошёл — тоже 93).
// Шаг Б3 (сделка покупателя): 55…57 — Тестовый Продавец в сделке участника-покупателя (sellerAct: «Передал покупателю» с учебным фото,
// продление, отказ от сделки); точка 64 «Техника у покупателя» (techAtBuyer: своя сделка участника, если способ он выбрал сам, иначе учебная
// сделка, prototype.md 4.5, выбор 26; строка 117 или 118); точки 60…63 по решениям оркестратора О-73 (на своей сделке участника отметку
// «Передал» за него не ставит никто) и О-76 (последний учебный лот берётся снова, если годится). Кнопки покупателя 45…50, 101…103 — только в
// сделке участника-продавца, кнопки продавца 55…57 — только в сделке участника-покупателя: решение участника за него не принимается (О-57),
// иначе отказ 88. Заготовок на экране ведущего больше нет.
// Шаг Г2 (prototype.md, 8.2, 8.4, 8.7, 2026-11-29): 121 и 122 — ответ Тестового Продавца на продление, которое предложил участник-покупатель
// (sellerExtension; О-89; нет предложения участника — 114); 52, 53, 54 на лоте самого участника встречи — отказ 123 (participant_lot; О-92;
// проверка раньше 116 и 93); строка «Тестовый Продавец выставил лот № … снова» (TXT-VED-120) в списке «что произошло» (eventLine; О-88).

import { h, clear } from './ui/dom.js';
import * as C from './ui/components.js';
import { t, lotStateWord } from './ui/text.js';
import { runDue, applyOutcome } from './scheduler.js';
import { PARAMS } from './data/params.js';
import { POINTS, LEARNING_BUYERS, LEARNING_SELLER, COMPLAINT_RESULTS, OTHER_SIDE_TEXTS, LEARNING_PHOTO } from './data/points.js';
import * as Deals from './rules/deals.js';
import { nearestDealDeadline } from './rules/deadlines.js';
import { FRAUD_CASES } from './rules/deals.js';
import { PROTOCOL } from './data/protocol.js';
import { TEST_NUMBERS } from './data/numbers.js';
import { leadClockParts, formatMoment, formatMomentSeconds } from './time.js';
import { scopeOf } from './ticker.js';
import * as Actions from './actions.js';
import { minAllowedBid, currentPrice, buyNowAvailable, endAuction } from './rules/auction.js';
import { priceCeiling } from './rules/money.js';
import { pendingComplaint, visibleQuestions, bidByUser, buyNowByUser } from './rules/live.js';
import { needsRules, nextLotNumber, relistNoBidLots } from './rules/lots.js';
import { addNotice } from './rules/notices.js';
import { startAuction } from './rules/auction.js';
import { TRAINING_LOT } from './data/points.js';
import { ADDRESSES } from './data/addresses.js';
import { report as trainingReport, ceilingLotBase, trainingDealLotBase } from './data/world.js';

const MIN = 60 * 1000;
const H = 60 * MIN;
// Учебная причина блокировки с экрана ведущего (8.6; FR-BLK-009): «иное нарушение правил площадки».
const BLOCK_REASON = 'TXT-COM-BLOCKED-WHY-OTHER';

// ---------------------------------------------------------------- другая сторона и точки сценария (8.4; шаг С3)
// Каждое действие другой стороны идёт через те же правила, что действие участника (actions.js); отказ — причиной правил,
// на экране ведущего — строкой TXT-VED-72 (REFUSAL_TEXT ниже). Функции принимают хранилище (и часы) — их проверяет node.

function findLotIn(world, id) {
  return (world.lots || []).filter(function (l) { return l.id === id; })[0] || null;
}

// «От следующего «Участника N»» (TXT-VED-41): учебный покупатель, который ещё не ставил в этих торгах (новый номер); если
// ставили все — первый, кто сейчас не лидирует.
export function pickBidder(lot) {
  const bidders = (lot.bids || []).map(function (b) { return b.bidderId; });
  const fresh = LEARNING_BUYERS.filter(function (u) { return bidders.indexOf(u) < 0 && u !== lot.sellerId; })[0];
  if (fresh) return fresh;
  const leader = bidders.length ? bidders[bidders.length - 1] : null;
  return LEARNING_BUYERS.filter(function (u) { return u !== leader && u !== lot.sellerId; })[0] || null;
}

// Автор вопроса (TXT-VED-43): учебный покупатель, который ещё не спрашивал по этому лоту, иначе первый.
function pickAsker(lot) {
  const asked = (lot.questions || []).map(function (q) { return q.authorId; });
  return LEARNING_BUYERS.filter(function (u) { return asked.indexOf(u) < 0; })[0] || LEARNING_BUYERS[0];
}

// Автор жалобы (TXT-VED-44): один покупатель жалуется на лот один раз (FR-LOT-052) — учебный покупатель, который ещё не
// жаловался; кончились — null (кнопка недоступна: подписи для такого отказа в разделе 8.7 нет).
export function pickComplainer(lot) {
  const done = (lot.complaints || []).map(function (c) { return c.by; });
  return LEARNING_BUYERS.filter(function (u) { return done.indexOf(u) < 0; })[0] || null;
}

// «Учебный покупатель ставит» (TXT-VED-41): наименьшая допустимая сумма (FR-AUC-003, FR-AUC-005, FR-AUC-029).
export function learningBid(store, lotId) {
  const lot = findLotIn(store.get().world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot' };
  return Actions.placeBid(store, { lotId: lotId, bidderId: pickBidder(lot), amountK: minAllowedBid(lot) });
}

// «Учебный покупатель купил сейчас» (TXT-VED-42).
export function learningBuyNow(store, lotId) {
  const lot = findLotIn(store.get().world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot' };
  return Actions.buyNow(store, { lotId: lotId, buyerId: pickBidder(lot) });
}

// «Учебный покупатель задал вопрос» (TXT-VED-43): слова — TXT-PROTO-Q-SELLER (учебные данные texts.yaml).
export function learningQuestion(store, lotId) {
  const lot = findLotIn(store.get().world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot' };
  return Actions.askQuestion(store, { lotId: lotId, authorId: pickAsker(lot), text: t('TXT-PROTO-Q-SELLER') });
}

// «Учебный покупатель пожаловался на лот» (TXT-VED-44): единственная причина первой версии (FR-LOT-047; OTHER_SIDE_TEXTS). Жалуется
// следующий учебный покупатель, который ещё не жаловался (FR-LOT-052); на лот «В сделке» — учебный покупатель этой сделки (8.4;
// FR-LOT-063, D-136). Жаловаться некому — repeat (TXT-VED-110).
export function learningComplaint(store, lotId) {
  const world = store.get().world;
  const lot = findLotIn(world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot' };
  let by = pickComplainer(lot);
  if (lot.state === 'in_deal') {
    const deal = Deals.lastDealOfLot(world, lot.id);
    const done = (lot.complaints || []).map(function (c) { return c.by; });
    by = deal && LEARNING_BUYERS.indexOf(deal.buyerId) >= 0 && done.indexOf(deal.buyerId) < 0 ? deal.buyerId : null;
  }
  if (!by) return { ok: false, reason: 'repeat' };
  return Actions.complain(store, { lotId: lotId, buyerId: by, reasonTextId: OTHER_SIDE_TEXTS.complaintReason });
}

// Итог жалобы (TXT-VED-28…31; 8.3): у «Лот снят» причина — «персональные данные в съёмке» (OTHER_SIDE_TEXTS.withdrawReason). Жалобы на
// проверке нет — no_complaint (TXT-VED-109); «Вопрос скрыт» у лота без вопросов — no_questions (TXT-VED-113).
export function staffComplaint(store, lotId, textId) {
  const result = COMPLAINT_RESULTS[textId];
  return Actions.resolveComplaint(store, { lotId: lotId, result: result, reasonTextId: result === 'lot_removed' ? OTHER_SIDE_TEXTS.withdrawReason : undefined });
}

// «Продавец ответил на вопрос» (TXT-VED-52; prototype.md, 8.4): Тестовый Продавец отвечает на последний вопрос участника (вошедшего на экране
// участника) по этому лоту, на который ещё нет ответа; слова — TXT-PROTO-A-BUYER. Тем же правилом, что ответ продавца на SCR-S08
// (Actions.answerQuestion: фильтр контактов, уведомление автору FR-NTF-033). Отказы: у участника нет вопроса без ответа — no_own_question
// (TXT-VED-116); торги не идут — not_trading (TXT-VED-89; FR-QNA-015). Лот не открыт (87) проверяет экран ведущего.
// Шаг Г2 (О-92): лот выставил сам участник встречи — participant_lot (TXT-VED-123), раньше 116: на вопрос по своему лоту отвечает он сам.
export function sellerAnswer(store, lotId) {
  const s = store.get();
  const lot = findLotIn(s.world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot' };
  if (isParticipant(lot.sellerId)) return { ok: false, reason: 'participant_lot' };
  const uid = s.session.userId;
  const mine = visibleQuestions(lot).filter(function (q) { return uid && q.authorId === uid && !q.answer; });
  if (!mine.length) return { ok: false, reason: 'no_own_question' };
  return Actions.answerQuestion(store, { lotId: lotId, questionId: mine[mine.length - 1].id, sellerId: lot.sellerId, text: t('TXT-PROTO-A-BUYER') });
}

// «Учебный участник перебивает ставку» (TXT-VED-51; prototype.md, 8.4; шаг Б2): ставит первый по порядку из Тестовых Покупателей 1…3, кто
// сейчас не лидирует, наименьшую допустимую сумму (FR-AUC-005; у потолка — потолок, и торги заканчиваются, FR-AUC-029, FR-AUC-030); метка
// «Участник N» — его прежняя в этих торгах или следующая свободная (FR-AUC-038). Тем же правилом, что ставка участника (Actions.placeBid):
// перебитому — FR-NTF-018, при первом продлении — FR-NTF-019. Отказы правил: торги закончились — ended (89), лот скрыт — hidden (90),
// следующая ставка выше потолка — above_ceiling (92). Лот не открыт (87) проверяет экран ведущего.
export function outbidParticipant(store, lotId) {
  const lot = findLotIn(store.get().world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot' };
  const leader = (lot.bids || []).length ? lot.bids[lot.bids.length - 1].bidderId : null;
  const by = LEARNING_BUYERS.filter(function (u) { return u !== leader && u !== lot.sellerId; })[0];
  return Actions.placeBid(store, { lotId: lotId, bidderId: by, amountK: minAllowedBid(lot) });
}

// «Продавец принял ставку», «Продавец отклонил ставку» (TXT-VED-53, 54; 8.4; шаг Б2): решение по лучшей ставке, когда лот ждёт решения
// продавца (FR-LOT-034, FR-LOT-036) — тем же правилом, что «Принять» и «Отклонить» продавца (Actions.sellerDecide): «принял» — сделка
// «согласие продавца» и уведомление покупателю (FR-NTF-039), «отклонил» — «Не продан» и «сделки не будет» (FR-NTF-022). Лот не ждёт решения,
// в том числе потому, что срок решения уже прошёл, — not_awaiting (93; 8.7: срок решения — тоже «не ждёт», а не 95). Шаг Г2 (О-92; BA-05):
// лот выставил сам участник встречи (свой или его учебный «лот участника») — participant_lot (TXT-VED-123), проверка раньше 93.
export function sellerDecision(store, lotId, accept) {
  const lot = findLotIn(store.get().world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot' };
  if (isParticipant(lot.sellerId)) return { ok: false, reason: 'participant_lot' };
  const r = Actions.sellerDecide(store, { lotId: lotId, accept: accept });
  if (!r.ok && r.reason === 'late') return { ok: false, reason: 'not_awaiting' };
  return r;
}

// Лот для итогов жалобы 28…31 (prototype.md, 8.3, 2026-11-29): лот, открытый на экране участника; если лот не открыт — лот последней жалобы
// участника, которая ещё на проверке (после отправки жалобы лот скрыт, и участник к его карточке вернуться не может, FR-LOT-048). Нет — null.
export function complaintTarget(state) {
  const open = contextLot(state);
  if (open) return open;
  const uid = state.session && state.session.userId;
  if (!uid) return null;
  const mine = (state.world.lots || []).map(function (l) { return { lot: l, c: pendingComplaint(l) }; })
    .filter(function (x) { return x.c && x.c.by === uid; })
    .sort(function (a, b) { return b.c.at - a.c.at; });
  return mine.length ? mine[0].lot : null;
}

// «Лот у потолка» (TXT-VED-65; prototype.md, 4.5, 8.6): новый учебный лот Тестового Продавца со следующим номером, как Л1, «купить сейчас»
// 136 363 ₽ (data/world.js, ceilingLotBase). Время не двигает, отказа нет; нажатая повторно, создаёт ещё один. Ответ: { world, lot }.
export function ceilingLot(world, at, p) {
  const seq = Object.assign({}, world.seq || {});
  seq.lot = (seq.lot || 0) + 1;
  const lot = ceilingLotBase('U' + seq.lot, nextLotNumber(world), at, p);
  return { world: Object.assign({}, world, { seq: seq, lots: (world.lots || []).concat([lot]) }), lot: lot };
}

// Участник-продавец встречи (раздел 4.2: +7 000 000-00-01).
const PARTICIPANT_SELLER = TEST_NUMBERS[0].userId;

function participantUser(world) {
  return (world.users || []).filter(function (u) { return u.id === PARTICIPANT_SELLER; })[0] || null;
}

// «Свой лот участника» для точек 60…63 (8.4; О-57): последний лот, который участник-продавец опубликовал сам; учебные лоты участника
// (training) сюда не входят — их публиковал не он. Нет — null.
export function participantLot(world) {
  return (world.lots || []).filter(function (l) { return l.sellerId === PARTICIPANT_SELLER && !l.training && l.publishedAt !== undefined && l.publishedAt !== null; })
    .sort(function (a, b) { return b.publishedAt - a.publishedAt; })[0] || null;
}

// Учебный «лот участника» (раздел 4.5; О-57; data/points.js, TRAINING_LOT): новый лот участника-продавца со следующим номером, торги
// 24 часа от момента at. Принятие правил и отметка о праве не записываются: это действия самого участника. Ответ: { world, lot }.
export function trainingParticipantLot(world, at, p) {
  const seq = Object.assign({}, world.seq || {});
  seq.lot = (seq.lot || 0) + 1;
  const id = 'U' + seq.lot;
  const home = ADDRESSES.filter(function (a) { return a.id === TRAINING_LOT.addressId; })[0];
  const base = {
    id: id, number: nextLotNumber(world), sellerId: PARTICIPANT_SELLER, categoryId: TRAINING_LOT.categoryId, district: home.district,
    address: { text: home.text, floor: null, liftFits: null, atEntrance: false }, sellerDelivers: null, createdAt: at, changedAt: at,
    report: trainingReport(TRAINING_LOT.mediaLotId, TRAINING_LOT.working, TRAINING_LOT.appearance),
    minPriceK: TRAINING_LOT.minPriceK, buyNowK: TRAINING_LOT.buyNowK, questions: [], bids: [], utilMarks: [], hidden: false,
    publishedAt: at, stateAt: null, training: true
  };
  const lot = startAuction(base, at, p);
  return { world: Object.assign({}, world, { seq: seq, lots: (world.lots || []).concat([lot]) }), lot: lot };
}

function trading(lot, now) {
  return lot.state === 'on_auction' && !lot.hidden && (now === undefined || lot.endsAt > now);
}

// Точка «Торги закончились» (TXT-VED-61, 8.4): исходы, возможные при условиях лота (FR-AUC-026, FR-LOT-033, FR-LOT-031):
//   binding — с минимальной ценой: ставка не ниже неё (не выше потолка) или она уже достигнута; без минимальной — «купить сейчас»,
//     если цена задана и ещё не достигнута;
//   seller_decision — минимальной цены нет, или следующая ставка (или уже лучшая) ниже неё;
//   no_bids — ставок нет.
// now — момент проверки: торги, чьё окончание уже наступило, исходов не дают (не задан — не проверяется).
export function endingOptions(lot, now) {
  if (!trading(lot, now)) return [];
  const cur = currentPrice(lot);
  const min = lot.minPriceK === undefined ? null : lot.minPriceK;
  const out = [];
  const reachable = min !== null && ((cur !== null && cur >= min) || Math.max(minAllowedBid(lot), min) <= priceCeiling(lot.snapshot));
  if (reachable || (min === null && buyNowAvailable(lot))) out.push('binding');
  if (min === null || minAllowedBid(lot) < min || (cur !== null && cur < min)) out.push('seller_decision');
  if (!lot.bids.length) out.push('no_bids');
  return out;
}

// «Свой лот годится, если» (8.4, таблица; О-57, О-73). pointId — TXT-VED-60…63; kind — исход точки 61. Проверка ничего не меняет.
// У точки 62 свой лот годится, только если лот «В сделке», сделка «Получена» по отметке «Передал покупателю», которую участник поставил сам,
// и окно претензии идёт (решение оркестратора О-73): на своей сделке участника отметку передачи за него не ставит никто.
export function pointFits(pointId, kind, lot, now, world) {
  if (!lot) return false;
  if (pointId === 'TXT-VED-62') {
    if (lot.state !== 'in_deal') return false;
    const deal = Deals.lastDealOfLot(world, lot.id);
    return !!deal && Deals.receivedByMark(deal) && deal.handover.by === lot.sellerId && now < deal.claimUntil;
  }
  return trainingFits(pointId, kind, lot, now, world);
}

// Годится ли учебный лот участника (8.4; О-57, О-76): тот же столбец «Свой лот годится, если», кроме точки 62 — у учебного лота её строка
// таблицы: «На торгах», не скрыт, обязательная сделка возможна, или «В сделке», а сделка «Ожидает оплаты», «Ожидает передачи» или «Получена»
// с открытым окном претензии (отметку передачи там ставит точка — учебная история, О-73).
export function trainingFits(pointId, kind, lot, now, world) {
  if (!lot) return false;
  switch (pointId) {
    case 'TXT-VED-60': return trading(lot, now) && !lot.bids.length && lot.endsAt - now > 3 * H;
    case 'TXT-VED-61': return endingOptions(lot, now).indexOf(kind) >= 0;
    case 'TXT-VED-62': {
      if (lot.state === 'on_auction') return endingOptions(lot, now).indexOf('binding') >= 0;
      if (lot.state !== 'in_deal') return false;
      const deal = Deals.lastDealOfLot(world, lot.id);
      if (!deal) return false;
      if (deal.state === 'awaiting_payment') {
        const pending = Deals.pendingPayments(world, deal.id).some(function (x) { return x.payment.kind === 'charge' || x.payment.kind === 'link'; });
        return pending || (deal.payLinkUntil !== undefined && deal.payLinkUntil !== null && now < deal.payLinkUntil);
      }
      if (deal.state === 'awaiting_handover') return true;
      return deal.state === 'received' && now < deal.claimUntil;
    }
    case 'TXT-VED-63': return trading(lot, now) && !lot.bids.length;
    default: return false;
  }
}

// Последний учебный «лот участника», который точки создали на этой встрече (О-76); нет — null.
export function lastTrainingLot(world) {
  const list = (world.lots || []).filter(function (l) { return l.training && l.sellerId === PARTICIPANT_SELLER; });
  return list.length ? list[list.length - 1] : null;
}

// Точка 60…63 (8.4; О-57, О-76): участник заблокирован — participant_blocked (TXT-VED-111), отозвал согласие — participant_revoked (112);
// мир не меняется. Иначе по порядку: свой лот, если годится; последний учебный лот участника, если годится; новый учебный лот участника.
// Ответ: { ok, reason?, lotId, number, training }.
export function runPoint(env, pointId, kind) {
  const store = env.store;
  const world = store.get().world;
  const now = env.clock.now();
  const user = participantUser(world);
  if (user && user.blocked) return { ok: false, reason: 'participant_blocked' };
  if (user && user.consentRevoked) return { ok: false, reason: 'participant_revoked' };
  let lot = participantLot(world);
  let training = false;
  let made = null;
  if (!pointFits(pointId, kind, lot, now, world)) {
    training = true;
    const last = lastTrainingLot(world);
    if (trainingFits(pointId, kind, last, now, world)) lot = last;
    else {
      made = trainingParticipantLot(world, now, PARAMS);
      lot = made.lot;
    }
  }
  // Сдвиг времени точки не уводит за срок вывоза сделки, списание по которой ждёт ведущего (8.2; решение оркестратора О-103; 9.22): проверка —
  // до любых изменений, в том числе до создания учебного лота; отказ — причина 125, мир и время прежние.
  const target = pointTarget(made ? made.world : world, pointId, kind, lot, now);
  if (target !== null && shiftBlocked(world, target)) return { ok: false, reason: 'pickup_pending' };
  if (made) store.update(function (s) { s.world = made.world; }, { scope: { lotIds: [made.lot.id], userIds: [PARTICIPANT_SELLER] } });
  let r;
  if (pointId === 'TXT-VED-60') r = pointOnAuction(env, lot.id);
  else if (pointId === 'TXT-VED-61') r = endingRun(env, lot.id, kind);
  else if (pointId === 'TXT-VED-62') r = pointClaim(env, lot.id);
  else r = pointNoBids(env, lot.id);
  if (!r.ok) return r;
  return { ok: true, lotId: lot.id, number: lot.number, training: training, dealId: r.dealId || null };
}

// Первая строка списка «что произошло» после точки (8.2): TXT-VED-107 — свой лот участника, TXT-VED-108 — учебный (прежний или новый);
// после точки 64 (res.deal) — TXT-VED-117 (своя сделка участника-покупателя) или TXT-VED-118 (учебная сделка).
export function pointLine(res) {
  if (res.deal) return t(res.training ? 'TXT-VED-118' : 'TXT-VED-117', [res.number]);
  return t(res.training ? 'TXT-VED-108' : 'TXT-VED-107', [res.number]);
}

// Участник встречи — номер из раздела 4.2 (TEST_NUMBERS), а не учебный покупатель или продавец мира.
function isParticipant(id) {
  return TEST_NUMBERS.some(function (n) { return n.userId === id; });
}

// Сделка участника-продавца, где покупатель — учебный (кнопки 45…50, 101…103). Иначе — решение участника-покупателя за него принимать
// нельзя (О-57): отказ 88 «на экране участника не открыта сделка» (8.4: эти кнопки — «в сделке участника-продавца»).
function learningBuyerDeal(world, dealId) {
  const deal = Deals.findDeal(world, dealId);
  return deal && !isParticipant(deal.buyerId) ? deal : null;
}

// Ответ учебного покупателя на продление, которое предложил участник-продавец (TXT-VED-101, 102; 8.4; О-67; FR-HND-021, FR-HND-034):
// предложения участника, ждущего ответа, нет — no_proposal (TXT-VED-114).
export function buyerExtension(store, dealId, accept) {
  const deal = learningBuyerDeal(store.get().world, dealId);
  if (!deal) return { ok: false, reason: 'no_deal' };
  if (deal.state !== 'awaiting_handover' || !deal.proposal || deal.proposal.by !== deal.sellerId) return { ok: false, reason: 'no_proposal' };
  return Actions.answerExtension(store, { dealId: deal.id, by: deal.buyerId, accept: accept });
}

// «Покупатель оплатил по ссылке» (TXT-VED-103; 8.4; О-67; FR-PAY-008, FR-PAY-009): платёж по ссылке, исход — по переключателю «Исход
// платежей» (8.3). Не ждёт оплаты по ссылке — deal_state (94), окно прошло — late (95).
export function buyerPayLink(store, dealId) {
  const deal = learningBuyerDeal(store.get().world, dealId);
  if (!deal) return { ok: false, reason: 'no_deal' };
  return Actions.payByLink(store, { dealId: deal.id, buyerId: deal.buyerId });
}

// Действия Тестового Продавца в сделке участника-покупателя (TXT-VED-55…57; prototype.md, 8.4; шаг Б3) — через те же правила, что действие
// продавца на SCR-S12. 55 — «Передал покупателю» с учебным фото (LEARNING_PHOTO): «Получена», окно претензии (FR-HND-010, FR-HND-011);
// только в «Ожидает передачи» со способом — иначе 94. 56 — предложение продления на {продление_вывоза} (FR-HND-020): не «Ожидает передачи» —
// 94, продление уже было или предложено — 96, срок вывоза прошёл — 95. 57 — отказ от сделки (FR-DEAL-010): «Отменена по вине продавца»,
// причина «продавец отказался от сделки» (OTHER_SIDE_TEXTS.sellerRefusedReason); в другом состоянии — 94. Сделка не участника-покупателя
// (продавец — участник или покупатель — учебный) — 88.
export function sellerAct(store, dealId, textId) {
  const deal = Deals.findDeal(store.get().world, dealId);
  if (!deal || isParticipant(deal.sellerId) || !isParticipant(deal.buyerId)) return { ok: false, reason: 'no_deal' };
  switch (textId) {
    case 'TXT-VED-55': return Actions.markHandover(store, { dealId: deal.id, sellerId: deal.sellerId, media: LEARNING_PHOTO });
    case 'TXT-VED-56': return Actions.proposeExtension(store, { dealId: deal.id, by: deal.sellerId });
    case 'TXT-VED-57': return Actions.sellerRefuse(store, { dealId: deal.id, sellerId: deal.sellerId });
    default: throw new Error('lead-seller-action-unknown: ' + textId);
  }
}

// Ответ Тестового Продавца на продление, которое предложил участник-покупатель (TXT-VED-121, 122; prototype.md, 8.4; решение оркестратора
// О-89, замечание BB-05; FR-HND-021, FR-HND-022, FR-HND-034) — тем же правилом, что ответ живого продавца (Actions.answerExtension: при
// отказе участнику — FR-NTF-089). Сделка не участника-покупателя — 88; предложения участника, ждущего ответа, нет — no_proposal (114).
export function sellerExtension(store, dealId, accept) {
  const deal = Deals.findDeal(store.get().world, dealId);
  if (!deal || isParticipant(deal.sellerId) || !isParticipant(deal.buyerId)) return { ok: false, reason: 'no_deal' };
  if (deal.state !== 'awaiting_handover' || !deal.proposal || deal.proposal.by !== deal.buyerId) return { ok: false, reason: 'no_proposal' };
  return Actions.answerExtension(store, { dealId: deal.id, by: deal.sellerId, accept: accept });
}

// Участник-покупатель встречи (раздел 4.2: +7 000 000-00-02) — для точки 64, если на экране участника никто не вошёл.
const PARTICIPANT_BUYER = TEST_NUMBERS[1].userId;
// Отказ правил ставки учебной сделки → причина точки 64 (8.7: 111, 112, 119).
const DEAL_POINT_REFUSAL = Object.freeze({ blocked: 'participant_blocked', revoked: 'participant_revoked', not_admitted: 'participant_not_admitted' });

// Учебная сделка участника-покупателя (prototype.md, 4.5, выбор 26; точка 64): новый лот Тестового Продавца (data/world.js,
// trainingDealLotBase), торги которого кончаются в момент at; как часть учебной истории — ставка участника 3 000 ₽ в начале торгов (правилом
// ставки: допуск, блокировка, отзыв согласия — FR-REG-017, FR-REG-044, FR-REG-012), итог «обязательная сделка», списание 3 300 ₽ прошло,
// самовывоз, отметка «Передал покупателю» с учебным фото — «Получена», окно претензии 24 часа. Время не двигается. Ответ: { ok, reason?,
// world, deal, lot }; отказ — мир не меняется.
export function trainingBuyerDeal(world, userId, at, p) {
  const seq = Object.assign({}, world.seq || {});
  seq.lot = (seq.lot || 0) + 1;
  const start = at - p.auctionDurationMs;
  const base = trainingDealLotBase('U' + seq.lot, nextLotNumber(world), start, p);
  let w = Object.assign({}, world, { seq: seq, lots: (world.lots || []).concat([base]) });
  const b = bidByUser(w, { lotId: base.id, bidderId: userId, amountK: base.minPriceK, asIs: true, at: start }, p);
  if (!b.ok) return { ok: false, reason: DEAL_POINT_REFUSAL[b.reason] || b.reason };
  const ended = endAuction(findLotIn(b.world, base.id));
  w = applyOutcome(b.world, ended.lot, ended.outcome, p);
  let deal = Deals.lastDealOfLot(w, base.id);
  const steps = [
    function (x) { return Deals.resolvePayment(x, { paymentId: deal.payments[0].id, outcome: 'ok', at: at }, p); },
    function (x) { return Deals.chooseMethod(x, { dealId: deal.id, buyerId: userId, method: 'pickup', at: at }); },
    function (x) { return Deals.markHandover(x, { dealId: deal.id, sellerId: base.sellerId, media: LEARNING_PHOTO, at: at }, p); }
  ];
  for (let i = 0; i < steps.length; i += 1) {
    const r = steps[i](w);
    if (!r.ok) return { ok: false, reason: r.reason };
    w = r.world;
    deal = Deals.findDeal(w, deal.id);
  }
  deal = Object.assign({}, deal, { trainingDeal: true });
  w = Object.assign({}, w, { deals: w.deals.map(function (d) { return d.id === deal.id ? deal : d; }) });
  return { ok: true, world: w, deal: deal, lot: findLotIn(w, base.id) };
}

// Точка «Техника у покупателя» (TXT-VED-64, TB4; prototype.md, 8.4). Участник — вошедший на экране участника (иначе +7 000 000-00-02).
// По порядку: 1) своя сделка участника — последняя по времени — годится, если способ получения выбран им самим: в «Ожидает передачи» Тестовый
// Продавец отмечает «Передал покупателю» с учебным фото (как TXT-VED-55), в «Получена» с открытым окном претензии ничего не меняется; своя
// подходящая сделка годится и заблокированному, и отозвавшему согласие (FR-BLK-022, FR-REG-062); 2) последняя учебная сделка участника, если
// она «Получена» и окно претензии идёт; 3) новая учебная сделка (trainingBuyerDeal): заблокирован — 111, отозвал согласие — 112, не допущен —
// 119. Ответ: { ok, reason?, dealId, number, training, deal: true }.
export function techAtBuyer(env) {
  const store = env.store;
  const s = store.get();
  const world = s.world;
  const now = env.clock.now();
  const uid = (s.session && s.session.userId) || PARTICIPANT_BUYER;
  const mine = (world.deals || []).filter(function (d) { return d.buyerId === uid; });
  const own = mine.filter(function (d) { return !d.trainingDeal; });
  const last = own.length ? own[own.length - 1] : null;
  const open = function (d) { return d.state === 'received' && now < d.claimUntil; };
  const answer = function (d, training) { return { ok: true, dealId: d.id, number: findLotIn(store.get().world, d.lotId).number, training: training, deal: true }; };
  if (last && last.method && (last.state === 'awaiting_handover' || open(last))) {
    if (last.state === 'awaiting_handover') {
      const r = Actions.markHandover(store, { dealId: last.id, sellerId: last.sellerId, media: LEARNING_PHOTO });
      if (!r.ok) return r;
    }
    return answer(last, false);
  }
  const trainings = mine.filter(function (d) { return d.trainingDeal; });
  const lastT = trainings.length ? trainings[trainings.length - 1] : null;
  if (lastT && open(lastT)) return answer(lastT, true);
  const made = trainingBuyerDeal(world, uid, now, PARAMS);
  if (!made.ok) return { ok: false, reason: made.reason };
  store.update(function (st) { st.world = made.world; }, { scope: { lotIds: [made.lot.id], dealIds: [made.deal.id], userIds: [uid, made.lot.sellerId] } });
  return answer(made.deal, true);
}

// Ставка точки «Торги закончились»: сумма — по шагу от уже сделанных ставок (наименьшая допустимая), не выше потолка;
// для обязательной сделки — не ниже минимальной цены. null — ставка не нужна.
function endingBid(lot, kind) {
  const min = lot.minPriceK === undefined ? null : lot.minPriceK;
  const cur = currentPrice(lot);
  const next = minAllowedBid(lot);
  if (kind === 'binding' && min !== null) return cur !== null && cur >= min ? null : Math.max(next, min);
  if (kind === 'seller_decision' && (min === null || next < min) && next < priceCeiling(lot.snapshot)) return next;
  return null;
}

// Точка «Торги закончились»: ставка (или «купить сейчас») учебного покупателя, затем время площадки — на окончание торгов,
// итог — по правилам (9.10). Исхода нет при условиях лота — отказ, мир не меняется.
export function endingRun(env, lotId, kind) {
  const lot = findLotIn(env.store.get().world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot' };
  if (endingOptions(lot, env.clock.now()).indexOf(kind) < 0) return { ok: false, reason: lot.hidden ? 'hidden' : 'ended' };
  let r = { ok: true };
  if (kind === 'binding' && (lot.minPriceK === null || lot.minPriceK === undefined)) {
    r = Actions.buyNow(env.store, { lotId: lotId, buyerId: pickBidder(lot) });
  } else {
    const amount = endingBid(lot, kind);
    if (amount !== null) r = Actions.placeBid(env.store, { lotId: lotId, bidderId: pickBidder(lot), amountK: amount });
  }
  if (!r.ok) return r;
  const cur = findLotIn(env.store.get().world, lotId);
  if (cur.state === 'on_auction') shiftAndRun(env, function () { env.clock.moveTo(cur.endsAt); });
  return { ok: true };
}

// Точка «Лот на торгах» (TXT-VED-60, TS5): время площадки +3 часа, две ставки — Участник 1 (стартовая цена у лота без ставок)
// и Участник 2 (наименьшая допустимая), один вопрос покупателя (TXT-PROTO-Q-SELLER). Торги лота закончились — отказ 89. Торги идут,
// но до окончания 3 часа или меньше — сдвиг сам закончил бы торги, и точка не сделала бы обещанного: отказ 95 до сдвига, мир не
// меняется (замечание SC-06; причина 89 — только когда торги и правда закончились, решение оркестратора О-57).
export function pointOnAuction(env, lotId) {
  const lot = findLotIn(env.store.get().world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot' };
  if (lot.state !== 'on_auction' || lot.endsAt <= env.clock.now()) return { ok: false, reason: 'ended' };
  if (lot.hidden) return { ok: false, reason: 'hidden' };
  if (lot.endsAt - env.clock.now() <= 3 * H) return { ok: false, reason: 'late' };
  shiftAndRun(env, function () { env.clock.shiftBy(3 * H); });
  const a = learningBid(env.store, lotId);
  if (!a.ok) return a;
  const b = learningBid(env.store, lotId);
  if (!b.ok) return b;
  return learningQuestion(env.store, lotId);
}

// Точка «Без ставок» (TXT-VED-63, TS9; 8.4): от лота участника на торгах без ставок — одна отметка «только на утилизацию» от
// учебного покупателя (FR-LOT-032 показывает число, в том числе ноль; одна — выбор автора описания), затем время площадки — на
// окончание торгов: итог «без ставок», лот «Не продан» (FR-LOT-031), продавцу — уведомление с числом отметок (FR-NTF-025).
// Отказы: лота участника нет — 87; торги закончились — 89; лот скрыт — 90; ставка уже есть — торги без ставок не закончатся, подписи
// для такого отказа в 8.7 нет: кнопка недоступна (noBidsAvailable), код has_bids на экран не выходит.
export function noBidsAvailable(lot) {
  return !!lot && !(lot.state === 'on_auction' && lot.bids && lot.bids.length);
}

export function pointNoBids(env, lotId) {
  const lot = lotId ? findLotIn(env.store.get().world, lotId) : participantLot(env.store.get().world);
  if (!lot) return { ok: false, reason: 'no_lot' };
  if (lot.state !== 'on_auction' || lot.endsAt <= env.clock.now()) return { ok: false, reason: 'ended' };
  if (lot.hidden) return { ok: false, reason: 'hidden' };
  if (lot.bids.length) return { ok: false, reason: 'has_bids' };
  // Отметку ставит учебный покупатель, который этот лот ещё не отмечал; отметили все трое — новой нет.
  const by = LEARNING_BUYERS.filter(function (u) { return u !== lot.sellerId && (lot.utilMarks || []).indexOf(u) < 0; })[0];
  if (by) {
    const r = Actions.markUtil(env.store, { lotId: lot.id, buyerId: by });
    if (!r.ok) return r;
  }
  shiftAndRun(env, function () { env.clock.moveTo(lot.endsAt); });
  return { ok: true, lotId: lot.id };
}

// ---------------------------------------------------------------- сделка участника-продавца (шаг С4; 8.2…8.4)

// Исходы учебных платежей (TXT-VED-21…26; 8.3; FR-PAY-057): кнопка → виды платежей и исход. Платёж — ждущий ответа платёж «этой
// сделки», а если сделка на экране участника не открыта, — самый ранний ждущий платёж этого вида. Нет — причина 99.
export const PAY_OUTCOMES = Object.freeze({
  'TXT-VED-21': [['charge', 'link'], 'ok'], 'TXT-VED-22': [['charge', 'link'], 'declined'],
  'TXT-VED-23': [['payout'], 'ok'], 'TXT-VED-24': [['payout'], 'declined'],
  'TXT-VED-25': [['refund'], 'ok'], 'TXT-VED-26': [['refund'], 'declined']
});

export function payOutcome(store, textId, dealId) {
  const rule = PAY_OUTCOMES[textId];
  const hit = Deals.pendingPayments(store.get().world, dealId || null).filter(function (x) { return rule[0].indexOf(x.payment.kind) >= 0; })[0];
  if (!hit) return { ok: false, reason: 'no_pending_payments' };
  return Actions.resolvePayment(store, { paymentId: hit.payment.id, outcome: rule[1] });
}

// Действия покупателя в сделке участника-продавца (TXT-VED-45…50; 8.4) — через те же правила, что действие участника. У претензии
// (48) — случай явного обмана (TXT-COM-FRAUD-1…4) и учебное фото (LEARNING_PHOTO).
export function buyerAct(store, dealId, textId, caseTextId) {
  // Только в сделке участника-продавца: за участника-покупателя его решения не принимаются (О-57) — отказ 88 (шаг Б3).
  const deal = learningBuyerDeal(store.get().world, dealId);
  if (!deal) return { ok: false, reason: 'no_deal' };
  const a = { dealId: deal.id, buyerId: deal.buyerId };
  switch (textId) {
    case 'TXT-VED-45': return Actions.chooseMethod(store, Object.assign(a, { method: 'pickup' }));
    case 'TXT-VED-46': return Actions.chooseMethod(store, Object.assign(a, { method: 'seller_delivers' }));
    case 'TXT-VED-47': return Actions.confirmReceipt(store, a);
    case 'TXT-VED-48': return Actions.fileClaim(store, Object.assign(a, { caseTextId: caseTextId, media: LEARNING_PHOTO }));
    case 'TXT-VED-49': return Actions.proposeExtension(store, { dealId: deal.id, by: deal.buyerId });
    case 'TXT-VED-50': return Actions.notReceived(store, a);
    default: throw new Error('lead-buyer-action-unknown: ' + textId);
  }
}

// Решения сотрудника по спору и разбору срыва (TXT-VED-32…38; 8.3).
export const REVIEW_RESULTS = Object.freeze({ 'TXT-VED-34': 'buyer_guilty', 'TXT-VED-35': 'seller_guilty', 'TXT-VED-36': 'no_fault', 'TXT-VED-37': 'extend', 'TXT-VED-38': 'handed_over' });

export function staffDeal(store, dealId, textId) {
  if (!Deals.findDeal(store.get().world, dealId)) return { ok: false, reason: 'no_deal' };
  if (textId === 'TXT-VED-32' || textId === 'TXT-VED-33') return Actions.decideDispute(store, { dealId: dealId, confirm: textId === 'TXT-VED-32' });
  return Actions.decideReview(store, { dealId: dealId, result: REVIEW_RESULTS[textId] });
}

// «К концу ближайшего срока по сделке» (TXT-VED-16; 8.2): время площадки — на ближайший из идущих сроков сделки (CMP-13). Сроков нет —
// причина 94; ближайший уже наступил (срок задачи сотрудника прошёл, а дело не сделано) — 95. Назад время не идёт.
// Платёж по сделке ждёт исхода от ведущего («Исход платежей: ждать ведущего», TXT-VED-19) — время не двигается, причина TXT-VED-124
// (8.2, 8.7; замечание LD-03): иначе срок вывоза наступал у сделки «Ожидает оплаты», чего в продукте не бывает. Платёж «сразу прошло»
// (autoAt) ответит сам — отказа нет.
export function dealDeadlineMove(deal, now) {
  if (!deal) return { ok: false, reason: 'no_deal' };
  const waiting = (deal.payments || []).some(waitsLead);
  if (waiting) return { ok: false, reason: 'payment_pending' };
  const near = nearestDealDeadline(deal, PARAMS);
  if (!near) return { ok: false, reason: 'deal_state' };
  if (near.at <= now) return { ok: false, reason: 'late' };
  return { ok: true, target: near.at };
}

// Кнопка 16: сначала прежняя проверка по самой сделке (TXT-VED-124 и др.), потом — правило О-103 по всем сделкам (TXT-VED-125; 8.2).
export function toDealDeadline(env, dealId) {
  const r = dealDeadlineMove(Deals.findDeal(env.store.get().world, dealId), env.clock.now());
  if (!r.ok) return r;
  if (shiftBlocked(env.store.get().world, r.target)) return { ok: false, reason: 'pickup_pending' };
  shiftAndRun(env, function () { env.clock.moveTo(r.target); });
  return { ok: true };
}

// Платёж ждёт исхода от ведущего: «ждать ведущего» — у платежа нет момента ответа «сразу прошло» (autoAt; 8.3, rules/deals.js).
function waitsLead(x) {
  return x.status === 'pending' && (x.autoAt === null || x.autoAt === undefined);
}

// Сдвиг времени ведущим не уводит за срок вывоза сделки, списание по которой ждёт ведущего (prototype.md, 8.2, 9.22; решение оркестратора
// О-103; замечание LD-03). target — момент, куда встало бы время. Мир прогоняется до target теми же действиями по времени, что выполнит сам
// сдвиг (runDue; копия — мир экрана не меняется): так видна и сделка, которая появилась бы за время сдвига (торги закончились ставкой). Отказ,
// если после этого есть сделка «Ожидает оплаты», чей срок вывоза наступил бы — target равен ему или позже (глоссарий; 9.17), — а платёж по
// ней ждёт ведущего. Время, которое идёт само, это правило не останавливает: его зовут только сдвиги ведущего.
export function shiftBlocked(world, target) {
  const w = runDue(world, target, PARAMS).world;
  return (w.deals || []).some(function (d) {
    if (d.state !== 'awaiting_payment') return false;
    const end = d.newPickupUntil !== undefined && d.newPickupUntil !== null ? d.newPickupUntil : d.pickupUntil;
    return typeof end === 'number' && target >= end && (d.payments || []).some(waitsLead);
  });
}

// Куда встало бы время у точки 60…63 на лоте lot (8.4): 60 — +3 часа; 61 и 62 у учебного лота на торгах — окончание торгов после ставки
// точки (ставка в последние минуты продлевает торги — правила торгов; итог сразу — выкуп или потолок — время не двигается); 63 — окончание
// торгов; 62 у лота «В сделке» — время не двигается (null). world — мир, где этот лот уже есть. Ничего не меняет.
function pointTarget(world, pointId, kind, lot, now) {
  if (pointId === 'TXT-VED-60') return now + 3 * H;
  if (pointId === 'TXT-VED-63') return lot.state === 'on_auction' ? lot.endsAt : null;
  if (pointId === 'TXT-VED-61') return endingTarget(world, lot, kind, now);
  if (pointId === 'TXT-VED-62') return lot.training && lot.state === 'on_auction' ? endingTarget(world, lot, 'binding', now) : null;
  return null;
}

function endingTarget(world, lot, kind, now) {
  let r = null;
  if (kind === 'binding' && (lot.minPriceK === null || lot.minPriceK === undefined)) {
    r = buyNowByUser(world, { lotId: lot.id, buyerId: pickBidder(lot), at: now, asIs: true }, PARAMS);
  } else {
    const amount = endingBid(lot, kind);
    if (amount !== null) r = bidByUser(world, { lotId: lot.id, bidderId: pickBidder(lot), amountK: amount, at: now, asIs: true }, PARAMS);
  }
  if (r && (!r.ok || r.outcome)) return null;
  const after = r ? r.lot : lot;
  return after.state === 'on_auction' ? after.endsAt : null;
}

// «К окончанию торгов этого лота» (15) и «Закончить торги этого лота» (58): нет лота — 87; торги закончились — 89; лот скрыт по жалобе — 90.
function auctionLotMove(lot, now) {
  if (!lot) return { ok: false, reason: 'no_lot' };
  if (lot.state !== 'on_auction' || lot.endsAt <= now) return { ok: false, reason: 'ended' };
  if (lot.hidden) return { ok: false, reason: 'hidden' };
  return { ok: true, target: lot.endsAt };
}

// Сдвиг времени ведущим (8.2): «+10 минут», «+1 час», «+1 сутки», «За 4 минуты до окончания торгов этого лота», «К окончанию торгов этого
// лота», «К концу ближайшего срока по сделке» (TXT-VED-11…16), «Закончить торги этого лота» (TXT-VED-58). Сначала прежние отказы кнопки,
// затем — правило О-103 (причина 125). Ответ { ok, reason? }; при отказе время и мир прежние.
export function timeShift(env, textId) {
  const s = env.store.get();
  const now = env.clock.now();
  let target;
  let move;
  if (textId === 'TXT-VED-11' || textId === 'TXT-VED-12' || textId === 'TXT-VED-13') {
    const step = textId === 'TXT-VED-11' ? 10 * MIN : (textId === 'TXT-VED-12' ? H : 24 * H);
    target = now + step;
    move = function () { env.clock.shiftBy(step); };
  } else if (textId === 'TXT-VED-14' || textId === 'TXT-VED-15' || textId === 'TXT-VED-58') {
    const r = textId === 'TXT-VED-14' ? fourMinutesMove(contextLot(s), now) : auctionLotMove(contextLot(s), now);
    if (!r.ok) return r;
    target = r.target;
    move = function () { env.clock.moveTo(target); };
  } else if (textId === 'TXT-VED-16') {
    const d = contextDeal(s);
    if (!d) return { ok: false, reason: 'no_deal' };
    return toDealDeadline(env, d.id);
  } else {
    throw new Error('lead-time-shift-unknown: ' + textId);
  }
  if (shiftBlocked(s.world, target)) return { ok: false, reason: 'pickup_pending' };
  shiftAndRun(env, move);
  return { ok: true };
}

// Точка «Претензия покупателя» (TXT-VED-62, TS7; 8.4). На учебном лоте участника (training) — учебная история: торги закончились
// обязательной сделкой (если лот ещё на торгах; время — на окончание торгов), оплата прошла, самовывоз, учебная отметка «Передал покупателю» с
// учебным фото, затем претензия «передана другая модель…» (TXT-COM-FRAUD-1) с учебным фото — «Спор». На своём лоте участника (О-73) —
// только претензия, и только если участник сам отметил «Передал покупателю» и окно претензии идёт; иначе deal_state, отметки за него нет.
// Каждый шаг — через правила; шаг, который правила не пускают, — отказ.
export function pointClaim(env, lotId) {
  const store = env.store;
  let lot = lotId ? findLotIn(store.get().world, lotId) : participantLot(store.get().world);
  if (!lot) return { ok: false, reason: 'no_lot' };
  const point = POINTS.filter(function (p) { return p.textId === 'TXT-VED-62'; })[0];
  if (!lot.training) {
    const own = lot.state === 'in_deal' ? Deals.lastDealOfLot(store.get().world, lot.id) : null;
    if (!own) return { ok: false, reason: 'ended' };
    if (!pointFits('TXT-VED-62', null, lot, env.clock.now(), store.get().world)) return { ok: false, reason: 'deal_state' };
    const c = Actions.fileClaim(store, { dealId: own.id, buyerId: own.buyerId, caseTextId: point.fraudCaseTextId, media: LEARNING_PHOTO });
    return c.ok ? { ok: true, dealId: own.id } : c;
  }
  if (lot.state === 'on_auction') {
    if (endingOptions(lot, env.clock.now()).indexOf('binding') < 0) return { ok: false, reason: lot.hidden ? 'hidden' : 'ended' };
    const e = endingRun(env, lot.id, 'binding');
    if (!e.ok) return e;
    lot = findLotIn(store.get().world, lot.id);
  }
  let deal = lot.state === 'in_deal' ? Deals.lastDealOfLot(store.get().world, lot.id) : null;
  if (!deal) return { ok: false, reason: 'ended' };
  function step(r) { if (r && !r.ok) throw r; deal = Deals.findDeal(store.get().world, deal.id); }
  try {
    if (deal.state === 'awaiting_payment') {
      let charge = Deals.pendingPayments(store.get().world, deal.id).filter(function (x) { return x.payment.kind === 'charge' || x.payment.kind === 'link'; })[0];
      // Списание отклонено банком, окно оплаты по ссылке открыто — учебный покупатель платит по ссылке (FR-PAY-009).
      if (!charge) {
        step(Actions.payByLink(store, { dealId: deal.id, buyerId: deal.buyerId }));
        charge = Deals.pendingPayments(store.get().world, deal.id).filter(function (x) { return x.payment.kind === 'link'; })[0];
      }
      if (!charge) return { ok: false, reason: 'deal_state' };
      step(Actions.resolvePayment(store, { paymentId: charge.payment.id, outcome: 'ok' }));
    }
    if (deal.state === 'awaiting_handover' && !deal.method) step(Actions.chooseMethod(store, { dealId: deal.id, buyerId: deal.buyerId, method: 'pickup' }));
    if (deal.state === 'awaiting_handover') step(Actions.markHandover(store, { dealId: deal.id, sellerId: deal.sellerId, media: LEARNING_PHOTO }));
    if (deal.state !== 'received') return { ok: false, reason: 'deal_state' };
    step(Actions.fileClaim(store, { dealId: deal.id, buyerId: deal.buyerId, caseTextId: point.fraudCaseTextId, media: LEARNING_PHOTO }));
  } catch (r) {
    if (r && r.reason) return r;
    throw r;
  }
  return { ok: true, dealId: deal.id };
}

// «Отметить «допущен»» (TXT-VED-20; 8.3): отметка сотрудника и уведомление о ней (FR-NTF-094): «вы допущены», если правила этой
// версии уже приняты, иначе — «осталось принять правила». Заблокированному и отозвавшему согласие уведомления нет (AT-NTF-166).
export function admitWorld(world, userId, at) {
  const user = (world.users || []).filter(function (u) { return u.id === userId; })[0];
  if (!user) return { world: world, notified: false };
  let w = Object.assign({}, world, { users: world.users.map(function (u) { return u.id === userId ? Object.assign({}, u, { admitted: true }) : u; }) });
  const notified = !user.blocked && !user.consentRevoked;
  if (notified) w = addNotice(w, { at: at, kind: 'admitted', to: [userId], rulesAccepted: !needsRules(user, PARAMS) });
  return { world: w, notified: notified };
}

// ---------------------------------------------------------------- чистые помощники (тесты — tests.js)

// «Отметить «допущен»» (8.3; решение оркестратора по PS-08): только номер, который проходит допуск покупателя
// на экране ведущего (data/numbers.js, leadAdmits — +7 000 000-00-03), пока отметки нет.
export function admitCandidates(world) {
  return world.users.filter(function (u) { return u.leadAdmits === true && u.admitted === false; });
}

// «За 4 минуты до окончания торгов этого лота» (TXT-VED-14; prototype.md, 8.2; решение оркестратора О-42, выбор
// 20): время встаёт на «окончание минус 4 мин 59 с». Остаток округляется вниз (NFR-UX-013), поэтому человек
// видит «осталось 4 мин»; ставка в это время продлевает торги (окно 5 минут, FR-AUC-002).
export function fourMinutesTarget(lot) {
  return lot.endsAt - 5 * MIN + 1000;
}

// Можно ли сдвинуть время для TXT-VED-14 и куда: нет лота — 87; торги закончились — 89; лот скрыт — 90; до
// окончания уже меньше 4 мин 59 с — сдвига нет, причина 95 (назад время не двигается). Ровно 4 мин 59 с — не
// меньше: отказа нет, время уже там.
export function fourMinutesMove(lot, now) {
  if (!lot) return { ok: false, reason: 'no_lot' };
  if (lot.state !== 'on_auction' || lot.endsAt <= now) return { ok: false, reason: 'ended' };
  if (lot.hidden) return { ok: false, reason: 'hidden' };
  const target = fourMinutesTarget(lot);
  if (target < now) return { ok: false, reason: 'late' };
  return { ok: true, target: target };
}

// Причины отказа правил для TXT-VED-72 (8.7): код отказа → номер подписи. Отказа, которому здесь нет причины,
// код не показывает своими словами — ошибка (раздел 11, пункт 7).
export const REFUSAL_TEXT = Object.freeze({
  no_lot: 'TXT-VED-87',
  no_deal: 'TXT-VED-88',
  ended: 'TXT-VED-89',
  hidden: 'TXT-VED-90',
  no_buy_now: 'TXT-VED-91',
  price_reached: 'TXT-VED-91',
  above_ceiling: 'TXT-VED-92',
  not_awaiting: 'TXT-VED-93',
  deal_state: 'TXT-VED-94',
  late: 'TXT-VED-95',
  extension_used: 'TXT-VED-96',
  no_seller_delivery: 'TXT-VED-97',
  has_bid: 'TXT-VED-98',
  no_pending_payments: 'TXT-VED-99',
  // 8.7, 2026-11-29 (решения оркестратора О-57, О-59, О-67): жалобы на проверке нет (28…31); учебные покупатели уже пожаловались (44);
  // точку 60…63 не построить и от учебного лота — участник заблокирован, отозвал согласие; «Вопрос скрыт» без вопросов; ответ
  // покупателя на продление (101, 102), а предложения участника нет.
  no_complaint: 'TXT-VED-109',
  repeat: 'TXT-VED-110',
  participant_blocked: 'TXT-VED-111',
  participant_revoked: 'TXT-VED-112',
  no_questions: 'TXT-VED-113',
  no_proposal: 'TXT-VED-114',
  // 8.7, 2026-11-29 (перед сборкой экранов покупателя): «Лот снят» (28) у лота «В сделке» — 115; «Продавец ответил на вопрос» (52) без
  // вопроса участника — 116, а когда торги не идут, ответ не принимается (FR-QNA-015) — 89.
  in_deal: 'TXT-VED-115',
  no_own_question: 'TXT-VED-116',
  not_trading: 'TXT-VED-89',
  // 8.7, шаг Б3: точку «Техника у покупателя» (64) не построить и от учебной сделки — участник не допущен к торгам (FR-REG-017).
  participant_not_admitted: 'TXT-VED-119',
  // 8.7, шаг Г2 (решение оркестратора О-92): 52, 53, 54 на лоте самого участника встречи — решение и ответ за участника не принимаются.
  participant_lot: 'TXT-VED-123',
  // 8.2, 8.7, шаг Г5 (замечание LD-03): «К концу ближайшего срока по сделке» (16), пока платёж по сделке ждёт исхода от ведущего.
  payment_pending: 'TXT-VED-124',
  // 8.2, 8.7, 9.22, шаг Г6 (решение оркестратора О-103): любой сдвиг времени ведущим, после которого наступил бы срок вывоза сделки «Ожидает
  // оплаты» со списанием, ждущим исхода от ведущего.
  pickup_pending: 'TXT-VED-125'
});

export function refusalLine(reason) {
  if (!Object.prototype.hasOwnProperty.call(REFUSAL_TEXT, reason)) throw new Error('lead-refusal-text-missing: ' + reason);
  return t('TXT-VED-72', [t(REFUSAL_TEXT[reason])]);
}

// Журнал встречи (8.5): вид записи → подпись TXT-VED-73…86.
export const JOURNAL_TEXT = Object.freeze({
  reload: 'TXT-VED-73',
  media_missing: 'TXT-VED-74',
  camera_open: 'TXT-VED-75',
  camera_error: 'TXT-VED-76',
  first_step: 'TXT-VED-77',
  last_step: 'TXT-VED-78',
  shot_page: 'TXT-VED-79',
  shot_system: 'TXT-VED-80',
  shot_gallery: 'TXT-VED-81',
  skipped: 'TXT-VED-82',
  left_during_record: 'TXT-VED-83',
  duration_unknown: 'TXT-VED-84',
  too_long: 'TXT-VED-85',
  too_big: 'TXT-VED-86'
});

function stepTitle(id) {
  const s = PROTOCOL.steps.filter(function (x) { return x.id === id; })[0];
  if (!s) throw new Error('protocol-step-missing: ' + id);
  return s.title;
}

// Время записи журнала: по часам телефона, без сдвига ведущего (8.5), с секундами (решение оркестратора О-47: журнал —
// измерительный инструмент ведущего, D-225) — запись TXT-VED-100 (8.7), год не пишется. ref — момент показа (не нужен: года нет).
export function journalTime(entry) {
  return formatMomentSeconds(entry.phoneAt);
}

// Запись журнала: { type, stepId?, stepIds?, reason?, error? }. Значения подстановок — по порядку их первых
// появлений в подписи: {шаг} — название шага из протокола, {шаги} — названия через запятую, {причина} —
// причина пропуска, как её ввёл участник, {ошибка} — служебное название ошибки браузера.
export function journalText(entry) {
  const id = JOURNAL_TEXT[entry.type];
  if (!id) throw new Error('lead-journal-text-missing: ' + entry.type);
  switch (entry.type) {
    case 'media_missing': return t(id, [entry.stepIds.map(stepTitle).join(', ')]);
    case 'camera_error': return t(id, [entry.error]);
    case 'skipped': return t(id, [stepTitle(entry.stepId), entry.reason]);
    case 'shot_page': case 'shot_system': case 'shot_gallery': case 'left_during_record':
    case 'duration_unknown': case 'too_long': case 'too_big':
      return t(id, [stepTitle(entry.stepId)]);
    default: return t(id);
  }
}

// ---------------------------------------------------------------- экран

function section(titleNode, children) {
  return h('section', { class: 'lead-section' }, [titleNode, children]);
}

function lotById(world, id) {
  return world.lots.filter(function (l) { return l.id === id; })[0] || null;
}

function contextLot(state) {
  const c = state.ui.context;
  return c && c.lotId ? lotById(state.world, c.lotId) : null;
}

// «Эта сделка» (8.2): сделка, открытая на экране участника, или последняя сделка открытого лота; нет — null.
function contextDeal(state) {
  const c = state.ui.context;
  if (c && c.dealId) return Deals.findDeal(state.world, c.dealId);
  if (c && c.lotId) return Deals.lastDealOfLot(state.world, c.lotId);
  return null;
}

// Действие с «этой сделкой»: нет сделки — 88; отказ правил — строка TXT-VED-72 с причиной.
function withDeal(env, fn) {
  const deal = contextDeal(env.store.get());
  if (!deal) return refuse(env, 'no_deal');
  const r = fn(deal);
  if (r && !r.ok) return refuse(env, r.reason);
  env.store.update(function (st) { st.lead.refusal = null; }, { scope: { lead: true, dealIds: [deal.id] } });
  return r;
}

// «Эта сделка» для кнопок 55…57 (8.4): сделка участника-покупателя, открытая на SCR-B05, SCR-B07, SCR-B08 или SCR-B09; иначе — 88.
const BUYER_DEAL_ROUTE = /^#\/scr-b0[5789]\//;

function withBuyerDeal(env, fn) {
  const s = env.store.get();
  if (!BUYER_DEAL_ROUTE.test(s.ui.route || '')) return refuse(env, 'no_deal');
  return withDeal(env, fn);
}

// Отказ правил показывается строкой TXT-VED-72 над разделами экрана ведущего; следующее действие его убирает.
function refuse(env, reason) {
  env.store.update(function (s) { s.lead.refusal = reason; }, { scope: { lead: true } });
}

// Сдвиг времени и выполнение всего, что наступило (разделы 5 и 8.2). Любой сдвиг времени ведущим — кнопки 11…16, 58 и точки 60…63.
// После действий по времени учебный продавец выставляет снова свои лоты «Не продан» без ставок (решение оркестратора О-88; замечание
// BQ-03; rules/lots.js, relistNoBidLots): так к заданию TB5 лента не пустеет. Событие — kind 'training_relisted' в lead.lastEvents после
// событий по времени. В списке «что произошло» его строка — TXT-VED-120 «Тестовый Продавец выставил лот № … снова» (prototype.md, 8.2,
// 8.7, 2026-11-29; eventLine).
export function shiftAndRun(env, move) {
  move();
  const before = env.store.get().world;
  const due = runDue(before, env.clock.now(), PARAMS);
  const now = env.clock.now();
  const rel = relistNoBidLots(due.world, LEARNING_SELLER, now, { p: PARAMS });
  const r = { world: rel.world, events: due.events.concat(rel.lotIds.map(function (id) { return { at: now, kind: 'training_relisted', lotId: id, state: 'on_auction' }; })) };
  // Черновик удалён по сроку хранения — вместе с его снимками и видео в памяти вкладки (FR-LOT-045).
  r.events.forEach(function (e) { (e.mediaIds || []).forEach(function (id) { env.store.media.remove(id); }); });
  env.store.update(function (s) {
    s.world = r.world;
    s.lead.lastEvents = r.events;
    s.lead.pointFrom = null;
    s.lead.refusal = null;
  }, { scope: Object.assign(scopeOf(before, r), { lead: true }) });
}

// Строка списка «что произошло» (8.2): событие по времени — «<момент> · <номер лота> · <состояние>» (разделитель « · » — знак, а не
// слово); Тестовый Продавец выставил лот снова — TXT-VED-120 с номером лота (О-88; 8.7), по строке на лот.
export function eventLine(e, world, now) {
  const l = lotById(world, e.lotId);
  const number = l ? l.number : (e.number || e.lotId);
  if (e.kind === 'training_relisted') return t('TXT-VED-120', [number]);
  return formatMoment(e.at, now) + ' · ' + number + (e.state ? ' · ' + lotStateWord(e.state) : '');
}

// Кнопка сдвига времени (11…16, 58): timeShift; отказ — строка TXT-VED-72 с причиной (успех строку убирает — shiftAndRun).
function shiftByLead(env, textId) {
  const r = timeShift(env, textId);
  if (!r.ok) refuse(env, r.reason);
}

function timeSection(env) {
  const s = env.store.get();
  const now = env.clock.now();
  // Кнопки сдвига 11…16 (8.2): прежние отказы и правило О-103 (причина 125) — timeShift; отказ — строка TXT-VED-72.
  const shiftButton = function (id) {
    return C.button({ text: t(id), onClick: function () { shiftByLead(env, id); } });
  };
  const children = [
    h('p', { class: 'tabular', text: t('TXT-VED-10', leadClockParts(now, env.clock.offset())) }),
    ['TXT-VED-11', 'TXT-VED-12', 'TXT-VED-13', 'TXT-VED-14', 'TXT-VED-15', 'TXT-VED-16'].map(shiftButton)
  ];
  const events = s.lead.lastEvents || [];
  const from = s.lead.pointFrom || null;
  if (events.length || from) {
    // После точки 60…63 первая строка — от какого лота она построена (8.2; TXT-VED-107, TXT-VED-108; О-57).
    const first = from ? [h('li', { class: 'tabular', 'data-point-from': from.training ? 'training' : 'own' }, pointLine(from))] : [];
    children.push(h('ul', { class: 'lead-list block-gap' }, first.concat(events.map(function (e) {
      return h('li', { class: 'tabular', 'data-event': e.kind || null }, eventLine(e, s.world, now));
    }))));
  }
  return section(null, children);
}

function staffSection(env) {
  const s = env.store.get();
  const modes = [['auto', 'TXT-VED-18'], ['wait', 'TXT-VED-19']];
  const pay = h('fieldset', null, [
    h('legend', { text: t('TXT-VED-27') }),
    modes.map(function (m) {
      const checked = s.lead.payMode === m[0];
      return h('label', { class: 'choice' + (checked ? ' choice-selected' : '') }, [
        h('input', {
          type: 'radio', name: 'pay-mode', checked: checked,
          // Исход по умолчанию записан и в учебный мир: по нему новый платёж получает момент ответа «сразу прошло» (rules/deals.js).
          onchange: function () { env.store.update(function (st) { st.lead.payMode = m[0]; st.world.payMode = m[0]; }, { scope: { lead: true } }); }
        }),
        h('span', { text: t(m[1]) })
      ]);
    })
  ]);
  // Итоги жалобы (TXT-VED-28…31) — по «этому лоту»; жалобы на проверке нет — отказ с причиной 109 (8.3, 2026-11-29).
  return h('div', null, [
    admitCandidates(s.world).map(function (u) {
      return h('div', { class: 'stub-row' }, [
        h('p', { class: 'nowrap', text: u.phone }),
        C.button({
          text: t('TXT-VED-20'),
          onClick: function () {
            // FR-NTF-094: отметка и уведомление о допуске (admitWorld); слова выбирает экран уведомлений (TXT-C02-N094 или -2).
            env.store.update(function (st) {
              st.world = admitWorld(st.world, u.id, env.clock.now()).world;
              st.lead.refusal = null;
            }, { scope: { userIds: [u.id], lead: true } });
          }
        })
      ]);
    }),
    // TXT-VED-21…26: исход ждущего платежа «этой сделки» или, без сделки на экране, самого раннего ждущего (нет — причина 99).
    Object.keys(PAY_OUTCOMES).map(function (id) {
      return C.button({ text: t(id), onClick: function () {
        const d = contextDeal(env.store.get());
        const r = payOutcome(env.store, id, d ? d.id : null);
        if (!r.ok) return refuse(env, r.reason);
        env.store.update(function (st) { st.lead.refusal = null; }, { scope: { lead: true } });
      } });
    }),
    pay,
    // 28…31: лот на экране участника, а без него — лот последней жалобы участника на проверке (8.3, 2026-11-29; complaintTarget); итог
    // жалобы получает её автор (FR-NTF-038). Нет ни того, ни другого — 87.
    ['TXT-VED-28', 'TXT-VED-29', 'TXT-VED-30', 'TXT-VED-31'].map(function (id) {
      return C.button({ text: t(id), onClick: function () {
        const lot = complaintTarget(env.store.get());
        if (!lot) return refuse(env, 'no_lot');
        const r = staffComplaint(env.store, lot.id, id);
        if (r && !r.ok) return refuse(env, r.reason);
        env.store.update(function (st) { st.lead.refusal = null; }, { scope: { lead: true } });
      } });
    }),
    // TXT-VED-32…38: спор и разбор срыва «этой сделки»; не в том состоянии — 94, продление уже было — 96.
    ['TXT-VED-32', 'TXT-VED-33', 'TXT-VED-34', 'TXT-VED-35', 'TXT-VED-36', 'TXT-VED-37', 'TXT-VED-38'].map(function (id) {
      return C.button({ text: t(id), onClick: function () { withDeal(env, function (d) { return staffDeal(env.store, d.id, id); }); } });
    })
  ]);
}

// Действие другой стороны или сотрудника с «этим лотом» (8.2): нет лота — 87; отказ правил — строка TXT-VED-72 с причиной.
function withLot(env, fn) {
  const lot = contextLot(env.store.get());
  if (!lot) return refuse(env, 'no_lot');
  const r = fn(lot);
  if (r && !r.ok) return refuse(env, r.reason);
  env.store.update(function (st) { st.lead.refusal = null; }, { scope: { lead: true } });
  return r;
}

function otherSideSection(env) {
  return h('div', null, [
    h('h2', { text: t('TXT-VED-05') }),
    C.button({ text: t('TXT-VED-41'), onClick: function () { withLot(env, function (l) { return learningBid(env.store, l.id); }); } }),
    C.button({ text: t('TXT-VED-42'), onClick: function () { withLot(env, function (l) { return learningBuyNow(env.store, l.id); }); } }),
    C.button({ text: t('TXT-VED-43'), onClick: function () { withLot(env, function (l) { return learningQuestion(env.store, l.id); }); } }),
    // Учебные покупатели уже жаловались на этот лот все — повторной жалобы нет (FR-LOT-052): отказ с причиной 110 (8.4, 2026-11-29).
    C.button({ text: t('TXT-VED-44'), onClick: function () { withLot(env, function (l) { return learningComplaint(env.store, l.id); }); } }),
    // TXT-VED-45…50: покупатель в сделке участника-продавца. У претензии (48) — кнопка на каждый из четырёх случаев (FR-DSP-002),
    // подпись «Покупатель подал претензию · {случай}» (слова случая — TXT-COM-FRAUD-1…4; подписи выбора в 8.7 нет).
    ['TXT-VED-45', 'TXT-VED-46', 'TXT-VED-47'].map(function (id) {
      return C.button({ text: t(id), onClick: function () { withDeal(env, function (d) { return buyerAct(env.store, d.id, id); }); } });
    }),
    FRAUD_CASES.map(function (c) {
      return C.button({ text: t('TXT-VED-48') + ' · ' + t(c), onClick: function () { withDeal(env, function (d) { return buyerAct(env.store, d.id, 'TXT-VED-48', c); }); } });
    }),
    ['TXT-VED-49', 'TXT-VED-50'].map(function (id) {
      return C.button({ text: t(id), onClick: function () { withDeal(env, function (d) { return buyerAct(env.store, d.id, id); }); } });
    }),
    // TXT-VED-101…103 (8.4; решение оркестратора О-67): ответ учебного покупателя на продление участника и оплата по ссылке.
    C.button({ text: t('TXT-VED-101'), onClick: function () { withDeal(env, function (d) { return buyerExtension(env.store, d.id, true); }); } }),
    C.button({ text: t('TXT-VED-102'), onClick: function () { withDeal(env, function (d) { return buyerExtension(env.store, d.id, false); }); } }),
    C.button({ text: t('TXT-VED-103'), onClick: function () { withDeal(env, function (d) { return buyerPayLink(env.store, d.id); }); } }),
    h('h2', { text: t('TXT-VED-06') }),
    // TXT-VED-51 (8.4; шаг Б2): на открытом лоте учебный покупатель, который не лидирует, ставит наименьшую допустимую (outbidParticipant).
    C.button({ text: t('TXT-VED-51'), onClick: function () { withLot(env, function (l) { return outbidParticipant(env.store, l.id); }); } }),
    // TXT-VED-52 (8.4): на открытом лоте — ответ Тестового Продавца на последний вопрос участника без ответа (sellerAnswer).
    C.button({ text: t('TXT-VED-52'), onClick: function () { withLot(env, function (l) { return sellerAnswer(env.store, l.id); }); } }),
    // TXT-VED-53, 54 (8.4; шаг Б2): решение продавца по лучшей ставке открытого лота (sellerDecision); не ждёт решения — 93.
    C.button({ text: t('TXT-VED-53'), onClick: function () { withLot(env, function (l) { return sellerDecision(env.store, l.id, true); }); } }),
    C.button({ text: t('TXT-VED-54'), onClick: function () { withLot(env, function (l) { return sellerDecision(env.store, l.id, false); }); } }),
    // TXT-VED-55…57 (8.4; шаг Б3): Тестовый Продавец в сделке участника-покупателя, открытой на SCR-B05, B07, B08 или B09 (иначе 88).
    ['TXT-VED-55', 'TXT-VED-56'].map(function (id) {
      return C.button({ text: t(id), onClick: function () { withBuyerDeal(env, function (d) { return sellerAct(env.store, d.id, id); }); } });
    }),
    // TXT-VED-121, 122 (8.4; шаг Г2, решение оркестратора О-89): ответ Тестового Продавца на продление участника-покупателя (sellerExtension).
    C.button({ text: t('TXT-VED-121'), onClick: function () { withBuyerDeal(env, function (d) { return sellerExtension(env.store, d.id, true); }); } }),
    C.button({ text: t('TXT-VED-122'), onClick: function () { withBuyerDeal(env, function (d) { return sellerExtension(env.store, d.id, false); }); } }),
    C.button({ text: t('TXT-VED-57'), onClick: function () { withBuyerDeal(env, function (d) { return sellerAct(env.store, d.id, 'TXT-VED-57'); }); } }),
    // TXT-VED-58: время площадки встаёт на окончание торгов, итог — по правилам (9.10); отказы — как у 15, и правило О-103 (8.2).
    C.button({ text: t('TXT-VED-58'), onClick: function () { shiftByLead(env, 'TXT-VED-58'); } })
  ]);
}

// Точки сценария (8.4; решение оркестратора О-57). Каждая — runPoint: свой лот участника, если годится (pointFits), иначе новый учебный
// лот участника; отказ — только участнику заблокированному или отозвавшему согласие (111, 112). У 61 — три кнопки исхода всегда
// (TXT-VED-104…106; TXT-VED-61 — заголовок группы). После точки первой строкой списка «что произошло» — от какого лота она построена
// (TXT-VED-107, TXT-VED-108; 8.2). Точка 64 — techAtBuyer, первая строка — от какой сделки (TXT-VED-117, TXT-VED-118); 65 — раздел проверки.
const ENDING_BUTTONS = Object.freeze([['binding', 'TXT-VED-104'], ['seller_decision', 'TXT-VED-105'], ['no_bids', 'TXT-VED-106']]);

function pointsSection(env) {
  function run(pointId, kind) {
    env.store.update(function (st) { st.lead.lastEvents = []; st.lead.pointFrom = null; }, { quiet: true });
    const r = pointId === 'TXT-VED-64' ? techAtBuyer(env) : runPoint(env, pointId, kind);
    if (r && !r.ok) return refuse(env, r.reason);
    env.store.update(function (st) { st.lead.refusal = null; st.lead.pointFrom = { training: r.training, number: r.number, deal: !!r.deal }; },
      { scope: { lead: true, dealIds: r.dealId ? [r.dealId] : [] } });
  }
  return h('div', { class: 'block-gap' }, [
    C.button({ text: t('TXT-VED-60'), onClick: function () { run('TXT-VED-60'); } }),
    h('div', { role: 'group', 'aria-labelledby': 'lead-ending-h' }, [
      h('p', { id: 'lead-ending-h', class: 'block-gap', text: t('TXT-VED-61') }),
      ENDING_BUTTONS.map(function (b) { return C.button({ text: t(b[1]), onClick: function () { run('TXT-VED-61', b[0]); } }); })
    ]),
    C.button({ text: t('TXT-VED-62'), onClick: function () { run('TXT-VED-62'); } }),
    C.button({ text: t('TXT-VED-63'), onClick: function () { run('TXT-VED-63'); } }),
    C.button({ text: t('TXT-VED-64'), onClick: function () { run('TXT-VED-64'); } })
  ]);
}

function journalSection(env) {
  const s = env.store.get();
  const phone = env.phoneNow();
  const items = s.journal.slice().reverse();
  return section(h('h2', { text: t('TXT-VED-71') }), items.length
    ? h('ul', { class: 'lead-list' }, items.map(function (j) {
      // «<время> · <подпись>»: время — по часам телефона, без сдвига ведущего (8.5).
      return h('li', { class: 'tabular' }, [journalTime(j, phone), ' · ', journalText(j)]);
    }))
    : null);
}

function toggle(env, textId, on, set) {
  return h('label', { class: 'check' }, [
    h('input', {
      type: 'checkbox', checked: on,
      onchange: function (e) { const v = e.target.checked; env.store.update(function (st) { set(st, v); st.lead.refusal = null; }, { scope: { lead: true } }); }
    }),
    h('span', { text: t(textId) })
  ]);
}

// Раздел «Для проверки прототипа — не на встречах» (8.6).
function checkSection(env) {
  const s = env.store.get();
  const uid = s.session.userId;
  const user = uid ? s.world.users.filter(function (u) { return u.id === uid; })[0] : null;
  const ceiling = POINTS.filter(function (p) { return p.section === 'check' && p.textId; });
  return section(h('h2', { text: t('TXT-VED-70') }), [
    toggle(env, 'TXT-VED-40', !!s.lead.pilotMarks, function (st, v) { st.lead.pilotMarks = v; }),
    // TXT-VED-65 (8.6): новый учебный лот у потолка цены (ceilingLot); лента и экраны лотов узнают о нём по scope.
    ceiling.map(function (p) {
      return C.button({ text: t(p.textId), onClick: function () {
        const r = ceilingLot(env.store.get().world, env.clock.now(), PARAMS);
        env.store.update(function (st) { st.world = r.world; st.lead.refusal = null; }, { scope: { lotIds: [r.lot.id], lead: true } });
      } });
    }),
    // TXT-VED-66: у вошедшего номера учётная запись заблокирована с учебной причиной «иное нарушение правил
    // площадки» (FR-BLK-009; экран покажет её в TXT-COM-BLOCKED-WHY и в уведомлении TXT-C02-N065-ON) — действием блокировки
    // по её правилам (Actions.blockUser: FR-BLK-015…FR-BLK-017, FR-BLK-029, FR-BLK-030; решение оркестратора О-71). Повторное
    // нажатие ничего не меняет. Кнопки 66 и 67 недоступны (вид «недоступная», CMP-03), пока на экране участника никто не вошёл;
    // строки отказа нет (8.6; решение оркестратора О-42).
    C.button({
      text: t('TXT-VED-66'), disabled: !user,
      onClick: function () {
        Actions.blockUser(env.store, { userId: uid, reasonTextId: BLOCK_REASON });
        env.store.update(function (st) { st.lead.refusal = null; }, { scope: { lead: true } });
      }
    }),
    // TXT-VED-67: то же состояние, в которое участник приходит сам через профиль (SCR-C01), без окна отзыва, — тем же
    // действием actions.js (ставки сняты, торги по его лотам отменены; rules/consent.js). Повторное нажатие ничего не меняет.
    C.button({
      text: t('TXT-VED-67'), disabled: !user,
      onClick: function () {
        Actions.revokeConsent(env.store, { userId: uid });
        env.store.update(function (st) { st.lead.refusal = null; }, { scope: { lead: true } });
      }
    }),
    toggle(env, 'TXT-VED-68', !!s.lead.emptyFeed, function (st, v) { st.lead.emptyFeed = v; }),
    toggle(env, 'TXT-VED-69', !!s.lead.addressCheckError, function (st, v) { st.lead.addressCheckError = v; })
  ]);
}

// env: { store, clock, phoneNow(), back(), reset() }.
export function renderLead(root, env) {
  clear(root);
  const s = env.store.get();
  const resetBtn = C.button({
    text: t('TXT-VED-03'),
    onClick: function () {
      C.confirmDialog({
        title: t('TXT-VED-03'),
        body: [t('TXT-VED-04')],
        buttons: [
          { text: t('TXT-VED-07'), kind: 'primary', onClick: function (close) { close(); env.reset(); } },
          { text: t('TXT-VED-08'), kind: 'secondary' }
        ]
      });
    }
  });
  root.appendChild(h('main', { class: 'wrap lead', 'data-screen': 'lead' }, [
    h('p', { class: 'block-gap', tabindex: '-1', text: t('TXT-VED-01') }),
    s.lead.refusal ? h('p', { class: 'box', role: 'status', text: refusalLine(s.lead.refusal) }) : null,
    C.button({ text: t('TXT-VED-02'), kind: 'primary', onClick: env.back }),
    resetBtn,
    h('div', { class: 'block-gap' }, timeSection(env)),
    section(null, staffSection(env)),
    section(null, otherSideSection(env)),
    section(null, pointsSection(env)),
    journalSection(env),
    checkSection(env)
  ]));
}
