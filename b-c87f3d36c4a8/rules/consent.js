// Отзыв согласия на обработку персональных данных (prototype.md, раздел 2.1, UF-C02, UF-C04; доменная модель,
// «Отзыв согласия»). Чистая функция: принимает учебный мир и возвращает новый, старый не меняет.
//
// Что делает отзыв (по требованиям; правило одно с блокировкой, D-123):
//   - записывает отзыв и его время (FR-REG-011); версии текста согласия в прототипе нет — согласие учебное;
//   - ставки отозвавшего в идущих торгах аннулируются, лидер и цена — по оставшимся ставкам (FR-REG-055); если
//     ставок не осталось — торги без ставок (FR-REG-069); новый лидер уведомлён (FR-NTF-028);
//   - его отметки «только на утилизацию» в идущих торгах сняты (FR-REG-064);
//   - идущие торги по его лотам отменены со всеми ставками, лот «Закрыт» (FR-REG-058, FR-REG-060); участники со
//     ставками уведомлены (FR-NTF-026);
//   - его лот, ждущий его решения, «Закрыт» без сделки (FR-REG-061); автор лучшей ставки уведомлён (FR-NTF-022);
//   - в лоте, ждущем решения продавца, аннулируются все его ставки; если среди них была лучшая — решение по лучшей
//     ставке другого участника в прежний срок (FR-REG-063; FR-NTF-085, FR-NTF-086), других ставок нет — «Не продан»
//     (FR-REG-070; FR-NTF-087).
// Сделки не трогаются: сделки с поступившими деньгами и «Ожидает оплаты» доводятся до конца (FR-REG-056, FR-REG-062).
// Аннулированные ставки лежат в lot.annulledBids — так их видел бы сотрудник площадки (AT-REG-041).
//
// Виды уведомлений: became_leader (priceK), auction_cancelled, no_deal (variant: 'closed'), decision_moved (priceK, until),
// decision_on_your_bid (until), unsold_bids_annulled — с номером, категорией и продавцом лота (rules/notices.js).
// Получатели — другие стороны, а не отозвавший. Блокировка (blockUser ниже) делает то же по требованиям блокировки и добавляет
// уведомление самому заблокированному — вид blocked (reasonTextId), без лота.

function lastBidder(bids) {
  return bids.length ? bids[bids.length - 1].bidderId : null;
}

function split(bids, userId) {
  return {
    keep: bids.filter(function (b) { return b.bidderId !== userId; }),
    drop: bids.filter(function (b) { return b.bidderId === userId; })
  };
}

function bidders(bids) {
  const out = [];
  bids.forEach(function (b) { if (out.indexOf(b.bidderId) < 0) out.push(b.bidderId); });
  return out;
}

// Согласие при входе (SCR-V02-E02; FR-REG-009, FR-REG-010): отметка на экране входа — согласие, которое пользователь даёт;
// записывается его время (версии текста согласия в прототипе нет). Если согласие было отозвано — по FR-REG-096 и FR-REG-097
// (docs/05-ux/requirements-changes.md, раздел 22.4; решено D-244, пункт 1 (прочтение оркестратором ответа «все утверждаю»; владельцу
// названо)): с этого входа
// согласие больше не считается отозванным, запись об отзыве (consentRevokedAt) остаётся; блокировка, если есть, остаётся;
// то, что изменилось при отзыве (аннулированные ставки, снятые отметки, закрытые лоты), не возвращается — мир не трогается.
// Сценарии — заготовка AT-REG-190…194 (requirements-changes-tests.md, раздел 12).
export function consentOnLogin(world, userId, at) {
  return Object.assign({}, world, { users: world.users.map(function (u) {
    return u.id === userId ? Object.assign({}, u, { consentAt: at, consentRevoked: false }) : u;
  }) });
}

export function revokeConsent(world, userId, at) {
  const user = world.users.filter(function (u) { return u.id === userId; })[0];
  if (!user) return { ok: false, reason: 'no_user', world: world, lotIds: [], userIds: [] };
  if (user.consentRevoked) return { ok: false, reason: 'already_revoked', world: world, lotIds: [], userIds: [] };
  return withdrawUser(world, userId, at, { reason: 'consent_revoked', dropMarks: true }, function (u) {
    return Object.assign({}, u, { consentRevoked: true, consentRevokedAt: at });
  }, []);
}

// Блокировка пользователя сотрудником (на экране ведущего — TXT-VED-66, prototype.md, 8.6; решение оркестратора О-71; замечание SC-08).
// Правило одно с отзывом согласия (D-123), по требованиям блокировки:
//   - ставки заблокированного в идущих торгах аннулируются, лидер и цена — по оставшимся (FR-BLK-015; FR-AUC-046; FR-NTF-028);
//     окончание торгов не сдвигается (AT-BLK-036); его отметки «только на утилизацию» в идущих торгах сняты (FR-BLK-033, D-144,
//     AT-BLK-073; правило одно с отзывом согласия, FR-REG-064; исправлено шагом Б1 — прежде блокировка их не снимала);
//   - идущие торги по его лотам отменены со всеми ставками, лот «Закрыт» (FR-BLK-016; FR-NTF-026);
//   - его лот, ждущий его решения, «Закрыт» без сделки (FR-BLK-017; FR-NTF-022);
//   - в лоте, ждущем решения продавца, аннулируются все его ставки; лучшая — решение по лучшей ставке другого участника в прежний
//     срок, других нет — «Не продан» (FR-BLK-029, FR-BLK-030; FR-NTF-085…FR-NTF-087);
//   - записаны причина (номер текста TXT-COM-BLOCKED-WHY-…), кто поставил и время (FR-BLK-008); заблокированному — уведомление
//     «Учётная запись заблокирована. Причина: …» (вид blocked, FR-NTF-065).
// Сделки не трогаются: что можно по ним, решает FR-BLK-022 (экраны сделки). Лоты закрыты с closedReason: 'blocked'.
export function blockUser(world, userId, at, reasonTextId) {
  const user = world.users.filter(function (u) { return u.id === userId; })[0];
  if (!user) return { ok: false, reason: 'no_user', world: world, lotIds: [], userIds: [] };
  if (user.blocked) return { ok: false, reason: 'already_blocked', world: world, lotIds: [], userIds: [] };
  return withdrawUser(world, userId, at, { reason: 'blocked', dropMarks: true }, function (u) {
    return Object.assign({}, u, { blocked: true, blockReasonId: reasonTextId, blockedAt: at, blockedBy: 'staff' });
  }, [{ at: at, kind: 'blocked', to: [userId], reasonTextId: reasonTextId }]);
}

// Общее у отзыва согласия и блокировки: ставки, лоты, решения продавца, уведомления другим сторонам. o: { reason, dropMarks };
// patchUser — новая запись пользователя; own — уведомления самому пользователю (без лота).
function withdrawUser(world, userId, at, o, patchUser, own) {
  const notes = [];
  const lotIds = [];
  // Суммы и сроки — снимком в момент отзыва: уведомление — неподвижный текст (rules/notices.js).
  function note(kind, lot, to, extra) {
    if (to.length) notes.push(Object.assign({ at: at, kind: kind, lotId: lot.id, number: lot.number, categoryId: lot.categoryId, sellerId: lot.sellerId, to: to }, extra || {}));
  }

  const lots = world.lots.map(function (lot) {
    const own = lot.sellerId === userId;
    const annulled = (lot.annulledBids || []).slice();
    // closedFrom — из какого состояния лот закрыт: идущие торги отменены (SCR-S08, states.other) или лот закрыт без сделки
    // в решении продавца (FR-REG-061; SCR-S09, no_access).
    if (lot.state === 'on_auction' && own) {
      lotIds.push(lot.id);
      note('auction_cancelled', lot, bidders(lot.bids));
      return Object.assign({}, lot, { state: 'closed', closedAt: at, closedReason: o.reason, closedFrom: 'on_auction', bids: [], utilMarks: [],
        annulledBids: annulled.concat(lot.bids) });
    }
    if (lot.state === 'awaiting_seller' && own) {
      lotIds.push(lot.id);
      note('no_deal', lot, lastBidder(lot.bids) ? [lastBidder(lot.bids)] : [], { variant: 'closed' });
      return Object.assign({}, lot, { state: 'closed', closedAt: at, closedReason: o.reason, closedFrom: 'awaiting_seller' });
    }
    if (lot.state === 'on_auction') {
      const s = split(lot.bids, userId);
      const marks = o.dropMarks ? lot.utilMarks.filter(function (b) { return b !== userId; }) : lot.utilMarks;
      if (!s.drop.length && marks.length === lot.utilMarks.length) return lot;
      lotIds.push(lot.id);
      const wasLeader = lastBidder(lot.bids) === userId;
      if (wasLeader && s.keep.length) note('became_leader', lot, [lastBidder(s.keep)], { priceK: s.keep[s.keep.length - 1].amountK });
      return Object.assign({}, lot, { bids: s.keep, utilMarks: marks, annulledBids: annulled.concat(s.drop) });
    }
    if (lot.state === 'awaiting_seller') {
      const s = split(lot.bids, userId);
      if (!s.drop.length) return lot;
      lotIds.push(lot.id);
      const wasBest = lastBidder(lot.bids) === userId;
      if (!wasBest) return Object.assign({}, lot, { bids: s.keep, annulledBids: annulled.concat(s.drop) });
      if (!s.keep.length) {
        note('unsold_bids_annulled', lot, [lot.sellerId]);
        return Object.assign({}, lot, { state: 'unsold', bids: [], annulledBids: annulled.concat(s.drop), outcome: { kind: 'bids_annulled', at: at } });
      }
      const best = s.keep[s.keep.length - 1];
      note('decision_moved', lot, [lot.sellerId], { priceK: best.amountK, until: lot.decisionUntil });
      note('decision_on_your_bid', lot, [best.bidderId], { until: lot.decisionUntil });
      // decisionMovedAt — решение перенесено на другую ставку (SCR-S09, states.error: «Прежняя лучшая ставка аннулирована…»).
      return Object.assign({}, lot, { bids: s.keep, annulledBids: annulled.concat(s.drop), decisionMovedAt: at,
        outcome: Object.assign({}, lot.outcome || {}, { buyerId: best.bidderId, priceK: best.amountK }) });
    }
    return lot;
  });

  const users = world.users.map(function (u) {
    return u.id === userId ? patchUser(u) : u;
  });

  const seq = Object.assign({}, world.seq || {});
  const notifications = (world.notifications || []).slice();
  const userIds = [userId];
  notes.concat(own).forEach(function (n) {
    seq.notification = (seq.notification || 0) + 1;
    notifications.push(Object.assign({ id: 'N' + seq.notification }, n));
    n.to.forEach(function (u) { if (userIds.indexOf(u) < 0) userIds.push(u); });
  });

  return {
    ok: true,
    world: Object.assign({}, world, { users: users, lots: lots, notifications: notifications, seq: seq }),
    lotIds: lotIds,
    userIds: userIds
  };
}
