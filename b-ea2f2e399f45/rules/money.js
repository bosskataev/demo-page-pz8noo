// Деньги: комиссия, сумма к списанию, потолок цены, возвраты, выплата, доставка, утилизация.
// prototype.md, разделы 9.1, 9.2, 9.6, 9.14, 9.15, 9.16. Чистые функции без экрана.
// Деньги — в копейках целыми числами; проценты — в сотых долях процента (10 % = 1000).
// Округление «вверх до рубля» — делением целых чисел с округлением вверх, без дробной арифметики.

const BP = 10000;        // 100 % в сотых долях процента
const KOP = 100;         // копеек в рубле

// Целое деление с округлением вверх для неотрицательных целых.
export function ceilDiv(a, b) {
  const q = Math.floor(a / b);
  return q * b < a ? q + 1 : q;
}

// Снимок параметров на начало торгов (FR-ADM-023): комиссия, предел платежа, торги.
export function snapshotForAuction(p) {
  return {
    commissionRateBp: p.commissionRateBp,
    commissionMinK: p.commissionMinK,
    paymentLimitK: p.paymentLimitK,
    startPriceK: p.startPriceK,
    bidSteps: p.bidSteps.map(function (s) { return { fromK: s.fromK, stepK: s.stepK }; }),
    extensionWindowMs: p.extensionWindowMs,
    extensionLengthMs: p.extensionLengthMs,
    auctionDurationMs: p.auctionDurationMs,
    sellerDecisionMs: p.sellerDecisionMs,
    minAuctionAfterComplaintMs: p.minAuctionAfterComplaintMs
  };
}

// FR-PAY-002: наибольшее из «ставка × цена» и минимальной комиссии, вверх до рубля.
export function commission(priceK, p) {
  const byRateK = ceilDiv(priceK * p.commissionRateBp, BP * KOP) * KOP;
  return Math.max(byRateK, p.commissionMinK);
}

// FR-AUC-010, FR-AUC-012, FR-AUC-044: цена плюс комиссия, без доставки.
export function totalToPay(priceK, p) {
  return priceK + commission(priceK, p);
}

// FR-AUC-027: наибольшая цена в целых рублях, при которой цена плюс комиссия не больше предела платежа.
export function priceCeiling(p) {
  let lo = 0;
  let hi = Math.floor(p.paymentLimitK / KOP);
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (totalToPay(mid * KOP, p) <= p.paymentLimitK) lo = mid; else hi = mid - 1;
  }
  return lo * KOP;
}

// FR-PAY-032: отмена по вине покупателя — к возврату цена сделки, комиссия не возвращается.
export function refundBuyerFault(dealPriceK, p) {
  return { refundK: dealPriceK, keptCommissionK: commission(dealPriceK, p) };
}

// FR-PAY-031: подтверждённый явный обман — возвращаются цена и комиссия (по снимку торгов).
export function refundFraud(dealPriceK, p) {
  const c = commission(dealPriceK, p);
  return { refundK: dealPriceK + c, commissionK: c };
}

// FR-CAB-004: продавец получает цену сделки без удержаний.
export function sellerPayout(dealPriceK) {
  return dealPriceK;
}

// FR-AUC-044, AT-PAY-004: сумма к оплате по ссылке — та же, что до ставки.
export function payLinkAmount(dealPriceK, p) {
  const c = commission(dealPriceK, p);
  return { priceK: dealPriceK, commissionK: c, totalK: dealPriceK + c };
}

// FR-DLV-009: пределы числа грузчиков для класса габарита.
export function loaderRange(sizeClass, p) {
  const r = p.loaders[sizeClass];
  return [r[0], r[1]];
}

// FR-DLV-006, FR-DLV-007: этажный сбор стороны — (этаж − 1) × сбор за этаж класса;
// 0 ₽ при подходящем лифте, на первом этаже и при передаче у подъезда.
export function floorFee(side, sizeClass, p) {
  if (side.atEntrance || side.liftFits || side.floor <= 1) return 0;
  return (side.floor - 1) * p.floorFeeK[sizeClass];
}

// FR-DLV-004, FR-DLV-005, FR-DLV-010: оплата водителю × (1 + наценка) плюс этажные сборы,
// сумма вверх до рубля; разбивка строками. За МКАД километров нет (D-079).
export function deliveryQuote(q, p) {
  const range = loaderRange(q.sizeClass, p);
  if (q.loaders < range[0] || q.loaders > range[1]) {
    return { ok: false, reason: 'loaders_out_of_range', range: range };
  }
  const driverK = p.driverFirstHourK[q.loaders] + p.driverExtraHourK[q.loaders] * (p.deliveryBilledHours - 1);
  const scaled = driverK * (BP + p.deliveryMarkupBp); // копейки × сотые доли процента
  const sellerFloorK = floorFee(q.seller, q.sizeClass, p);
  const buyerFloorK = floorFee(q.buyer, q.sizeClass, p);
  const transportK = ceilDiv(scaled, BP * KOP) * KOP;
  const totalK = ceilDiv(scaled + (sellerFloorK + buyerFloorK) * BP, BP * KOP) * KOP;
  return { ok: true, transportK: transportK, sellerFloorK: sellerFloorK, buyerFloorK: buyerFloorK, totalK: totalK };
}

// FR-UTL-006: цена утилизации по классу габарита.
export function utilizationBasePrice(sizeClass, p) {
  const v = sizeClass === 'large' ? p.utilizationPriceK.large : p.utilizationPriceK.other;
  return v === null || v === undefined ? null : v;
}

// FR-UTL-006…FR-UTL-008: цена плюс этажный сбор при вывозе из квартиры.
export function utilizationQuote(q, p) {
  const priceK = utilizationBasePrice(q.sizeClass, p);
  if (priceK === null) return { ok: false, reason: 'price_not_set' };
  const floorFeeK = q.from === 'entrance' ? 0 : floorFee({ floor: q.floor, liftFits: q.liftFits, atEntrance: false }, q.sizeClass, p);
  return { ok: true, priceK: priceK, floorFeeK: floorFeeK, totalK: priceK + floorFeeK };
}

// FR-UTL-003, FR-UTL-004: действие «Заказать вывоз на утилизацию» — у продавца непроданного лота
// категории, которая принимается на утилизацию, при заданной цене.
export function canOrderUtilization(c, p) {
  return c.lotState === 'unsold' && c.isOwner === true && c.categoryAccepted === true &&
    utilizationBasePrice(c.sizeClass, p) !== null;
}
