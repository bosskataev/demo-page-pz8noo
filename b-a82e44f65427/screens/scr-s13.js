// SCR-S13. Претензия по сделке — сторона продавца (screens.yaml; UF-S07; задание TS7). Частично: решение по спору приходит от ведущего
// (prototype.md, 2.2, 8.3). Правила — rules/deals.js.
//
// E01 — блок покупателя (CMP-35) с заголовком «Покупатель» (TXT-S13-SIDE-B): какой из четырёх случаев заявлен (TXT-S13-E01, слова
// TXT-COM-FRAUD-1…4), «Фото и видео покупателя» и сами файлы (учебное фото — заглушка с подписью TXT-PROTO-PH-PHOTO, prototype.md, 8.4;
// файла нет после перезагрузки — TXT-PROTO-FILE-LOST-2), время подачи. Пояснения продавца — блок того же вида с заголовком «Продавец»
// (TXT-S13-SIDE-S; DP-12). E22 — после «не подтверждён» без карты для выплаты — «Ввести карту для выплаты» (TXT-S12-E28; SP-06).
// E02 — пока спор открыт: выплата ждёт, решает сотрудник площадки, срок «МСК» с остатком (CMP-12). E03 — срок прошёл, решения нет
// (FR-DSP-013): строка, а у срока — «срок наступил». E04 — решение (блок того же вида, CMP-35): подтверждён — TXT-S13-E04-YES;
// отклонён после получения — -NO; отозван — -WITHDRAWN. E05 — обман подтверждён, техника у покупателя: забрать до … с остатком, телефон
// покупателя и адрес, если покупатель его указывал (FR-DSP-014, FR-DSP-015); после «Продавец забрал технику» — TXT-S13-E05-DONE.
// E06 — отклонён спор при отказе принять технику: новый срок (FR-DSP-018).
// E20, E21 — пока спор открыт: «Добавить пояснение» открывает поле с подписью и «Отправить пояснение»; пустое — TXT-S13-E20-ERR у поля;
// фото или видео — выбор файла (FR-DSP-007). Пояснения — по времени; нет — «Пояснений пока нет.».
// loading («доля в процентах»), error («файл не загрузился»), offline без сервера не возникают (prototype.md, 7 и 10.2). no_access:
// заблокированный продавец — кнопки остаются (screens.yaml, open: до ответа FR-DSP-007 действует, пока спор открыт).

import * as Actions from '../actions.js';
import * as Camera from '../capture/camera.js';
import { findDeal } from '../rules/deals.js';
import { dropSentenceWith, raw } from '../ui/text.js';
import { formatMoment } from '../time.js';
import { mediaNodes } from './scr-s12.js';

// TXT-S13-E05: номер подстановки {адрес} по порядку подстановок (тест «Порядок подстановок»).
const ADDRESS_PART = 3;

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || {};
}

export default {
  id: 'SCR-S13',
  stable: true,
  guard: function (ctx) {
    const d = findDeal(ctx.state.world, ctx.args[0]);
    if (!d || d.sellerId !== ctx.state.session.userId) return { route: ctx.routeOf('SCR-S01') };
    if (!d.claim) return { route: ctx.routeOf('SCR-S12', d.id) };
    return null;
  },
  watch: function (scope, ctx) {
    return (scope.dealIds || []).indexOf(ctx.args[0]) >= 0;
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const now = ctx.now;
    const w = ctx.state.world;
    const deal = findDeal(w, ctx.args[0]);
    const title = h('h1', { tabindex: '-1', 'data-text-id': 'TXT-S13-T', text: t('TXT-S13-T') });
    if (!deal || !deal.claim) return [title];
    const me = ctx.state.session.userId;
    const m = ctx.message || {};
    const s = deal.state;
    const open = s === 'dispute';
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function focus(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!/^(INPUT|TEXTAREA|BUTTON|A)$/.test(n.tagName) && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
      n.focus();
    }
    function side(id, children) { return h('div', { class: 'box side-block', id: id }, children); }

    const out = [title];
    // E01: блок покупателя с заголовком «Покупатель» (TXT-S13-SIDE-B; CMP-35; замечание SD-10).
    const claim = deal.claim;
    out.push(side('s13-claim', [
      h('h2', { 'data-text-id': 'TXT-S13-SIDE-B', text: t('TXT-S13-SIDE-B') }),
      P('TXT-S13-E01', [t(claim.caseTextId)]),
      h('h3', { 'data-text-id': 'TXT-S13-E01-FILES', text: t('TXT-S13-E01-FILES') }),
      h('div', { class: 'stack' }, mediaNodes(ctx, claim.media)),
      h('p', null, C.dateText(formatMoment(claim.at, now)))
    ]));

    // E02, E03.
    if (open) {
      out.push(h('div', { class: 'block-gap', id: 's13-deadline' }, C.deadline({ textId: 'TXT-S13-E02', params: [C.DL_DATE, C.DL_REMAINING], at: deal.disputeUntil, now: now })));
      if (deal.disputeOverdue || now >= deal.disputeUntil) out.push(h('div', { class: 'box', id: 's13-overdue' }, P('TXT-S13-E03')));
    }

    // E04, E05, E06: решение.
    const decision = deal.decision;
    if (decision && decision.result === 'fraud') {
      out.push(side('s13-decision', P('TXT-S13-E04-YES')));
      if (deal.techAt === 'buyer') {
        const buyer = userOf(w, deal.buyerId);
        if (deal.fraudPickupDone) out.push(h('div', { class: 'box block-gap', id: 's13-pickup' }, P('TXT-S13-E05-DONE')));
        else if (deal.fraudPickupUntil !== undefined && deal.fraudPickupUntil !== null) {
          const address = deal.buyerAddress ? deal.buyerAddress.text : null;
          const params = [C.DL_DATE, C.DL_REMAINING, buyer.phone].concat(address ? [address] : []);
          out.push(h('div', { class: 'box block-gap', id: 's13-pickup' }, C.deadline({ textId: 'TXT-S13-E05', params: params, at: deal.fraudPickupUntil, now: now,
            template: address ? undefined : dropSentenceWith(raw('TXT-S13-E05'), ADDRESS_PART) })));
        }
      }
    } else if (decision && decision.result === 'withdrawn') {
      out.push(side('s13-decision', P('TXT-S13-E04-WITHDRAWN')));
    } else if (decision && decision.result === 'rejected' && claim.kind === 'claim') {
      out.push(side('s13-decision', P('TXT-S13-E04-NO')));
      // E22: карты для выплаты нет — «Ввести карту для выплаты» на SCR-C03 (TXT-S12-E28; замечание SP-06).
      if (!userOf(w, me).payoutCard) {
        out.push(h('div', { class: 'block-gap' }, C.button({ id: 's13-card', text: t('TXT-S12-E28'), textId: 'TXT-S12-E28', onClick: function () { ctx.go(ctx.routeOf('SCR-C03', 'out')); } })));
      }
    } else if (decision && decision.result === 'rejected' && s === 'awaiting_handover' && deal.newPickupUntil) {
      out.push(side('s13-decision', C.deadline({ textId: 'TXT-S13-E06', params: [C.DL_DATE, C.DL_REMAINING], at: deal.newPickupUntil, now: now })));
    }

    // Пояснения продавца (FR-DSP-007) — блоком стороны с заголовком «Продавец» (TXT-S13-SIDE-S), того же вида, что блок покупателя (DP-12).
    const expl = deal.explanations || [];
    // Файлы пояснений — один список стороны: «Фото 1», «Фото 2»… сквозным счётом по всем пояснениям (TXT-COM-A11Y-FILE-PHOTO; замечание LC-04).
    const sellerCount = { photo: 0, video: 0 };
    out.push(side('s13-seller', [
      h('h2', { 'data-text-id': 'TXT-S13-SIDE-S', text: t('TXT-S13-SIDE-S') }),
      expl.length
        ? h('ul', { class: 'plain-list', id: 's13-expl', tabindex: '-1' }, expl.map(function (x) {
          return h('li', { class: 'block-gap' }, [x.text ? h('p', { class: 'qa-text', text: x.text }) : null, h('div', { class: 'stack' }, mediaNodes(ctx, x.media, sellerCount)),
            h('p', null, C.dateText(formatMoment(x.at, now)))]);
        }))
        : P('TXT-S13-EMPTY', null, { id: 's13-expl', tabindex: '-1' })
    ]));

    // E20, E21. «Добавить пояснение» только открывает поле с видимой подписью (TXT-S13-E20-FIELD) и своей кнопкой «Отправить пояснение»
    // (TXT-S13-E20-SEND); пустое — TXT-S13-E20-ERR у поля, фокус на поле, исчезает, как только появился текст (замечания SD-10, SP-06).
    if (open) {
      const f = ctx.bindField('expl');
      const picker = Camera.filePicker('s13-file', 'image/*,video/*', false, function (file) {
        if (!Camera.kindOk(file, 'image/') && !Camera.kindOk(file, 'video/')) return;
        const id = ctx.media.put(file, {});
        const kind = file.type && file.type.indexOf('video/') === 0 ? 'video' : 'photo';
        const r = Actions.addExplanation(ctx.store, { dealId: deal.id, sellerId: me, media: [{ kind: kind, mediaId: id }] });
        if (!r.ok) ctx.media.remove(id);
        ctx.setMessage(m.writing ? { writing: true } : null);
        // После прикрепления фокус — на строке «Приложено файлов: N» под кнопкой (TXT-COM-FILES-ADDED; screens.yaml, SCR-S13 a11y; LC-04).
        focus(document.getElementById('s13-files-added') ? 's13-files-added' : 's13-expl');
      }, null);
      const parts = [];
      if (m.writing) {
        parts.push(C.field({ key: 'expl', value: f.value, multiline: true, label: t('TXT-S13-E20-FIELD'), labelTextId: 'TXT-S13-E20-FIELD',
          error: m.empty ? t('TXT-S13-E20-ERR') : null, errorTextId: m.empty ? 'TXT-S13-E20-ERR' : null,
          onInput: function (v) {
            f.onInput(v);
            if (String(v).trim() && document.getElementById(C.fieldId('expl') + '-err')) { C.fieldError(C.fieldId('expl'), null); ctx.setMessage({ writing: true }, { quiet: true }); }
          } }));
        parts.push(C.button({ id: 's13-send', text: t('TXT-S13-E20-SEND'), textId: 'TXT-S13-E20-SEND', onClick: function () {
          const text = document.getElementById(C.fieldId('expl')).value;
          const r = Actions.addExplanation(ctx.store, { dealId: deal.id, sellerId: me, text: text });
          if (r.ok) { f.clear(); ctx.setMessage(null); focus('s13-expl'); return; }
          ctx.setMessage(r.reason === 'empty' ? { writing: true, empty: true } : null);
          focus(C.fieldId('expl'));
        } }));
      } else {
        parts.push(C.button({ id: 's13-add-text', text: t('TXT-S13-E20'), textId: 'TXT-S13-E20', onClick: function () { ctx.setMessage({ writing: true }); focus(C.fieldId('expl')); } }));
      }
      // Сразу над «Добавить фото или видео» (подсказки у кнопки нет) — строка о людях и документах в кадре: файлы пояснения видят покупатель и
      // сотрудник (FR-PRT-033; решение оркестратора О-102; screens.yaml, SCR-S13-E21). В учебном режиме — TXT-COM-TRAIN-1; кнопка ссылается на неё.
      parts.push(C.photoWarning('s13-file-train', ctx.params.trainingMode));
      parts.push(C.button({ id: 's13-add-file', text: t('TXT-S13-E21'), textId: 'TXT-S13-E21', describedBy: 's13-file-train', onClick: function () { Camera.openPicker(document.getElementById('s13-file')); } }), picker);
      // «Приложено файлов: N» — под кнопкой после первого файла продавца (TXT-COM-FILES-ADDED; замечание LC-04).
      const files = expl.reduce(function (sum, x) { return sum + (x.media || []).length; }, 0);
      if (files) parts.push(P('TXT-COM-FILES-ADDED', [files], { id: 's13-files-added', tabindex: '-1' }));
      out.push(h('div', { class: 'btn-group block-gap' }, parts));
    }
    return out;
  }
};
