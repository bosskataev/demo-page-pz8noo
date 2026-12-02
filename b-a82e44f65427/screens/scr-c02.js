// SCR-C02. Раздел уведомлений (screens.yaml; UF-C03, UF-S04, UF-S05, UF-S06; задание TS5). В первой версии уведомления — только здесь
// (FR-NTF-001, FR-ADM-044): других каналов в прототипе нет (prototype.md, 10.1).
// E01 — уведомления этого участника, новые сверху (rules/notices.js, noticesFor); в каждом (CMP-32) строки идут в порядке правила
// texts.yaml (rules, «Уведомление»; замечание SC-09): основной текст целиком (ui/notices.js, noticeSpec; TXT-C02-N…; срок «МСК» без
// остатка на месте {срок} — CMP-12, noRemaining, год — по моменту уведомления), «Лот № …, …» (TXT-C02-LOT), дополнительные строки
// (TXT-C02-N025-2, TXT-C02-N079, TXT-C02-N054-B-1 или -B-2), учебная строка у уведомлений о деньгах (TXT-COM-TRAIN-2; замечание SC-02),
// последней — «Открыть» (E20) с подписью для программы чтения экрана по экрану, куда ведёт (TXT-C02-E20-A11Y-LOT, -DEAL, -ADMIT, а у
// ссылки на профиль, вид blocked, — -PROFILE «Открыть профиль»; замечание RG-01, шаг Г1). Без подписи ссылка читается вместе с текстом
// уведомления (aria-describedby).
// E02 — телефонов, адресов и имён в словах нет (FR-NTF-016). E03 — строка об утилизации в «лот не продан» (FR-NTF-079, FR-UTL-056).
// E04 — отметка о срыве (TXT-C02-N064). E05 — отметок «критичное» нет. E06 — допуск (FR-NTF-094).
// Состояния: empty — «Уведомлений пока нет.»; loading, error, offline без сервера не возникают (prototype.md, 10.2).
// watch — новые уведомления этому участнику (README, раздел 5).

import { noticesFor } from '../rules/notices.js';
import { noticeSpec, DATE } from '../ui/notices.js';

export default {
  id: 'SCR-C02',
  watch: function (scope, ctx) {
    const me = ctx.state.session.userId;
    return !!me && (scope.userIds || []).indexOf(me) >= 0;
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const me = ctx.state.session.userId;
    const w = ctx.state.world;
    const items = noticesFor(w, me).map(function (n) { return { n: n, s: noticeSpec(n, me, w) }; }).filter(function (x) { return !!x.s; });

    function value(v) {
      if (v === DATE) return C.DL_DATE;
      if (v && typeof v === 'object') return C.money(v.money);
      return v;
    }
    function row(x) {
      const n = x.n;
      const s = x.s;
      const values = s.params.map(value);
      const textNodeId = 'notice-' + n.id + '-text';
      const main = s.params.indexOf(DATE) >= 0
        ? C.deadline({ textId: s.textId, params: values, at: s.at, now: ctx.now, yearRef: n.at, noRemaining: true, template: s.template || undefined })
        : C.para(s.textId, values, null, s.template || undefined);
      main.id = textNodeId;
      const lotLine = s.lot ? C.para('TXT-C02-LOT', [s.lot.number, s.lot.category], { id: 'notice-' + n.id + '-lot' }) : null;
      const extra = s.extra.map(function (e) { return C.para(e.textId, e.params.map(value)); });
      const training = s.training ? C.para('TXT-COM-TRAIN-2', []) : null;
      const href = ctx.routeOf(s.link.screenId, s.link.arg);
      const open = C.linkRow({ text: t('TXT-C02-E20'), textId: 'TXT-C02-E20', href: href, onClick: function (e) { e.preventDefault(); ctx.go(href); } });
      if (s.a11y) open.setAttribute('aria-label', t(s.a11y.textId, s.a11y.params));
      else open.setAttribute('aria-describedby', textNodeId);
      return h('li', { class: 'list-card notice-row', 'data-notice': n.id }, [main, lotLine, extra, training, open]);
    }

    return [
      h('h1', { tabindex: '-1', 'data-text-id': 'TXT-C02-T', text: t('TXT-C02-T') }),
      items.length ? h('ul', { class: 'task-list', id: 'c02-list' }, items.map(row)) : h('p', { 'data-text-id': 'TXT-C02-EMPTY', text: t('TXT-C02-EMPTY') })
    ];
  }
};
