// Значения подстановок из набора параметров (texts.yaml, placeholders): длительности, проценты, перечень
// непринимаемой техники, версия правил. Слова — из texts.yaml по номерам; число и слово не разрываются
// (неразрывный пробел, как у остатка срока, design-system.md, 3.3).
//
// - {длительность_торгов}, {срок_решения}, {окно_оплаты}, {срок_вывоза}, {окно_претензии} — целые часы: «24 часа»;
//   {окно_продления}, {длина_продления} — целые минуты: «5 минут» (durationText). Длительности — без «МСК» (заметка NFR-UX-004).
//   Длительность не из целых часов или минут — ошибка, а не округление.
// - {срок_непроданного}, {хранение_черновика}, {срок_забрать_при_обмане} — целые дни: «14 дней», «30 дней», «3 дня»
//   (daysText; TXT-DL-DAY-1/2/5); {срок_спора} — рабочие дни: «3 рабочих дня» (workingDaysText; TXT-DL-WDAY-1/2/5);
//   {слово_с} в TXT-S05-A11Y-REC-OFF — слово «секунда» по числу (secondWord; TXT-DL-SEC-1/2/5). Форма — одним правилом
//   у TXT-DL-HOUR-1 (time.js, wordForm): 1, 21 — «-1»; 2…4, 22…24 — «-2»; 0, 5…20, 25… — «-5».
// - {ставка_комиссии} — «10 %»: проценты в сотых долях процента (10 % = 1000), дробная часть — через запятую.
// - {перечень_не_принимается} — категории, исключённые из каталога (FR-CAT-002, FR-REG-078): со строчной буквы, через «; »,
//   в порядке каталога; латиница внутри названия не меняется (texts.yaml, placeholders, 2026-11-29).
// - версия правил TXT-V03-E01-1 «Версия {N} от {день} {месяц} {год}» — rulesVersionParams (prototype.md, 4.3).

import { t } from './text.js';
import { wordForm, monthWord } from '../time.js';
import { leaves } from '../rules/catalog.js';

const NBSP = ' ';
const MIN_MS = 60 * 1000;
const HOUR_MS = 60 * MIN_MS;
const DAY_MS = 24 * HOUR_MS;

export function durationText(ms) {
  if (typeof ms !== 'number' || ms <= 0) throw new Error('duration-invalid: ' + ms);
  if (ms % HOUR_MS === 0) {
    const h = ms / HOUR_MS;
    return h + NBSP + t('TXT-DL-HOUR-' + wordForm(h));
  }
  if (ms % MIN_MS === 0 && ms < HOUR_MS) {
    const m = ms / MIN_MS;
    return m + NBSP + t('TXT-DL-MIN-' + wordForm(m));
  }
  throw new Error('duration-not-whole: ' + ms);
}

function whole(n) {
  if (typeof n !== 'number' || !isFinite(n) || n <= 0 || Math.floor(n) !== n) throw new Error('count-invalid: ' + n);
  return n;
}

// Длительность в днях (параметр в миллисекундах): «30 дней». Не целые дни — ошибка.
export function daysText(ms) {
  if (typeof ms !== 'number' || ms <= 0 || ms % DAY_MS !== 0) throw new Error('days-not-whole: ' + ms);
  const d = ms / DAY_MS;
  return d + NBSP + t('TXT-DL-DAY-' + wordForm(d));
}

// Длительность в рабочих днях (параметр — число дней, FR-ADM-005): «3 рабочих дня».
export function workingDaysText(n) {
  const d = whole(n);
  return d + NBSP + t('TXT-DL-WDAY-' + wordForm(d));
}

// Слово «секунда» по числу — для {слово_с} (число стоит своей подстановкой {N}).
export function secondWord(n) {
  if (typeof n !== 'number' || n < 0 || Math.floor(n) !== n) throw new Error('seconds-invalid: ' + n);
  return t('TXT-DL-SEC-' + wordForm(n));
}

export function percentText(bp) {
  const whole = Math.floor(bp / 100);
  const rest = bp % 100;
  const frac = rest === 0 ? '' : ',' + (rest % 10 === 0 ? String(rest / 10) : (rest < 10 ? '0' + rest : String(rest)));
  return whole + frac + NBSP + '%';
}

function lowerFirst(s) {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

// Порядок — как в каталоге (обход дерева); названия, которых в каталоге нет, — в конце, в порядке перечня признаков.
export function excludedCategoriesText(flags, catalog) {
  const inCatalog = catalog ? leaves(catalog).map(function (c) { return c.title; }).filter(function (x) { return flags.EXCLUDED_TITLES.indexOf(x) >= 0; }) : [];
  const rest = flags.EXCLUDED_TITLES.filter(function (x) { return inCatalog.indexOf(x) < 0; });
  return inCatalog.concat(rest).map(lowerFirst).join('; ');
}

// TXT-V03-E01-1: подстановки по порядку — {N}, {день} без нуля, {месяц} словом (TXT-DL-MONTH-…), {год}.
export function rulesVersionParams(v) {
  return [v.number, v.d, monthWord(v.mo), v.y];
}
