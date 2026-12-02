// SCR-S03. Адрес лота — проверка до съёмки (screens.yaml; UF-S01, UF-S02; задание TS2).
// E01 — строка учебных данных первым блоком (FR-PRT-028; CMP-19). E02 — точный адрес (FR-LOT-001); проверяется, когда
// человек закончил ввод (ушёл из поля) и при «Дальше» — сверкой со списком учебных адресов (prototype.md, 4.4;
// rules/access.js, matchAddress). Итоги — под полем, на месте, без перерисовки экрана; введённый текст остаётся:
//   принят — «Адрес принят.» (FR-LOT-068); адрес на самой МКАД — принят (FR-LOT-060);
//   не найден — ошибка у поля, CMP-09 (FR-LOT-070);
//   за МКАД — отказ без красного, CMP-10, и строка о других способах — вид к пилоту (E07; FR-LOT-003, FR-REG-085);
//   проверка не удалась — только переключателем ведущего TXT-VED-69 (раздел 8.6): не принят, «Проверить ещё раз»
//   (FR-LOT-081); не красным — сбой проверки человек не исправит (DP-04).
// E03 — этаж и лифт (FR-LOT-002); E04 — «готовы ли привезти сами», ни «Да», ни «Нет» не отмечены, под вопросом —
// что будет при каждом ответе (FR-LOT-012, FR-HND-001, FR-HND-002, FR-HND-005, FR-HND-006); E05 — кто увидит адрес,
// сразу под полем и связан с ним (CMP-20; FR-LOT-005, FR-HND-003, FR-HND-004); E06 — политика (FR-REG-014).
// E20 «Дальше» — на SCR-S04 только с принятым адресом (FR-LOT-068); черновик здесь не создаётся (FR-LOT-069).
// Пустой адрес (или одни пробелы) — ошибка у поля TXT-S03-ERR-EMPTY, проверка адреса не запускается (замечание SQ-07); при
// уходе из пустого поля — тоже без проверки.
// E21 «Сменить технику» — назад, на SCR-S02. Состояния: loading, offline без сервера не возникают (prototype.md, 10.2);
// other — ушёл с экрана (кроме сроков SCR-S04 и политики) или выбрал технику заново: адреса нет (NFR-PDN-024;
// screens/new-lot.js, leaveNewLot и startNewLot).
// Этаж, лифт и «готовы привезти» для перехода не обязательны (решение оркестратора О-53). Этаж — пусто или целое число от 1
// (rules/lots.js, parseFloorInput); иное — ошибка TXT-S03-ERR-FLOOR под полем этажа, текст остаётся, переход не идёт (SA-12).
// Без выбранной техники экран открывает SCR-S02 на своём месте (guard; FR-LOT-068).

import { matchAddress } from '../rules/access.js';
import { parseFloorInput } from '../rules/lots.js';
import { ADDRESSES } from '../data/addresses.js';
import { refusalGuard, leaveNewLot } from './new-lot.js';
import { clear } from '../ui/dom.js';

const YES_NO = [['yes', 'TXT-S03-E03-YES'], ['no', 'TXT-S03-E03-NO']];

function yesNo(v) {
  return v === 'yes' ? true : v === 'no' ? false : null;
}

export default {
  id: 'SCR-S03',
  stable: true,
  // other: ушёл с экрана — адрес не сохраняется (NFR-PDN-024; замечание SA-08); остаётся только при переходе на сроки
  // SCR-S04 и на политику SCR-V04 (screens/new-lot.js, leaveNewLot).
  leave: function (next, store) { leaveNewLot('SCR-S03', next, store); },
  guard: function (ctx) {
    const r = refusalGuard(ctx);
    if (r) return r;
    const nl = ctx.state.ui.newLot;
    return nl && nl.categoryId ? null : { route: ctx.routeOf('SCR-S02') };
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const fAddr = ctx.bindField('address');
    const fFloor = ctx.bindField('floor');
    const fLift = ctx.bindField('lift');
    const fDel = ctx.bindField('delivers');
    const saved = ctx.message && ctx.message.address && ctx.message.address.text === fAddr.value ? ctx.message.address : null;
    let current = saved;
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    // Поле этой отрисовки (во время render на странице ещё стоит поле прежней отрисовки с тем же id).
    let addrInput = null;
    function input() { return addrInput; }
    function radio(key) {
      const el = document.querySelector('input[name="' + C.fieldId(key) + '"]:checked');
      return el ? el.value : null;
    }

    const resultBox = h('div', { id: 'address-result' });
    const who = C.whoSees([P('TXT-S03-E05')], { id: 'address-who' });
    const hintId = C.fieldId('address') + '-hint';

    // Итог проверки под полем — на месте, без перерисовки экрана (нажатие по соседней кнопке не теряется).
    function showResult(res) {
      clear(resultBox);
      const el = input();
      el.removeAttribute('aria-invalid');
      let node = null;
      if (res && res.result === 'accepted') node = P('TXT-S03-OK', null, { id: 'address-ok', role: 'status' });
      else if (res && res.result === 'empty') {
        node = P('TXT-S03-ERR-EMPTY', null, { id: C.fieldId('address') + '-err', class: 'field-error', role: 'alert' });
        el.setAttribute('aria-invalid', 'true');
      } else if (res && res.result === 'not_found') {
        node = P('TXT-S03-ERR-NOTFOUND', null, { id: C.fieldId('address') + '-err', class: 'field-error', role: 'alert' });
        el.setAttribute('aria-invalid', 'true');
      } else if (res && res.result === 'outside_mkad') {
        node = C.refusalBlock([P('TXT-S03-E07'), P('TXT-OTHER-1', null, { 'data-pilot': '' })], null, 'address-refusal');
      } else if (res && res.result === 'check_failed') {
        node = h('div', { class: 'box', id: 'address-check-failed', role: 'status' }, [
          P('TXT-S03-ERR-CHECK'),
          C.button({ id: 'address-retry', text: t('TXT-S03-ERR-RETRY'), textId: 'TXT-S03-ERR-RETRY', onClick: function () { check(input().value); input().focus(); } })
        ]);
      }
      if (node) resultBox.appendChild(node);
      el.setAttribute('aria-describedby', [hintId, node ? node.id : null, 'address-who'].filter(Boolean).join(' '));
      C.decoratePilot(resultBox, !!ctx.store.get().lead.pilotMarks);
    }

    // Проверка — в момент действия, с переключателем ведущего на это мгновение (TXT-VED-69).
    function check(text) {
      const m = matchAddress(text, ADDRESSES, { forceCheckError: !!ctx.store.get().lead.addressCheckError });
      current = { text: text, result: m.result, district: m.district || null, addressId: m.addressId || null };
      ctx.setMessage(Object.assign({}, ctx.store.get().ui.message && ctx.store.get().ui.message.data, { address: current }), { quiet: true });
      showResult(current);
      return current;
    }

    // Пустое поле адреса — не проверка, а просьба написать адрес (TXT-S03-ERR-EMPTY): итог на месте, без перерисовки.
    function empty() {
      current = { text: input().value, result: 'empty', district: null, addressId: null };
      ctx.setMessage(Object.assign({}, ctx.store.get().ui.message && ctx.store.get().ui.message.data, { address: current }), { quiet: true });
      showResult(current);
    }

    // Ошибка этажа (TXT-S03-ERR-FLOOR) — под полем этажа, на месте; поле связано с ней и отмечено неверным.
    function showFloorError(on) {
      const f = floorInput();
      clear(floorErrBox);
      if (on) floorErrBox.appendChild(P('TXT-S03-ERR-FLOOR', null, { id: C.fieldId('floor') + '-err', class: 'field-error', role: 'alert' }));
      if (!f) return;
      if (on) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid');
      const ids = (f.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && x !== C.fieldId('floor') + '-err'; });
      if (on) ids.push(C.fieldId('floor') + '-err');
      if (ids.length) f.setAttribute('aria-describedby', ids.join(' ')); else f.removeAttribute('aria-describedby');
    }

    function next() {
      if (!String(input().value || '').trim()) { empty(); input().focus(); return; }
      const res = check(input().value);
      if (res.result !== 'accepted') { input().focus(); return; }
      const floorEl = floorInput();
      const floor = parseFloorInput(floorEl ? floorEl.value : null);
      ctx.setMessage(Object.assign({}, ctx.store.get().ui.message && ctx.store.get().ui.message.data, { floorError: !floor.ok }), { quiet: true });
      showFloorError(!floor.ok);
      if (!floor.ok) { floorEl.focus(); return; }
      const nl = {
        address: res,
        floor: floor.floor,
        liftFits: yesNo(radio('lift')),
        sellerDelivers: yesNo(radio('delivers'))
      };
      ctx.store.update(function (st) { st.ui.newLot = Object.assign({}, st.ui.newLot, nl); }, { quiet: true });
      ctx.go(ctx.routeOf('SCR-S04'));
    }

    const addressField = C.field({
      key: fAddr.key, label: t('TXT-S03-E02'), labelTextId: 'TXT-S03-E02', hint: t('TXT-S03-E02-HINT'), hintTextId: 'TXT-S03-E02-HINT',
      value: fAddr.value, autocomplete: 'off', describedBy: 'address-who',
      // Ошибка адреса («напишите адрес», «не нашли») снимается, как только человек начал править поле (CMP-09; замечание LC-10); новая
      // проверка — когда он закончит ввод или нажмёт «Дальше».
      onInput: function (v) {
        fAddr.onInput(v);
        if (current && (current.result === 'empty' || current.result === 'not_found')) {
          current = null;
          ctx.setMessage(Object.assign({}, ctx.store.get().ui.message && ctx.store.get().ui.message.data, { address: null }), { quiet: true });
          showResult(null);
        }
      },
      onChange: function (v) {
        if (String(v || '').trim()) { check(v); return; }
        // Ушёл из пустого поля — проверки нет (SQ-07): прежний итог убран.
        current = null;
        ctx.setMessage(Object.assign({}, ctx.store.get().ui.message && ctx.store.get().ui.message.data, { address: null }), { quiet: true });
        showResult(null);
      }
    });
    addrInput = addressField.querySelector('input');
    showResult(saved);

    const floorErr = !!(ctx.message && ctx.message.floorError);
    const floorErrBox = h('div', { id: 'floor-result' });
    // Ошибка этажа снимается, как только человек начал править поле (CMP-09; LC-10); новая проверка — при «Дальше».
    const floorField = C.field({ key: fFloor.key, label: t('TXT-S03-E03-1'), labelTextId: 'TXT-S03-E03-1', value: fFloor.value, inputmode: 'numeric', maxlength: 3,
      onInput: function (v) {
        fFloor.onInput(v);
        const data = ctx.store.get().ui.message && ctx.store.get().ui.message.data;
        if (data && data.floorError) {
          ctx.setMessage(Object.assign({}, data, { floorError: false }), { quiet: true });
          showFloorError(false);
        }
      } });
    let floorEl = floorField.querySelector('input');
    function floorInput() { return floorEl; }
    showFloorError(floorErr);

    function choice(f, legendId, extra) {
      return C.choiceGroup(Object.assign({
        key: f.key, legend: t(legendId), legendTextId: legendId, value: f.value,
        options: YES_NO.map(function (o) { return { value: o[0], text: t(o[1]), textId: o[1] }; }),
        onChange: function (v) { f.onInput(v); }
      }, extra || {}));
    }
    const policy = ctx.routeOf('SCR-V04');

    return [
      C.trainingLine(['TXT-COM-TRAIN-1']),
      h('h1', { 'data-text-id': 'TXT-S03-T', text: t('TXT-S03-T') }),
      addressField,
      resultBox,
      who,
      C.linkRow({ text: t('TXT-COM-POLICY'), textId: 'TXT-COM-POLICY', href: policy, onClick: function (e) { e.preventDefault(); ctx.go(policy); } }),
      h('div', { class: 'block-gap' }, [floorField, floorErrBox]),
      choice(fLift, 'TXT-S03-E03-2'),
      choice(fDel, 'TXT-S03-E04', { hint: t('TXT-S03-E04-HINT'), hintTextId: 'TXT-S03-E04-HINT' }),
      h('div', { class: 'btn-group block-gap' }, [
        C.button({ id: 's03-next', text: t('TXT-S03-E20'), textId: 'TXT-S03-E20', kind: 'primary', onClick: next }),
        C.button({ id: 's03-change', text: t('TXT-S03-E21'), textId: 'TXT-S03-E21', onClick: function () { ctx.back(ctx.routeOf('SCR-S02')); } })
      ])
    ];
  }
};
