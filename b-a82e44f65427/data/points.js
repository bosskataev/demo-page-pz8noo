// Точки сценария для экрана ведущего (prototype.md, разделы 8.4 и 8.6). Что делает каждая точка — раздел 8.4; исполнение — lead.js.
// Точка строится от своего лота участника, если он годится, иначе — от нового учебного «лота участника» (TRAINING_LOT ниже; О-57).

import { ADDRESSES } from './addresses.js';

export const POINTS = Object.freeze([
  Object.freeze({ id: 'lot-on-auction', textId: 'TXT-VED-60', task: 'TS5' }),   // +3 часа; две ставки; один вопрос
  Object.freeze({ id: 'auction-ended', textId: 'TXT-VED-61', task: 'TS6' }),    // выбор исхода по условиям лота
  // «Получена», затем претензия — «Спор». Случай претензии — «передана другая модель или другой экземпляр, чем
  // на фото» (TXT-COM-FRAUD-1); учебные фото (передачи и претензии) — заглушка с подписью TXT-PROTO-PH-PHOTO (8.4).
  Object.freeze({ id: 'buyer-claim', textId: 'TXT-VED-62', task: 'TS7', fraudCaseTextId: 'TXT-COM-FRAUD-1', photoTextId: 'TXT-PROTO-PH-PHOTO' }),
  Object.freeze({ id: 'no-bids', textId: 'TXT-VED-63', task: 'TS9' }),          // без ставок; одна отметка «только на утилизацию»
  // Своя сделка участника-покупателя (способ он выбрал сам) или учебная (prototype.md, 4.5, выбор 26): «Получена», окно претензии идёт.
  Object.freeze({ id: 'tech-at-buyer', textId: 'TXT-VED-64', task: 'TB4' }),
  // Раздел 8.6, «Лот у потолка» (TXT-VED-65): в разделе «Для проверки прототипа», не на встречах. Новый лот (4.5, уточнено 2026-11-29):
  // данные — world.js, ceilingLotBase; создаёт — lead.js, ceilingLot.
  Object.freeze({ id: 'ceiling-lot', textId: 'TXT-VED-65', task: null, section: 'check' })
]);

// Учебный «лот участника» (prototype.md, раздел 4.5; решение оркестратора О-57): его строит точка 60…63, когда свой лот участника для
// неё не годится (раздел 8.4). Принадлежит участнику-продавцу (+7 000 000-00-01). Категория «Стиральные машины» (крупная, принимается
// на утилизацию); минимальная цена 3 000 ₽, «купить сейчас» не задана; адрес — с карточки продавца (data/addresses.js, seller), этаж и
// лифт не указаны, ответа «готов привезти сам» нет; отчёт — все обязательные шаги, «Работает полностью» и «Следы использования»,
// нарисованные заглушки (mediaLotId — имя лота в данных снимков: настоящих файлов у него не бывает), шильдик пропущен.
export const TRAINING_LOT = Object.freeze({ categoryId: 'washing-machines', minPriceK: 300000, buyNowK: null, addressId: 'seller',
  working: 'works', appearance: 'used', mediaLotId: 'training' });

// Учебные покупатели, от имени которых экран ведущего делает действия другой стороны на лоте участника-продавца (8.4):
// «Тестовый Покупатель 1…3» учебного мира (data/world.js, раздел 4.5). На экране участника они — «Участник N» и «Автор вопроса N».
export const LEARNING_BUYERS = Object.freeze(['buyer1', 'buyer2', 'buyer3']);
// Учебный продавец Л1…Л5 и учебных лотов экрана ведущего (prototype.md, 4.5): после сдвига времени он выставляет снова свои лоты «Не
// продан» без ставок (решение оркестратора О-88; rules/lots.js, relistNoBidLots).
export const LEARNING_SELLER = 'seller-test';

// Адрес получения учебного покупателя при «продавец привезёт сам» (TXT-VED-46; SCR-S12-E04, TXT-S12-E04-ADDR; FR-HND-005, FR-HND-006):
// учебный адрес получения с карточки покупателя (prototype.md, 4.2; data/addresses.js, buyer). Этаж и лифт — из примера раздела 4.5
// (Л1: «при 7-м этаже с лифтом у покупателя»): других сведений об этаже покупателя в документах нет (вопрос автору описания).
export const LEARNING_BUYER_ADDRESS = Object.freeze({ addressId: 'buyer', text: ADDRESSES.filter(function (a) { return a.id === 'buyer'; })[0].text, floor: 7, liftFits: true });

// Учебное фото другой стороны (TXT-VED-48, TXT-VED-55, точка TXT-VED-62): нарисованная заглушка с подписью TXT-PROTO-PH-PHOTO (8.4).
export const LEARNING_PHOTO = Object.freeze([Object.freeze({ kind: 'photo', placeholder: true })]);

// Итоги жалобы на экране ведущего (8.3, TXT-VED-28…31) → итог проверки (rules/live.js, resolveComplaint).
export const COMPLAINT_RESULTS = Object.freeze({
  'TXT-VED-28': 'lot_removed',
  'TXT-VED-29': 'media_hidden',
  'TXT-VED-30': 'question_hidden',
  'TXT-VED-31': 'rejected'
});

// Слова, которые получают действия другой стороны и решения сотрудника на экране ведущего (prototype.md, 8.3, 8.4):
// - complaintReason — причина учебной жалобы (TXT-VED-44): единственная причина первой версии (FR-LOT-047);
//   своего текста у жалобы нет (FR-LOT-046) — complaintText: null;
// - photo — учебное фото в «Передал покупателю» (TXT-VED-55) и в претензии (TXT-VED-48, точка TXT-VED-62);
// - withdrawReason — {причина} в TXT-C02-N027 при «Лот снят» (TXT-VED-28);
// - bankDeclined — {причина} в TXT-B06-E02, TXT-B06-ERR, TXT-C02-N045 при «Списание отклонено банком» (TXT-VED-22);
// - sellerRefusedReason — причина отмены при «Продавец отказался от сделки» (TXT-VED-57).
export const OTHER_SIDE_TEXTS = Object.freeze({
  complaintReason: 'TXT-B02-E25-R1',
  complaintText: null,
  photo: 'TXT-PROTO-PH-PHOTO',
  withdrawReason: 'TXT-C02-N027-WHY-PDN',
  bankDeclined: 'TXT-B06-E02-WHY-BANK',
  sellerRefusedReason: 'TXT-S12-E01-WHY-SELLER-REFUSED'
});
