// Московский календарь без часового пояса телефона: МСК — всемирное время +3 часа, перехода на летнее
// время нет (prototype.md, раздел 5; выбор автора 15). Только UTC-методы Date, чтобы пояс телефона
// не влиял на дату и время.

export const MIN_MS = 60 * 1000;
export const HOUR_MS = 60 * MIN_MS;
export const DAY_MS = 24 * HOUR_MS;
export const MSK_OFFSET_MS = 3 * HOUR_MS;

// Части московского времени: год, месяц (1–12), день, часы, минуты, секунды, день недели (0 — воскресенье).
export function mskParts(ms) {
  const d = new Date(ms + MSK_OFFSET_MS);
  return {
    y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(),
    h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), dow: d.getUTCDay()
  };
}

// Момент по московскому времени.
export function fromMsk(y, mo, d, h, mi, s) {
  return Date.UTC(y, mo - 1, d, h || 0, mi || 0, s || 0) - MSK_OFFSET_MS;
}

// Начало московских суток, в которые попадает момент.
export function mskDayStart(ms) {
  const p = mskParts(ms);
  return fromMsk(p.y, p.mo, p.d, 0, 0, 0);
}
