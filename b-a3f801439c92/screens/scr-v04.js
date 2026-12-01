// SCR-V04. Политика обработки персональных данных (screens.yaml; FR-REG-007, FR-REG-013): по постоянному адресу без
// входа. Текст — учебная заглушка с честной подписью (E01; решение оркестратора О-32). «Назад» (E20) — туда, откуда
// открыта. Состояний loading и error без сервера нет (prototype.md, 10.2).
// leave: открыта с экрана адреса нового лота и ушла не обратно на него — адрес стирается (NFR-PDN-024; screens/new-lot.js).

import { leaveNewLot } from './new-lot.js';

export default {
  id: 'SCR-V04',
  leave: function (next, store) { leaveNewLot('SCR-V04', next, store); },
  render: function (ctx) {
    const h = ctx.h;
    const t = ctx.t;
    return [
      h('h1', { 'data-text-id': 'TXT-V04-T', text: t('TXT-V04-T') }),
      h('p', { 'data-text-id': 'TXT-V04-E01', text: t('TXT-V04-E01') }),
      ctx.C.button({ text: t('TXT-COM-BACK'), textId: 'TXT-COM-BACK', onClick: function () { ctx.back(); } })
    ];
  }
};
