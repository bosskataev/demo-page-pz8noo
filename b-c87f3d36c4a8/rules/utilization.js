// Учебный заказ утилизации непроданного лота (screens.yaml, SCR-S10-E22, SCR-S11; UF-S06; prototype.md, 4.3 и 9.16).
// Чистые функции без экрана. Деньги — копейки; время — моменты по часам площадки; дни — по московскому календарю.
//
// - utilizationOffer — предлагается ли «Заказать вывоз на утилизацию»: лот «Не продан», категория принимается на утилизацию,
//   у класса габарита её категории есть цена (FR-UTL-003, FR-UTL-004, FR-UTL-006). У раздела и подраздела каталога (FR-CAT-007)
//   признак выводится из категорий внутри (FR-UTL-056), класс — у самого узла или у раздела выше (заметка FR-CAT-007);
// - utilizationAsk, utilizationMissing — что экран заказа спрашивает про этаж и лифт и чего ещё не хватает для этажного сбора при
//   «Из квартиры» (FR-UTL-054; D-244, пункт 2): спрашивается только то, чего нет в лоте;
// - utilizationPrice — цена утилизации, этажный сбор и итог по адресу, этажу и лифту лота и ответам на экране заказа (FR-UTL-006…
//   FR-UTL-008, FR-UTL-011, FR-UTL-055). Пока «откуда» не выбрано или для сбора не хватает ответа, сбор и итог — null;
// - utilizationDays — удобные дни: 7 календарных дней, начиная со следующего (FR-UTL-012); интервалы времени — параметр
//   utilizationIntervals (prototype.md, 4.3; интервалы в формулировке FR-UTL-012, D-244, пункт 4);
// - orderUtilization — «Оформить заказ»: пока оплата заказов на утилизацию выключена, заказ учебный — мир не меняется, заказа и
//   оплаты нет, лот остаётся «Не продан» (FR-ADM-046, D-217); ответы про этаж и лифт идут в заказ и лот не меняют (FR-UTL-054).

import { lotUtilizable, nodeSizeClass } from './catalog.js';
import { utilizationBasePrice, floorFee } from './money.js';
import { newLotRefusal, findLot, parseFloorInput } from './lots.js';
import { mskDayStart, DAY_MS } from './msk.js';

// FR-UTL-003, FR-UTL-004, FR-UTL-056: { sizeClass, priceK } или null — действия нет.
export function utilizationOffer(lot, env) {
  if (!lot || lot.state !== 'unsold') return null;
  if (lotUtilizable(env.catalog, env.flags, lot.categoryId) !== true) return null;
  const sizeClass = nodeSizeClass(env.catalog, lot.categoryId);
  if (!sizeClass) return null;
  const priceK = utilizationBasePrice(sizeClass, env.p);
  if (priceK === null) return null;
  return { sizeClass: sizeClass, priceK: priceK };
}

// FR-UTL-002 (заметка), AT-UTL-023: в условиях услуги — что светильники и фонари принимаются без ламп и батареек (TXT-S11-E01-LAMP).
// Только у этих двух категорий; у раздела «Освещение» строки нет (texts.yaml, заметка TXT-S11-E01-LAMP).
export const LAMP_CATEGORIES = Object.freeze(['luminaires', 'flashlights']);

export function needsLampLine(categoryId) {
  return LAMP_CATEGORIES.indexOf(categoryId) >= 0;
}

function known(v) {
  return v !== null && v !== undefined;
}

// Этаж и лифт для сбора: из лота, а чего в лоте нет — из ответа на экране (FR-UTL-011, FR-UTL-054). answers: { floor?, liftFits?,
// floorInput? } — floorInput — текст поля этажа (rules/lots.js, parseFloorInput: пусто — не указан, иное, чем целое от 1, — ошибка).
function effective(lot, answers) {
  const a = answers || {};
  const addr = lot.address || {};
  let floor = known(addr.floor) ? addr.floor : null;
  let floorBad = false;
  if (floor === null) {
    if (Object.prototype.hasOwnProperty.call(a, 'floorInput')) {
      const parsed = parseFloorInput(a.floorInput);
      if (parsed.ok) floor = parsed.floor; else floorBad = true;
    } else if (known(a.floor)) floor = a.floor;
  }
  const lift = known(addr.liftFits) ? addr.liftFits : (known(a.liftFits) ? a.liftFits : null);
  return { floor: floor, liftFits: lift, floorBad: floorBad };
}

// FR-UTL-054: сбор можно посчитать, когда подходящий лифт есть, этаж первый, или этаж выше первого и лифта нет.
function feeKnown(floor, lift) {
  return lift === true || (floor !== null && floor <= 1) || (floor !== null && lift === false);
}

// Что экран заказа спрашивает (SCR-S11-E06): только при «Из квартиры» и только то, чего нет в лоте, когда без этого сбор не посчитать.
export function utilizationAsk(lot, from) {
  const addr = lot.address || {};
  const floor = known(addr.floor) ? addr.floor : null;
  const lift = known(addr.liftFits) ? addr.liftFits : null;
  if (from !== 'apartment' || feeKnown(floor, lift)) return { floor: false, lift: false };
  return { floor: floor === null, lift: lift === null };
}

// Чего не хватает для сбора при «Из квартиры» по последнему ответу (FR-UTL-054): null — хватает; 'floorlift' — ни этажа, ни ответа про
// лифт (TXT-S11-ERR-FLOORLIFT); 'floor' — подходящего лифта нет, а этажа нет (-FLOOR-EMPTY); 'lift' — этаж выше первого, а ответа про
// лифт нет (-LIFT-EMPTY). Этаж не одним целым числом — 'floor_format' (TXT-S03-ERR-FLOOR).
export function utilizationMissing(lot, from, answers) {
  if (from !== 'apartment') return null;
  const e = effective(lot, answers);
  if (e.floorBad && e.liftFits !== true) return 'floor_format';
  if (feeKnown(e.floor, e.liftFits)) return null;
  if (e.floor === null && e.liftFits === null) return 'floorlift';
  if (e.floor === null) return 'floor';
  return 'lift';
}

// FR-UTL-007, FR-UTL-008: сбор при вывозе из квартиры — (этаж − 1) × сбор за этаж класса без подходящего лифта; 0 ₽ — с подходящим
// лифтом и на первом этаже. Не хватает этажа или лифта — null.
function apartmentFee(floor, liftFits, sizeClass, p) {
  if (liftFits === true) return 0;
  if (floor !== null && floor <= 1) return 0;
  if (floor !== null && liftFits === false) return floorFee({ floor: floor, liftFits: false, atEntrance: false }, sizeClass, p);
  return null;
}

// from: 'apartment' — из квартиры, 'entrance' — от подъезда, null — ещё не выбрано (DP-02: ничего не выбрано заранее): тогда ни сбора,
// ни итога (SCR-S11 states.empty). floorLine — ставится ли строка сбора «этаж N, лифта для этой техники нет» (TXT-S11-E02-2: только при
// вывозе из квартиры без подходящего лифта выше первого этажа); иначе при посчитанном сборе — «Этажный сбор — 0 ₽» (-E02-2-ZERO).
// answers — ответы на экране заказа (FR-UTL-055). Действия нет — null.
export function utilizationPrice(lot, from, env, answers) {
  const offer = utilizationOffer(lot, env);
  if (!offer) return null;
  const e = effective(lot, answers);
  let fee = null;
  if (from === 'entrance') fee = 0;
  else if (from === 'apartment' && !(e.floorBad && e.liftFits !== true)) fee = apartmentFee(e.floor, e.liftFits, offer.sizeClass, env.p);
  return {
    sizeClass: offer.sizeClass, priceK: offer.priceK, floorFeeK: fee, totalK: fee === null ? null : offer.priceK + fee,
    floor: e.floor, liftFits: e.liftFits, floorLine: from === 'apartment' && fee !== null && fee > 0
  };
}

// FR-UTL-012, AT-UTL-027: начала московских суток семи дней со следующего дня после момента at.
export function utilizationDays(at) {
  const today = mskDayStart(at);
  const out = [];
  for (let i = 1; i <= 7; i += 1) out.push(today + i * DAY_MS);
  return out;
}

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || null;
}

// «Оформить заказ» (SCR-S11-E23). a: { lotId, sellerId, from, days: [начала суток], times: [интервалы], answers?, at };
// env: { p, catalog, flags }. Проверки по порядку: заблокирован, отозвал согласие (FR-REG-044, FR-REG-012; при обоих — блокировка);
// лот есть, свой, «Не продан», заказ предлагается (FR-UTL-003, FR-UTL-004; AT-UTL-010); затем ошибки по полям (SCR-S11 states.error),
// в порядке полей на экране: 'from' — не выбрано, откуда забрать; 'floorlift' | 'floor' | 'lift' | 'floor_format' — при «Из квартиры»
// не хватает ответа для сбора (FR-UTL-054); 'days' — нет дня из семи (FR-UTL-012); 'times' — нет интервала из параметров (О-70).
// Ответ: { ok, reason?, errors?, training, quote, world } — мир тот же: заказ не создаётся (FR-ADM-046).
export function orderUtilization(world, a, env) {
  const refusal = newLotRefusal(userOf(world, a.sellerId));
  if (refusal) return { ok: false, reason: refusal, world: world };
  const lot = findLot(world, a.lotId);
  if (!lot) return { ok: false, reason: 'no_lot', world: world };
  if (lot.sellerId !== a.sellerId) return { ok: false, reason: 'not_own', world: world };
  if (lot.state !== 'unsold') return { ok: false, reason: 'not_unsold', world: world };
  if (!utilizationOffer(lot, env)) return { ok: false, reason: 'not_offered', world: world };
  const errors = [];
  if (a.from !== 'apartment' && a.from !== 'entrance') errors.push('from');
  const missing = utilizationMissing(lot, a.from, a.answers);
  if (missing) errors.push(missing);
  const allowed = utilizationDays(a.at);
  const days = a.days || [];
  if (!days.length || days.some(function (d) { return allowed.indexOf(d) < 0; })) errors.push('days');
  const intervals = env.p.utilizationIntervals || [];
  const times = a.times || [];
  if (!times.length || times.some(function (x) { return intervals.indexOf(x) < 0; })) errors.push('times');
  if (errors.length) return { ok: false, reason: 'invalid', errors: errors, world: world };
  return { ok: true, training: !env.p.utilizationPayment, quote: utilizationPrice(lot, a.from, env, a.answers), world: world };
}
