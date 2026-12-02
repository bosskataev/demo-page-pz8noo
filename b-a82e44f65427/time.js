// Время площадки (prototype.md, раздел 5). Часы площадки — время телефона плюс сдвиг ведущего;
// сдвиг только вперёд (раздел 8.2). «МСК» — пересчёт из всемирного времени +3 часа, независимо от
// часового пояса телефона. Показ срока — правило deadline_display (screens.yaml) и тексты TXT-DL-…
// из texts.yaml: какая запись ставится, решают правила в заметках этих текстов; склейки и разбора слов нет.
// Только этот модуль и state.js читают часы устройства; остальной код берёт время отсюда.

import { MIN_MS, mskParts } from './rules/msk.js';
import { t } from './ui/text.js';

export { mskParts, fromMsk } from './rules/msk.js';

function pad2(n) {
  return n < 10 ? '0' + n : String(n);
}

// Месяц словом: TXT-DL-MONTH-01…12 по номеру месяца.
export function monthWord(mo) {
  return t('TXT-DL-MONTH-' + pad2(mo));
}

// TXT-DL-01 / TXT-DL-01-Y (и TXT-DL-05 / TXT-DL-05-Y): год пишется, только если год момента по МСК не тот,
// что год опорного момента — текущего времени площадки (в уведомлении — момента его создания).
// Время — минута, в которую момент наступает: секунды отбрасываются (NFR-UX-013, правило 1).
function formatWith(id, ms, refMs) {
  const p = mskParts(ms);
  const withYear = refMs !== undefined && refMs !== null && mskParts(refMs).y !== p.y;
  const hm = pad2(p.h) + ':' + pad2(p.mi);
  // Значения — по порядку подстановок в тексте (порядок сверяет тест «Порядок подстановок»).
  return withYear ? t(id + '-Y', [p.d, monthWord(p.mo), p.y, hm]) : t(id, [p.d, monthWord(p.mo), hm]);
}

export function formatDeadline(ms, refMs) {
  return formatWith('TXT-DL-01', ms, refMs);
}

// День без времени — «{день} {месяц}» записи срока TXT-DL-01 (в другом году — «{день} {месяц} {год}», TXT-DL-01-Y): удобный день
// вывоза на утилизацию (SCR-S11-E22; FR-UTL-012). Своего текста для дня нет (возвращено автору текстов): берётся часть записи
// срока до запятой — тот же кусок, что не разрывается при переносе (design-system.md, 3.3).
export function formatDay(ms, refMs) {
  const s = formatDeadline(ms, refMs);
  const i = s.indexOf(', ');
  return i < 0 ? s : s.slice(0, i);
}

// TXT-DL-05: прошедший момент — без остатка.
export function formatMoment(ms, refMs) {
  return formatWith('TXT-DL-05', ms, refMs);
}

// Остаток: running — часы и минуты, вниз до минуты от настоящего срока с секундами (NFR-UX-013, правило 2);
// under_minute — меньше 60 секунд, срок не наступил (правило 3); reached — с момента срока (правило 4).
export function remainingParts(deadline, now) {
  const rem = deadline - now;
  if (rem <= 0) return { kind: 'reached' };
  if (rem < MIN_MS) return { kind: 'under_minute' };
  const mins = Math.floor(rem / MIN_MS);
  return { kind: 'running', h: Math.floor(mins / 60), m: mins % 60 };
}

// TXT-DL-02 (от 60 минут), TXT-DL-02-M (меньше часа), TXT-DL-03, TXT-DL-04.
export function formatRemaining(deadline, now) {
  const r = remainingParts(deadline, now);
  if (r.kind === 'reached') return t('TXT-DL-04');
  if (r.kind === 'under_minute') return t('TXT-DL-03');
  if (r.h === 0) return t('TXT-DL-02-M', [r.m]);
  return t('TXT-DL-02', [r.h, r.m]);
}

// Правило выбора формы слова (заметка TXT-DL-HOUR-1): на 1, кроме 11, — «1»; на 2, 3, 4, кроме 12…14, — «2»;
// остальные, в том числе 0 и 11…14, — «5».
export function wordForm(n) {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return '1';
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return '2';
  return '5';
}

// Для программы чтения экрана: TXT-DL-02-A11Y, -A11Y-1 («остался» при часах на 1, кроме 11), -A11Y-M, -A11Y-M1;
// слова — TXT-DL-HOUR-1/2/5 и TXT-DL-MIN-1/2/5. Меньше минуты и с момента срока — как на экране.
export function formatRemainingA11y(deadline, now) {
  const r = remainingParts(deadline, now);
  if (r.kind === 'reached') return t('TXT-DL-04');
  if (r.kind === 'under_minute') return t('TXT-DL-03');
  const minutes = [r.m, t('TXT-DL-MIN-' + wordForm(r.m))];
  if (r.h === 0) return t(wordForm(r.m) === '1' ? 'TXT-DL-02-A11Y-M1' : 'TXT-DL-02-A11Y-M', minutes);
  return t(wordForm(r.h) === '1' ? 'TXT-DL-02-A11Y-1' : 'TXT-DL-02-A11Y', [r.h, t('TXT-DL-HOUR-' + wordForm(r.h))].concat(minutes));
}

// Момент, когда остаток этого срока сменится (prototype.md, раздел 5): сразу после «срок минус k минут»
// (в сам этот момент остаток ещё k мин) и в момент срока. После срока остаток не меняется — null.
export function nextRemainingChange(deadline, now) {
  const rem = deadline - now;
  if (rem <= 0) return null;
  const k = Math.floor(rem / MIN_MS);
  return k === 0 ? deadline : deadline - k * MIN_MS + 1;
}

// Начало встречи — вверх до целой минуты (раздел 5): окончания учебных лотов приходятся на целую минуту.
export function roundUpToMinute(ms) {
  const r = ((ms % MIN_MS) + MIN_MS) % MIN_MS;
  return r === 0 ? ms : ms - r + MIN_MS;
}

// Подстановки TXT-VED-10 (prototype.md, 8.7) по порядку: {день} без нуля, {месяц} словом, {год} — четыре
// цифры, {время} — «ЧЧ:ММ»; {Ч} и {М} — сдвиг целыми часами и минутами, вниз.
export function leadClockParts(now, offsetMs) {
  const p = mskParts(now);
  const mins = Math.floor(Math.max(offsetMs, 0) / MIN_MS);
  return [p.d, monthWord(p.mo), p.y, pad2(p.h) + ':' + pad2(p.mi), Math.floor(mins / 60), mins % 60];
}

export function formatClock(ms) {
  const p = mskParts(ms);
  return pad2(p.h) + ':' + pad2(p.mi);
}

// «Коды не принимаются до {чч:мм} МСК» (TXT-V02-ERR-LOCK; решение оркестратора О-46): это не срок, а обещание «с этого
// времени код примут», поэтому время — вверх до целой минуты (закрыто до 00:46:11 — «00:47», ровно до 00:46:00 — «00:46»).
export function formatClockUp(ms) {
  return formatClock(roundUpToMinute(ms));
}

// Время записи журнала встречи (prototype.md, 8.5 и 8.7; решение оркестратора О-47): TXT-VED-100 «{день} {месяц}, {чч:мм:сс} МСК» —
// день без нуля, месяц словом (TXT-DL-MONTH-…), часы, минуты и секунды с нулём впереди; год не пишется. Журнал — инструмент
// ведущего (D-225); правило «без секунд» (NFR-UX-013) — для участника.
export function formatMomentSeconds(ms) {
  const p = mskParts(ms);
  return t('TXT-VED-100', [p.d, monthWord(p.mo), pad2(p.h) + ':' + pad2(p.mi) + ':' + pad2(p.s)]);
}

export function phoneNow() {
  return Date.now();
}

// Часы площадки. store: { getOffset(), setOffset(ms), phoneNow?() }.
export function createClock(store) {
  const phone = store.phoneNow || phoneNow;
  function now() {
    return phone() + store.getOffset();
  }
  return {
    now: now,
    offset: function () { return store.getOffset(); },
    // Сдвиг вперёд; назад время не двигается (раздел 8.2).
    shiftBy: function (ms) {
      if (!(ms > 0)) return false;
      store.setOffset(store.getOffset() + ms);
      return true;
    },
    // Встать на будущий момент (окончание торгов, конец срока).
    moveTo: function (target) {
      const n = now();
      if (!(target > n)) return false;
      store.setOffset(store.getOffset() + (target - n));
      return true;
    }
  };
}
