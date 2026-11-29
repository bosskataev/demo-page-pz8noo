// Вопросы и ответы по лоту: замена контактов и адресов до публикации, предел длины
// (prototype.md, раздел 9.19; FR-QNA-006, FR-QNA-007, FR-QNA-013, FR-QNA-014).
// Результат — части текста: { type: 'text', text } | { type: 'contact' } | { type: 'address' };
// слова пометок («контакт скрыт», «адрес скрыт») ставит экран из texts.yaml (TXT-S08-E05-HIDDEN-1, -2).
// Упрощение прототипа: адрес без «ул.» и без «д.» узнаётся только с корпусом, строением или дробью
// («Ленина 5к2»), чтобы «Загрузка 6 кг» не считалась адресом.

const URL_RE = /https?:\/\/[^\s]+/gi;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
const HANDLE_RE = /@[A-Za-z0-9_]{3,}/g;
const DOMAIN_RE = /(?:[A-Za-z0-9-]+\.)+(?:[A-Za-z]{2,}|рф)(?:\/[^\s]*)?/g;
const DIGITS_RE = /\+?\d[\d\s\-().]*\d|\d/g;
// «ул. Тестовая, д. 5», «улица Ленина 5», «проспект Мира, дом 12к1».
const STREET_PREFIX = '(?:ул\\.|улица|пр-т|пр\\.|просп\\.|проспект|пер\\.|переулок|ш\\.|шоссе|б-р|бульвар|наб\\.|набережная|пл\\.|площадь)';
const WORD = '[А-ЯЁа-яё][А-ЯЁа-яё\\-]*';
const HOUSE = '(?:д\\.|дом)?\\s*\\d+[А-ЯЁа-яё0-9\\/]*';
const ADDR_PREFIX_RE = new RegExp(STREET_PREFIX + '\\s*' + WORD + '(?:\\s+' + WORD + ')*\\s*,?\\s*' + HOUSE, 'gi');
// «Ленина 5к2», «Ленина, 5/1», «Мира 7 стр. 2».
const ADDR_BARE_RE = new RegExp('[А-ЯЁ][а-яё]+(?:-[А-ЯЁа-яё]+)?,?\\s+\\d+(?:\\s?(?:корп\\.?|стр\\.?|к|с)\\s?\\d+|\\/\\d+)', 'g');
const TRAILING = /[.,!?;:)»]+$/;

function collect(re, text, type, filter) {
  const out = [];
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(text))) {
    let s = m[0];
    if (type !== 'phone') s = s.replace(TRAILING, '');
    if (s && (!filter || filter(s, m.index, text))) out.push({ start: m.index, end: m.index + s.length, type: type === 'phone' ? 'contact' : type });
    if (m[0].length === 0) re.lastIndex += 1;
  }
  return out;
}

// FR-QNA-014: 11 цифр с +7, 7 или 8 в начале или 10 цифр с 9 — в том числе внутри более длинной
// последовательности цифр; тогда скрывается вся последовательность.
export function isPhoneDigits(raw) {
  const d = raw.replace(/\D/g, '');
  if (/^\+7/.test(raw.replace(/\s/g, '')) && d.length >= 11) return true;
  for (let i = 0; i + 11 <= d.length; i += 1) if (d[i] === '7' || d[i] === '8') return true;
  for (let i = 0; i + 10 <= d.length; i += 1) if (d[i] === '9') return true;
  return false;
}

function notInsideWord(s, index, text) {
  const before = index > 0 ? text[index - 1] : '';
  return !/[A-Za-z0-9_@.\-]/.test(before);
}

export function filterContacts(text) {
  const t = String(text);
  let ranges = []
    .concat(collect(URL_RE, t, 'contact'))
    .concat(collect(EMAIL_RE, t, 'contact'))
    .concat(collect(HANDLE_RE, t, 'contact', function (s, i, x) { return i === 0 || !/[A-Za-z0-9._%+-]/.test(x[i - 1]); }))
    .concat(collect(DOMAIN_RE, t, 'contact', notInsideWord))
    .concat(collect(DIGITS_RE, t, 'phone', function (s, i, x) {
      return isPhoneDigits(s) && (i === 0 || !/[A-Za-z]/.test(x[i - 1]));
    }))
    .concat(collect(ADDR_PREFIX_RE, t, 'address'))
    .concat(collect(ADDR_BARE_RE, t, 'address'));
  ranges.sort(function (a, b) { return a.start - b.start || (b.end - b.start) - (a.end - a.start); });
  const picked = [];
  let pos = 0;
  ranges.forEach(function (r) {
    if (r.start >= pos) { picked.push(r); pos = r.end; }
  });
  const segments = [];
  let at = 0;
  picked.forEach(function (r) {
    if (r.start > at) segments.push({ type: 'text', text: t.slice(at, r.start) });
    segments.push({ type: r.type });
    at = r.end;
  });
  if (at < t.length) segments.push({ type: 'text', text: t.slice(at) });
  return { segments: segments };
}

// FR-QNA-013: предел — до замены, в знаках.
export function qnaLengthOk(text, p) {
  return Array.from(String(text)).length <= p.qnaMaxChars;
}
