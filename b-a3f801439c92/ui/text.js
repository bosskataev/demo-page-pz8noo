// Тексты по номерам. Все слова на экране — из data/texts.js (texts.yaml) и data/lead-texts.js
// (prototype.md, раздел 8.7). Текста с таким номером нет — ошибка: код слов не придумывает
// (prototype.md, раздел 11, пункт 7).
//
// Подстановки {имя}: значения передаются массивом по порядку первых появлений подстановок в тексте
// (так в коде экранов нет русских слов) или объектом с именами подстановок (для тестов и данных).
// Выбор из вариантов {А | Б | В} — функция tChoice, только по самому слову варианта, а не по его месту:
// слова, которые код выбирает по коду (состояния лота и сделки), имеют в texts.yaml свои номера.

import { TEXTS, PROTOCOL_STEP_TEXTS } from '../data/texts.js';
import { LEAD_TEXTS } from '../data/lead-texts.js';

// Раздел protocol_steps texts.yaml: у шагов слова — данные протокола (экран берёт их из data/protocol.js); свой текст есть
// только у общей кнопки необязательного шага TXT-PRT-SKIPPED-TEXT («Пропустить»).
function stepText(id) {
  const x = Object.prototype.hasOwnProperty.call(PROTOCOL_STEP_TEXTS || {}, id) ? PROTOCOL_STEP_TEXTS[id] : null;
  return x && typeof x.text === 'string' ? x.text : null;
}

export function has(id) {
  return Object.prototype.hasOwnProperty.call(TEXTS, id) || Object.prototype.hasOwnProperty.call(LEAD_TEXTS, id) || stepText(id) !== null;
}

export function raw(id) {
  if (Object.prototype.hasOwnProperty.call(TEXTS, id)) return TEXTS[id];
  if (Object.prototype.hasOwnProperty.call(LEAD_TEXTS, id)) return LEAD_TEXTS[id];
  if (stepText(id) !== null) return stepText(id);
  throw new Error('text-missing: ' + id);
}

const PLACEHOLDER = /\{([^{}|]+)\}/g;

// Имена подстановок по порядку первых появлений.
export function placeholders(template) {
  const names = [];
  let m;
  PLACEHOLDER.lastIndex = 0;
  while ((m = PLACEHOLDER.exec(template))) if (names.indexOf(m[1]) < 0) names.push(m[1]);
  return names;
}

export function fill(template, params, id) {
  const names = placeholders(template);
  const values = {};
  names.forEach(function (n, i) {
    let v;
    if (Array.isArray(params)) v = params[i];
    else if (params && Object.prototype.hasOwnProperty.call(params, n)) v = params[n];
    if (v === undefined || v === null) throw new Error('text-param-missing: ' + (id || '') + ' {' + n + '}');
    values[n] = String(v);
  });
  return template.replace(PLACEHOLDER, function (all, n) { return values[n]; });
}

export function t(id, params) {
  return fill(raw(id), params || [], id);
}

// Группы {А | Б} по порядку в тексте, каждая — по самому слову варианта (без учёта регистра): так TXT-S12-E05 «{Покупатель | Продавец}
// отметил «{Другая сторона не пришла | Другая сторона не отвечает}»» и TXT-C02-N066, TXT-C02-N067 выбирают роль по слову
// TXT-C01-E03-ROLE-S или -B и отметку по словам кнопок TXT-S12-E24, -E25. words — слова вариантов по порядку групп. Ответ — шаблон.
export function chooseAll(id, words) {
  let tpl = raw(id);
  words.forEach(function (w) {
    const m = tpl.match(/\{([^{}]*\|[^{}]*)\}/);
    if (!m) throw new Error('text-no-choices: ' + id);
    const hit = m[1].split('|').map(function (s) { return s.trim(); }).filter(function (o) { return o.toLowerCase() === String(w).toLowerCase(); })[0];
    if (!hit) throw new Error('text-choice-missing: ' + id + ' ' + w);
    tpl = tpl.replace(m[0], function () { return hit; });
  });
  return tpl;
}

// Группа {А | Б | В}, внутри которой есть подстановка (TXT-S12-E26-CONFIRM: «{После неё … отметок: {N}. | … | …}»): варианты верхнего
// уровня по порядку. Брать вариант по месту можно только там, где заметка текста сама задаёт правило по месту (TXT-S12-E26-CONFIRM:
// «N больше 0 — первая; N = 0 — вторая; N меньше 0 — третья»).
function nestedGroup(id) {
  const s = raw(id);
  let depth = 0;
  let start = -1;
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === '{') { if (depth === 0) start = i; depth += 1; }
    else if (s[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        const body = s.slice(start + 1, i);
        const parts = [];
        let d = 0;
        let from = 0;
        for (let j = 0; j < body.length; j += 1) {
          if (body[j] === '{') d += 1; else if (body[j] === '}') d -= 1; else if (body[j] === '|' && d === 0) { parts.push(body.slice(from, j)); from = j + 1; }
        }
        parts.push(body.slice(from));
        if (parts.length > 1) return { from: start, to: i + 1, options: parts.map(function (p) { return p.trim(); }) };
      }
    }
  }
  throw new Error('text-no-choices: ' + id);
}

export function nestedChoices(id) {
  return nestedGroup(id).options;
}

// FR-DEAL-011 (SCR-S12-E26, окно подтверждения): последствия отказа от сделки. n — сколько отметок останется до порога после этой
// (rules/deals.js, strikesLeftAfter); вариант — своим номером (texts.yaml 2026-11-29: TXT-S12-E26-CONFIRM разделён): N больше 0 —
// TXT-S12-E26-CONFIRM-1 с числом, N = 0 — -2, N меньше 0 — -3 (заметки текстов).
export function refuseConfirmId(n) {
  return n > 0 ? 'TXT-S12-E26-CONFIRM-1' : (n === 0 ? 'TXT-S12-E26-CONFIRM-2' : 'TXT-S12-E26-CONFIRM-3');
}

export function refuseConfirmText(n) {
  const id = refuseConfirmId(n);
  return id === 'TXT-S12-E26-CONFIRM-1' ? t(id, [n]) : t(id);
}

// Убрать из шаблона предложение с подстановкой номер index по порядку подстановок (TXT-S13-E05 «… Адрес: {адрес}.» — index 3: адрес,
// только если покупатель его указывал). Имя подстановки — по номеру, чтобы в коде экрана не было своих слов.
export function dropSentenceWith(template, index) {
  const name = placeholders(template)[index];
  if (name === undefined) throw new Error('text-part-missing: ' + index);
  const at = template.indexOf('{' + name + '}');
  if (at < 0) throw new Error('text-part-missing: ' + name);
  const start = template.lastIndexOf('. ', at);
  const end = template.indexOf('.', at + name.length + 2);
  if (start < 0 || end < 0) throw new Error('text-part-no-sentence: ' + name);
  return template.slice(0, start + 1) + template.slice(end + 1);
}

// Группа, все варианты которой — имена подстановок, а не слова (TXT-S11-E02-1 «Утилизация — {цена_утилизации_крупной |
// цена_утилизации_другой}»): на экране на её месте одно значение — сумма, и слова от выбора не зависят. Ответ — шаблон, где группа
// стала одной подстановкой. Варианты-слова (с пробелами) так не превращаются: их выбирают по слову (tChoice, chooseAll) — ошибка.
export function placeholderGroup(id) {
  const tpl = raw(id);
  const m = tpl.match(/\{([^{}]*\|[^{}]*)\}/);
  if (!m) throw new Error('text-no-choices: ' + id);
  const opts = m[1].split('|').map(function (s) { return s.trim(); });
  if (!opts.every(function (o) { return /^[^\s{}|]+$/.test(o); })) throw new Error('text-choice-not-placeholders: ' + id);
  return tpl.replace(m[0], function () { return '{' + opts.join('/') + '}'; });
}

// Варианты из группы {А | Б | В}.
export function choices(id) {
  const m = raw(id).match(/\{([^{}]*\|[^{}]*)\}/);
  if (!m) throw new Error('text-no-choices: ' + id);
  return m[1].split('|').map(function (s) { return s.trim(); });
}

export function tChoice(id, option, params) {
  const all = choices(id);
  if (all.indexOf(option) < 0) throw new Error('text-choice-missing: ' + id + ' ' + option);
  const tpl = raw(id).replace(/\{([^{}]*\|[^{}]*)\}/, function () { return option; });
  return fill(tpl, params || [], id);
}

// Текст с выбранным вариантом вместо группы {А | Б} — шаблон с остальными подстановками (для C.deadline и fill).
export function chooseTemplate(id, option) {
  if (choices(id).indexOf(option) < 0) throw new Error('text-choice-missing: ' + id + ' ' + option);
  return raw(id).replace(/\{([^{}]*\|[^{}]*)\}/, function () { return option; });
}

// Вариант группы {А | Б}, который совпадает (без учёта регистра) со словом другого текста: так код выбирает вариант
// по самому слову, а не по его месту. Пример: роль в строке дела TXT-C04-E01-ROW — слово пункта меню «Продаю»
// (TXT-COM-NAV-2, в заметке: «то же слово стоит у дела в «Требуют действия»»).
export function optionLike(id, wordTextId) {
  const word = t(wordTextId).toLowerCase();
  const hit = choices(id).filter(function (o) { return o.toLowerCase() === word; })[0];
  if (!hit) throw new Error('text-choice-missing: ' + id + ' ~ ' + wordTextId);
  return hit;
}

// Состояния лота: код → номер текста (TXT-S08-E01-1…9, глоссарий). Метка — без кавычек.
export const LOT_STATE_TEXT = Object.freeze({
  draft: 'TXT-S08-E01-1',
  on_auction: 'TXT-S08-E01-2',
  awaiting_seller: 'TXT-S08-E01-3',
  in_deal: 'TXT-S08-E01-4',
  unsold: 'TXT-S08-E01-5',
  sold: 'TXT-S08-E01-6',
  withdrawn_seller: 'TXT-S08-E01-7',
  withdrawn_staff: 'TXT-S08-E01-8',
  closed: 'TXT-S08-E01-9'
});

export function lotStateWord(code) {
  if (!Object.prototype.hasOwnProperty.call(LOT_STATE_TEXT, code)) throw new Error('lot-state-unknown: ' + code);
  return t(LOT_STATE_TEXT[code]);
}

// Состояния сделки в порядке глоссария: код → номер текста (TXT-S12-E01-1…12).
export const DEAL_STATES = Object.freeze(['awaiting_payment', 'awaiting_handover', 'received', 'dispute', 'failure_review', 'completed',
  'cancelled_unpaid', 'cancelled_buyer_fault', 'cancelled_seller_fault', 'cancelled_fraud', 'cancelled_violation', 'cancelled_no_fault']);

export const DEAL_STATE_TEXT = Object.freeze(DEAL_STATES.reduce(function (o, code, i) { o[code] = 'TXT-S12-E01-' + (i + 1); return o; }, {}));

export function dealStateWord(code) {
  if (!Object.prototype.hasOwnProperty.call(DEAL_STATE_TEXT, code)) throw new Error('deal-state-unknown: ' + code);
  return t(DEAL_STATE_TEXT[code]);
}

// Названия сроков сделки (design-system.md, CMP-13; texts.yaml, TXT-DL-NAME-…): {название срока} в строках
// списков сделок. Без «-B» — список продавца TXT-S01-E04; с «-B» — список покупателя TXT-B10-E02-ROW там, где у покупателя
// свои слова (оплата по ссылке, срок вывоза, окно претензии); остальные названия у обеих сторон одни (2026-11-29).
// Окна оплаты доставки в первой версии нет — номера у него нет. Срок забрать технику после подтверждённого обмана
// (fraud_pickup, FR-CAB-009; решение оркестратора О-61, замечание NH-01): у продавца — TXT-DL-NAME-FRAUD-PICKUP «забрать технику у
// покупателя», у покупателя — -B «продавец заберёт технику» (те же слова, что строка экрана сделки TXT-S12-E03-7, TXT-B07-E04-FRAUD).
export const DEADLINE_NAME_TEXT = Object.freeze({
  pay: 'TXT-DL-NAME-PAY',
  pickup: 'TXT-DL-NAME-PICKUP',
  new_pickup: 'TXT-DL-NAME-NEW-PICKUP',
  claim: 'TXT-DL-NAME-CLAIM',
  dispute: 'TXT-DL-NAME-DISPUTE',
  review: 'TXT-DL-NAME-REVIEW',
  fraud_pickup: 'TXT-DL-NAME-FRAUD-PICKUP'
});

export const DEADLINE_NAME_TEXT_BUYER = Object.freeze({
  pay: 'TXT-DL-NAME-PAY-B',
  pickup: 'TXT-DL-NAME-PICKUP-B',
  new_pickup: 'TXT-DL-NAME-NEW-PICKUP',
  claim: 'TXT-DL-NAME-CLAIM-B',
  dispute: 'TXT-DL-NAME-DISPUTE',
  review: 'TXT-DL-NAME-REVIEW',
  fraud_pickup: 'TXT-DL-NAME-FRAUD-PICKUP-B'
});

export function hasDeadlineName(kind) {
  return Object.prototype.hasOwnProperty.call(DEADLINE_NAME_TEXT, kind);
}

// role: 'buyer' — список покупателя; иначе — список продавца. method — способ получения сделки: покупателю, выбравшему «продавец
// привезёт сам», срок вывоза — «получить технику» (TXT-DL-NAME-PICKUP-B-SELLER; texts.yaml 2026-11-29, замечание LA-03), продавцу —
// по-прежнему «передать технику» при любом способе.
export function deadlineName(kind, role, method) {
  if (!hasDeadlineName(kind)) throw new Error('deadline-name-missing: ' + kind);
  if (role === 'buyer' && kind === 'pickup' && method === 'seller_delivers') return t('TXT-DL-NAME-PICKUP-B-SELLER');
  return t((role === 'buyer' ? DEADLINE_NAME_TEXT_BUYER : DEADLINE_NAME_TEXT)[kind]);
}

// Способ получения ({способ получения} в TXT-S01-E04; FR-HND-001, FR-CAB-003): 'pickup' — самовывоз, 'seller_delivers' —
// «продавец привезёт сам», не выбран (null) — «способ получения не выбран». Те же слова — подстановка {способ получения} в
// TXT-S12-E04-WAY и TXT-C02-N073 (texts.yaml 2026-11-29: прежде там стояла группа вариантов).
export const HANDOVER_TEXT = Object.freeze({ pickup: 'TXT-S01-E04-WAY-SELF', seller_delivers: 'TXT-S01-E04-WAY-SELLER' });

export function handoverWord(method) {
  if (method === null || method === undefined) return t('TXT-S01-E04-WAY-NONE');
  if (!Object.prototype.hasOwnProperty.call(HANDOVER_TEXT, method)) throw new Error('handover-method-unknown: ' + method);
  return t(HANDOVER_TEXT[method]);
}

// Причина отмены сделки (prototype.md, 8.3, таблица «Причина отмены сделки»): {причина} в TXT-S12-E01-WHY и
// TXT-C02-N054. У «подтверждён явный обман» — {случай}: номер TXT-COM-FRAUD-1…4. Причины без номера в прототипе
// не возникают; если код до неё дошёл — ошибка, а не придуманные слова (раздел 11, пункт 7).
export const CANCEL_REASON_TEXT = Object.freeze({
  pay_expired: 'TXT-S12-E01-WHY-PAY-EXPIRED',
  pay_refused: 'TXT-S12-E01-WHY-PAY-REFUSED',
  seller_refused: 'TXT-S12-E01-WHY-SELLER-REFUSED',
  buyer_refused: 'TXT-S12-E01-WHY-BUYER-REFUSED',
  seller_guilty: 'TXT-S12-E01-WHY-SELLER-GUILTY',
  buyer_guilty: 'TXT-S12-E01-WHY-BUYER-GUILTY',
  no_fault: 'TXT-S12-E01-WHY-NO-FAULT',
  new_term: 'TXT-S12-E01-WHY-NEW-TERM',
  fraud: 'TXT-S12-E01-WHY-FRAUD'
});

export function cancelReason(cause, fraudCaseTextId) {
  if (!Object.prototype.hasOwnProperty.call(CANCEL_REASON_TEXT, cause)) throw new Error('cancel-reason-missing: ' + cause);
  return cause === 'fraud' ? t(CANCEL_REASON_TEXT.fraud, [t(fraudCaseTextId)]) : t(CANCEL_REASON_TEXT[cause]);
}

// Части строки списка, которые ставятся не всегда (TXT-S01-E04, TXT-B10-E02-ROW): подстановка с номером index по порядку
// placeholders(template) вместе с разделителем « · » перед ней. omitPart — убрать только эту часть; cutFrom — убрать
// её и всё после неё (хвост « · {название срока} — до {срок}. {Остаток}.», если по сделке не идёт ни одного срока,
// texts.yaml, placeholders). Остальной текст — дословно. Перед подстановкой нет « · » — ошибка, а не догадка.
function partStart(template, index) {
  const name = placeholders(template)[index];
  if (name === undefined) throw new Error('text-part-missing: ' + index);
  const at = template.indexOf('{' + name + '}');
  const sep = ' · ';
  if (template.slice(at - sep.length, at) !== sep) throw new Error('text-part-no-separator: ' + name);
  return { from: at - sep.length, to: at + name.length + 2 };
}

export function omitPart(template, index) {
  const p = partStart(template, index);
  return template.slice(0, p.from) + template.slice(p.to);
}

export function cutFrom(template, index) {
  return template.slice(0, partStart(template, index).from);
}

// Переносы срока (design-system.md, 3.3; TXT-DL-01, TXT-DL-01-Y): переносить можно после запятой.
export function breakAfterComma(text) {
  const parts = String(text).split(', ');
  return parts.map(function (p, i) { return i < parts.length - 1 ? p + ',' : p; });
}

// Части даты для переноса (design-system.md, 3.3 и CMP-12; решение оркестратора О-41): группы — куски между
// переносами после запятой; внутри группы с годом — «{день} {месяц}» и «{год},»: между ними строка переносится,
// только если группа целиком не помещается в строку. Внутри каждой части разрыва нет. Год — четыре цифры перед
// запятой (TXT-DL-01-Y, TXT-DL-05-Y); день — одна или две цифры, его с годом не спутать.
export function dateChunks(text) {
  return breakAfterComma(text).map(function (group) {
    const m = /^(.* )(\d{4},)$/.exec(group);
    return m ? [m[1].replace(/ $/, ''), m[2]] : [group];
  });
}

// Остаток (TXT-DL-02, TXT-DL-02-M): число и слово после него не разрываются — неразрывный пробел.
export function glueNumbers(text) {
  return String(text).replace(/(\d) /g, '$1 ');
}

// Первая буква заглавная — для подстановки, которая стоит в начале предложения ({Остаток}).
export function capitalize(text) {
  const s = String(text);
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
