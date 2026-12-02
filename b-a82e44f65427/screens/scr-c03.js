// SCR-C03. Учебная форма карты (screens.yaml; UF-C05, UF-S01, UF-S09). Адрес: #/scr-c03/pay — карта для оплаты покупок (из профиля),
// #/scr-c03/out — карта для выплаты (из профиля и с экрана сделки SCR-S12-E28). Правила — rules/cards.js.
//
// E01 — строка учебной оплаты первым блоком (CMP-19; FR-PAY-058). E02 — для чего карта (TXT-C03-E02-PAY или -OUT). E20 «Привязать
// учебную карту» — главное действие, без полей номера карты (FR-PAY-059, NFR-SEC-004); после привязки — маска «•••• 0000» (E03,
// учебные цифры — prototype.md, 4.2), фокус на ней, кнопки привязки больше нет. Карта для выплаты отправляет выплату, которая её ждёт
// (FR-PAY-024). E21 «Назад» — туда, откуда открыт (по умолчанию — профиль). Ссылка на политику — общий элемент POLICY (FR-REG-014).
// no_access: заблокирован — карту для выплаты ввести можно по сделке с поступившими деньгами (FR-BLK-022), иначе — TXT-COM-BLOCKED.
// Состояния: empty — «Карта ещё не привязана.» (TXT-C03-EMPTY), пока карты этого вида нет; loading, error, offline без сервера не
// возникают (prototype.md, 10.2): привязка учебной карты не отказывает.

import * as Actions from '../actions.js';
import { canBind, payCards } from '../rules/cards.js';

export default {
  id: 'SCR-C03',
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const me = ctx.state.session.userId;
    const kind = ctx.args[0] === 'out' ? 'payout' : 'pay';
    const user = ctx.state.world.users.filter(function (u) { return u.id === me; })[0] || null;
    const m = ctx.message || {};
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    const policy = ctx.routeOf('SCR-V04');
    const out = [
      C.trainingLine(['TXT-COM-TRAIN-2']),
      h('h1', { tabindex: '-1', 'data-text-id': 'TXT-C03-T', text: t('TXT-C03-T') }),
      P(kind === 'payout' ? 'TXT-C03-E02-OUT' : 'TXT-C03-E02-PAY')
    ];
    if (m.bound) {
      out.push(h('div', { class: 'box block-gap', id: 'c03-done', role: 'status', tabindex: '-1' }, P('TXT-C03-E03', [m.bound])));
    } else if (!canBind(ctx.state.world, user, kind)) {
      out.push(C.refusalBlock([P('TXT-COM-BLOCKED')], null, 'c03-blocked'));
    } else {
      // states.empty: карты этого вида у человека нет — «Карта ещё не привязана.» над кнопкой (TXT-C03-EMPTY; texts.yaml 2026-11-29).
      const none = kind === 'payout' ? !(user && user.payoutCard) : !(user && payCards(user).length);
      if (none) out.push(P('TXT-C03-EMPTY', null, { id: 'c03-empty' }));
      out.push(h('div', { class: 'block-gap' }, C.button({ id: 'c03-bind', kind: 'primary', text: t('TXT-C03-E20'), textId: 'TXT-C03-E20', onClick: function () {
        const r = Actions.bindCard(ctx.store, { userId: me, kind: kind });
        if (!r.ok) { ctx.setMessage(null); return; }
        ctx.setMessage({ bound: r.digits });
        const n = document.getElementById('c03-done');
        if (n) n.focus();
      } })));
    }
    out.push(h('div', { class: 'block-gap' }, [
      C.button({ id: 'c03-back', text: t('TXT-COM-BACK'), textId: 'TXT-COM-BACK', onClick: function () { ctx.back(ctx.routeOf('SCR-C01')); } }),
      C.linkRow({ text: t('TXT-COM-POLICY'), textId: 'TXT-COM-POLICY', href: policy, onClick: function (e) { e.preventDefault(); ctx.go(policy); } })
    ]));
    return out;
  }
};
