// SCR-B04. Допуск к торгам (screens.yaml; UF-B01; задание TB2). Шаг Б1.
//
// h1 — TXT-B04-T; под ним — зачем допуск (TXT-B04-INTRO, у E01). E01 — шаги допуска списком, состояние словом (CMP-34; FR-REG-017,
// FR-ADM-043): «Правила площадки — приняты / не приняты» (TXT-B04-E01-1-YES, -NO), «Отметка сотрудника площадки «допущен» — есть / пока
// нет» (TXT-B04-E01-2-YES, -NO), пока отметки нет — «Когда сотрудник площадки отметит допуск, придёт уведомление.» (TXT-B04-E01-3; срок
// не обещается, О-34; FR-NTF-094). E20 — отметка «Принимаю правила площадки» (CMP-07), если ту же версию правил человек ещё не принимал
// (FR-REG-042; принятые при первом лоте засчитываются — AT-REG-133): нажата — принятие записано с версией и временем (Actions.acceptRules).
// E21 — «Прочитать правила» → SCR-V03, отдельной строкой под отметкой. E02 — «куплено как есть» (D-159), E03 — как устроена оплата, E04 —
// документов не просят (FR-REG-046, FR-REG-047). E05 (ИП, ручная проверка статуса) — вне первой версии, не показывается (pilot_hidden).
// states.other: правила приняты, отметки нет — TXT-B04-OTH-WAIT (и E01-3); допущен — «Вы допущены к торгам.» (TXT-B04-OTH-OK), фокус на
// нём после отметки, под ним E22 — «К лоту № …» (TXT-B04-E22) на лот из адреса #/scr-b04/<лот> или «Смотреть лоты» (TXT-B10-E21) на ленту
// (шаг Г2, BA-02). no_access: заблокирован или отозвал согласие — вместо шагов и отметки TXT-COM-BLOCKED и/или TXT-COM-REVOKED (при обоих
// — обе строки, блокировка первой; FR-CAB-019, FR-REG-059). loading, error, offline не возникают (prototype.md, 10.2). Экран перерисовывают
// уведомления вошедшему (отметка «допущен» с экрана ведущего, блокировка) — README, раздел 5, правило 5.

import * as Actions from '../actions.js';
import { admissionSteps, buyerAdmitted } from '../rules/live.js';
import { needsRules, findLot } from '../rules/lots.js';

export default {
  id: 'SCR-B04',
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const s = ctx.state;
    const user = (s.world.users || []).filter(function (u) { return u.id === s.session.userId; })[0] || null;
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function focusId(id) {
      const n = document.getElementById(id) || document.querySelector('#main h1');
      if (!n) return;
      if (!n.hasAttribute('tabindex') && !/^(INPUT|BUTTON|A)$/.test(n.tagName)) n.setAttribute('tabindex', '-1');
      n.focus();
    }
    const out = [h('h1', { tabindex: '-1', 'data-text-id': 'TXT-B04-T', text: t('TXT-B04-T') })];

    const blocked = !!(user && user.blocked);
    const revoked = !!(user && user.consentRevoked);
    if (blocked || revoked) {
      out.push(C.refusalBlock([blocked ? P('TXT-COM-BLOCKED') : null, revoked ? P('TXT-COM-REVOKED') : null].filter(Boolean), null, 'b04-denied'));
    } else {
      const st = admissionSteps(user);
      out.push(P('TXT-B04-INTRO', null, { class: 'block-gap' }));
      out.push(h('div', { class: 'box block-gap' }, C.admissionStepsList([
        P(st.rules ? 'TXT-B04-E01-1-YES' : 'TXT-B04-E01-1-NO'),
        [P(st.mark ? 'TXT-B04-E01-2-YES' : 'TXT-B04-E01-2-NO'), st.mark ? null : P('TXT-B04-E01-3')]
      ], 'b04-steps')));
      if (needsRules(user, ctx.params)) {
        out.push(h('div', { class: 'block-gap' }, [
          C.check({ id: 'b04-rules', label: t('TXT-B04-E20'), textId: 'TXT-B04-E20', checked: false, onChange: function (v) {
            if (!v) return;
            const r = Actions.acceptRules(ctx.store, { userId: s.session.userId });
            // Заблокировали или отозвали согласие, пока экран был открыт: правило не записывает — экран уже в виде no_access.
            if (!r.ok) { ctx.setMessage(null); focusId('b04-denied'); return; }
            focusId('b04-status');
          } })
        ]));
      }
      out.push(C.linkRow({ id: 'b04-rules-link', text: t('TXT-B04-E21'), textId: 'TXT-B04-E21', href: ctx.routeOf('SCR-V03'),
        onClick: function (e) { e.preventDefault(); ctx.go(ctx.routeOf('SCR-V03')); } }));
      if (st.rules) {
        out.push(h('div', { class: 'box block-gap', id: 'b04-status', role: 'status', tabindex: '-1' },
          P(buyerAdmitted(user) ? 'TXT-B04-OTH-OK' : 'TXT-B04-OTH-WAIT')));
        // E22 (шаг Г2; замечание BA-02, решение оркестратора О-93): допущен — под «Вы допущены к торгам.» главная ссылка к лоту, с которого
        // пришли кнопкой «К допуску» (номер лота — в адресе #/scr-b04/<лот>): TXT-B04-E22 на SCR-B02; пришёл не с лота — TXT-B10-E21 на SCR-B01.
        if (buyerAdmitted(user)) {
          const from = ctx.args[0] ? findLot(s.world, ctx.args[0]) : null;
          out.push(h('div', { class: 'block-gap btn-group' }, from
            ? C.button({ id: 'b04-to-lot', kind: 'primary', text: t('TXT-B04-E22', [from.number]), textId: 'TXT-B04-E22', onClick: function () { ctx.go(ctx.routeOf('SCR-B02', from.id)); } })
            : C.button({ id: 'b04-to-feed', kind: 'primary', text: t('TXT-B10-E21'), textId: 'TXT-B10-E21', onClick: function () { ctx.go(ctx.routeOf('SCR-B01')); } })));
        }
      }
    }
    if (blocked || revoked) {
      out.push(C.linkRow({ id: 'b04-rules-link', text: t('TXT-B04-E21'), textId: 'TXT-B04-E21', href: ctx.routeOf('SCR-V03'),
        onClick: function (e) { e.preventDefault(); ctx.go(ctx.routeOf('SCR-V03')); } }));
    }
    out.push(P('TXT-B04-E02', null, { class: 'block-gap' }));
    out.push(P('TXT-B04-E03'));
    out.push(P('TXT-B04-E04'));
    return out;
  }
};
