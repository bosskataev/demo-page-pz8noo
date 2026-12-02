// Начальное состояние учебного мира (prototype.md, раздел 4.5). Сроки задаются от момента начала
// встречи, а не датой. Числа — из приёмочных сценариев (у лотов — номера в комментариях).
// Имена «Тестовый Продавец», «Тестовый Покупатель N» — только в данных и на экране ведущего;
// на экранах участника — «Участник N» (FR-AUC-038) и телефон по правилам сделки (FR-HND-004).
// Слова вопросов, ответов, причины пропуска и описания поломки — учебные данные в texts.yaml (TXT-PROTO-…).

import { startAuction } from '../rules/auction.js';
import { priceCeiling } from '../rules/money.js';
import { filterContacts } from '../rules/qna.js';
import { TEXTS } from './texts.js';
import { TEST_NUMBERS } from './numbers.js';

const MIN = 60 * 1000;
const H = 60 * MIN;
const R = function (rub) { return rub * 100; };

// Номера лотов на экране — выбор автора каркаса, принят оркестратором 2026-11-29 (раздел 4.5).
const LOT_NUMBERS = { L1: '1001', L2: '1002', L3: '1003', L4: '1004', L5: '1005' };

function text(id) {
  if (!Object.prototype.hasOwnProperty.call(TEXTS, id)) throw new Error('text-missing: ' + id);
  return TEXTS[id];
}

function photo(lotId, stepId, index, source) {
  return { kind: 'photo', lotId: lotId, stepId: stepId, index: index || 1, source: source || 'page' };
}
function video(lotId, stepId) {
  return { kind: 'video', lotId: lotId, stepId: stepId, index: 1, source: 'page' };
}

// Отчёт учебного лота по универсальному протоколу. Проходит все обязательные шаги, в том числе шаги с
// условием when (FR-PRT-007; решение оркестратора по PS-04; проверяет тест). Шаг «Фото шильдика» пропущен
// с причиной продавца TXT-PROTO-SKIP-NAMEPLATE (раздел 4.5). При ответе «работает с неисправностью» —
// видео поломки (заглушка) и описание поломки (o.fault — номер текста).
// Тот же отчёт — у учебного «лота участника» точек сценария (prototype.md, 4.5; решение оркестратора О-57; lead.js, trainingParticipantLot).
export function report(lotId, working, appearance, opts) {
  const o = opts || {};
  const answers = {
    working_state: { option: working },
    photo_front: { media: [photo(lotId, 'photo_front', 1, o.frontSource)] },
    photo_back: { media: [photo(lotId, 'photo_back', 1)] },
    photo_sides: { media: [photo(lotId, 'photo_sides', 1), photo(lotId, 'photo_sides', 2), photo(lotId, 'photo_sides', 3)] },
    photo_nameplate: { skipped: true, reasonTextId: 'TXT-PROTO-SKIP-NAMEPLATE', reasonText: text('TXT-PROTO-SKIP-NAMEPLATE') },
    appearance: { option: appearance },
    photo_defects: o.defects ? { media: [photo(lotId, 'photo_defects', 1)] } : null,
    video_power: { media: [video(lotId, 'video_power')] }
  };
  if (o.fault) {
    answers.video_fault = { media: [video(lotId, 'video_fault')] };
    answers.fault_description = { textId: o.fault, text: text(o.fault) };
  }
  return { protocolId: 'universal', protocolVersion: 1, answers: answers };
}

// Вопрос учебного лота. Ответ записан так, как его «написал» продавец; на экран идёт после замены
// контактов тем же правилом, что вопросы участника (rules/qna.js; FR-QNA-006, FR-QNA-014): segments.
function question(id, authorId, at, textId, answer) {
  const q = { id: id, authorId: authorId, at: at, textId: textId, text: text(textId), segments: filterContacts(text(textId)).segments, answer: null };
  if (answer) {
    q.answer = { at: answer.at, textId: answer.textId, text: text(answer.textId), segments: filterContacts(text(answer.textId)).segments };
  }
  return q;
}

// Точный адрес учебного лота (prototype.md, 4.5, 2026-11-29; выбор 27): «Москва, Учебная улица, дом 11…15, квартира 11…15» — Л1…Л5.
// Его видит только покупатель сделки при самовывозе, после того как деньги поступили (FR-HND-004, FR-LOT-005; SCR-B07-E06). В список
// учебных адресов раздела 4.4 он не входит: его никто не вводит.
const LOT_HOUSES = { L1: 11, L2: 12, L3: 13, L4: 14, L5: 15 };
export function lotAddressText(house) {
  return 'Москва, Учебная улица, дом ' + house + ', квартира ' + house;
}

function lot(id, o, meetingStart, p) {
  const endsAt = meetingStart + o.endsInMs;
  const base = startAuction({
    id: id,
    number: o.number || LOT_NUMBERS[id],
    sellerId: 'seller-test',
    categoryId: o.categoryId,
    district: o.district,
    address: Object.assign({ text: lotAddressText(o.house || LOT_HOUSES[id]) }, o.address),
    // «Готов сам привезти технику покупателю» (FR-LOT-012) — только у Л2 (prototype.md, 4.5, 2026-11-29; выбор 27).
    sellerDelivers: !!o.sellerDelivers,
    minPriceK: o.minPriceK,
    buyNowK: o.buyNowK,
    report: o.report,
    questions: o.questions || [],
    publishedAt: endsAt - p.auctionDurationMs
  }, endsAt - p.auctionDurationMs, p);
  base.bids = (o.bids || []).map(function (b) {
    return { bidderId: b[0], amountK: R(b[1]), at: meetingStart + b[2] };
  });
  return base;
}

export function buildWorld(meetingStart, p) {
  const users = [
    { id: 'seller-test', name: 'Тестовый Продавец', phone: '+7 000 000-00-10' },
    { id: 'buyer1', name: 'Тестовый Покупатель 1', phone: '+7 000 000-00-11', admitted: true },
    { id: 'buyer2', name: 'Тестовый Покупатель 2', phone: '+7 000 000-00-12', admitted: true },
    { id: 'buyer3', name: 'Тестовый Покупатель 3', phone: '+7 000 000-00-13', admitted: true }
  ].concat(TEST_NUMBERS.map(function (n) {
    return {
      id: n.userId, name: null, phone: n.phone, admitted: n.admitted, trainingCard: n.trainingCard, leadAdmits: !!n.leadAdmits,
      rulesAccepted: false, consentAt: null, blocked: false, blockReasonId: null, consentRevoked: false, strikes: []
    };
  }));

  const S = meetingStart;
  const lots = [
    // Л1: «минимальная цена не достигнута» (FR-AUC-036); наименьшая ставка 3 200 ₽ (шаг 100 ₽);
    // у продавца 4-й этаж без лифта — доставка 3 981 ₽ при 7-м этаже с лифтом и одном грузчике
    // (AT-DLV-006, AT-DLV-013). Вопрос Тестового Покупателя 2 с ответом; в ответе номер — «контакт скрыт».
    lot('L1', {
      categoryId: 'washing-machines', district: 'Хорошёво-Мнёвники', address: { floor: 4, liftFits: false, atEntrance: false },
      minPriceK: R(6000), buyNowK: null, endsInMs: 17 * H + 30 * MIN,
      bids: [['buyer1', 3000, -5 * H], ['buyer2', 3100, -3 * H]],
      report: report('L1', 'works', 'used'),
      questions: [question('L1-Q1', 'buyer2', S - 2 * H, 'TXT-PROTO-L1-Q', { at: S - 1 * H, textId: 'TXT-PROTO-L1-A' })]
    }, S, p),
    // Л2: итог потребует согласия продавца (FR-AUC-037); «купить сейчас» — к списанию 6 600 ₽ (AT-AUC-034).
    lot('L2', {
      categoryId: 'vacuum-cleaners', district: 'Таганский', address: { floor: 1, liftFits: false, atEntrance: false },
      minPriceK: null, buyNowK: R(6000), endsInMs: 5 * H + 10 * MIN, sellerDelivers: true,
      report: report('L2', 'works', 'like_new')
    }, S, p),
    // Л3: шаг 100 ₽ от 1 000 ₽ (наименьшая 1 100 ₽); «купить сейчас» — 3 302 ₽, комиссия 301 ₽ (AT-AUC-034).
    // «Работает, но есть неисправность» — с видео поломки и описанием (PS-04). Вопрос Тестового Покупателя 3 без ответа.
    lot('L3', {
      categoryId: 'microwaves', district: 'Марьино', address: { floor: 3, liftFits: true, atEntrance: false },
      minPriceK: R(1500), buyNowK: R(3001), endsInMs: 2 * H,
      bids: [['buyer1', 900, -20 * H], ['buyer2', 950, -10 * H], ['buyer1', 1000, -1 * H]],
      report: report('L3', 'works_with_fault', 'visible_defects', { defects: true, fault: 'TXT-PROTO-L3-FAULT' }),
      questions: [question('L3-Q1', 'buyer3', S - 30 * MIN, 'TXT-PROTO-L3-Q', null)]
    }, S, p),
    // Л4: ставок нет; первая не меньше 100 ₽ (FR-AUC-003). Одно фото — из галереи (FR-PRT-027).
    lot('L4', {
      categoryId: 'kettles', district: 'Сокольники', address: { floor: 2, liftFits: false, atEntrance: false },
      minPriceK: null, buyNowK: null, endsInMs: 23 * H,
      report: report('L4', 'works', 'used', { frontSource: 'gallery' })
    }, S, p),
    // Л5: садовая техника в ленте (FR-CAT-004); минимальная цена достигнута — пометки нет; остаток меньше
    // часа без смены цвета (NFR-UX-004).
    lot('L5', {
      categoryId: 'lawn-mowers', district: 'Бибирево', address: { floor: 1, liftFits: false, atEntrance: false },
      minPriceK: R(2000), buyNowK: null, endsInMs: 40 * MIN,
      bids: [['buyer1', 2000, -2 * H]],
      report: report('L5', 'works', 'used')
    }, S, p)
  ];

  return { users: users, lots: lots, deals: [], notifications: [], seq: { deal: 0, notification: 0, lot: 0 } };
}

// Учебная сделка участника-покупателя для точки «Техника у покупателя» (prototype.md, 4.5, выбор 26; TXT-VED-64): лот Тестового Продавца со
// следующим номером — «Стиральные машины», Хорошёво-Мнёвники, точный адрес «Москва, Учебная улица, дом 11, квартира 11», 4-й этаж без лифта,
// отчёт как у Л1; минимальная цена 3 000 ₽, «купить сейчас» не задана, отметки «готов привезти сам» нет. Торги — 24 часа, начало — startAt
// (их конец — момент, когда точка строит сделку). Ставку, итог, оплату, способ и отметку передачи ставят правила (lead.js, trainingBuyerDeal).
export function trainingDealLotBase(id, number, startAt, p) {
  const base = lot('L1', { number: number, categoryId: 'washing-machines', district: 'Хорошёво-Мнёвники', address: { floor: 4, liftFits: false, atEntrance: false },
    minPriceK: R(3000), buyNowK: null, endsInMs: p.auctionDurationMs, report: report('L1', 'works', 'used') }, startAt, p);
  return Object.assign(base, { id: id, publishedAt: startAt, trainingDeal: true });
}

// Точка «Лот у потолка» (разделы 4.5 и 8.6, TXT-VED-65; уточнено 2026-11-29): новый учебный лот Тестового Продавца со следующим номером —
// как Л1 («Стиральные машины», Хорошёво-Мнёвники, отчёт и адрес Л1), без ставок и минимальной цены, «купить сейчас» — потолок цены лота
// 136 363 ₽ (к списанию 150 000 ₽, комиссия 13 637 ₽; AT-AUC-034, AT-UX-004), торги 24 часа от момента создания. Сам Л1 не меняется.
// В начальном мире встречи такого лота нет. Ответ: поля лота; номер, id и время ставит экран ведущего (lead.js, ceilingLot).
export function ceilingLotBase(id, number, at, p) {
  const base = lot('L1', { number: number, categoryId: 'washing-machines', district: 'Хорошёво-Мнёвники', address: { floor: 4, liftFits: false, atEntrance: false },
    minPriceK: null, buyNowK: priceCeiling(p), endsInMs: p.auctionDurationMs, report: report('L1', 'works', 'used') }, at, p);
  return Object.assign(base, { id: id, publishedAt: at });
}
