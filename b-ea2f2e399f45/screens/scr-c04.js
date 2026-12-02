// SCR-C04. «Требуют действия» — экран после входа (screens.yaml; FR-CAB-011, FR-CAB-015, FR-REG-045, FR-REG-019).
// Дела — по состоянию учебного мира (rules/tasks.js): у каждого роль («продаю» или «покупаю»), лот и категория, конец
// срока «МСК» и остаток (E01, E02; CMP-31, CMP-12); порядок — по ближайшему сроку, дело без срока последним (E03).
// Вся строка — ссылка на экран лота или сделки (E20). Заблокированному — строка о блокировке и ссылка на профиль (E04).
// Пусто — что здесь появится и две кнопки одного вида: «Продать технику», «Смотреть лоты» (empty; E21, E22).
// watch: дела по своим лотам и сделкам и всё, что пришло этому участнику, — иначе сделанное дело осталось бы на
// экране (README, «Как написать экран», раздел 5). Без сервера не возникают loading, error, offline (prototype.md, 10.2).

import { tasksFor } from '../rules/tasks.js';
import { nodeTitle } from '../rules/catalog.js';
import { CATALOG } from '../data/catalog.js';
import { raw, placeholders, fill } from '../ui/text.js';

const ROW = 'TXT-C04-E01-ROW';
const ROLE_TEXT = Object.freeze({ seller: 'TXT-C04-E01-ROLE-S', buyer: 'TXT-C04-E01-ROLE-B' });
// Дело → слова дела (TXT-C04-E01-1…7) и экран, на который ведёт строка.
const TASK_TEXT = Object.freeze({
  decide: 'TXT-C04-E01-1', pay_link: 'TXT-C04-E01-2', payout_card: 'TXT-C04-E01-3', choose_method: 'TXT-C04-E01-4',
  mark_handover: 'TXT-C04-E01-5', confirm_receipt: 'TXT-C04-E01-6', answer_extension: 'TXT-C04-E01-7'
});
const TASK_SCREEN = Object.freeze({
  decide: { seller: 'SCR-S09' }, pay_link: { buyer: 'SCR-B06' }, payout_card: { seller: 'SCR-S12' }, choose_method: { buyer: 'SCR-B05' },
  mark_handover: { seller: 'SCR-S12' }, confirm_receipt: { buyer: 'SCR-B08' }, answer_extension: { seller: 'SCR-S12', buyer: 'SCR-B07' }
});

function byId(list, id) {
  return (list || []).filter(function (x) { return x.id === id; })[0] || null;
}

export default {
  id: 'SCR-C04',
  watch: function (scope, ctx) {
    const me = ctx.state.session.userId;
    if (!me) return false;
    const w = ctx.state.world;
    if ((scope.userIds || []).indexOf(me) >= 0) return true;
    if ((scope.lotIds || []).some(function (id) { const l = byId(w.lots, id); return !!l && l.sellerId === me; })) return true;
    return (scope.dealIds || []).some(function (id) { const d = byId(w.deals, id); return !!d && (d.sellerId === me || d.buyerId === me); });
  },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    const C = ctx.C;
    const me = ctx.state.session.userId;
    const w = ctx.state.world;
    const user = byId(w.users, me) || {};
    const tasks = tasksFor(w, me, ctx.params);
    function P(id, params) { return h('p', { 'data-text-id': id, text: t(id, params) }); }

    function row(task) {
      const lot = byId(w.lots, task.lotId);
      // Категория лота — категория, раздел или подраздел (FR-CAT-007; замечание SA-01): название — nodeTitle. Лота или узла
      // каталога нет (учебный мир так не собирается — тест «SA-01») — строки нет, экран не падает.
      const category = lot ? nodeTitle(CATALOG, lot.categoryId) : null;
      if (!lot || !category) return null;
      // {роль_дела} — своим номером (TXT-C04-E01-ROLE-S, -ROLE-B; texts.yaml 2026-11-29: прежде группа вариантов).
      const role = t(ROLE_TEXT[task.role]);
      const what = t(TASK_TEXT[task.kind]);
      let content;
      if (task.until !== null) {
        content = C.deadline({ textId: ROW, params: [what, role, lot.number, category, C.DL_DATE, C.DL_REMAINING], at: task.until, now: ctx.now });
      } else {
        // Дело без срока — строка без «до {срок}. {Остаток}.» (заметка TXT-C04-E01-ROW). Подстановки — по порядку:
        // дело, роль, номер лота, категория, срок, остаток (тест «Порядок подстановок»).
        const tpl = raw(ROW);
        const names = placeholders(tpl);
        const cut = tpl.lastIndexOf(' · ', tpl.indexOf('{' + names[4] + '}'));
        content = h('p', { 'data-text-id': ROW, text: fill(tpl.slice(0, cut), [what, role, lot.number, category], ROW) });
      }
      const href = ctx.routeOf(TASK_SCREEN[task.kind][task.role], task.dealId || task.lotId);
      return h('li', null, C.listRow({
        href: href, children: content, openText: t('TXT-C04-E20'), openTextId: 'TXT-C04-E20',
        onClick: function (e) { e.preventDefault(); ctx.go(href); }
      }));
    }

    const profile = ctx.routeOf('SCR-C01');
    return [
      h('h1', { 'data-text-id': 'TXT-C04-T', text: t('TXT-C04-T') }),
      // E04: учётная запись заблокирована — нейтрально, со ссылкой на профиль (FR-REG-045).
      user.blocked ? C.refusalBlock([P('TXT-C04-E04'), C.linkRow({ text: t('TXT-C04-E04-LINK'), textId: 'TXT-C04-E04-LINK', href: profile,
        onClick: function (e) { e.preventDefault(); ctx.go(profile); } })]) : null,
      tasks.length ? h('ul', { class: 'task-list' }, tasks.map(row).filter(Boolean)) : P('TXT-C04-EMPTY'),
      h('div', { class: 'btn-group block-gap' }, [
        C.button({ text: t('TXT-C04-E21'), textId: 'TXT-C04-E21', onClick: function () { ctx.go(ctx.routeOf('SCR-S02')); } }),
        C.button({ text: t('TXT-C04-E22'), textId: 'TXT-C04-E22', onClick: function () { ctx.go(ctx.routeOf('SCR-B01')); } })
      ])
    ];
  }
};
