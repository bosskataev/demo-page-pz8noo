// SCR-V02. Вход по номеру телефона (screens.yaml; FR-REG-002, FR-REG-003, FR-REG-008, FR-REG-009, FR-REG-014,
// FR-REG-050, FR-REG-051, NFR-SEC-001). Номер и код — тестовые, с карточки участника (prototype.md, 4.2).
// Согласие — отдельная отметка, не стоит заранее; рядом — текст согласия (учебная заглушка) и ссылка на политику.
// Ни возраста, ни причины продажи экран не спрашивает (FR-REG-083, FR-REG-089).
// Ошибки после «Войти» — сообщение экрана (ctx.message): у отметки — «отметьте согласие» (CMP-09); номер не из
// списка и закрытые коды — отказ без красного (CMP-10); неверный код — у поля кода (CMP-09). Введённое остаётся.
// Отказ связан со своим полем (aria-describedby; номер не из списка — ещё и aria-invalid), фокус после «Войти» — на первом
// по порядку месте отказа или ошибки (a11y; замечание SA-06). Время закрытых кодов — вверх до минуты (О-46).
// Без сервера не возникают: ожидание проверки кода (loading), «нет связи» (prototype.md, 10.2); 30 дней без входа
// (NFR-SEC-007) на встрече не наступают. После входа — SCR-C04 на месте записи экрана входа.

import * as Actions from '../actions.js';
import { formatClockUp } from '../time.js';

export default {
  id: 'SCR-V02',
  stable: true,
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const m = ctx.message || {};
    const fPhone = ctx.bindField('phone');
    const fConsent = ctx.bindField('consent');
    const fCode = ctx.bindField('code');
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function link(id, screen, pilot) {
      const href = ctx.routeOf(screen);
      return C.linkRow({ text: t(id), textId: id, href: href, pilot: pilot, onClick: function (e) { e.preventDefault(); ctx.go(href); } });
    }
    function lockBlock(until) {
      const box = C.refusalBlock([P('TXT-V02-ERR-LOCK', [formatClockUp(until)])], null, 'login-lock');
      box.setAttribute('tabindex', '-1');
      return box;
    }
    function value(key) {
      const el = document.getElementById(C.fieldId(key));
      return el ? (el.type === 'checkbox' ? el.checked : el.value) : null;
    }
    function submit() {
      const r = Actions.login(ctx.store, { phone: value('phone'), code: value('code'), consent: !!value('consent') });
      if (r.ok) {
        fPhone.clear();
        fCode.clear();
        fConsent.clear();
        ctx.go(ctx.routeOf('SCR-C04'), { replace: true });
        return;
      }
      ctx.setMessage(r.errors);
      // a11y (screens.yaml: «ошибка связана с полем и читается программой вместе с ним»; замечание SA-06): фокус — на первом
      // по порядку экрана месте отказа или ошибки; поле связано со своим отказом, программа чтения прочтёт его вместе с полем.
      const e = r.errors || {};
      const target = e.number ? C.fieldId(fPhone.key) : e.consent ? C.fieldId(fConsent.key) : e.code ? C.fieldId(fCode.key) : e.lockedUntil ? 'login-lock' : null;
      const node = target ? document.getElementById(target) : null;
      if (node) node.focus();
    }

    return [
      h('h1', { 'data-text-id': 'TXT-V02-T', text: t('TXT-V02-T') }),
      // E01: номер телефона — цифровая клавиатура; номер не из списка — отказ под полем (FR-REG-051).
      C.field({ key: fPhone.key, label: t('TXT-V02-E01'), labelTextId: 'TXT-V02-E01', hint: t('TXT-V02-E01-HINT'), hintTextId: 'TXT-V02-E01-HINT',
        value: fPhone.value, inputmode: 'tel', onInput: fPhone.onInput,
        describedBy: m.number ? 'login-number-refusal' : null, invalid: !!m.number }),
      m.number ? C.refusalBlock([P('TXT-V02-ERR-NUMBER')], null, 'login-number-refusal') : null,
      // E02: отдельная отметка согласия со своим текстом (FR-REG-008); без неё вход не принимается (FR-REG-009).
      C.check({ key: fConsent.key, label: t('TXT-V02-E02'), textId: 'TXT-V02-E02', checked: fConsent.value === '1', describedBy: 'consent-text',
        onChange: function (on) { fConsent.onInput(on ? '1' : ''); },
        error: m.consent ? t('TXT-V02-ERR-CONSENT') : null, errorTextId: 'TXT-V02-ERR-CONSENT' }),
      P('TXT-V02-E02-2', null, { id: 'consent-text' }),
      // E03: политика обработки персональных данных (FR-REG-014).
      link('TXT-V02-E03', 'SCR-V04'),
      // E04: код тестового номера (FR-REG-050); неверный — у поля (FR-REG-003); пятый подряд — коды закрыты (NFR-SEC-001).
      C.field({ key: fCode.key, label: t('TXT-V02-E04'), labelTextId: 'TXT-V02-E04', hint: t('TXT-V02-E04-HINT'), hintTextId: 'TXT-V02-E04-HINT',
        value: fCode.value, inputmode: 'numeric', onInput: fCode.onInput, describedBy: m.lockedUntil ? 'login-lock' : null,
        error: m.code ? t('TXT-V02-ERR-CODE') : null, errorTextId: 'TXT-V02-ERR-CODE' }),
      // Время — вверх до целой минуты: с него код примут (О-46). Блок получает фокус после «Войти» (SA-06).
      m.lockedUntil ? lockBlock(m.lockedUntil) : null,
      // E20: «Войти» — главное действие.
      C.button({ id: 'login-submit', text: t('TXT-V02-E20'), textId: 'TXT-V02-E20', kind: 'primary', onClick: submit }),
      // E05: ссылка на открытую страницу (вид к пилоту, FR-REG-075).
      h('div', { class: 'block-gap' }, link('TXT-V02-E05', 'SCR-V01', true))
    ];
  }
};
