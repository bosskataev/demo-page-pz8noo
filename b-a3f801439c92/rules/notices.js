// Уведомления учебного мира (screens.yaml, SCR-C02; FR-NTF-001, FR-NTF-015). Чистые функции: принимают мир и возвращают
// новый, старый не меняют. Слова уведомлений здесь не выбираются — их ставит экран SCR-C02 по виду (ui/notices.js).
//
// Уведомление: { id, at, kind, to: [userId], lotId?, dealId?, number?, categoryId?, sellerId?, …поля вида }.
// Номер лота, категория и продавец записываются в момент создания (addNotice): уведомление — неподвижный текст, а лот
// потом может измениться или исчезнуть (черновик удалён по сроку). Суммы и сроки вида — тоже снимком в момент события.
//
// Виды и их поля (кто создаёт):
//   deal_binding            priceK, totalK, pickupUntil, dealId — продавцу и покупателю (scheduler.applyOutcome; FR-NTF-039, FR-NTF-040)
//   auction_seller_decision priceK, until — продавцу и автору лучшей ставки (scheduler; FR-NTF-023, FR-NTF-021)
//   auction_no_bids         utilCount, utilizable — продавцу (scheduler; FR-NTF-025, FR-NTF-079)
//   decision_expired        utilizable — продавцу; no_deal { variant: 'expired' } — автору ставки (scheduler; FR-NTF-025, FR-NTF-022)
//   seller_rejected         utilizable — продавцу; no_deal { variant: 'rejected' } — автору ставки (scheduler.applyOutcome)
//   no_deal                 variant: 'rejected' | 'expired' | 'closed' (FR-NTF-022; 'closed' — rules/consent.js)
//   became_leader           priceK (FR-NTF-028); auction_cancelled (FR-NTF-026); decision_moved priceK, until (FR-NTF-085);
//   decision_on_your_bid    until (FR-NTF-086); unsold_bids_annulled (FR-NTF-087) — rules/consent.js, rules/live.js
//   admitted                rulesAccepted (FR-NTF-094) — экран ведущего (lead.js, admitWorld)
//   blocked                 reasonTextId — заблокированному, без лота (FR-NTF-065) — rules/consent.js, blockUser
//   question                endsAt — продавцу (FR-NTF-032); answered — автору вопроса (FR-NTF-033) — rules/live.js
//   lot_hidden, lot_shown   endsAt — продавцу (FR-NTF-072); auction_resumed endsAt — участникам (FR-NTF-082);
//   complaint_result        result — автору жалобы (FR-NTF-038); lot_withdrawn_staff reasonTextId — продавцу (FR-NTF-027) — rules/live.js
//   draft_reminder          deleteAt (FR-NTF-036); unsold_reminder closeAt (FR-NTF-037); decision_reminder priceK, until (FR-NTF-024) — scheduler
//   outbid                  priceK, minK, endsAt — перебитому лидеру (FR-NTF-018); extended endsAt — при первом продлении участникам со ставками,
//                           кроме автора и перебитого (FR-NTF-019) — rules/live.js, bidByUser (шаг Б2)
//   auction_lost            — участникам со ставками, кроме победителя и автора лучшей ставки в решении продавца (FR-NTF-020) — scheduler
//   late_payment_refund     amountK, dealId — оплата пришла после отмены, возврат отправлен (FR-NTF-090, FR-PAY-033) — rules/deals.js

function lotById(world, id) {
  return (world.lots || []).filter(function (l) { return l.id === id; })[0] || null;
}

export function addNotice(world, n) {
  const seq = Object.assign({}, world.seq || {});
  seq.notification = (seq.notification || 0) + 1;
  const lot = n.lotId ? lotById(world, n.lotId) : null;
  const item = Object.assign({ id: 'N' + seq.notification }, n);
  if (lot) {
    if (item.number === undefined) item.number = lot.number;
    if (item.categoryId === undefined) item.categoryId = lot.categoryId;
    if (item.sellerId === undefined) item.sellerId = lot.sellerId;
  }
  return Object.assign({}, world, { seq: seq, notifications: (world.notifications || []).concat([item]) });
}

// Несколько уведомлений подряд; пустые получатели — уведомления нет.
export function addNotices(world, list) {
  let w = world;
  list.forEach(function (n) { if (n && n.to && n.to.length) w = addNotice(w, n); });
  return w;
}

function seqOf(n) {
  const m = /(\d+)$/.exec(String(n.id || ''));
  return m ? parseInt(m[1], 10) : 0;
}

// Раздел уведомлений пользователя (SCR-C02-E01): только его уведомления, новые сверху; одинаковое время — по порядку создания.
export function noticesFor(world, userId) {
  if (!userId) return [];
  return (world.notifications || []).filter(function (n) { return (n.to || []).indexOf(userId) >= 0; })
    .slice().sort(function (a, b) { return (b.at - a.at) || (seqOf(b) - seqOf(a)); });
}
