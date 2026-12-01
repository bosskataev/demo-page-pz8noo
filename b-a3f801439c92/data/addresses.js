// Учебные адреса (prototype.md, раздел 4.4). Названия «Учебная улица» и «Учебный посёлок» придуманы,
// чтобы адрес не совпал ни с чьим настоящим (FR-PRT-028); районы — настоящие районы Москвы без привязки
// к дому. Сравнение с введённым текстом — rules/access.js, matchAddress.
// Итоги: accepted — принят; outside_mkad — не принят, за МКАД (FR-LOT-003); check_failed — проверить
// не удалось (FR-LOT-081, только для проверки прототипа); любой другой текст — not_found (FR-LOT-070).

export const ADDRESSES = Object.freeze([
  // Адрес продавца с карточки; длинный район — для проверки ширины (AT-UX-004). FR-LOT-004.
  Object.freeze({ id: 'seller', text: 'Москва, Учебная улица, дом 1, квартира 1', result: 'accepted', district: 'Хорошёво-Мнёвники' }),
  // Адрес получения покупателя с карточки.
  Object.freeze({ id: 'buyer', text: 'Москва, Учебная улица, дом 2, квартира 2', result: 'accepted', district: 'Марьино' }),
  // FR-LOT-060: адрес на самой МКАД — внутри.
  Object.freeze({ id: 'mkad', text: 'МКАД, 41-й км', result: 'accepted', district: null }),
  // FR-LOT-003, FR-REG-085: за МКАД — отказ и строка о других способах (вид к пилоту).
  Object.freeze({ id: 'outside', text: 'Московская область, Учебный посёлок, дом 1', result: 'outside_mkad', district: null }),
  // FR-LOT-081: текста нет — ошибку проверки включает ведущий в разделе «Для проверки прототипа» (8.6).
  Object.freeze({ id: 'check-error', text: null, result: 'check_failed', district: null })
]);
