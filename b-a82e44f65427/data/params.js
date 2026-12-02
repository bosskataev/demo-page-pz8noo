// Стартовый набор параметров прототипа (prototype.md, раздел 4.3). Параметры не меняются: панели
// сотрудника в прототипе нет. У каждого значения — номер требования.
// Деньги — в копейках целыми числами (100 ₽ = 10000). Проценты — в сотых долях процента (10 % = 1000).
// Длительности — в миллисекундах.

const MIN = 60 * 1000;
const H = 60 * MIN;
const DAY = 24 * H;

export const PARAMS = Object.freeze({
  auctionDurationMs: 24 * H,                 // FR-AUC-001: длительность торгов
  extensionWindowMs: 5 * MIN,                // FR-AUC-002: окно продления
  extensionLengthMs: 5 * MIN,                // FR-AUC-002: длина продления
  startPriceK: 10000,                        // FR-AUC-004: стартовая цена 100 ₽
  // FR-AUC-005: шаг ставки — 50 ₽ при цене меньше 1 000 ₽; 100 ₽ — от 1 000 до 4 999 ₽;
  // 250 ₽ — от 5 000 до 19 999 ₽; 500 ₽ — от 20 000 ₽.
  bidSteps: Object.freeze([
    Object.freeze({ fromK: 0, stepK: 5000 }),
    Object.freeze({ fromK: 100000, stepK: 10000 }),
    Object.freeze({ fromK: 500000, stepK: 25000 }),
    Object.freeze({ fromK: 2000000, stepK: 50000 })
  ]),
  commissionRateBp: 1000,                    // FR-PAY-002: 10 %
  commissionMinK: 30000,                     // FR-PAY-002: не меньше 300 ₽
  paymentLimitK: 15000000,                   // FR-PAY-029: предел одного платежа 150 000 ₽ (потолок — FR-AUC-027)
  sellerDecisionMs: 24 * H,                  // FR-LOT-033: срок решения продавца
  payLinkWindowMs: 24 * H,                   // FR-PAY-008: окно оплаты по ссылке
  pickupMs: 72 * H,                          // FR-DEAL-004: срок вывоза
  pickupExtensionMs: 72 * H,                 // FR-HND-020, FR-HND-021: продление срока вывоза
  claimWindowMs: 24 * H,                     // FR-HND-011: окно претензии
  disputeWorkingDays: 3,                     // FR-ADM-005, FR-ADM-066: срок решения спора
  // FR-ADM-020, FR-ADM-006: окно сотрудника — ежедневно 12:00–15:00 МСК; рабочие дни — дни окна.
  // Дни недели: 0 — воскресенье … 6 — суббота.
  staffWindow: Object.freeze({ days: Object.freeze([0, 1, 2, 3, 4, 5, 6]), startMin: 12 * 60, endMin: 15 * 60 }),
  minAuctionAfterComplaintMs: 1 * H,         // FR-LOT-051
  fraudPickupMs: 3 * DAY,                    // FR-DSP-014
  pickupAfterDisputeMinMs: 24 * H,           // FR-DSP-018
  unsoldKeepMs: 14 * DAY,                    // FR-LOT-043
  draftKeepMs: 30 * DAY,                     // FR-LOT-045
  strikeThreshold: 2,                        // FR-BLK-007, D-065
  autoBlock: false,                          // FR-BLK-027: автоматическая блокировка выключена
  deliveryMarkupBp: 1500,                    // FR-ADM-059: наценка на доставку 15 %
  // FR-ADM-059: тарифы водителя по числу грузчиков (0, 1, 2).
  driverFirstHourK: Object.freeze([204000, 307000, 395000]),
  driverExtraHourK: Object.freeze([114000, 162000, 226000]),
  deliveryBilledHours: 1,                    // FR-DLV-005: расчётные часы рейса
  floorFeeK: Object.freeze({ large: 15000, medium: 5000, small: 5000 }),    // FR-DLV-007
  loaders: Object.freeze({ large: Object.freeze([1, 2]), medium: Object.freeze([0, 1]), small: Object.freeze([0, 1]) }), // FR-DLV-009
  utilizationPriceK: Object.freeze({ large: 220000, other: 150000 }),        // FR-UTL-006
  visitFeeK: 150000,                         // FR-UTL-044, FR-REG-090: плата за выезд при отказе продавца на месте 1 500 ₽
  // FR-UTL-012: три интервала по 4 часа, одни для каждого из 7 дней — интервалы в формулировке FR-UTL-012, решено D-244, пункт 4
  // (prototype.md, 4.3 и раздел 13, выбор 23); запись — {интервал} texts.yaml, placeholders.
  utilizationIntervals: Object.freeze(['09:00–13:00', '13:00–17:00', '17:00–21:00']),
  fileLimitBytes: Object.freeze({ video: 200 * 1048576, photo: 25 * 1048576 }), // NFR-PERF-005: 1 МБ = 1 048 576 байт
  qnaMaxChars: 1000,                         // FR-QNA-013
  codeFailLimit: 5,                          // NFR-SEC-001
  codeLockMs: 15 * MIN,                      // NFR-SEC-001
  // FR-LOT-014, FR-REG-042; prototype.md, 4.3: учебная версия правил — «Версия 1 от 28 ноября 2026» (TXT-V03-E01-1);
  // её же записывает принятие правил.
  rulesVersion: Object.freeze({ number: 1, y: 2026, mo: 11, d: 28 }),
  // Раздел 4.3, последняя строка: как в первой версии. Учебный режим (FR-PRT-028) и имитатор
  // оплаты (FR-PAY-055) действуют; заказ доставки (FR-DLV-084) и оплата утилизации (FR-ADM-046) выключены.
  trainingMode: true,
  paymentSimulator: true,
  deliveryOrdering: false,
  utilizationPayment: false,
  // FR-REG-050, FR-REG-051: коды по СМС выключены, вход по списку тестовых номеров.
  smsCodes: false
});
