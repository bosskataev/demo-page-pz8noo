// Лоты продавца до торгов и в кабинете (prototype.md, раздел 9; screens.yaml, SCR-S01…SCR-S04). Чистые функции.
//
// Черновик — лот учебного мира в состоянии «Черновик» (state: 'draft'; глоссарий; AT-CAB-001, AT-LOT-163): он стоит в
// кабинете продавца среди его лотов, а удаляет его по сроку хранения тот же планировщик, что заканчивает торги
// (scheduler.js; FR-LOT-045, FR-ADM-018). Форма черновика — README, «Как написать экран», раздел «Черновик лота».
//
// - createDraft — черновик создаётся, только если выбрана категория и адрес принят (FR-LOT-069, FR-LOT-068);
// - deleteDraft — продавец удаляет свой черновик вместе с файлами (FR-LOT-044); лот на торгах и после них удалить нельзя;
// - touchDraft — изменение черновика начинает срок хранения заново (FR-LOT-045, AT-LOT-093); просмотр — нет (AT-LOT-094);
// - lotStateSince — с какого момента лот в своём состоянии (FR-CAB-001, AT-CAB-001, AT-CAB-003);
// - sellerLots, sellerDeals — списки кабинета продавца и их порядок (FR-CAB-001…FR-CAB-003);
// - newLotRefusal — отказ в новом лоте заблокированному и отозвавшему согласие (FR-REG-012, FR-REG-044, FR-REG-071, FR-REG-072);
//   тот же отказ — у «Выставить снова» и учебного заказа утилизации (FR-BLK-018; rules/utilization.js);
// - unsoldCloseAt, relistLot, closeUnsold — непроданный лот: когда закроется сам (FR-LOT-043), «Выставить снова» (FR-LOT-039,
//   FR-LOT-040, FR-LOT-061, FR-LOT-084), «Закрыть» (FR-LOT-042).

import { selectable } from './catalog.js';
import { nearestDealDeadline } from './deadlines.js';
import { parseRubles, validateSellerPrices, startAuction } from './auction.js';
import { protocolComplete, withoutHidden } from './capture.js';

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || null;
}

export function findLot(world, id) {
  return (world.lots || []).filter(function (l) { return l.id === id; })[0] || null;
}

// FR-REG-044, FR-REG-071, FR-REG-072, FR-REG-012: заблокированному — «учётная запись заблокирована»; отозвавшему
// согласие и не заблокированному — «согласие отозвано»; при обоих — блокировка (AT-REG-141).
export function newLotRefusal(user) {
  if (!user) return null;
  if (user.blocked) return 'blocked';
  if (user.consentRevoked) return 'revoked';
  return null;
}

// Номер нового лота на экране — следующий после самого большого номера в учебном мире (Л1…Л5 — 1001…1005). Тот же номер получает
// учебный «лот участника» точек сценария (prototype.md, 4.5; lead.js).
export function nextLotNumber(world) {
  return nextNumber(world);
}

function nextNumber(world) {
  let max = 1000;
  (world.lots || []).forEach(function (l) { const n = Number(l.number); if (isFinite(n) && n > max) max = n; });
  return String(max + 1);
}

// FR-LOT-069: черновик — при переходе к первому шагу протокола, когда категория выбрана, а адрес принят.
// a: { sellerId, categoryId, address: { text, result, district, addressId } | null, floor, liftFits, sellerDelivers, at,
//      protocol: { id, version } }; env: { p, catalog, flags }.
// Ответ: { ok, reason?, world, lot? }. Причины отказа: blocked, revoked, no_category, address_not_accepted.
export function createDraft(world, a, env) {
  const refusal = newLotRefusal(userOf(world, a.sellerId));
  if (refusal) return { ok: false, reason: refusal, world: world };
  if (!a.categoryId || !selectable(env.catalog, env.flags, a.categoryId)) return { ok: false, reason: 'no_category', world: world };
  if (!a.address || a.address.result !== 'accepted') return { ok: false, reason: 'address_not_accepted', world: world };
  const seq = Object.assign({}, world.seq || {});
  seq.lot = (seq.lot || 0) + 1;
  const lot = {
    id: 'U' + seq.lot,
    number: nextNumber(world),
    state: 'draft',
    sellerId: a.sellerId,
    categoryId: a.categoryId,
    district: a.address.district || null,
    address: { text: a.address.text, floor: a.floor === undefined ? null : a.floor, liftFits: a.liftFits === undefined ? null : a.liftFits, atEntrance: false },
    sellerDelivers: a.sellerDelivers === undefined ? null : a.sellerDelivers,
    createdAt: a.at,
    changedAt: a.at,
    report: { protocolId: a.protocol.id, protocolVersion: a.protocol.version, answers: {} },
    minPriceK: null,
    buyNowK: null,
    questions: [],
    bids: [],
    utilMarks: [],
    hidden: false
  };
  return { ok: true, world: Object.assign({}, world, { seq: seq, lots: (world.lots || []).concat([lot]) }), lot: lot };
}

// FR-LOT-045: изменение черновика (ответ на шаг, снимок, пропуск) — срок хранения считается заново от этого момента.
export function touchDraft(lot, at) {
  return Object.assign({}, lot, { changedAt: at });
}

// FR-LOT-045: момент удаления черновика — последнее изменение плюс срок хранения (по глоссарию в этот момент срок
// уже наступил: AT-LOT-092).
export function draftDeleteAt(lot, p) {
  return lot.changedAt + p.draftKeepMs;
}

export function isDraftDue(lot, now, p) {
  return lot.state === 'draft' && now >= draftDeleteAt(lot, p);
}

// Номера снимков и видео черновика в памяти вкладки: report.answers[шаг].media[].mediaId.
export function draftMediaIds(lot) {
  const out = [];
  const answers = (lot.report && lot.report.answers) || {};
  Object.keys(answers).forEach(function (k) {
    const a = answers[k];
    ((a && a.media) || []).forEach(function (m) { if (m && m.mediaId) out.push(m.mediaId); });
  });
  return out;
}

function withoutLot(world, id) {
  return Object.assign({}, world, { lots: world.lots.filter(function (l) { return l.id !== id; }) });
}

// FR-LOT-044: продавец удаляет свой черновик; вместе с ним — его файлы (mediaIds — их стирает вызывающий).
// Причины отказа: no_lot, not_own, not_draft (AT-LOT-091: лот на торгах и после них удалить нельзя).
export function deleteDraft(world, lotId, sellerId) {
  const lot = findLot(world, lotId);
  if (!lot) return { ok: false, reason: 'no_lot', world: world, mediaIds: [] };
  if (lot.sellerId !== sellerId) return { ok: false, reason: 'not_own', world: world, mediaIds: [] };
  if (lot.state !== 'draft') return { ok: false, reason: 'not_draft', world: world, mediaIds: [] };
  return { ok: true, world: withoutLot(world, lotId), mediaIds: draftMediaIds(lot) };
}

// Удаление по сроку хранения (FR-LOT-045) — для планировщика: тот же итог, без проверки продавца.
export function expireDraft(world, lotId) {
  const lot = findLot(world, lotId);
  return { world: lot ? withoutLot(world, lotId) : world, mediaIds: lot ? draftMediaIds(lot) : [] };
}

// FR-CAB-001: с какого момента лот в нынешнем состоянии. stateAt — у состояний, которые ставят следующие части
// (они записывают момент сами); остальные — по полям правил торгов. Момента нет — ошибка, а не выдуманная дата.
export function lotStateSince(lot) {
  if (lot.stateAt !== undefined && lot.stateAt !== null) return lot.stateAt;
  const s = lot.state;
  let at = null;
  if (s === 'draft') at = lot.createdAt;
  else if (s === 'on_auction') at = lot.startedAt;
  else if (s === 'awaiting_seller' || s === 'in_deal' || s === 'unsold') at = lot.outcome ? lot.outcome.at : null;
  else if (s === 'closed') at = lot.closedAt;
  else if (s === 'withdrawn_seller') at = lot.withdrawnAt;
  if (at === undefined || at === null) throw new Error('lot-state-since-unknown: ' + lot.id + ' ' + s);
  return at;
}

// FR-CAB-001, FR-CAB-002: лоты продавца. «Ожидает решения продавца» — первыми, от ближайшего конца срока решения
// (AT-CAB-043); остальные — от последней смены состояния к более ранней (выбор автора: AT-CAB-004 называет только
// первые места).
export function sellerLots(world, sellerId) {
  const mine = (world.lots || []).filter(function (l) { return l.sellerId === sellerId; });
  const waiting = mine.filter(function (l) { return l.state === 'awaiting_seller'; })
    .sort(function (a, b) { return a.decisionUntil - b.decisionUntil; });
  const rest = mine.filter(function (l) { return l.state !== 'awaiting_seller'; })
    .map(function (l, i) { return { l: l, i: i, at: lotStateSince(l) }; })
    .sort(function (a, b) { return b.at - a.at || a.i - b.i; })
    .map(function (x) { return x.l; });
  return waiting.concat(rest);
}

// ---------------------------------------------------------------- публикация (SCR-S07; FR-LOT-006…FR-LOT-017)

// FR-LOT-006, FR-LOT-008: цена продавца — целыми рублями или пустое поле (не задана). Пробелы между разрядами и «₽»
// допускаются. Копейки разбираются, чтобы правило отклонило их (FR-AUC-006 — тем же разбором), а не округлило.
// Ответ: { ok: true, k: копейки | null } или { ok: false } — не число.
export function parsePriceInput(input) {
  const s = String(input === undefined || input === null ? '' : input).trim();
  if (s === '') return { ok: true, k: null };
  const r = parseRubles(s);
  return r.ok ? { ok: true, k: r.kop } : { ok: false };
}

// SCR-S03-E03 (FR-LOT-002; texts.yaml, TXT-S03-ERR-FLOOR; замечание SA-12): этаж — пустое поле (не указан) или целое число от 1.
// Иное («4-й», «4 этаж», «0») не принимается: число из текста не вынимается и этаж молча не отбрасывается.
// Ответ: { ok: true, floor: число | null } или { ok: false }.
export function parseFloorInput(input) {
  const s = String(input === undefined || input === null ? '' : input).trim();
  if (s === '') return { ok: true, floor: null };
  if (!/^\d+$/.test(s)) return { ok: false };
  const n = parseInt(s, 10);
  return n >= 1 ? { ok: true, floor: n } : { ok: false };
}

// FR-LOT-006…FR-LOT-011, FR-LOT-061: цены продавца из полей — по параметрам в момент нажатия; ошибки по полям сразу. Так же
// при публикации и при «Выставить снова» (FR-LOT-040: «по тем же правилам, что при создании лота»).
// Ответ: { errors: [{ field: 'min' | 'buyNow', reason, showK? }], minK, buyNowK } — копейки или null (поле пустое).
export function sellerPriceInput(minInput, buyNowInput, p) {
  let errors = [];
  const min = parsePriceInput(minInput);
  const buy = parsePriceInput(buyNowInput);
  if (!min.ok) errors.push({ field: 'min', reason: 'not_a_number' });
  if (!buy.ok) errors.push({ field: 'buyNow', reason: 'not_a_number' });
  if (min.ok && buy.ok) errors = validateSellerPrices({ minPriceK: min.k, buyNowK: buy.k }, p).errors.slice();
  else if (min.ok) errors = errors.concat(validateSellerPrices({ minPriceK: min.k, buyNowK: null }, p).errors);
  else if (buy.ok) errors = errors.concat(validateSellerPrices({ minPriceK: null, buyNowK: buy.k }, p).errors);
  return { errors: errors, minK: min.ok ? min.k : null, buyNowK: buy.ok ? buy.k : null };
}

// FR-LOT-014, FR-REG-042: отметка принятия правил площадки — при первом лоте или новой версии правил, если ту же версию
// пользователь не принимал раньше (в том числе при допуске покупателем). Версия — параметр rulesVersion (prototype.md, 4.3:
// «Версия 1 от 28 ноября 2026»); принятие записывает её номер (rulesVersion у пользователя).
export function needsRules(user, p) {
  if (!(user && user.rulesAccepted)) return true;
  return !!(p && p.rulesVersion) && user.rulesVersion !== p.rulesVersion.number;
}

// FR-REG-042, FR-ADM-043 (SCR-B04-E20 «Принимаю правила площадки»): принятие правил при допуске к торгам — отдельной отметкой, с версией
// и временем. Ту же версию уже принял (при допуске или при первом лоте, FR-LOT-014) — второй записи нет: { ok, already: true }.
// Заблокированному и отозвавшему согласие не записывается: шагов допуска у них нет (FR-REG-059, FR-CAB-019) — blocked, revoked.
// a: { userId, at }. Ответ: { ok, reason?, already?, world, userIds }.
export function acceptRules(world, a, p) {
  const user = userOf(world, a.userId);
  if (!user) return { ok: false, reason: 'no_user', world: world, userIds: [] };
  const refusal = newLotRefusal(user);
  if (refusal) return { ok: false, reason: refusal, world: world, userIds: [] };
  if (!needsRules(user, p)) return { ok: true, already: true, world: world, userIds: [] };
  const users = world.users.map(function (u) {
    return u.id === a.userId ? Object.assign({}, u, { rulesAccepted: true, rulesAcceptedAt: a.at, rulesVersion: p.rulesVersion ? p.rulesVersion.number : null }) : u;
  });
  return { ok: true, world: Object.assign({}, world, { users: users }), userIds: [a.userId] };
}

// FR-LOT-015: «Опубликовать» — тот же лот переходит на торги (номер не меняется), окончание — через длительность торгов
// (FR-AUC-001), стартовая цена — по параметрам (FR-AUC-004), без ставок. Проверки — по порядку:
//   - заблокирован, отозвал согласие (FR-REG-044, FR-REG-012, FR-REG-071, FR-REG-072; при обоих — блокировка);
//   - лот есть, свой, в состоянии «Черновик» (повторное «Опубликовать» вторых торгов не создаёт, AT-LOT-022);
//   - протокол завершён (FR-PRT-007, AT-LOT-023); категория не исключена (FR-LOT-017);
//   - цены и отметки — все ошибки сразу, по полям: цены по параметрам в момент нажатия (FR-LOT-009…FR-LOT-011, FR-LOT-061),
//     правила — при первом лоте (FR-LOT-014), отметка о праве распоряжаться техникой — всегда при новом лоте (FR-LOT-075,
//     FR-LOT-076; вид к пилоту).
// a: { lotId, sellerId, minInput, buyNowInput, rulesChecked, rightChecked, at }; env: { p, protocol, catalog, flags }.
// Ответ: { ok, reason?, errors?, world, lot?, mediaIds } — reason: blocked, revoked, no_lot, not_own, not_draft,
// protocol_incomplete, category_unavailable, invalid (тогда errors: [{ field: 'min' | 'buyNow' | 'rules' | 'right', reason, showK? }]).
// При успехе: принятие правил записано со временем, если его не было (FR-LOT-014; второй записи нет, AT-LOT-126); отметка о
// праве — со временем у лота (FR-LOT-075); ответы и файлы скрытых условных шагов убраны (FR-PRT-006, FR-PRT-030) —
// mediaIds стирает вызывающий. Продавец ничего не платит (FR-LOT-013, FR-BLK-023).
export function publishDraft(world, a, env) {
  const seller = userOf(world, a.sellerId);
  const refusal = newLotRefusal(seller);
  if (refusal) return { ok: false, reason: refusal, world: world, mediaIds: [] };
  const lot = findLot(world, a.lotId);
  if (!lot) return { ok: false, reason: 'no_lot', world: world, mediaIds: [] };
  if (lot.sellerId !== a.sellerId) return { ok: false, reason: 'not_own', world: world, mediaIds: [] };
  if (lot.state !== 'draft') return { ok: false, reason: 'not_draft', world: world, mediaIds: [] };
  const answers = (lot.report && lot.report.answers) || {};
  if (!protocolComplete(env.protocol, answers)) return { ok: false, reason: 'protocol_incomplete', world: world, mediaIds: [] };
  if (!selectable(env.catalog, env.flags, lot.categoryId)) return { ok: false, reason: 'category_unavailable', world: world, mediaIds: [] };

  const prices = sellerPriceInput(a.minInput, a.buyNowInput, env.p);
  let errors = prices.errors;
  const min = { k: prices.minK };
  const buy = { k: prices.buyNowK };
  const rulesNeeded = needsRules(seller, env.p);
  if (rulesNeeded && !a.rulesChecked) errors.push({ field: 'rules', reason: 'rules_required' });
  if (!a.rightChecked) errors.push({ field: 'right', reason: 'right_required' });
  if (errors.length) return { ok: false, reason: 'invalid', errors: errors, world: world, mediaIds: [] };

  const clean = withoutHidden(env.protocol, answers);
  const base = Object.assign({}, lot, {
    report: Object.assign({}, lot.report, { answers: clean.answers }),
    minPriceK: min.k, buyNowK: buy.k, publishedAt: a.at, rightConfirmedAt: a.at, stateAt: null
  });
  const next = startAuction(base, a.at, env.p);
  const users = rulesNeeded
    ? world.users.map(function (u) {
      return u.id === a.sellerId ? Object.assign({}, u, { rulesAccepted: true, rulesAcceptedAt: a.at, rulesVersion: env.p.rulesVersion ? env.p.rulesVersion.number : null }) : u;
    })
    : world.users;
  const out = Object.assign({}, world, { users: users, lots: world.lots.map(function (l) { return l.id === lot.id ? next : l; }) });
  return { ok: true, world: out, lot: next, mediaIds: clean.mediaIds };
}

// ---------------------------------------------------------------- непроданный лот (SCR-S10, SCR-S07-E21; UF-S06)

// FR-LOT-043: непроданный лот закрывается сам через срок для непроданного лота (14 дней) от перехода в «Не продан» (D-120):
// после торгов без ставок, отказа продавца, его молчания, аннулирования ставок, отмены без вины сторон (FR-DEAL-015) — момент
// перехода записан в outcome.at. В момент срока лот уже «Закрыт» (глоссарий, AT-LOT-085). Лот не «Не продан» — null.
export function unsoldCloseAt(lot, p) {
  if (!lot || lot.state !== 'unsold' || !lot.outcome || lot.outcome.at === undefined || lot.outcome.at === null) return null;
  return lot.outcome.at + p.unsoldKeepMs;
}

function patchUser(world, id, patch) {
  return world.users.map(function (u) { return u.id === id ? Object.assign({}, u, patch) : u; });
}

// FR-LOT-039, FR-LOT-040: «Выставить снова» — новые торги того же лота по тому же отчёту (AT-LOT-073, AT-LOT-075), номер тот же,
// окончание через длительность торгов, ставок и отметок «только на утилизацию» прошлых торгов нет (AT-LOT-072, AT-LOT-074,
// AT-LOT-058); снимок параметров — на начало новых торгов (FR-ADM-023). Проверки — по порядку:
//   - заблокирован, отозвал согласие (FR-BLK-018, FR-REG-044, FR-REG-012, FR-REG-071, FR-REG-072; при обоих — блокировка);
//   - лот есть, свой, в состоянии «Не продан» (AT-LOT-077; повторный запрос вторых торгов не создаёт — AT-LOT-078);
//   - цены — по правилам создания лота и параметрам в момент нажатия (FR-LOT-040, FR-LOT-061; AT-LOT-076, AT-LOT-136, AT-LOT-137):
//     несовместимая цена не снимается, а останавливает начало торгов; правила — при новой версии (FR-LOT-014).
// Отметка о праве распоряжаться техникой не спрашивается и не проверяется; прежняя запись остаётся (FR-LOT-084; AT-LOT-179,
// AT-LOT-190). Признаки прошлых торгов — «продлены», «после проверки жалобы», «после срыва», перенос решения — снимаются;
// вопросы остаются (FR-QNA-002: «из прошлых торгов»).
// a: { lotId, sellerId, minInput, buyNowInput, rulesChecked, at }; env: { p }.
// Ответ: { ok, reason?, errors?, world, lot? } — reason: blocked, revoked, no_lot, not_own, not_unsold, invalid
// (errors: [{ field: 'min' | 'buyNow' | 'rules', reason, showK? }]).
export function relistLot(world, a, env) {
  const seller = userOf(world, a.sellerId);
  const refusal = newLotRefusal(seller);
  if (refusal) return { ok: false, reason: refusal, world: world };
  const lot = findLot(world, a.lotId);
  if (!lot) return { ok: false, reason: 'no_lot', world: world };
  if (lot.sellerId !== a.sellerId) return { ok: false, reason: 'not_own', world: world };
  if (lot.state !== 'unsold') return { ok: false, reason: 'not_unsold', world: world };
  const prices = sellerPriceInput(a.minInput, a.buyNowInput, env.p);
  const errors = prices.errors.slice();
  const rulesNeeded = needsRules(seller, env.p);
  if (rulesNeeded && !a.rulesChecked) errors.push({ field: 'rules', reason: 'rules_required' });
  if (errors.length) return { ok: false, reason: 'invalid', errors: errors, world: world };
  const base = Object.assign({}, lot, {
    minPriceK: prices.minK, buyNowK: prices.buyNowK, stateAt: null, relistedAt: a.at,
    resumedAt: null, relaunchedAt: null, decisionMovedAt: null, reminders: []
  });
  const next = startAuction(base, a.at, env.p);
  const users = rulesNeeded
    ? patchUser(world, a.sellerId, { rulesAccepted: true, rulesAcceptedAt: a.at, rulesVersion: env.p.rulesVersion ? env.p.rulesVersion.number : null })
    : world.users;
  return { ok: true, world: Object.assign({}, world, { users: users, lots: world.lots.map(function (l) { return l.id === lot.id ? next : l; }) }), lot: next };
}

// Решение оркестратора О-88 (замечание BQ-03; памятка ведущего покупателя, «Время после «Закончить торги этого лота»»): после сдвига
// времени ведущим учебный продавец выставляет снова свои лоты, которые закончились без ставок и стали «Не продан», — с теми же ценами,
// новыми торгами по правилу «Выставить снова» (relistLot выше: FR-LOT-039, FR-LOT-040). Лоты со ставками и сделками не трогаются;
// лоты участника — тоже (это действие другой стороны, а не участника). Ответ: { world, lotIds }.
function priceInputOf(k) {
  return k === null || k === undefined ? '' : String(k / 100);
}

export function relistNoBidLots(world, sellerId, at, env) {
  let w = world;
  const lotIds = [];
  (world.lots || []).forEach(function (l) {
    if (l.sellerId !== sellerId || l.state !== 'unsold' || !l.outcome || l.outcome.kind !== 'no_bids' || (l.bids || []).length) return;
    if ((w.deals || []).some(function (d) { return d.lotId === l.id; })) return;
    const r = relistLot(w, { lotId: l.id, sellerId: sellerId, minInput: priceInputOf(l.minPriceK), buyNowInput: priceInputOf(l.buyNowK), rulesChecked: true, at: at }, env);
    if (!r.ok) return;
    w = r.world;
    lotIds.push(l.id);
  });
  return { world: w, lotIds: lotIds };
}

// FR-LOT-042: продавец закрывает непроданный лот — «Закрыт» с момента нажатия (AT-LOT-083); другие состояния не закрываются
// (AT-LOT-084). Запрета заблокированному и отозвавшему согласие нет: FR-REG-044 и FR-REG-012 закрытия не называют.
// a: { lotId, sellerId, at }. Причины: no_lot, not_own, not_unsold.
export function closeUnsold(world, a) {
  const lot = findLot(world, a.lotId);
  if (!lot) return { ok: false, reason: 'no_lot', world: world };
  if (lot.sellerId !== a.sellerId) return { ok: false, reason: 'not_own', world: world };
  if (lot.state !== 'unsold') return { ok: false, reason: 'not_unsold', world: world };
  const next = Object.assign({}, lot, { state: 'closed', closedAt: a.at, stateAt: a.at });
  return { ok: true, world: Object.assign({}, world, { lots: world.lots.map(function (l) { return l.id === lot.id ? next : l; }) }), lot: next };
}

// FR-CAB-003: сделки продавца. Порядок — по ближайшему идущему сроку, сделки без срока — последними (выбор автора,
// как у «Требуют действия», SCR-C04-E03).
export function sellerDeals(world, sellerId, p) {
  return (world.deals || []).filter(function (d) { return d.sellerId === sellerId; })
    .map(function (d, i) { const n = nearestDealDeadline(d, p); return { d: d, i: i, at: n ? n.at : null }; })
    .sort(function (a, b) {
      if (a.at === null && b.at !== null) return 1;
      if (b.at === null && a.at !== null) return -1;
      return (a.at || 0) - (b.at || 0) || a.i - b.i;
    })
    .map(function (x) { return x.d; });
}
