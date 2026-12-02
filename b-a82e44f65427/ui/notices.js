// Слова уведомлений по виду (screens.yaml, SCR-C02-E01; design-system.md, CMP-32; texts.yaml, TXT-C02-N…). Без DOM: тот же
// разбор проверяется в node, а экран SCR-C02 строит из него строку списка. Своих слов здесь нет — только номера текстов.
//
// noticeSpec(n, viewerId, world) → null | { kind, role, textId, params, at, template, lot, extra, training, a11y, link }:
//   textId — основной текст «что произошло» (у каждого варианта — свой номер, texts.yaml 2026-11-29); params — значения подстановок
//     по порядку их первых появлений: строка, число, { money: копейки } (CMP-14) или DATE — место срока {срок} (CMP-12 без остатка;
//     at — сам срок; год — по моменту уведомления);
//   lot — { number, category } для строки TXT-C02-LOT «Лот № …, …» или null;
//   extra — дополнительные строки [{ textId, params }] в порядке правила texts.yaml (rules, «Уведомление»): TXT-C02-N025-2,
//     TXT-C02-N079, TXT-C02-N054-B-1 или -B-2;
//   training — ставится ли строка TXT-COM-TRAIN-2 (перечень уведомлений о деньгах — заметка TXT-COM-TRAIN-2; замечание SC-02);
//   a11y — подпись ссылки для программы чтения экрана { textId, params } (TXT-C02-E20-A11Y-LOT, -DEAL, -ADMIT; замечание SC-09) или
//     null — подписи для экрана, куда ведёт ссылка, в texts.yaml нет (профиль у вида blocked);
//   link — { screenId, arg } экрана лота, сделки, допуска или профиля (SCR-C02-E20).
// Порядок строк на экране: основной текст целиком → «Лот № …» → extra → учебная строка → «Открыть» (SCR-C02-E01; texts.yaml, rules).
// Роль получателя — продавец этого лота или покупатель.
// Вид без слов не выводится: NOTICE_TEXT_MISSING — виды, слова которых заданы группой вариантов без своих номеров. С 2026-11-29 таких
// видов нет: N022, N025, N038, N052, N054-B, N066, N067 получили номера на каждый вариант.

import { t, raw, fill, dealStateWord, cancelReason, handoverWord } from './text.js';
import { durationText } from './values.js';
import { nodeTitle } from '../rules/catalog.js';
import { CATALOG } from '../data/catalog.js';
import { formatDeadline } from '../time.js';
import { formatMoney } from './components.js';

export const DATE = Object.freeze({ noticePart: 'date' });

export const NOTICE_TEXT_MISSING = Object.freeze([]);

function money(k) { return { money: k }; }

// Текст вопроса в уведомлении (TXT-C02-N032, {вопрос}): после замены контактов (заметка FR-NTF-032; AT-NTF-063) — на месте контакта и
// адреса те же пометки, что на странице лота (TXT-S08-E05-HIDDEN-1, -2). Частей нет (уведомление создано без них) — null.
function questionText(n) {
  if (!n.segments || !n.segments.length) return null;
  return n.segments.map(function (s) {
    if (s.type === 'contact') return t('TXT-S08-E05-HIDDEN-1');
    if (s.type === 'address') return t('TXT-S08-E05-HIDDEN-2');
    return s.text;
  }).join('');
}

// Строка об утилизации (TXT-C02-N079; FR-NTF-079, FR-UTL-056) — только если категория лота принимается на утилизацию.
function utilLine(n) {
  return n.utilizable ? [{ textId: 'TXT-C02-N079', params: [] }] : [];
}

const COMPLAINT_TEXT = Object.freeze({ lot_removed: 'TXT-C02-N038-1', media_hidden: 'TXT-C02-N038-2', question_hidden: 'TXT-C02-N038-3', rejected: 'TXT-C02-N038-4' });
const NO_DEAL_TEXT = Object.freeze({ rejected: 'TXT-C02-N022-1', expired: 'TXT-C02-N022-2', closed: 'TXT-C02-N022-3' });

// Решение по спору (FR-NTF-052; TXT-C02-N052-…): продавцу и покупателю — свои слова о деньгах; после отказа принять технику при
// передаче (claimKind 'refusal') — новый срок забрать технику.
function disputeText(n, side) {
  if (n.result === 'fraud') return 'TXT-C02-N052-' + side + '-YES';
  return 'TXT-C02-N052-' + side + (n.claimKind === 'refusal' ? '-NO-REFUSE' : '-NO');
}

// Вид → { textId(n, role) | seller/buyer, params(n), deadline(n), extra(n), training, link }. Экраны ссылок: продавцу — свой лот SCR-S08,
// решение по ставке SCR-S09, непроданный лот SCR-S10, сделка SCR-S12, претензия SCR-S13; покупателю — карточка лота SCR-B02, победа и
// способ получения SCR-B05, оплата по ссылке SCR-B06, сделка SCR-B07, получение SCR-B08, претензия SCR-B09, допуск SCR-B04
// (flows.yaml, UF-C03, UF-S05, UF-S06, UF-B01; ссылки покупателя проверят авторы его экранов).
const KINDS = {
  deal_binding: {
    seller: { textId: 'TXT-C02-N040', params: function (n) { return [money(n.priceK), DATE]; }, deadline: function (n) { return n.pickupUntil; }, link: ['SCR-S12', 'deal'] },
    buyer: { textId: 'TXT-C02-N039', params: function (n) { return [money(n.priceK), money(n.totalK), DATE]; }, deadline: function (n) { return n.pickupUntil; }, training: true, link: ['SCR-B05', 'deal'] }
  },
  auction_seller_decision: {
    seller: { textId: 'TXT-C02-N023', params: function (n) { return [money(n.priceK), DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-S09', 'lot'] },
    buyer: { textId: 'TXT-C02-N021', params: function () { return [DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-B02', 'lot'] }
  },
  decision_reminder: { any: { textId: 'TXT-C02-N024', params: function (n) { return [money(n.priceK), DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-S09', 'lot'] } },
  decision_moved: { any: { textId: 'TXT-C02-N085', params: function (n) { return [money(n.priceK), DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-S09', 'lot'] } },
  decision_on_your_bid: { any: { textId: 'TXT-C02-N086', params: function () { return [DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-B02', 'lot'] } },
  // «Лот не продан» (FR-NTF-025, FR-NTF-079; UF-S06: SCR-C02 → SCR-S10; решение оркестратора О-69): вариант — своим номером; число
  // отметок «только на утилизацию» (TXT-C02-N025-2) — только у торгов без ставок, в том числе 0; строка об утилизации — если принимается.
  auction_no_bids: { any: { textId: 'TXT-C02-N025-NOBIDS', extra: function (n) { return [{ textId: 'TXT-C02-N025-2', params: [n.utilCount || 0] }].concat(utilLine(n)); }, link: ['SCR-S10', 'lot'] } },
  seller_rejected: { any: { textId: 'TXT-C02-N025-REJECTED', extra: utilLine, link: ['SCR-S10', 'lot'] } },
  decision_expired: { any: { textId: 'TXT-C02-N025-EXPIRED', extra: utilLine, link: ['SCR-S10', 'lot'] } },
  unsold_bids_annulled: { any: { textId: 'TXT-C02-N087', link: ['SCR-S10', 'lot'] } },
  // «Сделки по вашей ставке не будет» (FR-NTF-022): продавец отклонил, не решил в срок, лот закрыт (блокировка или отзыв согласия).
  no_deal: { any: { textId: function (n) { return NO_DEAL_TEXT[n.variant] || null; }, link: ['SCR-B02', 'lot'] } },
  became_leader: { any: { textId: 'TXT-C02-N028', params: function (n) { return [money(n.priceK)]; }, link: ['SCR-B02', 'lot'] } },
  // Шаг Б2 (FR-NTF-018…FR-NTF-020; UF-B03): ставку перебили — новая цена, наименьшая ставка и окончание; торги продлены впервые — новое
  // окончание; торги завершились, ставка не победила. Ссылка — карточка лота SCR-B02 (flows.yaml, UF-B03: SCR-C02 → SCR-B02).
  outbid: { any: { textId: 'TXT-C02-N018', params: function (n) { return [money(n.priceK), money(n.minK), DATE]; }, deadline: function (n) { return n.endsAt; }, link: ['SCR-B02', 'lot'] } },
  extended: { any: { textId: 'TXT-C02-N019', params: function () { return [DATE]; }, deadline: function (n) { return n.endsAt; }, link: ['SCR-B02', 'lot'] } },
  auction_lost: { any: { textId: 'TXT-C02-N020', link: ['SCR-B02', 'lot'] } },
  auction_cancelled: { any: { textId: 'TXT-C02-N026', link: ['SCR-B02', 'lot'] } },
  question: { any: { textId: 'TXT-C02-N032', params: function (n) { return [questionText(n), DATE]; }, deadline: function (n) { return n.endsAt; }, link: ['SCR-S08', 'lot'] } },
  answered: { any: { textId: 'TXT-C02-N033', link: ['SCR-B02', 'lot'] } },
  // Скрытие по жалобе и его снятие (FR-NTF-072): у лота «В сделке» — слова без торгов (FR-LOT-063; TXT-C02-N072-HIDE-DEAL, -SHOW-DEAL).
  lot_hidden: { any: { textId: function (n) { return n.inDeal ? 'TXT-C02-N072-HIDE-DEAL' : 'TXT-C02-N072-HIDE'; }, link: ['SCR-S08', 'lot'] } },
  lot_shown: { any: { textId: function (n) { return n.inDeal ? 'TXT-C02-N072-SHOW-DEAL' : 'TXT-C02-N072-SHOW'; },
    params: function (n) { return n.inDeal ? [] : [DATE]; }, deadline: function (n) { return n.inDeal ? null : n.endsAt; }, link: ['SCR-S08', 'lot'] } },
  auction_resumed: { any: { textId: 'TXT-C02-N082', params: function () { return [DATE]; }, deadline: function (n) { return n.endsAt; }, link: ['SCR-B02', 'lot'] } },
  lot_withdrawn_staff: { any: { textId: 'TXT-C02-N027', params: function (n) { return [t(n.reasonTextId)]; }, link: ['SCR-S08', 'lot'] } },
  // Итог жалобы — только её автору (FR-NTF-038): вариант — своим номером.
  complaint_result: { any: { textId: function (n) { return COMPLAINT_TEXT[n.result] || null; }, link: ['SCR-B02', 'lot'] } },
  draft_reminder: { any: { textId: 'TXT-C02-N036', params: function (n) { return [nodeTitle(CATALOG, n.categoryId), DATE]; }, deadline: function (n) { return n.deleteAt; }, link: ['SCR-S08', 'lot'] } },
  unsold_reminder: { any: { textId: 'TXT-C02-N037', params: function () { return [DATE]; }, deadline: function (n) { return n.closeAt; }, link: ['SCR-S10', 'lot'] } },
  // FR-NTF-094: правила уже приняты — «вы допущены»; ещё нет — «осталось принять правила» (признак — в момент отметки).
  admitted: { any: { textId: function (n) { return n.rulesAccepted ? 'TXT-C02-N094' : 'TXT-C02-N094-2'; }, noLot: true, link: ['SCR-B04', null] } },
  // FR-NTF-065 (prototype.md, 8.6; О-71): «Учётная запись заблокирована. Причина: {причина}.» — без лота; «Открыть» — профиль SCR-C01, где
  // блокировка и причина (UF-C04, первый шаг). Подпись ссылки — «Открыть профиль» (TXT-C02-E20-A11Y-PROFILE; замечание RG-01, шаг Г1).
  blocked: { any: { textId: 'TXT-C02-N065-ON', params: function (n) { return [n.reasonTextId ? t(n.reasonTextId) : null]; }, noLot: true, link: ['SCR-C01', null] } },

  // ---- сделка (шаг С4; rules/deals.js).
  deal_paid: { seller: { textId: 'TXT-C02-N044', params: function () { return [DATE]; }, deadline: function (n) { return n.pickupUntil; }, training: true, link: ['SCR-S12', 'deal'] } },
  charge_ok: { buyer: { textId: 'TXT-C02-N043', params: function (n) { return [money(n.totalK)]; }, training: true, link: ['SCR-B07', 'deal'] } },
  charge_declined: { buyer: { textId: 'TXT-C02-N045', params: function (n) { return [t(n.reasonTextId), money(n.totalK), DATE]; }, deadline: function (n) { return n.until; }, training: true, link: ['SCR-B06', 'deal'] } },
  // FR-NTF-090, FR-PAY-033 (шаг Б2): оплата пришла после отмены — «Возврат отправлен» и сумма; уведомление о деньгах — с учебной строкой
  // (перечень заметки TXT-COM-TRAIN-2); ссылка — оплата по ссылке SCR-B06, где тот же итог (SCR-B06 states.other).
  late_payment_refund: { buyer: { textId: 'TXT-C02-N090', params: function (n) { return [money(n.amountK)]; }, training: true, link: ['SCR-B06', 'deal'] } },
  pay_reminder: { buyer: { textId: 'TXT-C02-N046', params: function (n) { return [money(n.totalK), DATE]; }, deadline: function (n) { return n.until; }, training: true, link: ['SCR-B06', 'deal'] } },
  method_chosen: { seller: { textId: 'TXT-C02-N073', params: function (n) { return [handoverWord(n.method)]; }, link: ['SCR-S12', 'deal'] } },
  contacts_open: {
    seller: { textId: 'TXT-C02-N047', link: ['SCR-S12', 'deal'] },
    buyer: { textId: 'TXT-C02-N047', link: ['SCR-B07', 'deal'] }
  },
  pickup_reminder: {
    seller: { textId: 'TXT-C02-N048-S', params: function () { return [DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-S12', 'deal'] },
    // Покупателю, выбравшему «продавец привезёт сам», — «Получить технику нужно до …» (TXT-C02-N048-B-SELLER; замечание LA-03): способ —
    // снимком в уведомлении (rules/deals.js, REMINDERS).
    buyer: { textId: function (n) { return n.method === 'seller_delivers' ? 'TXT-C02-N048-B-SELLER' : 'TXT-C02-N048-B'; }, params: function () { return [DATE]; },
      deadline: function (n) { return n.until; }, link: ['SCR-B07', 'deal'] }
  },
  handed_over: { buyer: { textId: 'TXT-C02-N049', params: function () { return [DATE]; }, deadline: function (n) { return n.claimUntil; }, link: ['SCR-B08', 'deal'] } },
  claim_reminder: { buyer: { textId: 'TXT-C02-N080-B', params: function () { return [DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-B08', 'deal'] } },
  claim_filed: { seller: { textId: 'TXT-C02-N051', params: function (n) { return [t(n.caseTextId)]; }, link: ['SCR-S13', 'deal'] } },
  // FR-NTF-052: решение по спору — продавцу на экран претензии SCR-S13, покупателю — SCR-B09. Все шесть — уведомления о деньгах.
  dispute_decided: {
    seller: { textId: function (n) { return disputeText(n, 'S'); }, params: function (n) {
      if (n.result === 'fraud') return [];
      return n.claimKind === 'refusal' ? [DATE] : [money(n.priceK)];
    }, deadline: function (n) { return n.result !== 'fraud' && n.claimKind === 'refusal' ? n.until : null; }, training: true, link: ['SCR-S13', 'deal'] },
    buyer: { textId: function (n) { return disputeText(n, 'B'); }, params: function (n) {
      if (n.result === 'fraud') return [money(n.refundK)];
      return n.claimKind === 'refusal' ? [DATE] : [];
    }, deadline: function (n) { return n.result !== 'fraud' && n.claimKind === 'refusal' ? n.until : null; }, training: true, link: ['SCR-B09', 'deal'] }
  },
  review_started: {
    seller: { textId: 'TXT-C02-N053', params: function () { return [DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-S12', 'deal'] },
    buyer: { textId: 'TXT-C02-N053', params: function () { return [DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-B07', 'deal'] }
  },
  // FR-NTF-054: у покупателя вторая строка — что вернётся (TXT-C02-N054-B-1, с учебной строкой) или что списаний не было (-B-2, без неё).
  deal_cancelled: {
    seller: { textId: 'TXT-C02-N054', params: function (n) { return [dealStateWord(n.state), cancelReason(n.cause, n.fraudCaseTextId)]; }, link: ['SCR-S12', 'deal'] },
    buyer: { textId: 'TXT-C02-N054', params: function (n) { return [dealStateWord(n.state), cancelReason(n.cause, n.fraudCaseTextId)]; },
      extra: function (n) { return n.refundK !== null && n.refundK !== undefined ? [{ textId: 'TXT-C02-N054-B-1', params: [money(n.refundK)] }] : [{ textId: 'TXT-C02-N054-B-2', params: [] }]; },
      training: function (n) { return n.refundK !== null && n.refundK !== undefined; }, link: ['SCR-B07', 'deal'] }
  },
  strike: {
    seller: { textId: 'TXT-C02-N064', params: function (n) { return [n.dealNumber, cancelReason(n.cause, n.fraudCaseTextId)]; }, link: ['SCR-S12', 'deal'] },
    buyer: { textId: 'TXT-C02-N064', params: function (n) { return [n.dealNumber, cancelReason(n.cause, n.fraudCaseTextId)]; }, link: ['SCR-B07', 'deal'] }
  },
  fraud_pickup: { seller: { textId: 'TXT-C02-N069', params: function () { return [DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-S13', 'deal'] } },
  fraud_pickup_reminder: { seller: { textId: 'TXT-C02-N080-S', params: function () { return [DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-S13', 'deal'] } },
  payout_sent: { seller: { textId: 'TXT-C02-N055', params: function (n) { return [money(n.priceK)]; }, training: true, link: ['SCR-S12', 'deal'] } },
  payout_paid: { seller: { textId: 'TXT-C02-N057', params: function (n) { return [money(n.amountK)]; }, training: true, link: ['SCR-S12', 'deal'] } },
  // FR-NTF-066: продавцу — TXT-C02-N066-S «Покупатель предлагает…», покупателю — -B «Продавец предлагает…»; {продление_вывоза} — снимок.
  extension_proposed: {
    seller: { textId: 'TXT-C02-N066-S', params: function (n) { return [durationText(n.extendMs), DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-S12', 'deal'] },
    buyer: { textId: 'TXT-C02-N066-B', params: function (n) { return [durationText(n.extendMs), DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-B07', 'deal'] }
  },
  extension_rejected: {
    seller: { textId: 'TXT-C02-N089', params: function () { return [DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-S12', 'deal'] },
    buyer: { textId: 'TXT-C02-N089', params: function () { return [DATE]; }, deadline: function (n) { return n.until; }, link: ['SCR-B07', 'deal'] }
  },
  // FR-NTF-067: отметку сделала другая сторона; продавцу — TXT-C02-N067-S-…, покупателю — -B-…, вид отметки — своим номером.
  other_marked: {
    seller: { textId: function (n) { return n.markKind === 'no_show' ? 'TXT-C02-N067-S-NOSHOW' : 'TXT-C02-N067-S-NOANSWER'; }, link: ['SCR-S12', 'deal'] },
    buyer: { textId: function (n) { return n.markKind === 'no_show' ? 'TXT-C02-N067-B-NOSHOW' : 'TXT-C02-N067-B-NOANSWER'; }, link: ['SCR-B07', 'deal'] }
  },
  // FR-NTF-029: лот снова на торгах после отмены по вине покупателя — страница лота.
  relaunched: { seller: { textId: 'TXT-C02-N029', link: ['SCR-S08', 'lot'] } }
};

// Подпись ссылки «Открыть» для программы чтения экрана (TXT-C02-E20, заметка): лот — SCR-S08, SCR-S09, SCR-S10, SCR-B02; сделка, претензия,
// оплата и выбор способа — экраны сделки; допуск — SCR-B04; профиль — SCR-C01 (TXT-C02-E20-A11Y-PROFILE, screens.yaml SCR-C02-E20; RG-01).
const LOT_LINK_SCREENS = ['SCR-S08', 'SCR-S09', 'SCR-S10', 'SCR-B02'];

function linkLabel(link, lot) {
  if (link[0] === 'SCR-B04') return { textId: 'TXT-C02-E20-A11Y-ADMIT', params: [] };
  if (link[0] === 'SCR-C01') return { textId: 'TXT-C02-E20-A11Y-PROFILE', params: [] };
  if (!lot) return null;
  if (LOT_LINK_SCREENS.indexOf(link[0]) >= 0) return { textId: 'TXT-C02-E20-A11Y-LOT', params: [lot.number] };
  if (link[1] === 'deal') return { textId: 'TXT-C02-E20-A11Y-DEAL', params: [lot.number] };
  return null;
}

// Поля вида нет (уведомление создано без снимка суммы или срока) — слов не придумываем, уведомление не выводится.
function valid(v) {
  if (v === DATE) return true;
  if (v && typeof v === 'object') return typeof v.money === 'number';
  return v !== null && v !== undefined;
}

export function noticeSpec(n, viewerId, world) {
  if (!n || NOTICE_TEXT_MISSING.indexOf(n.kind) >= 0 || !Object.prototype.hasOwnProperty.call(KINDS, n.kind)) return null;
  const def = KINDS[n.kind];
  const role = n.sellerId && viewerId === n.sellerId ? 'seller' : 'buyer';
  const d = def.any || def[role];
  if (!d) return null;
  let lot = null;
  if (!d.noLot) {
    const category = nodeTitle(CATALOG, n.categoryId);
    // Лота без номера или без узла каталога нет в учебном мире (тест «SA-01»); такое уведомление не выводится, экран не падает.
    if (!n.number || !category) return null;
    lot = { number: n.number, category: category };
  }
  const textId = typeof d.textId === 'function' ? d.textId(n) : d.textId;
  if (!textId) return null;
  const params = d.params ? d.params(n) : [];
  if (!params.every(valid)) return null;
  const at = d.deadline ? d.deadline(n) : null;
  if (params.indexOf(DATE) >= 0 && (at === null || at === undefined)) return null;
  const extra = d.extra ? d.extra(n) : [];
  if (!extra.every(function (x) { return x.params.every(valid); })) return null;
  const arg = d.link[1] === 'deal' ? n.dealId : (d.link[1] === 'lot' ? n.lotId : null);
  if (d.link[1] && !arg) return null;
  return {
    kind: n.kind, role: role, textId: textId, params: params, at: at === undefined ? null : at, template: null,
    lot: lot, extra: extra, training: typeof d.training === 'function' ? !!d.training(n) : !!d.training,
    a11y: linkLabel(d.link, lot), link: { screenId: d.link[0], arg: arg }
  };
}

function valueText(v, spec, n) {
  if (v === DATE) return formatDeadline(spec.at, n.at);
  if (v && typeof v === 'object' && 'money' in v) return formatMoney(v.money);
  return v;
}

// Слова «что произошло» строкой (для проверок и подписи): сумма — CMP-14, срок — TXT-DL-01 без остатка, год — по моменту уведомления.
export function noticeText(spec, n) {
  return fill(spec.template || raw(spec.textId), spec.params.map(function (v) { return valueText(v, spec, n); }), spec.textId);
}

// Все строки уведомления по порядку правила texts.yaml (для проверок): основной текст, «Лот № …», дополнительные, учебная.
export function noticeLines(spec, n) {
  const out = [noticeText(spec, n)];
  if (spec.lot) out.push(lotLine(spec));
  spec.extra.forEach(function (x) { out.push(t(x.textId, x.params.map(function (v) { return valueText(v, spec, n); }))); });
  if (spec.training) out.push(t('TXT-COM-TRAIN-2'));
  return out;
}

// Строка «Лот № {номер_лота}, {категория}.» (TXT-C02-LOT).
export function lotLine(spec) {
  return t('TXT-C02-LOT', [spec.lot.number, spec.lot.category]);
}
