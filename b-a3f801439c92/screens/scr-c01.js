// SCR-C01. Профиль (screens.yaml; UF-C02, часть UF-C04). Сделано в этом шаге:
//   E01 — учётная запись заблокирована и причина, нейтрально (FR-REG-045; блокирует ведущий, prototype.md, 8.6);
//   E02 — согласие дано (дата) или отозвано и что сейчас не принимается (FR-REG-012, FR-REG-072);
//   E23 → окно E06 — перечень последствий целиком, «Отозвать согласие» и «Не отзывать» равного веса (FR-REG-095,
//        AT-REG-187…189); отзыв — actions.revokeConsent (FR-REG-011, FR-REG-055, FR-REG-058…);
//   E03 — учитываемые отметки о срыве: заголовок и строки TXT-C01-E03-ROW «{дата} · сделка № … · вы — {роль} · {причина}»
//        (FR-BLK-024): роль — TXT-C01-E03-ROLE-S или -ROLE-B, причина — та же, что при отмене сделки (TXT-S12-E01-WHY-…;
//        ui/text.js, cancelReason); нет отметок — «Отметок о срыве нет.». Строки «сколько осталось до блокировки» нет —
//        автоматическая блокировка выключена. Отметка — { counted, at, dealNumber, role: 'seller' | 'buyer', cause,
//        fraudCaseTextId? } в user.strikes; ставят её экраны сделки и экран ведущего (в этом шаге отметок не возникает);
//   E26 — кабинеты продавца и покупателя без повторного входа (FR-CAB-015); E27 — правила и политика;
//   E24, E25 — «Выйти» и «Выйти на всех устройствах» (FR-CAB-020, FR-CAB-021): в прототипе других устройств нет,
//        обе стирают вход в этой вкладке; затем экран входа с заменой записи истории (FR-CAB-022).
// Карты (шаг С4; UF-C05, SCR-C03; замечание SA-04): строка учебной оплаты первым блоком (CMP-19), E04 — карты для оплаты по маске с
// «Отвязать карту» (E21) и «Привязать учебную карту» (E20), E05 — карта для выплаты (TXT-C01-E05-ROW) с «Заменить» (E22) или, пока её
// нет, «Карты для выплаты нет…» (TXT-C01-E05-EMPTY) и «Ввести карту для выплаты» (TXT-S12-E28); учебные
// цифры маски — prototype.md, раздел 4.2 («0000», «0001»…). Без сервера нет loading, error, offline (prototype.md, 10.2).

import * as Actions from '../actions.js';
import * as Cards from '../rules/cards.js';
import { mskParts, monthWord } from '../time.js';
import { cancelReason } from '../ui/text.js';

const ROLE_TEXT = Object.freeze({ seller: 'TXT-C01-E03-ROLE-S', buyer: 'TXT-C01-E03-ROLE-B' });

const CONSEQUENCES = ['TXT-C01-E06-L1', 'TXT-C01-E06-L2', 'TXT-C01-E06-L3', 'TXT-C01-E06-L4', 'TXT-C01-E06-L5', 'TXT-C01-E06-L6', 'TXT-C01-E06-L7', 'TXT-C01-E06-L8'];

export default {
  id: 'SCR-C01',
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const me = ctx.state.session.userId;
    const user = ctx.state.world.users.filter(function (u) { return u.id === me; })[0] || {};
    function P(id, params, attrs) { return h('p', Object.assign({ 'data-text-id': id, text: t(id, params) }, attrs || {})); }
    function link(id, screen) {
      const href = ctx.routeOf(screen);
      return C.linkRow({ text: t(id), textId: id, href: href, onClick: function (e) { e.preventDefault(); ctx.go(href); } });
    }
    function logout() {
      Actions.logout(ctx.store);
      ctx.go(ctx.routeOf('SCR-V02'), { replace: true });
    }
    function openRevoke() {
      C.confirmDialog({
        title: t('TXT-C01-E06-H'),
        equal: true,
        body: [
          P('TXT-C01-E06-1'),
          h('ul', { class: 'plain-list' }, CONSEQUENCES.map(function (id) { return h('li', { 'data-text-id': id, text: t(id) }); })),
          P('TXT-C01-E06-2'),
          P('TXT-C01-E06-3'),
          P('TXT-C01-E06-4')
        ],
        returnTo: function () { return document.getElementById('consent-revoke'); },
        buttons: [
          { text: t('TXT-C01-E28'), onClick: function (close) {
            close();
            Actions.revokeConsent(ctx.store, { userId: me });
            const state = document.getElementById('consent-state');
            if (state) state.focus();
          } },
          { text: t('TXT-C01-E29') }
        ]
      });
    }

    let consent = null;
    if (user.consentRevoked) consent = P('TXT-C01-E02-OFF', null, { id: 'consent-state', tabindex: '-1' });
    else if (user.consentAt) {
      const d = mskParts(user.consentAt);
      consent = P('TXT-C01-E02-ON', [d.d, monthWord(d.mo), d.y], { id: 'consent-state', tabindex: '-1' });
    }
    const counted = (user.strikes || []).filter(function (s) { return s.counted; });
    function strikeRow(s) {
      const d = mskParts(s.at);
      return h('li', null, P('TXT-C01-E03-ROW', [d.d, monthWord(d.mo), d.y, s.dealNumber, t(ROLE_TEXT[s.role]), cancelReason(s.cause, s.fraudCaseTextId)]));
    }

    // E04, E20, E21: учебные карты для оплаты по маске (FR-CAB-016); отвязать последнюю нельзя, пока лидирует в торгах или есть сделка
    // «Ожидает оплаты» — причина TXT-C01-E21-ERR без красного, фокус на ней (FR-REG-041; CMP-10).
    // Подпись «Отвязать карту» для программы чтения экрана называет карту по маске (TXT-C01-E21-A11Y; screens.yaml, SCR-C01 a11y; замечание LC-15).
    function cardRow(c) {
      const unbind = C.button({ id: 'card-unbind-' + c.digits, text: t('TXT-C01-E21'), textId: 'TXT-C01-E21', onClick: function () {
          const r = Actions.unbindCard(ctx.store, { userId: me, digits: c.digits });
          if (!r.ok && r.reason === 'last_card') {
            ctx.setMessage({ card: 'last_card' });
            const n = document.getElementById('c01-card-err');
            if (n) n.focus();
            return;
          }
          ctx.setMessage(null);
          // Заголовок своего экрана — в <main id="main"> оболочки (замечание SD-06).
          const h1 = document.querySelector('#main h1');
          if (h1) h1.focus();
        } });
      unbind.setAttribute('aria-label', t('TXT-C01-E21-A11Y', [c.digits]));
      return h('li', { class: 'list-card' }, [P('TXT-C01-E04-ROW', [c.digits]), unbind]);
    }
    const cards = Cards.payCards(user);
    const toCard = function (arg) { return function () { ctx.go(ctx.routeOf('SCR-C03', arg)); }; };
    const payCards = C.section({ title: t('TXT-C01-E04-H'), titleTextId: 'TXT-C01-E04-H', children: [
      cards.length ? h('ul', { class: 'task-list' }, cards.map(cardRow)) : P('TXT-C01-E04-EMPTY'),
      ctx.message && ctx.message.card === 'last_card' ? h('div', { class: 'box', id: 'c01-card-err', role: 'status', tabindex: '-1' }, P('TXT-C01-E21-ERR')) : null,
      h('div', { class: 'block-gap-s' }, C.button({ id: 'card-bind', text: t('TXT-C01-E20'), textId: 'TXT-C01-E20', onClick: toCard('pay') }))
    ] });
    // E05, E22: карта для выплаты по маске (FR-CAB-017) — своя строка TXT-C01-E05-ROW и «Заменить карту для выплаты» (E22); нет карты —
    // «Карты для выплаты нет…» (TXT-C01-E05-EMPTY) и «Ввести карту для выплаты» (TXT-S12-E28) на SCR-C03 (texts.yaml 2026-11-29).
    const payout = C.section({ title: t('TXT-C01-E05-H'), titleTextId: 'TXT-C01-E05-H', children: user.payoutCard
      ? [P('TXT-C01-E05-ROW', [user.payoutCard.digits]), h('div', { class: 'block-gap-s' }, C.button({ id: 'payout-replace', text: t('TXT-C01-E22'), textId: 'TXT-C01-E22', onClick: toCard('out') }))]
      : [P('TXT-C01-E05-EMPTY'), h('div', { class: 'block-gap-s' }, C.button({ id: 'payout-bind', text: t('TXT-S12-E28'), textId: 'TXT-S12-E28', onClick: toCard('out') }))] });

    return [
      // E04: «Учебная оплата — деньги не списываются» — первым блоком экрана (CMP-19, DP-15; FR-PAY-058).
      C.trainingLine(['TXT-COM-TRAIN-2']),
      // tabindex: на заголовок ставится фокус после «Отвязать карту» (замечание SD-06).
      h('h1', { tabindex: '-1', 'data-text-id': 'TXT-C01-T', text: t('TXT-C01-T') }),
      // E01: блокировка и причина.
      user.blocked ? h('div', { class: 'box' }, [
        P('TXT-COM-BLOCKED'),
        user.blockReasonId ? P('TXT-COM-BLOCKED-WHY', [t(user.blockReasonId)]) : null
      ]) : null,
      // E02 и E23: согласие и его отзыв.
      consent,
      user.consentRevoked ? null : C.button({ id: 'consent-revoke', text: t('TXT-C01-E23'), textId: 'TXT-C01-E23', onClick: openRevoke }),
      // E03: учитываемые отметки о срыве.
      C.section({ title: t('TXT-C01-E03-H'), titleTextId: 'TXT-C01-E03-H', children: counted.length ? h('ul', { class: 'plain-list' }, counted.map(strikeRow)) : P('TXT-C01-E03-EMPTY') }),
      payCards,
      payout,
      // E26: кабинеты; E27: правила и политика.
      h('div', { class: 'block-gap' }, [
        link('TXT-C01-E26-1', 'SCR-S01'),
        link('TXT-C01-E26-2', 'SCR-B10'),
        link('TXT-COM-RULES', 'SCR-V03'),
        link('TXT-COM-POLICY', 'SCR-V04')
      ]),
      // E24, E25: два отдельных действия выхода — обычные кнопки столбцом.
      h('div', { class: 'btn-group block-gap' }, [
        C.button({ id: 'logout', text: t('TXT-C01-E24'), textId: 'TXT-C01-E24', onClick: logout }),
        C.button({ id: 'logout-all', text: t('TXT-C01-E25'), textId: 'TXT-C01-E25', describedBy: 'logout-all-hint', onClick: logout })
      ]),
      P('TXT-C01-E25-HINT', null, { id: 'logout-all-hint', class: 'block-gap-s' })
    ];
  }
};
