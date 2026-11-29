// Действия по времени без участия человека (prototype.md, раздел 5; FR-ADM-018). Выполняются в момент
// наступления каждого срока по часам площадки (оболочка просыпается по nextDueAt, ticker.js) и сразу после
// сдвига времени ведущим — по одному, в порядке наступления сроков; каждое даёт свои события и уведомления.
// Повторный прогон в тот же момент ничего не делает.
//
// Обработчик: { collect(world, now, p) -> [{ at, apply(world, p) -> { world, events } }] } — отдаёт действия
// со сроком at <= now; при now = Infinity — все свои будущие сроки (по ним nextDueAt будит оболочку).
// Событие: { at, kind, lotId?, dealId?, state? } — по lotId и dealId оболочка решает, касается ли оно экрана.
// Здесь — окончание торгов, конец срока решения продавца, 14 дней непроданного лота, 30 дней черновика и напоминания
// за сутки и за час (FR-NTF-024, FR-NTF-036, FR-NTF-037). Напоминание меняет мир (уведомление и отметка у лота), но не
// состояние: события у него нет, а оболочка применяет изменение мира и без событий (ticker.js).
// Сроки сделки (окно оплаты, срок вывоза, окно претензии и их напоминания) подключает следующая часть через
// registerDueHandler, когда появятся экраны сделки.
//
// Уведомления — rules/notices.js (виды и поля — там). Суммы и сроки в них — снимком в момент события.

import * as Auction from './rules/auction.js';
import * as Lots from './rules/lots.js';
import { pickupUntil } from './rules/deadlines.js';
import { totalToPay } from './rules/money.js';
import { lotUtilizable } from './rules/catalog.js';
import { addNotices } from './rules/notices.js';
import * as Deals from './rules/deals.js';
import { PARAMS } from './data/params.js';
import { CATALOG } from './data/catalog.js';
import * as CatalogFlags from './data/catalog-flags.js';

const MIN = 60 * 1000;
const H = 60 * MIN;

const handlers = [];

export function registerDueHandler(h) {
  handlers.push(h);
}

function replaceLot(world, lot) {
  return Object.assign({}, world, { lots: world.lots.map(function (l) { return l.id === lot.id ? lot : l; }) });
}

function lastBidder(lot) {
  return lot.bids && lot.bids.length ? lot.bids[lot.bids.length - 1].bidderId : null;
}

// FR-NTF-079, FR-UTL-002: строка об утилизации — только если категория принимается (у раздела — неизвестно, строки нет).
function utilizable(lot) {
  return lotUtilizable(CATALOG, CatalogFlags, lot.categoryId) === true;
}

// Итог торгов, который делает сделку обязательной (обязательная ставка, выкуп, потолок, согласие
// продавца): сделка и срок вывоза (FR-DEAL-004); обеим сторонам — «сделка обязательна» с ценой, суммой к списанию и сроком
// (FR-NTF-039, FR-NTF-040). Отказ продавца от ставки (FR-LOT-035): продавцу — «лот не продан» (FR-NTF-025), автору ставки —
// «сделки не будет» (FR-NTF-022). Используют и действия участника, и ведущий.
// FR-NTF-020 (AT-NTF-044, AT-NTF-045; шаг Б2): торги завершились — каждому участнику со ставками, кроме победителя (обязательная ставка,
// выкуп, потолок) и автора лучшей ставки, по которой решает продавец (FR-NTF-021), — «торги завершены, ваша ставка не победила».
function lostNotice(lot, outcome) {
  const to = [];
  (lot.bids || []).forEach(function (b) { if (b.bidderId !== outcome.buyerId && to.indexOf(b.bidderId) < 0) to.push(b.bidderId); });
  return { at: outcome.at, kind: 'auction_lost', lotId: lot.id, to: to };
}

export function applyOutcome(world, lot, outcome, p) {
  let w = replaceLot(world, lot);
  // Выкуп и потолок завершают торги в момент действия — «не победила» остальным со ставками здесь же (окончание по времени — ниже).
  if (outcome && (outcome.kind === 'buyout' || outcome.kind === 'ceiling')) w = addNotices(w, [lostNotice(lot, outcome)]);
  if (outcome && outcome.buyerId && (outcome.kind === 'binding' || outcome.kind === 'buyout' || outcome.kind === 'ceiling' || outcome.kind === 'seller_consent')) {
    // Сделка начинается в состоянии «Ожидает оплаты» (глоссарий; слово — TXT-S12-E01-1) с учебным списанием (rules/deals.js, createDeal).
    const made = Deals.createDeal(w, lot, outcome, p || PARAMS);
    const deal = made.deal;
    const until = pickupUntil(outcome.at, p || PARAMS);
    w = made.world;
    w = addNotices(w, [{ at: outcome.at, kind: 'deal_binding', lotId: lot.id, dealId: deal.id, to: [lot.sellerId, outcome.buyerId],
      priceK: outcome.priceK, totalK: totalToPay(outcome.priceK, lot.snapshot || p || PARAMS), pickupUntil: until }]);
  }
  if (outcome && outcome.kind === 'seller_rejected') {
    w = addNotices(w, [{ at: outcome.at, kind: 'seller_rejected', lotId: lot.id, to: [lot.sellerId], utilizable: utilizable(lot) },
      { at: outcome.at, kind: 'no_deal', variant: 'rejected', lotId: lot.id, to: lastBidder(lot) ? [lastBidder(lot)] : [] }]);
  }
  return w;
}

// FR-AUC-026, FR-LOT-031, FR-LOT-033: окончание торгов. Решение продавца — продавцу сумма и срок (FR-NTF-023), автору лучшей
// ставки — срок (FR-NTF-021); без ставок — продавцу «лот не продан» с числом отметок «только на утилизацию» (FR-NTF-025).
handlers.push({
  collect: function (world, now) {
    return world.lots.filter(function (l) { return Auction.isAuctionDue(l, now); }).map(function (l) {
      return {
        at: l.endsAt,
        apply: function (w, p) {
          const cur = w.lots.filter(function (x) { return x.id === l.id; })[0];
          const res = Auction.endAuction(cur);
          let next = applyOutcome(w, res.lot, res.outcome, p);
          if (res.outcome.kind === 'binding' || res.outcome.kind === 'seller_decision') next = addNotices(next, [lostNotice(cur, res.outcome)]);
          if (res.outcome.kind === 'seller_decision') {
            next = addNotices(next, [{ at: cur.endsAt, kind: 'auction_seller_decision', lotId: cur.id, to: [cur.sellerId, res.outcome.buyerId],
              priceK: res.outcome.priceK, until: res.outcome.decisionUntil }]);
          } else if (res.outcome.kind === 'no_bids') {
            next = addNotices(next, [{ at: cur.endsAt, kind: 'auction_no_bids', lotId: cur.id, to: [cur.sellerId], utilCount: cur.utilMarks.length, utilizable: utilizable(cur) }]);
          }
          return { world: next, events: [{ at: cur.endsAt, kind: 'auction_end', lotId: cur.id, outcome: res.outcome.kind, state: res.lot.state }] };
        }
      };
    });
  }
});

// FR-LOT-036: срок решения продавца прошёл — «Не продан»; продавцу — «лот не продан» (FR-NTF-025), автору ставки — «сделки не
// будет» (FR-NTF-022).
handlers.push({
  collect: function (world, now) {
    return world.lots.filter(function (l) { return Auction.isDecisionDue(l, now); }).map(function (l) {
      return {
        at: l.decisionUntil,
        apply: function (w) {
          const cur = w.lots.filter(function (x) { return x.id === l.id; })[0];
          const res = Auction.expireDecision(cur);
          let next = replaceLot(w, res.lot);
          next = addNotices(next, [{ at: cur.decisionUntil, kind: 'decision_expired', lotId: cur.id, to: [cur.sellerId], utilizable: utilizable(cur) },
            { at: cur.decisionUntil, kind: 'no_deal', variant: 'expired', lotId: cur.id, to: lastBidder(cur) ? [lastBidder(cur)] : [] }]);
          return { world: next, events: [{ at: cur.decisionUntil, kind: 'seller_decision_expired', lotId: cur.id, state: res.lot.state }] };
        }
      };
    });
  }
});

// FR-LOT-043: непроданный лот хранится 14 дней от перехода в «Не продан», затем «Закрыт» (rules/lots.js, unsoldCloseAt — тот же
// срок показывает SCR-S10-E03). Выставлен снова или закрыт продавцом — срока нет.
handlers.push({
  collect: function (world, now, p) {
    return world.lots.filter(function (l) {
      const end = Lots.unsoldCloseAt(l, p);
      return end !== null && now >= end;
    }).map(function (l) {
      const at = Lots.unsoldCloseAt(l, p);
      return {
        at: at,
        apply: function (w) {
          const cur = w.lots.filter(function (x) { return x.id === l.id; })[0];
          const lot = Object.assign({}, cur, { state: 'closed', closedAt: at });
          return { world: replaceLot(w, lot), events: [{ at: at, kind: 'unsold_closed', lotId: cur.id, state: 'closed' }] };
        }
      };
    });
  }
});

// FR-LOT-045, FR-ADM-018: черновик, который не меняли срок хранения (30 дней), удаляется вместе с фото и видео.
// Файлы в памяти вкладки стирает оболочка по событию (mediaIds).
handlers.push({
  collect: function (world, now, p) {
    return world.lots.filter(function (l) { return Lots.isDraftDue(l, now, p); }).map(function (l) {
      const at = Lots.draftDeleteAt(l, p);
      return {
        at: at,
        apply: function (w) {
          const r = Lots.expireDraft(w, l.id);
          // number — для строки экрана ведущего «что произошло»: лота в мире уже нет. Слова состояния у удалённого нет.
          return { world: r.world, events: [{ at: at, kind: 'draft_deleted', lotId: l.id, number: l.number, mediaIds: r.mediaIds }] };
        }
      };
    });
  }
});

// ---------------------------------------------------------------- напоминания за сутки и за час (D-073)
// Напоминание приходит один раз на каждый конец срока: у лота — отметка `reminders` с ключом «вид@конец@за сколько». Конец
// срока сдвинулся (черновик изменён — AT-NTF-068) — ключ другой, прежнее напоминание больше не придёт. Состояние сменилось
// (решение принято — AT-NTF-053, лот выставлен снова — AT-NTF-070) — напоминания нет.
//   draft_reminder    — за 24 ч и за 1 ч до удаления черновика (FR-NTF-036; AT-NTF-067);
//   unsold_reminder   — за 24 ч и за 1 ч до закрытия непроданного лота (FR-NTF-037; AT-NTF-069);
//   decision_reminder — за 1 ч до конца срока решения продавца (FR-NTF-024; «за сутки» совпадает с первым уведомлением FR-NTF-023,
//                       AT-NTF-052), со ставкой, по которой решает продавец сейчас (AT-NTF-136).
const REMINDERS = [
  { kind: 'draft_reminder', before: [24 * H, H], end: function (l, p) { return l.state === 'draft' && l.changedAt !== undefined ? Lots.draftDeleteAt(l, p) : null; },
    fields: function (l, end) { return { deleteAt: end }; } },
  { kind: 'unsold_reminder', before: [24 * H, H], end: function (l, p) { return Lots.unsoldCloseAt(l, p); },
    fields: function (l, end) { return { closeAt: end }; } },
  { kind: 'decision_reminder', before: [H], end: function (l) { return l.state === 'awaiting_seller' && l.decisionUntil ? l.decisionUntil : null; },
    fields: function (l, end) { return { until: end, priceK: l.bids.length ? l.bids[l.bids.length - 1].amountK : null }; } }
];

handlers.push({
  collect: function (world, now, p) {
    const out = [];
    world.lots.forEach(function (l) {
      REMINDERS.forEach(function (r) {
        const end = r.end(l, p);
        if (end === null || end === undefined) return;
        r.before.forEach(function (ms) {
          const at = end - ms;
          const key = r.kind + '@' + end + '@' + ms;
          if (at > now || (l.reminders || []).indexOf(key) >= 0) return;
          out.push({
            at: at,
            apply: function (w) {
              const cur = w.lots.filter(function (x) { return x.id === l.id; })[0];
              const lot = Object.assign({}, cur, { reminders: (cur.reminders || []).concat([key]) });
              const next = addNotices(replaceLot(w, lot), [Object.assign({ at: at, kind: r.kind, lotId: cur.id, to: [cur.sellerId] }, r.fields(cur, end))]);
              return { world: next, events: [] };
            }
          });
        });
      });
    });
    return out;
  }
});

// Сделки (шаг С4; rules/deals.js, collectDue): ответ «сразу прошло» учебного платежа через 2 с (prototype.md, 8.3), конец окна оплаты —
// «Отменена: не оплачена», конец срока вывоза — «Разбор срыва», конец нового срока — отмена по вине покупателя или разбор, конец окна
// претензии — «Исполнена», срок спора прошёл — отметка (спор открыт), напоминания за сутки и за час (FR-NTF-046, FR-NTF-048, FR-NTF-080).
handlers.push({ collect: Deals.collectDue });

// Момент ближайшего действия по времени после now — чтобы оболочка проснулась ровно в момент срока
// (раздел 5), а не на границе минуты. Обработчик отдаёт все свои сроки, если спросить его «на бесконечность»:
// collect(world, Infinity) — те же действия, что когда-нибудь наступят при неизменном мире.
export function nextDueAt(world, now, params) {
  const p = params || PARAMS;
  let next = null;
  handlers.forEach(function (h) {
    h.collect(world, Infinity, p).forEach(function (item) {
      if (item.at > now && (next === null || item.at < next)) next = item.at;
    });
  });
  return next;
}

export function runDue(world, now, params) {
  const p = params || PARAMS;
  let w = world;
  const events = [];
  for (let guard = 0; guard < 1000; guard += 1) {
    let next = null;
    handlers.forEach(function (h) {
      h.collect(w, now, p).forEach(function (item) { if (!next || item.at < next.at) next = item; });
    });
    if (!next) break;
    const r = next.apply(w, p);
    w = r.world;
    r.events.forEach(function (e) { events.push(e); });
  }
  return { world: w, events: events };
}
