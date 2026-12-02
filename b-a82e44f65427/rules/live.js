// Лот на торгах: вопросы и ответы, изменение условий, снятие продавцом, жалоба на лот и её итоги (screens.yaml, SCR-S08;
// flows.yaml, UF-S04; prototype.md, 8.3, 8.4). Чистые функции: принимают учебный мир и возвращают новый, старый не меняют.
// Время — a.at (момент нажатия берёт actions.js). Уведомления — rules/notices.js.
//
// Ответ: { ok, reason?, world, lot?, lotIds, userIds, …} — lotIds и userIds нужны оболочке для перерисовки (README, раздел 5).
//
// Поля лота, которые здесь ставятся:
//   questions [{ id, authorId, at, text, segments, answer: null | { at, text, segments } }] — segments после фильтра контактов
//     (rules/qna.js; на экране — «контакт скрыт», «адрес скрыт»);
//   complaints [{ by, at, reasonTextId, until, result: null | 'lot_removed' | 'media_hidden' | 'question_hidden' | 'rejected',
//     decidedAt }] — жалобы на лот (последняя без result — на проверке); hidden, hiddenAt, remainingAtHideMs — rules/auction.js;
//   resumedAt — момент, с которого торги снова идут после проверки жалобы (SCR-S08-E07); withdrawnAt (снят продавцом);
//   stateAt и withdrawReasonTextId — снят сотрудником (README, раздел 4: кто ставит новое состояние, ставит stateAt).

import * as Auction from './auction.js';
import { filterContacts, qnaLengthOk } from './qna.js';
import { staffTaskUntil } from './deadlines.js';
import { parsePriceInput, parseFloorInput, newLotRefusal, findLot } from './lots.js';
import { addNotices } from './notices.js';
import { findNode, nodeSizeClass } from './catalog.js';
import { deliveryQuote, loaderRange, totalToPay } from './money.js';
import { isFinal } from './deals.js';

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || null;
}

function withLot(world, lot) {
  return Object.assign({}, world, { lots: world.lots.map(function (l) { return l.id === lot.id ? lot : l; }) });
}

function fail(world, reason, extra) {
  return Object.assign({ ok: false, reason: reason, world: world, lotIds: [], userIds: [] }, extra || {});
}

function unique(list) {
  const out = [];
  list.forEach(function (x) { if (x && out.indexOf(x) < 0) out.push(x); });
  return out;
}

function hiddenParts(segments) {
  return segments.some(function (s) { return s.type !== 'text'; });
}

function charCount(text) {
  return Array.from(String(text)).length;
}

// FR-ADM-043: допущен покупатель с отметкой сотрудника «допущен» и принятыми правилами площадки (в любом порядке). У учебных
// покупателей мира (Тестовый Покупатель 1…3) отметки о правилах нет вовсе — у них «допущен» значит допуск целиком (раздел 4.5).
export function admittedBuyer(user) {
  return !!user && user.admitted === true && user.rulesAccepted !== false;
}

// FR-QNA-015: отвечать можно, пока торги идут; торги лота, скрытого по жалобе, идут, хотя время остановлено.
export function answerOpen(lot, at) {
  return lot.state === 'on_auction' && (!!lot.hidden || at < lot.endsAt);
}

// FR-QNA-004 (CMP-41): «Автор вопроса N» — по порядку первого вопроса автора в этом лоте; своя нумерация, не «Участник N».
export function questionLabels(lot) {
  const out = {};
  let n = 0;
  (lot.questions || []).forEach(function (q) { if (!(q.authorId in out)) { n += 1; out[q.authorId] = n; } });
  return out;
}

// Жалоба на проверке (FR-LOT-053): последняя без итога; нет — null.
export function pendingComplaint(lot) {
  const list = lot.complaints || [];
  const last = list.length ? list[list.length - 1] : null;
  return last && !last.result ? last : null;
}

// FR-QNA-001, FR-QNA-009, FR-QNA-010, FR-QNA-013, FR-LOT-049, FR-REG-071, FR-REG-072; уведомление продавцу — FR-NTF-032.
// a: { lotId, authorId, text, at }. Причины: no_lot, blocked, revoked, own_lot, not_admitted, hidden, ended, empty, too_long (n).
export function askQuestion(world, a, p) {
  const lot = findLot(world, a.lotId);
  if (!lot) return fail(world, 'no_lot');
  const author = userOf(world, a.authorId);
  const refusal = newLotRefusal(author);
  if (refusal) return fail(world, refusal);
  if (lot.sellerId === a.authorId) return fail(world, 'own_lot');
  if (!admittedBuyer(author)) return fail(world, 'not_admitted');
  if (lot.state === 'on_auction' && lot.hidden) return fail(world, 'hidden');
  if (lot.state !== 'on_auction' || a.at >= lot.endsAt) return fail(world, 'ended');
  const text = String(a.text === undefined || a.text === null ? '' : a.text);
  if (!text.trim()) return fail(world, 'empty');
  if (!qnaLengthOk(text, p)) return fail(world, 'too_long', { n: charCount(text) });
  const questions = lot.questions || [];
  const segments = filterContacts(text).segments;
  const q = { id: lot.id + '-Q' + (questions.length + 1), authorId: a.authorId, at: a.at, text: text, segments: segments, answer: null };
  const next = Object.assign({}, lot, { questions: questions.concat([q]) });
  // В уведомлении — текст вопроса после замены контактов (TXT-C02-N032, {вопрос}; заметка FR-NTF-032; AT-NTF-062, AT-NTF-063): части.
  const w = addNotices(withLot(world, next), [{ at: a.at, kind: 'question', lotId: lot.id, to: [lot.sellerId], endsAt: lot.endsAt, segments: segments }]);
  return { ok: true, world: w, lot: next, question: q, hidden: hiddenParts(segments), lotIds: [lot.id], userIds: [lot.sellerId] };
}

// FR-QNA-005, FR-QNA-008, FR-QNA-011, FR-QNA-013, FR-QNA-015, FR-QNA-017, FR-LOT-058; уведомление автору — FR-NTF-033.
// a: { lotId, questionId, sellerId, text, at }. Причины: no_lot, no_question, not_seller, not_trading, answered, empty, too_long (n).
export function answerQuestion(world, a, p) {
  const lot = findLot(world, a.lotId);
  if (!lot) return fail(world, 'no_lot');
  const q = (lot.questions || []).filter(function (x) { return x.id === a.questionId; })[0];
  if (!q) return fail(world, 'no_question');
  if (lot.sellerId !== a.sellerId) return fail(world, 'not_seller');
  if (!answerOpen(lot, a.at)) return fail(world, 'not_trading');
  if (q.answer) return fail(world, 'answered');
  const text = String(a.text === undefined || a.text === null ? '' : a.text);
  if (!text.trim()) return fail(world, 'empty');
  if (!qnaLengthOk(text, p)) return fail(world, 'too_long', { n: charCount(text) });
  const segments = filterContacts(text).segments;
  const answered = Object.assign({}, q, { answer: { at: a.at, text: text, segments: segments } });
  const next = Object.assign({}, lot, { questions: lot.questions.map(function (x) { return x.id === q.id ? answered : x; }) });
  const w = addNotices(withLot(world, next), [{ at: a.at, kind: 'answered', lotId: lot.id, to: [q.authorId] }]);
  return { ok: true, world: w, lot: next, hidden: hiddenParts(segments), lotIds: [lot.id], userIds: [q.authorId] };
}

function sellerChange(world, a, rule) {
  const lot = findLot(world, a.lotId);
  if (!lot) return fail(world, 'no_lot');
  if (lot.sellerId !== a.sellerId) return fail(world, 'not_own');
  const v = parsePriceInput(a.input);
  if (!v.ok) return fail(world, 'not_a_number');
  const r = rule(lot, v.k);
  if (!r.ok) return fail(world, r.reason, { showK: r.showK });
  return { ok: true, world: withLot(world, r.lot), lot: r.lot, lotIds: [lot.id], userIds: [lot.sellerId] };
}

// FR-LOT-027, FR-LOT-028, FR-LOT-010, FR-LOT-058: снизить или убрать минимальную цену (пустое поле — убрать).
// a: { lotId, sellerId, input }. Причины: no_lot, not_own, not_a_number, not_on_auction, cannot_set, cannot_raise, below_start
// (showK), not_whole_rubles.
export function changeMinPrice(world, a) {
  return sellerChange(world, a, Auction.changeMinPrice);
}

// FR-LOT-029, FR-LOT-030, FR-LOT-009, FR-LOT-011, FR-LOT-058: задать, изменить или убрать «купить сейчас», пока ставок нет.
// Причины: no_lot, not_own, not_a_number, not_on_auction, has_bids, below_start, above_ceiling (showK), not_whole_rubles,
// buy_now_below_min.
export function changeBuyNow(world, a) {
  return sellerChange(world, a, Auction.changeBuyNow);
}

// FR-LOT-024…FR-LOT-026, FR-LOT-058: снять лот, пока в идущих торгах нет ставок. a: { lotId, sellerId, at }.
// Причины: no_lot, not_own, has_bids, not_on_auction.
export function withdrawLot(world, a) {
  const lot = findLot(world, a.lotId);
  if (!lot) return fail(world, 'no_lot');
  if (lot.sellerId !== a.sellerId) return fail(world, 'not_own');
  const r = Auction.withdraw(lot, a.at);
  if (!r.ok) return fail(world, r.reason);
  return { ok: true, world: withLot(world, r.lot), lot: r.lot, lotIds: [lot.id], userIds: [lot.sellerId] };
}

// FR-LOT-046…FR-LOT-050, FR-LOT-052, FR-LOT-055, FR-REG-071, FR-REG-072; срок проверки — FR-ADM-007, NFR-PDN-006 (конец
// ближайшего окна сотрудника; крайний срок «3 рабочих дня» при ежедневном окне всегда позже); продавцу — FR-NTF-072.
// Жалоба принимается и на лот «В сделке» (FR-LOT-063, D-136; prototype.md, 8.4): лот скрыт по жалобе, сделка не меняется, торгов и
// времени торгов у него нет; продавцу — TXT-C02-N072-HIDE-DEAL (inDeal).
// a: { lotId, buyerId, reasonTextId, at }. Причины: no_lot, blocked, revoked, own_lot, not_admitted, hidden, ended, repeat.
export function complain(world, a, p) {
  const lot = findLot(world, a.lotId);
  if (!lot) return fail(world, 'no_lot');
  const buyer = userOf(world, a.buyerId);
  const refusal = newLotRefusal(buyer);
  if (refusal) return fail(world, refusal);
  if (lot.sellerId === a.buyerId) return fail(world, 'own_lot');
  if (!admittedBuyer(buyer)) return fail(world, 'not_admitted');
  const inDeal = lot.state === 'in_deal';
  if ((lot.state === 'on_auction' || inDeal) && lot.hidden) return fail(world, 'hidden');
  if (!inDeal && (lot.state !== 'on_auction' || a.at >= lot.endsAt)) return fail(world, 'ended');
  if ((lot.complaints || []).some(function (c) { return c.by === a.buyerId; })) return fail(world, 'repeat');
  const c = { by: a.buyerId, at: a.at, reasonTextId: a.reasonTextId, until: staffTaskUntil(a.at, p), result: null, decidedAt: null };
  const hidden = inDeal ? Object.assign({}, lot, { hidden: true, hiddenAt: a.at, remainingAtHideMs: null }) : Auction.hideByComplaint(lot, a.at);
  const next = Object.assign(hidden, { complaints: (lot.complaints || []).concat([c]) });
  const w = addNotices(withLot(world, next), [{ at: a.at, kind: 'lot_hidden', lotId: lot.id, to: [lot.sellerId], inDeal: inDeal }]);
  return { ok: true, world: w, lot: next, lotIds: [lot.id], userIds: [lot.sellerId] };
}

// Что скрывает учебная жалоба (решение оркестратора О-59; prototype.md, 8.3): «Медиафайл скрыт» — первый снимок шага «Фото спереди»;
// «Вопрос скрыт» — последний вопрос этого лота, который ещё виден, вместе с ответом.
export const HIDDEN_MEDIA_STEP = 'photo_front';

// FR-QNA-012: вопрос, скрытый сотрудником, не видит никто, кроме сотрудников (viewer 'staff'), — ни покупатели, ни автор, ни продавец.
export function visibleQuestions(lot, viewer) {
  const list = lot.questions || [];
  return viewer === 'staff' ? list.slice() : list.filter(function (q) { return !q.hiddenByStaff; });
}

// FR-LOT-086 (О-59; AT-LOT-193, AT-LOT-194): ответы отчёта, которые видят покупатели, в том числе покупатель сделки, — без файлов,
// скрытых итогом «медиафайл скрыт», и без пометки на их месте (пометка — к пилоту, NFR-PDN-007). Сам отчёт не меняется (FR-RPT-002):
// продавец видит файл на месте, пока владелец не решит иначе (бриф, раздел 10).
export function buyerReportAnswers(lot) {
  const answers = (lot.report && lot.report.answers) || {};
  const hidden = lot.hiddenMedia || [];
  if (!hidden.length) return answers;
  const out = {};
  Object.keys(answers).forEach(function (k) {
    const a = answers[k];
    const drop = hidden.filter(function (x) { return x.stepId === k; }).map(function (x) { return x.index; });
    out[k] = a && a.media && drop.length ? Object.assign({}, a, { media: a.media.filter(function (m, i) { return drop.indexOf(i) < 0; }) }) : a;
  });
  return out;
}

// ---------------------------------------------------------------- экраны покупателя до ставки (шаг Б1: SCR-B01, SCR-B02, SCR-B04)

// Фото внешнего вида (screens.yaml, SCR-B01-E02; prototype.md, 13, выбор 28 — допущение, FR-LOT-019 их не перечисляет): снимки шагов
// «Фото спереди», «Фото сзади», «Фото с боков и сверху», «Фото дефектов» по порядку протокола; «Фото шильдика» не входит (FR-LOT-019, D-078).
export const EXTERIOR_STEPS = Object.freeze(['photo_front', 'photo_back', 'photo_sides', 'photo_defects']);

// FR-LOT-019, FR-LOT-086 (решение оркестратора О-72): фото внешнего вида, которые покупатель может видеть, по порядку отчёта — из
// buyerReportAnswers, то есть без файлов, скрытых итогом «медиафайл скрыт»: скрытое просто выпадает из ряда, следующее встаёт на его
// место. Видео нет. fromGallery — пометка «загружено из галереи» (FR-PRT-027, D-232: и с обычной камеры телефона). stepId, pos — шаг и
// место файла в ответе шага.
export function exteriorPhotos(lot) {
  const answers = buyerReportAnswers(lot);
  const out = [];
  EXTERIOR_STEPS.forEach(function (stepId) {
    const a = answers[stepId];
    ((a && a.media) || []).forEach(function (m, pos) {
      if (m.kind !== 'photo') return;
      out.push(Object.assign({}, m, { stepId: stepId, pos: pos, fromGallery: m.source === 'gallery' || m.source === 'system' }));
    });
  });
  return out;
}

// Фото в ленте (SCR-B01-E02; CMP-29): первое по порядку отчёта фото внешнего вида, которое этому пользователю можно показать; если такого
// нет — null (место фото без снимка, TXT-B01-E02-NOPHOTO; FR-LOT-086).
export function feedPhoto(lot) {
  return exteriorPhotos(lot)[0] || null;
}

// FR-REG-059, FR-ADM-043: допущен к торгам — отметка сотрудника «допущен» и принятые правила, и при этом не заблокирован и не отозвал
// согласие (заблокированный и отозвавший согласие считаются не допущенными, даже если отметка и правила есть).
export function buyerAdmitted(user) {
  return admittedBuyer(user) && !user.blocked && !user.consentRevoked;
}

// SCR-B04-E01, CMP-34 (FR-REG-017, FR-ADM-043): шаги допуска — приняты ли правила площадки, есть ли отметка сотрудника «допущен».
export function admissionSteps(user) {
  return { rules: !!(user && user.rulesAccepted === true), mark: !!(user && user.admitted === true) };
}

function subtreeIds(catalog, id) {
  const n = findNode(catalog, id);
  const out = [];
  (function walk(x) { if (!x) return; out.push(x.id); (x.children || []).forEach(walk); })(n && n.id === id ? n : null);
  return out;
}

// Лента лотов (SCR-B01): только «На торгах» (FR-LOT-020) — в момент окончания лота в ленте уже нет (AT-LOT-033), скрытого по жалобе нет
// (FR-LOT-048). o: { now, filter: [номера узлов каталога] — лоты выбранных разделов и категорий и их подкатегорий (FR-LOT-021; категория
// лота может быть разделом или подразделом, FR-CAT-007), soon — «скоро закончатся»: по времени окончания от ближайшего (FR-LOT-022), иначе
// по времени публикации, новые сверху (допущение автора экранов, SCR-B01 open), catalog }.
export function feedLots(world, o) {
  const now = o.now;
  let allow = null;
  if (o.filter && o.filter.length) {
    allow = [];
    o.filter.forEach(function (id) { subtreeIds(o.catalog, id).forEach(function (x) { if (allow.indexOf(x) < 0) allow.push(x); }); });
  }
  const list = (world.lots || []).filter(function (l) {
    if (l.state !== 'on_auction' || l.hidden) return false;
    if (now !== undefined && now !== null && now >= l.endsAt) return false;
    return !allow || allow.indexOf(l.categoryId) >= 0;
  });
  const pub = function (l) { return l.publishedAt !== undefined && l.publishedAt !== null ? l.publishedAt : (l.startedAt || 0); };
  return list.slice().sort(function (a, b) {
    if (o.soon) return a.endsAt - b.endsAt || String(a.number).localeCompare(String(b.number));
    return pub(b) - pub(a) || String(b.number).localeCompare(String(a.number));
  });
}

function lastDealOf(world, lotId) {
  const list = (world.deals || []).filter(function (d) { return d.lotId === lotId; });
  return list.length ? list[list.length - 1] : null;
}

const GONE_STATES = ['draft', 'withdrawn_seller', 'withdrawn_staff'];

// Что пользователь видит в карточке лота (SCR-B02): access —
//   'gone' — лота нет, черновик, снят продавцом или сотрудником (screens.yaml: «Снятый лот — no_access») или скрыт по жалобе (FR-LOT-048)
//     — «лот сейчас недоступен» без подробностей; продавцу этого лота скрытый лот виден (FR-LOT-048, заметка);
//   'deal' — покупатель сделки по этому лоту, пока сделка идёт (не «Исполнена» и не отменена): отчёт без скрытых сотрудником файлов, и
//     когда лот скрыт по жалобе (FR-LOT-064, FR-LOT-086). После отмены сделки и новых торгов (FR-DEAL-009, FR-LOT-041) прежний покупатель
//     видит лот как любой покупатель — с ценой, окончанием и кнопками, а скрытый по жалобе — как no_access (screens.yaml, SCR-B02-E18;
//     замечание BA-01, шаг Г1);
//   'full' — допущенный к торгам (FR-REG-059: не заблокирован и не отозвал согласие);
//   'preview' — урезанный просмотр: фото внешнего вида, категория и район (FR-REG-015, FR-REG-016, FR-LOT-019).
export function lotAccess(world, lotId, userId) {
  const lot = findLot(world, lotId);
  if (!lot || GONE_STATES.indexOf(lot.state) >= 0) return { access: 'gone', lot: lot, deal: null };
  const deal = lastDealOf(world, lot.id);
  if (deal && deal.buyerId === userId && !isFinal(deal.state)) return { access: 'deal', lot: lot, deal: deal };
  if (lot.hidden && lot.sellerId !== userId) return { access: 'gone', lot: lot, deal: null };
  return { access: buyerAdmitted(userOf(world, userId)) ? 'full' : 'preview', lot: lot, deal: deal };
}

// FR-AUC-031…FR-AUC-033, FR-AUC-013, FR-LOT-049: отметка «только на утилизацию» покупателя (SCR-B02-E22). Запрет заблокированному и
// отозвавшему согласие — здесь, в правиле (FR-REG-044, FR-REG-012, FR-REG-071, FR-REG-072; при обоих — блокировка, AT-REG-141); без
// допуска — not_admitted с шагами допуска (FR-REG-018). Дальше — правило торгов (rules/auction.js): own_lot, ended, hidden, has_bid.
// a: { lotId, buyerId, at }. Ответ: { ok, reason?, world, lot, lotIds, userIds }.
export function markUtilization(world, a) {
  const lot = findLot(world, a.lotId);
  if (!lot) return fail(world, 'no_lot', { lot: null });
  const buyer = userOf(world, a.buyerId);
  const refusal = newLotRefusal(buyer);
  if (refusal) return fail(world, refusal, { lot: lot });
  if (lot.sellerId === a.buyerId) return fail(world, 'own_lot', { lot: lot });
  if (buyer && !admittedBuyer(buyer)) return fail(world, 'not_admitted', { lot: lot });
  const r = Auction.markUtil(lot, a.buyerId, a.at);
  if (!r.ok) return fail(world, r.reason, { lot: lot });
  return { ok: true, world: withLot(world, r.lot), lot: r.lot, lotIds: [lot.id], userIds: [] };
}

// ---------------------------------------------------------------- ставка и «купить сейчас» участника (шаг Б2: SCR-B03; UF-B01, UF-B02)

// Шаги допуска, которых не хватает (FR-REG-017; TXT-COM-NOT-ADMITTED-RULES, -MARK): 'rules' — правила площадки не приняты, 'mark' — нет
// отметки сотрудника «допущен».
function missingSteps(user) {
  const s = admissionSteps(user);
  return (s.rules ? [] : ['rules']).concat(s.mark ? [] : ['mark']);
}

// Общие проверки участника до правил торгов, по порядку: блокировка и отзыв согласия (FR-REG-044, FR-REG-012, FR-REG-071, FR-REG-072; при
// обоих — блокировка, AT-REG-141), свой лот (FR-AUC-013), допуск (FR-REG-017: с перечнем недостающих шагов). null — можно дальше.
function actorRefusal(world, lot, actorId) {
  const user = userOf(world, actorId);
  const refusal = newLotRefusal(user);
  if (refusal) return fail(world, refusal, { lot: lot });
  if (lot.sellerId === actorId) return fail(world, 'own_lot', { lot: lot });
  if (!user || !admittedBuyer(user)) return fail(world, 'not_admitted', { lot: lot, missing: missingSteps(user) });
  return null;
}

// Запись согласия с правилом «куплено как есть» (FR-AUC-009, FR-AUC-011, FR-AUC-044): кто, время (момент нажатия, не позже ставки или конца
// торгов), ставка или цена «купить сейчас», сумма к списанию, которую видел покупатель (цена плюс комиссия по снимку этих торгов), торги (их
// начало) и текст правила (номер текста отметки TXT-B03-E04 — версий текста в прототипе нет).
function asIsRecord(lot, by, kind, amountK, at) {
  return { by: by, at: at, kind: kind, amountK: amountK, totalK: totalToPay(amountK, lot.snapshot), auctionStartedAt: lot.startedAt, ruleTextId: AS_IS_TEXT_ID };
}
export const AS_IS_TEXT_ID = 'TXT-B03-E04';

function bidders(lot) {
  return unique((lot.bids || []).map(function (b) { return b.bidderId; }));
}

// Ставка участника или учебного покупателя (SCR-B03-E20; FR-AUC-003…FR-AUC-030, FR-AUC-045, FR-AUC-008, FR-AUC-009). a: { lotId, bidderId,
// amountK, asIs, at }. Причины: no_lot, blocked, revoked, own_lot, not_admitted (missing — шаги), правила торгов (ended, hidden,
// not_whole_rubles, above_ceiling, below_start, below_min — с showK), no_as_is — согласия «куплено как есть» нет (AT-AUC-036).
// Уведомления (снимком в момент ставки): прежнему лидеру, если его перебил другой, — новая цена, наименьшая ставка и окончание (FR-NTF-018;
// у ставки, которая сама завершила торги потолком, — нет: торги не идут); при первом продлении — участникам со ставками, кроме автора и
// перебитого лидера, новое окончание (FR-NTF-019). Итог «достигнут потолок» — outcome: сделку создаёт actions.js (scheduler.applyOutcome).
// Ответ: { ok, reason?, showK?, missing?, world, lot, outcome?, lotIds, userIds }.
export function bidByUser(world, a, p) {
  const lot = findLot(world, a.lotId);
  if (!lot) return fail(world, 'no_lot', { lot: null });
  const refused = actorRefusal(world, lot, a.bidderId);
  if (refused) return refused;
  const v = Auction.validateBid(lot, { bidderId: a.bidderId, amountK: a.amountK, at: a.at });
  if (!v.ok) return fail(world, v.reason, { lot: lot, showK: v.showK });
  if (a.asIs !== true) return fail(world, 'no_as_is', { lot: lot });
  const r = Auction.placeBid(lot, { bidderId: a.bidderId, amountK: a.amountK, at: a.at });
  if (!r.ok) return fail(world, r.reason, { lot: lot, showK: r.showK });
  const next = Object.assign({}, r.lot, { asIsConsents: (lot.asIsConsents || []).concat([asIsRecord(lot, a.bidderId, 'bid', a.amountK, a.at)]) });
  const prev = Auction.leaderId(lot);
  const notes = [];
  if (!r.outcome && prev && prev !== a.bidderId) {
    notes.push({ at: a.at, kind: 'outbid', lotId: lot.id, to: [prev], priceK: a.amountK, minK: Auction.minAllowedBid(next), endsAt: next.endsAt });
  }
  if (!r.outcome && !lot.extended && next.endsAt !== lot.endsAt) {
    notes.push({ at: a.at, kind: 'extended', lotId: lot.id, to: bidders(lot).filter(function (u) { return u !== a.bidderId && u !== prev; }), endsAt: next.endsAt });
  }
  const w = addNotices(withLot(world, next), notes);
  return { ok: true, world: w, lot: next, outcome: r.outcome || null, lotIds: [lot.id], userIds: unique(notes.reduce(function (acc, n) { return acc.concat(n.to); }, [])) };
}

// «Купить сейчас» участника или учебного покупателя (SCR-B03-E21; FR-AUC-022…FR-AUC-025, FR-AUC-011, FR-AUC-044). a: { lotId, buyerId,
// asIs, at }. Причины: как у ставки, и no_buy_now, price_reached (showK — текущая цена). Итог «выкуп» — outcome.
export function buyNowByUser(world, a, p) {
  const lot = findLot(world, a.lotId);
  if (!lot) return fail(world, 'no_lot', { lot: null });
  const refused = actorRefusal(world, lot, a.buyerId);
  if (refused) return refused;
  const r = Auction.buyNow(lot, { buyerId: a.buyerId, at: a.at });
  if (!r.ok) return fail(world, r.reason, { lot: lot, showK: r.showK });
  if (a.asIs !== true) return fail(world, 'no_as_is', { lot: lot });
  const next = Object.assign({}, r.lot, { asIsConsents: (lot.asIsConsents || []).concat([asIsRecord(lot, a.buyerId, 'buy', lot.buyNowK, a.at)]) });
  return { ok: true, world: withLot(world, next), lot: next, outcome: r.outcome, lotIds: [lot.id], userIds: [] };
}

// ---------------------------------------------------------------- кабинет покупателя (шаг Б3: SCR-B10)

// FR-CAB-006 (SCR-B10-E01; AT-CAB-012…AT-CAB-015): торги, в которых покупатель ставил и которые идут, — лот, его наибольшая ставка и лидирует ли
// он; ближайшее окончание первым. Торги закончились (лот ждёт решения, не продан, в сделке) — строки нет: строка говорит «торги закончатся»;
// лот, скрытый по жалобе, покупателям не показывается (FR-LOT-048). Аннулированные ставки (отзыв согласия, блокировка) не в счёт.
// Ответ: [{ lot, myMaxK, leading }]. Имя на …Lots: экран, который её зовёт, объявляет watch (README, раздел 5).
export function buyerBidLots(world, userId) {
  return (world.lots || []).filter(function (l) {
    return l.state === 'on_auction' && !l.hidden && (l.bids || []).some(function (b) { return b.bidderId === userId; });
  }).map(function (l) {
    const mine = l.bids.filter(function (b) { return b.bidderId === userId; }).map(function (b) { return b.amountK; });
    return { lot: l, myMaxK: Math.max.apply(null, mine), leading: Auction.leaderId(l) === userId };
  }).sort(function (a, b) { return a.lot.endsAt - b.lot.endsAt || String(a.lot.number).localeCompare(String(b.lot.number)); });
}

// FR-CAB-006 (SCR-B10-E01; замечания BB-01, BQ-05, шаг Г1): остальные строки «Моих ставок» — торги, в которых покупатель ставил, кроме
// идущих (их отдаёт buyerBidLots). FR-CAB-006 не ставит условия «торги идут»: закончившиеся торги со ставкой из кабинета не пропадают.
// Ответ: [{ lot, myMaxK, kind, reason, endedAt }], недавние сверху (момент — закрытие лота или окончание торгов). kind — исход для покупателя:
//   'wait' — его ставка лучшая, лот ждёт решения продавца (FR-LOT-038);
//   'lost' — лучшая ставка не его (сделка с другим покупателем, решение по чужой ставке, потом «Не продан»; FR-NTF-020);
//   'won' — сделка по его ставке (обязательная, потолок или согласие продавца); покупка «купить сейчас» ставкой не считается — такого лота
//     в ответе нет: сделка стоит только в «Моих сделках»;
//   'nodeal' — его ставка лучшая, сделки не будет: reason 'rejected' (продавец отклонил), 'expired' (не решил в срок), 'closed' (лот закрыт
//     до решения блокировкой или отзывом согласия продавца; FR-NTF-022);
//   'cancel' — торги отменены, ставки аннулированы (сотрудником, блокировкой или отзывом согласия продавца; FR-AUC-017, FR-NTF-026);
//   'annul' — его ставки аннулированы его блокировкой или отзывом согласия, а торги шли дальше (FR-BLK-015, FR-REG-055);
//   'hidden' — лот скрыт по жалобе (FR-LOT-048: покупателям не показывается).
// endedAt — окончание торгов, если они закончились (wait, lost, won, nodeal), иначе null. Слова строк — texts.yaml, TXT-B10-E01-ROW-…
// (2026-11-29); пока их нет в копии данных, экран ставит строку номером и категорией с состоянием лота словом (README, раздел 23).
// Имя на …Lots: экран, который её зовёт, объявляет watch (README, раздел 5).
// Шаг Г2: лот, снятый сотрудником с торгов («Лот снят»; ставки перенесены в annulledBids, FR-AUC-017), — тоже cancel, а не annul: ставку
// аннулировала не его блокировка и не его отзыв согласия. priceK — цена торгов для строки -LOST «цена {цена}»: цена сделки по этим торгам,
// если она есть (выкуп другим покупателем — цена «купить сейчас», а не последняя ставка), иначе лучшая ставка (FR-AUC-024, FR-AUC-018).
function bidOutcome(world, l, userId, hasLive) {
  if (!hasLive) return { kind: (l.state === 'closed' && l.closedFrom === 'on_auction') || l.state === 'withdrawn_staff' ? 'cancel' : 'annul' };
  if (l.state === 'on_auction') return l.hidden ? { kind: 'hidden' } : null;
  if (l.state === 'withdrawn_staff') return { kind: 'cancel' };
  const leader = Auction.leaderId(l) === userId;
  if (l.state === 'awaiting_seller') return { kind: leader ? 'wait' : 'lost', ended: true };
  const deal = lastDealOf(world, l.id);
  if (deal && deal.bindingAt >= l.startedAt) {
    if (deal.buyerId !== userId) return { kind: 'lost', ended: true };
    return deal.basis === 'buyout' ? null : { kind: 'won', ended: true };
  }
  if (!leader) return { kind: 'lost', ended: true };
  if (l.state === 'unsold' && l.outcome && l.outcome.kind === 'seller_rejected') return { kind: 'nodeal', reason: 'rejected', ended: true };
  if (l.state === 'unsold') return { kind: 'nodeal', reason: 'expired', ended: true };
  if (l.state === 'closed' && l.closedFrom === 'awaiting_seller') return { kind: 'nodeal', reason: 'closed', ended: true };
  return { kind: 'lost', ended: true };
}

export function buyerBidResultLots(world, userId) {
  const out = [];
  (world.lots || []).forEach(function (l) {
    const live = (l.bids || []).filter(function (b) { return b.bidderId === userId; });
    const annulled = (l.annulledBids || []).filter(function (b) { return b.bidderId === userId; });
    if (!live.length && !annulled.length) return;
    const r = bidOutcome(world, l, userId, live.length > 0);
    if (!r) return;
    const amounts = (live.length ? live : annulled).map(function (b) { return b.amountK; });
    const deal = lastDealOf(world, l.id);
    const priceK = deal && deal.bindingAt >= l.startedAt ? deal.priceK : Auction.currentPrice(l);
    out.push({ lot: l, myMaxK: Math.max.apply(null, amounts), kind: r.kind, reason: r.reason || null, endedAt: r.ended ? l.endsAt : null,
      priceK: priceK, key: l.closedAt || l.endsAt || 0 });
  });
  return out.sort(function (a, b) { return b.key - a.key || String(b.lot.number).localeCompare(String(a.lot.number)); })
    .map(function (x) { return { lot: x.lot, myMaxK: x.myMaxK, kind: x.kind, reason: x.reason, endedAt: x.endedAt, priceK: x.priceK }; });
}

// SCR-B02-E34 (решение оркестратора О-100, замечание GQ-05): на карточке лота после окончания торгов — «Торги завершены. Ваша ставка не
// победила.» (TXT-C02-N020, слова FR-NTF-020). Истинно, только когда исход этих торгов для покупателя — 'lost' (bidOutcome выше): он ставил
// в этих торгах, его ставки не аннулированы, торги закончились, а лучшая ставка или сделка — не его. Ложно у автора лучшей ставки (wait,
// won, nodeal), при аннулированных ставках (annul), отменённых торгах (cancel), скрытом лоте (hidden), пока торги идут и на новых торгах
// того же лота (startAuction начинает их без ставок). Кому показывать карточку — lotAccess; экран ставит строку только в полном виде.
export function bidLost(world, lotId, userId) {
  const l = findLot(world, lotId);
  if (!l || !userId) return false;
  const live = (l.bids || []).some(function (b) { return b.bidderId === userId; });
  if (!live) return false;
  const r = bidOutcome(world, l, userId, true);
  return !!r && r.kind === 'lost';
}

// FR-ADM-019, FR-NTF-038 (SCR-B10-E06; screens.yaml, appeal_deadlines): «Мои жалобы на лоты» — жалобы покупателя, новые сверху; на проверке —
// complaint.until (срок задачи сотрудника), после решения — complaint.result. Ответ: [{ lot, complaint }].
export function buyerComplaintLots(world, userId) {
  const out = [];
  (world.lots || []).forEach(function (l) {
    (l.complaints || []).forEach(function (c) { if (c.by === userId) out.push({ lot: l, complaint: c }); });
  });
  return out.sort(function (a, b) { return b.complaint.at - a.complaint.at; });
}

// FR-AUC-049, FR-AUC-050 (SCR-B03-E07; AT-AUC-106): сведения о сроках и последствиях перед ставкой — пока у покупателя нет ни одной ставки,
// принятой системой: ни в лотах (в том числе ставки, аннулированные позже), ни в сделках по ставке. Покупка «купить сейчас» ставкой не
// считается.
export function firstBidInfo(world, userId) {
  const inLots = (world.lots || []).some(function (l) {
    return (l.bids || []).concat(l.annulledBids || []).some(function (b) { return b.bidderId === userId; });
  });
  const inDeals = (world.deals || []).some(function (d) { return d.buyerId === userId && d.basis !== 'buyout'; });
  return !inLots && !inDeals;
}

// FR-AUC-051 (D-237; AT-AUC-111): перед покупкой по цене «купить сейчас» — пока нет ни одной принятой покупки по этой цене; ставки не в счёт.
export function firstBuyInfo(world, userId) {
  return !(world.deals || []).some(function (d) { return d.buyerId === userId && d.basis === 'buyout'; });
}

// FR-AUC-034: снять свою отметку, пока торги идут. Заблокированному и отозвавшему согласие снимать нечего: их отметки уже сняты
// (FR-BLK-033, FR-REG-064). a: { lotId, buyerId, at }.
export function unmarkUtilization(world, a) {
  const lot = findLot(world, a.lotId);
  if (!lot) return fail(world, 'no_lot', { lot: null });
  const r = Auction.unmarkUtil(lot, a.buyerId, a.at);
  if (!r.ok) return fail(world, r.reason, { lot: lot });
  return { ok: true, world: withLot(world, r.lot), lot: r.lot, lotIds: [lot.id], userIds: [] };
}

// Расчёт доставки в карточке лота (SCR-B02-E17, E24; FR-DLV-003…FR-DLV-010): адрес получения, этаж и лифт покупателя, для каждой стороны —
// спуск или подъём по этажам либо передача у подъезда (FR-DLV-008), число грузчиков в пределах класса габарита (FR-DLV-009). Сторона
// продавца — этаж и лифт из лота. Адрес прототип не проверяет и считает внутри МКАД (prototype.md, 4.4).
// f: { address, floorInput, liftFits: 'yes' | 'no' | '', seller: 'floors' | 'entrance' | '', buyer: то же, loadersInput }; env: { p, catalog }.
// Ответ: { ok, errors: [{ field, reason }] по порядку полей на экране — address: empty (TXT-B05-E05-ERR); floor: floor_format
// (TXT-S03-ERR-FLOOR) или missing; lift: missing; seller, buyer: missing; loaders: range }, loaders: [мин, макс], quote — FR-DLV-010.
// В лоте нет этажа продавца (а лифт не помещает технику или ответа нет), у продавца выбран спуск по этажам — сбор продавца не посчитать:
// reason seller_floor_unknown, расчёта нет (prototype.md, раздел 12, к экранам доставки).
export function deliveryCalc(lot, f, env) {
  const sizeClass = nodeSizeClass(env.catalog, lot.categoryId);
  const range = loaderRange(sizeClass, env.p);
  const errors = [];
  if (!String(f.address || '').trim()) errors.push({ field: 'address', reason: 'empty' });
  const fl = parseFloorInput(f.floorInput);
  const floor = fl.ok ? fl.floor : null;
  const lift = f.liftFits === 'yes' ? true : f.liftFits === 'no' ? false : null;
  if (!fl.ok) errors.push({ field: 'floor', reason: 'floor_format' });
  else if (f.buyer === 'floors' && floor === null) errors.push({ field: 'floor', reason: 'missing' });
  if (fl.ok && f.buyer === 'floors' && floor !== null && floor > 1 && lift === null) errors.push({ field: 'lift', reason: 'missing' });
  if (f.seller !== 'floors' && f.seller !== 'entrance') errors.push({ field: 'seller', reason: 'missing' });
  if (f.buyer !== 'floors' && f.buyer !== 'entrance') errors.push({ field: 'buyer', reason: 'missing' });
  const ls = String(f.loadersInput === undefined || f.loadersInput === null ? '' : f.loadersInput).trim();
  const loaders = /^\d+$/.test(ls) ? parseInt(ls, 10) : null;
  if (loaders === null || loaders < range[0] || loaders > range[1]) errors.push({ field: 'loaders', reason: 'range' });
  if (errors.length) return { ok: false, errors: errors, loaders: range };
  const addr = lot.address || {};
  const sellerEntrance = f.seller === 'entrance';
  // Сбор продавца по этажам не посчитать (FR-DLV-006; TXT-B02-E24-ERR-SELLER «нет этажа продавца или есть ли там лифт»; prototype.md, 12,
  // пункт 7): этажа нет, а лифт не помещает или ответа нет; или этаж выше первого без ответа про лифт (шаг Г2). Лифт помещает или этаж
  // первый — сбор 0 ₽ и без второго ответа.
  const noFloor = addr.floor === null || addr.floor === undefined;
  const liftUnknown = addr.liftFits === null || addr.liftFits === undefined;
  if (!sellerEntrance && addr.liftFits !== true && (noFloor || (addr.floor > 1 && liftUnknown))) {
    return { ok: false, reason: 'seller_floor_unknown', errors: [], loaders: range };
  }
  const q = deliveryQuote({
    sizeClass: sizeClass, loaders: loaders,
    seller: { floor: addr.floor || 1, liftFits: !!addr.liftFits, atEntrance: sellerEntrance },
    buyer: { floor: floor || 1, liftFits: !!lift, atEntrance: f.buyer === 'entrance' }
  }, env.p);
  return { ok: true, errors: [], loaders: range, quote: q };
}

const REMOVABLE = ['on_auction', 'awaiting_seller', 'unsold'];

// Итог проверки жалобы сотрудником (на экране ведущего — TXT-VED-28…31; prototype.md, 8.3):
//   lot_removed — «Снят сотрудником» из «На торгах», «Ожидает решения продавца», «Не продан» (FR-ADM-033), ставки идущих торгов
//     аннулированы (FR-AUC-017); продавцу — причина (FR-NTF-027), участникам со ставками — торги отменены (FR-NTF-026);
//   media_hidden, question_hidden, rejected — отметка «скрыт по жалобе» снята (FR-LOT-051, FR-LOT-063, FR-ADM-035); если торги шли —
//     окончание через остаток на момент скрытия, не меньше 1 часа; продавцу — лот снова виден и новое окончание (FR-NTF-072),
//     участникам со ставками и отметками — новое окончание (FR-NTF-082); у лота «В сделке» — без торгов (TXT-C02-N072-SHOW-DEAL).
//     Что скрывается (О-59; prototype.md, 8.3): media_hidden — первый снимок «Фото спереди» (lot.hiddenMedia; покупатели его не видят,
//     FR-LOT-086, buyerReportAnswers); question_hidden — последний видимый вопрос с ответом (q.hiddenByStaff; FR-QNA-012) — вопросов нет,
//     итог не принят: no_questions (TXT-VED-113).
//   Автору жалобы — итог (FR-NTF-038).
// a: { lotId, result, reasonTextId?, at }. Причины: no_lot, no_complaint, in_deal («лот снят» у лота «В сделке», FR-LOT-063), ended («лот
// снят» из другого состояния), no_questions.
export function resolveComplaint(world, a, p) {
  const lot = findLot(world, a.lotId);
  if (!lot) return fail(world, 'no_lot');
  const pending = pendingComplaint(lot);
  if (!pending) return fail(world, 'no_complaint');
  const shown = visibleQuestions(lot);
  if (a.result === 'question_hidden' && !shown.length) return fail(world, 'no_questions');
  const closed = Object.assign({}, pending, { result: a.result, decidedAt: a.at });
  const complaints = lot.complaints.slice(0, -1).concat([closed]);
  const author = { at: a.at, kind: 'complaint_result', lotId: lot.id, to: [pending.by], result: a.result };
  const bidders = unique(lot.bids.map(function (b) { return b.bidderId; }));
  let next;
  let notes;
  if (a.result === 'lot_removed') {
    // Лот «В сделке» снять нельзя (FR-LOT-063, FR-ADM-033) — своя причина in_deal (на экране ведущего TXT-VED-115; prototype.md, 8.3, 8.7).
    if (lot.state === 'in_deal') return fail(world, 'in_deal');
    if (REMOVABLE.indexOf(lot.state) < 0) return fail(world, 'ended');
    const wasAuction = lot.state === 'on_auction';
    next = Object.assign({}, lot, {
      state: 'withdrawn_staff', stateAt: a.at, withdrawReasonTextId: a.reasonTextId, complaints: complaints, hidden: false, remainingAtHideMs: null,
      bids: wasAuction ? [] : lot.bids, utilMarks: wasAuction ? [] : lot.utilMarks,
      annulledBids: (lot.annulledBids || []).concat(wasAuction ? lot.bids : [])
    });
    notes = [{ at: a.at, kind: 'lot_withdrawn_staff', lotId: lot.id, to: [lot.sellerId], reasonTextId: a.reasonTextId },
      wasAuction ? { at: a.at, kind: 'auction_cancelled', lotId: lot.id, to: bidders } : null, author];
  } else {
    next = Object.assign({}, lot, { hidden: false, remainingAtHideMs: null, complaints: complaints });
    if (a.result === 'media_hidden') {
      const front = (((lot.report || {}).answers || {})[HIDDEN_MEDIA_STEP] || {}).media || [];
      const already = (lot.hiddenMedia || []).some(function (x) { return x.stepId === HIDDEN_MEDIA_STEP && x.index === 0; });
      if (front.length && !already) next.hiddenMedia = (lot.hiddenMedia || []).concat([{ stepId: HIDDEN_MEDIA_STEP, index: 0 }]);
    }
    if (a.result === 'question_hidden') {
      const target = shown[shown.length - 1].id;
      next.questions = lot.questions.map(function (q) { return q.id === target ? Object.assign({}, q, { hiddenByStaff: true, hiddenAt: a.at }) : q; });
    }
    notes = [author];
    if (lot.state === 'in_deal') {
      notes = [{ at: a.at, kind: 'lot_shown', lotId: lot.id, to: [lot.sellerId], inDeal: true }, author];
    } else if (lot.state === 'on_auction') {
      // Остаток на момент скрытия; если его нет (лот прежней формы) — по окончанию и моменту скрытия, а не 0: наименьший остаток в 1 час
      // подставляется, только когда остаток меньше часа (FR-LOT-051; prototype.md, 9.21; замечание LD-01).
      const remaining = lot.remainingAtHideMs !== null && lot.remainingAtHideMs !== undefined ? lot.remainingAtHideMs
        : Math.max(lot.endsAt - (lot.hiddenAt || a.at), 0);
      const end = Auction.resumeAfterComplaint({ outcome: a.result, decidedAt: a.at, remainingMs: remaining }, p);
      next = Object.assign(next, { endsAt: end, resumedAt: a.at, extended: false });
      notes = [{ at: a.at, kind: 'lot_shown', lotId: lot.id, to: [lot.sellerId], endsAt: end },
        { at: a.at, kind: 'auction_resumed', lotId: lot.id, to: unique(bidders.concat(lot.utilMarks)), endsAt: end }, author];
    }
  }
  const w = addNotices(withLot(world, next), notes);
  const userIds = unique([lot.sellerId, pending.by].concat(bidders, lot.utilMarks));
  return { ok: true, world: w, lot: next, lotIds: [lot.id], userIds: userIds };
}
