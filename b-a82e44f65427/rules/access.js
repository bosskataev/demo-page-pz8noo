// Вход, файлы, отметки о срыве, учебные адреса (prototype.md, разделы 4.2, 4.4, 9.19).

// Номер телефона — 11 цифр с 7 в начале; 8 в начале считается 7. Иначе — null.
export function normalizePhone(input) {
  let d = String(input || '').replace(/\D/g, '');
  if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1);
  return d.length === 11 && d[0] === '7' ? d : null;
}

// FR-REG-050, FR-REG-051: номер из списка тестовых или null (отказ во входе).
export function findTestNumber(input, list) {
  const d = normalizePhone(input);
  if (!d) return null;
  return list.filter(function (n) { return normalizePhone(n.phone) === d; })[0] || null;
}

export function newCodeRecord() {
  return { fails: 0, lockedUntil: null };
}

// NFR-SEC-001: 5 неверных кодов подряд для номера — коды не принимаются 15 минут от пятого.
// Счёт — у каждого номера свой (AT-SEC-004); успешный вход обнуляет счёт (AT-SEC-003).
export function codeAttempt(rec, a, p) {
  let r = { fails: rec.fails, lockedUntil: rec.lockedUntil };
  if (r.lockedUntil !== null) {
    if (a.at < r.lockedUntil) return { ok: false, reason: 'locked', rec: r };
    r = newCodeRecord();
  }
  if (String(a.code) === String(a.expected)) return { ok: true, rec: newCodeRecord() };
  r.fails += 1;
  if (r.fails >= p.codeFailLimit) {
    return { ok: false, reason: 'locked_now', rec: { fails: 0, lockedUntil: a.at + p.codeLockMs } };
  }
  return { ok: false, reason: 'wrong', rec: r };
}

// Вход по тестовому номеру (FR-REG-002, FR-REG-003, FR-REG-009, FR-REG-050, FR-REG-051, NFR-SEC-001).
// input: { phone, code, consent }; env: { numbers, codes: { цифры номера: запись счёта }, at, p }.
// Ответ: { ok, number?, key?, rec?, errors: { consent, number, code, lockedUntil } }.
// - без отметки согласия вход не принимается, код не проверяется и попыткой не считается (FR-REG-009);
// - номер не из списка — отказ (FR-REG-051); обе причины показываются вместе;
// - коды закрыты — lockedUntil; пустой код — «код неверный», попыткой не считается;
// - неверный код считается в счёт своего номера (codeAttempt), пятый закрывает коды на 15 минут.
export function loginAttempt(input, env) {
  const errors = { consent: false, number: false, code: false, lockedUntil: null };
  const num = findTestNumber(input.phone, env.numbers);
  if (!input.consent) errors.consent = true;
  if (!num) errors.number = true;
  if (errors.consent || errors.number) return { ok: false, errors: errors };
  const key = normalizePhone(num.phone);
  const rec = (env.codes && env.codes[key]) || newCodeRecord();
  if (rec.lockedUntil !== null && env.at < rec.lockedUntil) {
    errors.lockedUntil = rec.lockedUntil;
    return { ok: false, errors: errors, key: key, rec: rec };
  }
  const code = String(input.code === undefined || input.code === null ? '' : input.code).replace(/\s/g, '');
  if (!code) {
    errors.code = true;
    return { ok: false, errors: errors, key: key, rec: rec };
  }
  const r = codeAttempt(rec, { code: code, expected: num.code, at: env.at }, env.p);
  if (r.ok) return { ok: true, errors: errors, number: num, key: key, rec: r.rec };
  if (r.reason === 'wrong') errors.code = true;
  else errors.lockedUntil = r.rec.lockedUntil;
  return { ok: false, errors: errors, key: key, rec: r.rec };
}

// NFR-PERF-005: видео до 200 МБ, фото до 25 МБ; 1 МБ = 1 048 576 байт.
export function fileAccepted(kind, bytes, p) {
  return bytes <= p.fileLimitBytes[kind];
}

// FR-BLK-006: отметки о срыве считаются вместе в обеих ролях и без срока давности; снятые сотрудником
// как ошибочные не считаются.
export function countStrikes(list) {
  return list.filter(function (s) { return s.counted; }).length;
}

// FR-BLK-007, FR-BLK-027: новая отметка при пороге — блокировка, если она включена, иначе задача сотруднику.
export function strikeOutcome(countedBefore, p) {
  const reaches = countedBefore + 1 >= p.strikeThreshold;
  return { blocked: reaches && p.autoBlock === true, staffTask: reaches && p.autoBlock !== true };
}

// FR-DEAL-011: сколько учитываемых отметок останется до порога после подтверждённого отказа.
export function strikesBeforeThreshold(counted, p) {
  const after = counted + 1;
  return { remainingAfter: Math.max(p.strikeThreshold - after, 0), reachesThreshold: after >= p.strikeThreshold };
}

// Раздел 4.4 (выбор автора, упрощение прототипа): сравнение со списком учебных адресов без учёта
// регистра, лишних пробелов, знаков препинания, «е» и «ё» и сокращений «ул.», «д.», «кв.».
const DROP_WORDS = ['ул', 'улица', 'д', 'дом', 'кв', 'квартира'];

export function normalizeAddress(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е')
    .replace(/[.,;:!?"'«»()\-–—]/g, ' ')
    .split(/\s+/).filter(function (w) { return w && DROP_WORDS.indexOf(w) < 0; }).join(' ');
}

// FR-LOT-003, FR-LOT-060, FR-LOT-070, FR-LOT-081. Ошибка проверки — только когда её включил ведущий.
export function matchAddress(input, addresses, opts) {
  if (opts && opts.forceCheckError) return { result: 'check_failed' };
  const key = normalizeAddress(input);
  if (!key) return { result: 'not_found' };
  const hit = addresses.filter(function (a) { return a.text && normalizeAddress(a.text) === key; })[0];
  if (!hit) return { result: 'not_found' };
  return { result: hit.result, district: hit.district || null, addressId: hit.id };
}
