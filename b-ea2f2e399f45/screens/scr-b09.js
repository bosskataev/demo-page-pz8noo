// SCR-B09. Претензия о явном обмане (screens.yaml; UF-B06; задание TB4). Одна форма на два пути: претензия после получения («Получена», окно
// претензии) и отказ принять технику при передаче («Ожидает передачи», способ выбран, один раз). Шаг Б3. Правила — rules/deals.js.
//
// Адрес — #/scr-b09/<сделка>: с SCR-B08 (варианты «Есть проблема», сообщение { path: 'claim' | 'refusal' }), «К претензии» на SCR-B07,
// уведомление о решении спора (N052-B-…). Не покупатель — SCR-B10; претензии нет и подать её сейчас нельзя — SCR-B07 этой сделки.
// E03 первым блоком — строка учебной оплаты (CMP-19; FR-PAY-058, «Учебная оплата» рядом с исходами о деньгах), h1 — TXT-B09-T.
// no_access: заблокирован — над формой TXT-B07-DENY-BLOCK; подать претензию можно (FR-BLK-022).
// Форма: TXT-COM-TERM-8; E01 — четыре случая (CMP-06, TXT-COM-FRAUD-1…4), вопрос — TXT-B09-E01, ни один не выбран (DP-02); при отказе
// принять — E03 (TXT-B09-E03); E02 — подсказка TXT-B09-E02 или -REFUSE, кнопка TXT-S13-E21 «Добавить фото или видео» (при отказе —
// TXT-B09-E02-REFUSE-ADD «Добавить фото», ошибка без фото — TXT-B09-ERR-FILE-REFUSE; шаг Г2, BB-03) — выбор файла телефона
// (при отказе — только фото, FR-HND-024); после отзыва претензии — TXT-B09-E21-DONE-1 или -2 на месте исходов, приложенные — списком под кнопкой (пропавший после перезагрузки — TXT-PROTO-FILE-LOST-2); E04 — кто
// решает и срок (TXT-B09-E04, {срок_спора} — «3 рабочих дня»), выплата не уходит; E05 — что будет при каждом исходе (TXT-B09-E05-YES и -NO
// или -NO-REFUSE); E20 «Отправить претензию» (главная). states.empty и error: случай не выбран — TXT-B09-ERR-CASE у группы, файла нет —
// TXT-B09-ERR-FILE у места файлов; фокус на первом; ошибка снимается, как только исправлено. Окно прошло, пока форма открыта, —
// TXT-B08-ERR-WINDOW (свои слова SCR-B09 для этого в texts.yaml не заведены — вопрос в отчёте шага).
// После отправки: блок стороны «Покупатель» (CMP-35; TXT-S13-SIDE-B) — случай, файлы, время; E04 — «Претензия отправлена. Решение — до …»
// (TXT-B09-E04-SENT) и кто решает; срок прошёл, решения нет — TXT-B09-OTH-OPEN (FR-DSP-013); E05 — исходы; E21 «Отозвать претензию»
// (обычная) — окно с последствием TXT-B09-E21-CONFIRM-1 или -2 (CMP-18) → Actions.withdrawClaim → экран сделки SCR-B07 с заменой записи
// (там «Исполнена» или новый срок забрать технику, TXT-S12-E03-3).
// После решения: блок того же вида (CMP-35) с итогом словами уведомления — TXT-C02-N052-B-YES (всё уплаченное), -B-NO, -B-NO-REFUSE (новый
// срок); E06 — обман подтверждён, техника у покупателя: TXT-B09-E06 со сроком и телефоном продавца, E22 «Продавец забрал технику» (и
// заблокированному, FR-BLK-035). Пояснений продавца SCR-B09 не показывает: в shows их нет (вопрос в отчёте шага). loading (доля в процентах),
// offline без сервера не возникают (prototype.md, 7, 10.2). Выбор случая — поле экрана (stable); файлы до отправки — в сообщении экрана, при
// уходе с экрана стираются из памяти вкладки (leave).

import * as Actions from '../actions.js';
import * as Camera from '../capture/camera.js';
import { findDeal, problemOptions, FRAUD_CASES } from '../rules/deals.js';
import { findLot } from '../rules/lots.js';
import { workingDaysText } from '../ui/values.js';
import { capitalize } from '../ui/text.js';
import { formatMoment, formatDeadline } from '../time.js';
import { mediaNodes } from './scr-s12.js';

const CASE_VALUES = ['1', '2', '3', '4'];

function userOf(world, id) {
  return (world.users || []).filter(function (u) { return u.id === id; })[0] || {};
}

// Путь формы: 'refusal' — отказ принять технику, 'claim' — претензия после получения, null — подать нельзя (Deals.problemOptions).
function formPath(deal, now, want) {
  const opts = problemOptions(deal, now);
  const has = { refusal: opts.indexOf('refuse') >= 0, claim: opts.indexOf('claim') >= 0 };
  if (want && has[want]) return want;
  if (has.refusal) return 'refusal';
  if (has.claim) return 'claim';
  return null;
}

function pendingFiles(message) {
  return (message && message.files) || [];
}

export default {
  id: 'SCR-B09',
  stable: true,
  guard: function (ctx) {
    const d = findDeal(ctx.state.world, ctx.args[0]);
    if (!d || d.buyerId !== ctx.state.session.userId || !findLot(ctx.state.world, d.lotId)) return { route: ctx.routeOf('SCR-B10') };
    if (!d.claim && !formPath(d, ctx.clock.now(), ctx.message && ctx.message.path)) return { route: ctx.routeOf('SCR-B07', d.id) };
    return null;
  },
  watch: function (scope, ctx) {
    const d = findDeal(ctx.state.world, ctx.args[0]);
    if (!d) return true;
    return (scope.dealIds || []).indexOf(d.id) >= 0 || (scope.userIds || []).indexOf(ctx.state.session.userId) >= 0;
  },
  // Уход с экрана: файлы, приложенные, но не отправленные, стираются из памяти вкладки (prototype.md, раздел 6).
  leave: function (next, store) {
    const msg = store.get().ui.message;
    pendingFiles(msg && msg.data).forEach(function (f) { store.media.remove(f.mediaId); });
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const now = ctx.now;
    const w = ctx.state.world;
    const deal = findDeal(w, ctx.args[0]);
    const out = [C.trainingLine(['TXT-COM-TRAIN-2']), h('h1', { tabindex: '-1', 'data-text-id': 'TXT-B09-T', text: t('TXT-B09-T') })];
    if (!deal) return out;
    const me = ctx.state.session.userId;
    const blocked = !!userOf(w, me).blocked;
    const m = ctx.message || {};
    const s = deal.state;
    const claim = deal.claim || null;
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function focus(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!/^(INPUT|TEXTAREA|BUTTON|A)$/.test(n.tagName) && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
      n.focus();
    }
    function side(id, children) { return h('div', { class: 'box side-block block-gap', id: id }, children); }
    function outcomes(path) {
      return h('div', { class: 'block-gap', id: 'b09-e05' }, [P('TXT-B09-E05-YES'), P(path === 'refusal' ? 'TXT-B09-E05-NO-REFUSE' : 'TXT-B09-E05-NO')]);
    }
    const term = workingDaysText((deal.snapshot && deal.snapshot.disputeWorkingDays) || ctx.params.disputeWorkingDays);

    if (blocked && deal.paid && (!claim || s === 'dispute')) out.push(C.refusalBlock([P('TXT-B07-DENY-BLOCK')], null, 'b09-blocked'));

    // ---- претензия уже подана: сторона покупателя, срок, решение
    if (claim) {
      const path = claim.kind === 'refusal' ? 'refusal' : 'claim';
      out.push(side('b09-claim', [
        h('h2', { 'data-text-id': 'TXT-S13-SIDE-B', text: t('TXT-S13-SIDE-B') }),
        // Случай обмана стоит отдельной строкой — с заглавной буквы (заметка TXT-COM-FRAUD-1; замечание LA-01).
        h('p', { 'data-text-id': claim.caseTextId, text: capitalize(t(claim.caseTextId)) }),
        h('div', { class: 'stack' }, mediaNodes(ctx, claim.media)),
        h('p', null, C.dateText(formatMoment(claim.at, now)))
      ]));
      if (s === 'dispute') {
        out.push(h('div', { class: 'block-gap', id: 'b09-sent', tabindex: '-1' }, C.deadline({ textId: 'TXT-B09-E04-SENT', params: [C.DL_DATE, C.DL_REMAINING], at: deal.disputeUntil, now: now })));
        if (deal.disputeOverdue || now >= deal.disputeUntil) out.push(h('div', { class: 'box block-gap', id: 'b09-overdue' }, P('TXT-B09-OTH-OPEN')));
        out.push(P('TXT-B09-E04', [term], { class: 'block-gap' }));
        out.push(outcomes(path));
        out.push(h('div', { class: 'btn-group block-gap' }, C.button({ id: 'b09-withdraw', text: t('TXT-B09-E21'), textId: 'TXT-B09-E21', onClick: function () {
          C.confirmDialog({
            title: t('TXT-B09-E21'),
            body: [C.commitment([P(path === 'refusal' ? 'TXT-B09-E21-CONFIRM-2' : 'TXT-B09-E21-CONFIRM-1')], null)],
            returnTo: function () { return document.getElementById('b09-withdraw'); },
            buttons: [
              { text: t('TXT-B09-E21'), kind: 'primary', onClick: function (close) {
                close();
                const r = Actions.withdrawClaim(ctx.store, { dealId: deal.id, buyerId: me });
                if (r.ok) { ctx.go(ctx.routeOf('SCR-B07', deal.id), { replace: true }); return; }
                ctx.setMessage(null);
                focus('b09-claim');
              } },
              { text: t('TXT-COM-CANCEL') }
            ]
          });
        } })));
        return out;
      }
      // E05 после решения — одной строкой словами уведомления о решении (FR-NTF-052), блоком того же вида (CMP-35).
      const d = deal.decision;
      if (d && d.result === 'fraud') {
        const refund = (deal.payments || []).filter(function (x) { return x.kind === 'refund'; });
        out.push(side('b09-decision', refund.length ? C.para('TXT-C02-N052-B-YES', [C.money(refund[refund.length - 1].amountK)]) : null));
        // E06, E22: техника у покупателя — продавец забирает её сам до срока; телефон продавца (FR-DSP-014, FR-DSP-015, FR-DSP-016).
        if (deal.techAt === 'buyer' && !deal.fraudPickupDone && deal.fraudPickupUntil !== undefined && deal.fraudPickupUntil !== null) {
          out.push(h('div', { class: 'box block-gap', id: 'b09-pickup' }, C.deadline({ textId: 'TXT-B09-E06', params: [C.DL_DATE, C.DL_REMAINING, userOf(w, deal.sellerId).phone], at: deal.fraudPickupUntil, now: now })));
          out.push(h('div', { class: 'btn-group block-gap' }, C.button({ id: 'b09-took', text: t('TXT-B09-E22'), textId: 'TXT-B09-E22', onClick: function () {
            const r = Actions.sellerTookBack(ctx.store, { dealId: deal.id, buyerId: me });
            ctx.setMessage(null);
            focus(r.ok ? 'b09-decision' : 'b09-claim');
          } })));
        }
      } else if (d && d.result === 'rejected' && path === 'claim') {
        out.push(side('b09-decision', P('TXT-C02-N052-B-NO')));
      } else if (d && d.result === 'rejected' && deal.newPickupUntil) {
        out.push(side('b09-decision', C.para('TXT-C02-N052-B-NO-REFUSE', [C.dateText(formatDeadline(deal.newPickupUntil, now))])));
      } else if (d && d.result === 'withdrawn') {
        // E05 после отзыва (шаг Г2; screens.yaml, SCR-B09-E05, 2026-11-29): на месте исходов — итог отзыва, без формы и кнопок: после
        // получения — «Сделка исполнена.» (TXT-B09-E21-DONE-1), после отказа принять — новый срок с остатком (-DONE-2; FR-DSP-018).
        out.push(side('b09-decision', path === 'refusal' && deal.newPickupUntil
          ? C.deadline({ textId: 'TXT-B09-E21-DONE-2', params: [C.DL_DATE, C.DL_REMAINING], at: deal.newPickupUntil, now: now })
          : P('TXT-B09-E21-DONE-1')));
      }
      return out;
    }

    // ---- форма претензии
    const path = formPath(deal, now, m.path);
    if (!path || m.late) {
      out.push(C.refusalBlock([P('TXT-B08-ERR-WINDOW')], null, 'b09-late'));
      return out;
    }
    const fc = ctx.bindField('case');
    const files = pendingFiles(m);
    const invalid = m.invalid || [];
    out.push(P('TXT-COM-TERM-8', null, { class: 'block-gap' }));
    const group = C.choiceGroup({ key: fc.key, legend: t('TXT-B09-E01'), legendTextId: 'TXT-B09-E01', value: fc.value, invalid: invalid.indexOf('case') >= 0,
      // Варианты — с заглавной буквы, как тот же список на открытой странице и в окне первой ставки (screens.yaml, SCR-B09 a11y; заметка
      // TXT-COM-FRAUD-1; замечание LA-01).
      options: FRAUD_CASES.map(function (id, i) { return { value: CASE_VALUES[i], text: capitalize(t(id)), textId: id }; }),
      onChange: function (v) {
        fc.onInput(v);
        // Ошибка выбора снимается сразу, без перерисовки (CMP-09).
        const cur = ctx.store.get().ui.message;
        const data = (cur && cur.data) || {};
        if ((data.invalid || []).indexOf('case') >= 0) {
          C.fieldError(C.fieldId('case'), null);
          ctx.setMessage(Object.assign({}, data, { invalid: data.invalid.filter(function (x) { return x !== 'case'; }) }), { quiet: true });
        }
      } });
    const groupBox = h('div', { class: 'block-gap' }, group);
    if (invalid.indexOf('case') >= 0) C.fieldError(C.fieldId('case'), t('TXT-B09-ERR-CASE'), 'TXT-B09-ERR-CASE', groupBox);
    out.push(groupBox);
    if (path === 'refusal') out.push(P('TXT-B09-E03', null, { class: 'block-gap' }));

    // E02: файлы — выбор файла телефона (камера страницы не включается); при отказе — только фото.
    const accept = path === 'refusal' ? 'image/*' : 'image/*,video/*';
    const picker = Camera.filePicker('b09-file', accept, false, function (file) {
      const photo = Camera.kindOk(file, 'image/');
      if (!photo && !(path === 'claim' && Camera.kindOk(file, 'video/'))) return;
      const id = ctx.media.put(file, {});
      const kind = file.type && file.type.indexOf('video/') === 0 ? 'video' : 'photo';
      const cur = ctx.store.get().ui.message;
      const data = (cur && cur.data) || {};
      ctx.setMessage(Object.assign({}, data, { files: pendingFiles(data).concat([{ kind: kind, mediaId: id }]),
        invalid: (data.invalid || []).filter(function (x) { return x !== 'files'; }) }));
      // Фокус — на строке «Приложено файлов: N» (TXT-COM-FILES-ADDED; screens.yaml, SCR-B09-E02; замечание LC-04): программа её прочтёт.
      focus('b09-files-added');
    }, null);
    const fileErr = invalid.indexOf('files') >= 0;
    // Путь отказа принять технику — только фото: кнопка «Добавить фото» и своя ошибка без фото (TXT-B09-E02-REFUSE-ADD,
    // TXT-B09-ERR-FILE-REFUSE; шаг Г2, замечание BB-03); претензия после получения — «Добавить фото или видео» и TXT-B09-ERR-FILE.
    const addId = path === 'refusal' ? 'TXT-B09-E02-REFUSE-ADD' : 'TXT-S13-E21';
    const fileErrId = path === 'refusal' ? 'TXT-B09-ERR-FILE-REFUSE' : 'TXT-B09-ERR-FILE';
    // Первой в группе кнопки, над подсказкой (оба пути), — строка о людях и документах в кадре: файлы претензии видят продавец и сотрудник
    // (FR-PRT-033; решение оркестратора О-102; screens.yaml, SCR-B09-E02). В учебном режиме — TXT-COM-TRAIN-1. Кнопка ссылается на неё.
    out.push(h('div', { class: 'block-gap stack', id: 'b09-files-box' }, [
      C.photoWarning('b09-files-train', ctx.params.trainingMode),
      P(path === 'refusal' ? 'TXT-B09-E02-REFUSE' : 'TXT-B09-E02', null, { id: 'b09-files-hint', class: 'field-hint' }),
      C.button({ id: 'b09-add', text: t(addId), textId: addId, describedBy: fileErr ? 'b09-files-train b09-files-hint b09-files-err' : 'b09-files-train b09-files-hint',
        onClick: function () { Camera.openPicker(document.getElementById('b09-file')); } }),
      picker,
      fileErr ? h('p', { class: 'field-error', id: 'b09-files-err', 'data-text-id': fileErrId, text: t(fileErrId) }) : null,
      // После первого файла — «Приложено файлов: N» над списком; фото и видео списка подписаны «Фото N», «Видео N» (mediaNodes; LC-04).
      files.length ? P('TXT-COM-FILES-ADDED', [files.length], { id: 'b09-files-added', tabindex: '-1' }) : null,
      h('div', { class: 'stack', id: 'b09-files', tabindex: '-1' }, mediaNodes(ctx, files))
    ]));

    // E04, E05.
    out.push(P('TXT-B09-E04', [term], { class: 'block-gap' }));
    out.push(outcomes(path));

    // E20: отправить. Ошибки — у своих мест, фокус на первом (CMP-09).
    out.push(h('div', { class: 'btn-group block-gap' }, C.button({ id: 'b09-send', kind: 'primary', text: t('TXT-B09-E20'), textId: 'TXT-B09-E20', onClick: function () {
      const cur = ctx.store.get().ui.message;
      const data = (cur && cur.data) || {};
      const fields = (ctx.store.get().ui.fields || {})[ctx.store.get().ui.route] || {};
      const v = fields['case'] || '';
      // Файл, которого после перезагрузки вкладки нет в памяти, не отправляется: на его месте стоит TXT-PROTO-FILE-LOST-2.
      const list = pendingFiles(data).filter(function (f) { return ctx.media.has(f.mediaId); });
      const errs = [];
      if (CASE_VALUES.indexOf(v) < 0) errs.push('case');
      if (!list.length) errs.push('files');
      if (errs.length) {
        ctx.setMessage(Object.assign({}, data, { invalid: errs }));
        focus(errs[0] === 'case' ? C.fieldId('case') + '-1' : 'b09-add');
        return;
      }
      const r = Actions.fileClaim(ctx.store, { dealId: deal.id, buyerId: me, caseTextId: FRAUD_CASES[CASE_VALUES.indexOf(v)], media: list });
      if (r.ok) {
        fc.clear();
        ctx.setMessage(null);
        focus('b09-sent');
        return;
      }
      if (r.reason === 'no_photo') { ctx.setMessage(Object.assign({}, data, { invalid: ['files'] })); focus('b09-add'); return; }
      ctx.setMessage(Object.assign({}, data, { late: true }));
      focus('b09-late');
    } })));
    return out;
  }
};
