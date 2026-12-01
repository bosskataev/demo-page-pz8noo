// SCR-V03. Правила площадки (screens.yaml; FR-REG-007; вид к пилоту — E02…E07, prototype.md, 2.3).
// Над пересказом — одна пометка «Учебный пересказ, не действующий текст правил» (E01; решения оркестратора О-32, О-36);
// пересказ — E08 (TXT-V03-E08-…), строки с pilot: true в texts.yaml помечены видом к пилоту. Ниже — блок цен и сроков
// (E02, FR-REG-090) отдельно от текста правил, строка о других способах (E03), правило о помощнике (E04), «только для
// взрослых» (E05), указатель (E07). «Назад» (E20) — туда, откуда открыты правила.
// E01 — ещё и версия и дата правил TXT-V03-E01-1 «Версия 1 от 28 ноября 2026» (параметр rulesVersion; prototype.md, 4.3).
// E06 — учебные сведения TXT-PROTO-WHO вместо строки продукта TXT-V03-E06 (D-198; вид к пилоту). В пересказе — срок спора
// TXT-V03-E08-14 «за 3 рабочих дня» (TXT-DL-WDAY-…; ui/values.js, workingDaysText). Состояний loading и error без сервера нет
// (prototype.md, 10.2).

// leave: открыты с экрана сроков нового лота и ушли не обратно на него — адрес стирается (NFR-PDN-024; screens/new-lot.js).

import { durationText, percentText, workingDaysText, rulesVersionParams } from '../ui/values.js';
import { capitalize } from '../ui/text.js';
import { leaveNewLot } from './new-lot.js';

export default {
  id: 'SCR-V03',
  leave: function (next, store) { leaveNewLot('SCR-V03', next, store); },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const p = ctx.params;
    function P(id, params, pilot) { return h('p', { 'data-text-id': id, 'data-pilot': pilot ? '' : null, text: t(id, params) }); }
    const d = durationText;
    const commission = [percentText(p.commissionRateBp), C.formatMoney(p.commissionMinK)];
    const fraud = h('ul', { class: 'plain-list' }, [1, 2, 3, 4].map(function (n) {
      const id = 'TXT-COM-FRAUD-' + n;
      return h('li', { 'data-text-id': id, text: capitalize(t(id)) });
    }));

    return [
      h('h1', { 'data-text-id': 'TXT-V03-T', text: t('TXT-V03-T') }),
      // E01: версия и дата правил; одна пометка над пересказом.
      P('TXT-V03-E01-1', rulesVersionParams(p.rulesVersion)),
      P('TXT-V03-E01-2'),
      // E08: учебный пересказ правил.
      C.section({ title: t('TXT-V03-E08-H'), titleTextId: 'TXT-V03-E08-H', children: [
        P('TXT-V03-E08-1'),
        P('TXT-V03-E08-2'),
        P('TXT-V03-E08-3', null, true),
        P('TXT-V03-E08-4', commission),
        P('TXT-V03-E08-5', [d(p.auctionDurationMs), d(p.extensionWindowMs), d(p.extensionLengthMs)]),
        P('TXT-V03-E08-6'),
        P('TXT-V03-E08-7'),
        P('TXT-V03-E08-8', [d(p.sellerDecisionMs)]),
        P('TXT-V03-E08-9'),
        P('TXT-V03-E08-10', [d(p.payLinkWindowMs)]),
        P('TXT-V03-E08-11'),
        P('TXT-V03-E08-12', [d(p.pickupMs)]),
        P('TXT-V03-E08-13', [d(p.claimWindowMs)]),
        fraud,
        P('TXT-V03-E08-14', [workingDaysText(p.disputeWorkingDays)]),
        P('TXT-V03-E08-15', [d(p.claimWindowMs)]),
        P('TXT-V03-E08-16'),
        P('TXT-V03-E08-17', [String(p.strikeThreshold)], true)
      ] }),
      // E02: блок цен и сроков по действующим параметрам, вне принимаемой версии правил (FR-REG-090, FR-REG-091).
      C.section({ title: t('TXT-V03-E02-H'), titleTextId: 'TXT-V03-E02-H', pilot: true, children: [
        C.kvList([
          P('TXT-V03-E02-1', [C.formatMoney(p.utilizationPriceK.large)]),
          P('TXT-V03-E02-2', [C.formatMoney(p.utilizationPriceK.other)]),
          P('TXT-V03-E02-3', [C.formatMoney(p.visitFeeK)]),
          P('TXT-V03-E02-4', commission),
          P('TXT-V03-E02-5', [d(p.auctionDurationMs)]),
          P('TXT-V03-E02-6', [d(p.sellerDecisionMs)]),
          P('TXT-V03-E02-7', [d(p.payLinkWindowMs)]),
          P('TXT-V03-E02-8', [d(p.pickupMs)]),
          P('TXT-V03-E02-9', [d(p.claimWindowMs)])
        ]),
        P('TXT-V03-E02-10')
      ] }),
      // E03: другие способы (FR-REG-084); E04: помощник (FR-REG-092); E05: только для взрослых (FR-REG-082).
      P('TXT-OTHER-1', null, true),
      P('TXT-V03-E04', null, true),
      P('TXT-V03-E05', null, true),
      // E06: кто стоит за площадкой — учебные сведения (FR-REG-094, D-198).
      P('TXT-PROTO-WHO', null, true),
      // E07: указатель (FR-REG-087, FR-REG-088).
      C.pointerBlock(),
      // E20: «Назад».
      C.button({ text: t('TXT-COM-BACK'), textId: 'TXT-COM-BACK', onClick: function () { ctx.back(); } })
    ];
  }
};
