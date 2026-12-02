// Общие компоненты экранов (docs/05-ux/design-system.md, раздел 5). Слова — только переданные
// снаружи тексты из texts.yaml (ui/text.js); компонент сам слов не добавляет.
//
// Есть: CMP-01 шапка, CMP-02 навигация (кнопка «Меню» и экран меню — собирает оболочка, shell.js),
// CMP-03 кнопка, CMP-04 ссылка, CMP-05 группа равного веса, CMP-06 выбор варианта, CMP-07 отметка, CMP-08 поле,
// CMP-09 сообщение об ошибке, CMP-20 блок «кто увидит», CMP-38 закреплённая кнопка, para — абзац с узлами в подстановках,
// CMP-15 (вид списка «название — значение»), CMP-31 строка дела, CMP-37 раздел длинной страницы,
// CMP-10 сообщение об отказе, CMP-12 срок (и dateText — момент TXT-DL-05 с теми же переносами), CMP-14 сумма,
// CMP-16 метка состояния, CMP-17 блок обязательства,
// CMP-18 окно подтверждения, CMP-19 строка учебного режима, CMP-36 блок указателя, CMP-39 просмотр фото,
// CMP-40 пометка «вид к пилоту», заглушки фото и видео учебных лотов (prototype.md, 4.6).
// Остальные компоненты добавляет следующая часть.

import { h, nextId, clear } from './dom.js';
import { t, raw, placeholders, dateChunks, glueNumbers, capitalize, chooseTemplate, omitPart } from './text.js';
import { formatDeadline, formatRemaining, formatRemainingA11y } from '../time.js';
import { mediaUrl, PLACEHOLDER } from '../data/media.js';

const NBSP = ' ';

// CMP-01. Шапка: «TechPrice» (размечено как английское), справа — кнопка «Меню» у вошедшего (CMP-02,
// собирает оболочка) и невидимая область открытия экрана ведущего (prototype.md, 8.1).
export function header(opts) {
  const o = opts || {};
  return h('header', { class: 'site-header' }, [
    h('span', { class: 'brand', lang: 'en', text: t('TXT-V01-T') }),
    o.nav || null,
    o.corner || null
  ]);
}

// CMP-03. kind: 'primary' — главное действие (только где в screens.yaml вес «главное»),
// 'secondary' — обычная. disabled — недоступная. id — постоянный на экране: по нему окно подтверждения находит
// кнопку заново после перерисовки (returnTo функцией, CMP-18).
// textId — номер текста кнопки (атрибут data-text-id): по нему проверки находят элемент экрана; на экране не виден.
export function button(o) {
  const b = h('button', {
    type: 'button',
    id: o.id || null,
    class: 'btn ' + (o.kind === 'primary' ? 'btn-primary' : 'btn-secondary'),
    disabled: !!o.disabled,
    'aria-describedby': o.describedBy || null,
    'data-text-id': o.textId || null,
    'data-pilot': o.pilot ? '' : null
  }, o.text);
  if (o.onClick) {
    b.addEventListener('click', function (e) {
      if (b.disabled) return;
      o.onClick(e, b);
    });
  }
  return b;
}

// Ожидание после нажатия: текст кнопки — строка ожидания, повторно не нажимается (CMP-03).
export function setWaiting(btn, waitText) {
  btn.disabled = true;
  btn.setAttribute('data-wait', '');
  btn.textContent = waitText;
}

// CMP-04. Ссылка — отдельная строка не ниже 44 точек.
export function linkRow(o) {
  return h('a', { class: 'link-row', href: o.href, id: o.id || null, 'data-text-id': o.textId || null, 'data-pilot': o.pilot ? '' : null, onclick: o.onClick || null }, o.text);
}

// CMP-07. Отметка: квадрат слева и текст справа, нажимается вся строка (не ниже 48 точек); не стоит заранее.
// o: { key, label, checked, onChange(checked), error, describedBy, textId, errorTextId, pilot, invalid, inputAttrs }. Ошибка — строкой
// под отметкой (CMP-09), связана с ней. Программа чтения экрана произносит «отмечено» или «не отмечено» (флажок браузера).
// invalid — отметка не принята, а сообщение стоит вне строки (одно на группу отметок, SCR-S11-E22; его id — в describedBy);
// inputAttrs — свои атрибуты флажка (SCR-S11: data-day — какой это день).
export function check(o) {
  const id = o.id || (o.key ? fieldId(o.key) : nextId('c'));
  const errId = o.error ? id + '-err' : null;
  const describedBy = [o.describedBy, errId].filter(Boolean).join(' ') || null;
  const input = h('input', Object.assign({
    type: 'checkbox', id: id, name: o.key || id, checked: !!o.checked, 'aria-describedby': describedBy, 'aria-invalid': o.error || o.invalid ? 'true' : null,
    onchange: o.onChange ? function (e) { o.onChange(e.target.checked, e); } : null
  }, o.inputAttrs || {}));
  return h('div', { class: 'check-field', 'data-pilot': o.pilot ? '' : null }, [
    h('label', { class: 'check', for: id }, [input, h('span', { 'data-text-id': o.textId || null, text: o.label })]),
    o.error ? h('p', { class: 'field-error', id: errId, role: 'alert', 'data-text-id': o.errorTextId || null, text: o.error }) : null
  ]);
}

// CMP-37. Раздел длинной страницы: заголовок раздела (размечен заголовком — программа чтения переходит по нему),
// под ним абзацы и списки; не сворачивается. o: { title, titleTextId, children, pilot }.
export function section(o) {
  const hid = nextId('sec');
  return h('section', { class: 'page-section', 'aria-labelledby': hid, 'data-pilot': o.pilot ? '' : null }, [
    h('h2', { id: hid, 'data-text-id': o.titleTextId || null, text: o.title }),
    o.children
  ]);
}

// CMP-15 (вид списка «название — значение», design-system.md: блок цен и сроков SCR-V03-E02, SCR-V01-E04, E06).
// Блок surface в рамке, строки списком (не таблицей), между строками — тонкий разделитель. rows — узлы или массивы
// узлов, по строке на элемент. Строки «название — сумма» с итогом (разбивка суммы) этот вид не делает — он для
// следующего автора CMP-15.
export function kvList(rows, o) {
  const opts = o || {};
  return h('div', { class: 'box kv-box', 'data-pilot': opts.pilot ? '' : null },
    h('ul', { class: 'kv-list' }, rows.map(function (r) { return h('li', { class: 'kv-row' }, r); })));
}

// CMP-15, вид «разбивка суммы» (design-system.md: цена утилизации SCR-S11-E02, расчёт доставки, сделка покупателя, победа, сумма
// к списанию): блок surface в рамке, строки списком (не таблицей), тонкий разделитель; итог — последней строкой, полужирным,
// крупной суммой, над ним разделитель толще (2 точки border). rows — узлы строк «название — сумма» (абзац C.para с C.money на
// месте суммы: сумма не разрывается, при нехватке места строка переносится, а не обрезается); total — узел итога или null
// (итог ещё не известен — строки итога нет). o: { id, rows, total, pilot }.
export function breakdown(o) {
  const rows = (o.rows || []).map(function (r) { return h('li', { class: 'kv-row' }, r); });
  if (o.total) rows.push(h('li', { class: 'kv-row breakdown-total' }, o.total));
  return h('div', { class: 'box breakdown', id: o.id || null, 'data-pilot': o.pilot ? '' : null }, h('ul', { class: 'kv-list' }, rows));
}

// CMP-31. Строка дела и строка списка: рамка 1 точка, во всю ширину; вся строка — одна ссылка на экран лота или
// сделки. o: { href, onClick, children, openText, openTextId } — openText — «Открыть» последней строкой внутри ссылки.
// Строку со своими кнопками (решение по ставке в кабинете, CMP-05) этот вид не делает: там строка не ссылка.
export function listRow(o) {
  return h('a', { class: 'list-row', href: o.href, onclick: o.onClick || null }, [
    o.children,
    o.openText ? h('span', { class: 'list-row-open', 'data-text-id': o.openTextId || null, text: o.openText }) : null
  ]);
}

// CMP-05. Группа действий равного веса: все кнопки обычные, одного вида, столбцом, в порядке
// screens.yaml; ни одна не выделена. labelId — заголовок или вопрос, о чём выбор.
// Между кнопками группы равного веса — 16 точек, а не 12 (design-system.md, 4.2, CMP-05; замечание LC-16): класс equal-group.
export function equalGroup(o) {
  return h('div', { class: 'btn-group equal-group', role: 'group', 'aria-labelledby': o.labelId || null, 'aria-label': o.label || null },
    o.buttons.map(function (b) { return button({ text: b.text, kind: 'secondary', disabled: b.disabled, onClick: b.onClick, id: b.id, textId: b.textId }); }));
}

// CMP-06. Выбор варианта: группа с подписью-вопросом (legend), строки столбцом; в каждой — кружок и текст, нажимается вся
// строка (не ниже 48 точек). Ничего не выбрано заранее (DP-02). Выбранная строка — фон selected_bg и рамка accent сразу,
// без перерисовки экрана (класс choice-selected). Программа чтения экрана произносит «выбрано» или «не выбрано» (радиокнопка).
// o: { key, legend, legendTextId, hint, hintTextId, options: [{ value, text, textId }], value, onChange(value), pilot }.
// id варианта — fieldId(key) + '-' + value: по нему оболочка возвращает фокус после перерисовки.
// describedBy — id сообщения об ошибке или пояснения вне группы (SCR-S11: «Выберите, откуда забрать технику…»); invalid — выбор
// не принят: у вариантов aria-invalid (CMP-06, состояние «ошибка»; README, раздел 6).
export function choiceGroup(o) {
  const base = fieldId(o.key);
  const hintId = o.hint ? base + '-hint' : null;
  const describedBy = [hintId, o.describedBy].filter(Boolean).join(' ') || null;
  const labels = [];
  const rows = o.options.map(function (opt) {
    const id = base + '-' + opt.value;
    const input = h('input', {
      type: 'radio', id: id, name: base, value: opt.value, checked: o.value === opt.value, 'aria-invalid': o.invalid ? 'true' : null,
      onchange: function (e) {
        if (!e.target.checked) return;
        labels.forEach(function (l) { l.classList.toggle('choice-selected', l.querySelector('input').checked); });
        if (o.onChange) o.onChange(opt.value, e);
      }
    });
    const label = h('label', { class: 'choice' + (o.value === opt.value ? ' choice-selected' : ''), for: id }, [input, h('span', { 'data-text-id': opt.textId || null, text: opt.text })]);
    labels.push(label);
    return label;
  });
  // labelledBy — вместо legend: группу подписывает заголовок экрана (шаг съёмки SCR-S05: вопрос — заголовок шага).
  return h('fieldset', { class: 'choice-group', id: base, 'aria-describedby': describedBy, 'aria-labelledby': o.labelledBy || null, 'data-pilot': o.pilot ? '' : null }, [
    o.legend ? h('legend', { 'data-text-id': o.legendTextId || null, text: o.legend }) : null,
    o.hint ? h('p', { class: 'field-hint', id: hintId, 'data-text-id': o.hintTextId || null, text: o.hint }) : null,
    rows
  ]);
}

// CMP-20. Блок «кто увидит»: блок surface в рамке, сразу под полем адреса или на месте контактов; связывается с полем
// как его пояснение (id — в aria-describedby поля). lines — узлы или строки. Без значков замка (CMP-20, «Нельзя»).
export function whoSees(lines, o) {
  const opts = o || {};
  return h('div', { class: 'box who-sees', id: opts.id || null, 'data-pilot': opts.pilot ? '' : null },
    lines.map(function (l) { return l instanceof Node ? l : h('p', { text: l }); }));
}

// CMP-38. Закреплённая кнопка внизу экрана (только SCR-S04-E20): полоса с фоном bg и линией сверху, в ней только кнопка
// главного действия. Содержимое, внутри которого стоит полоса, получает класс has-fixed-bar — снизу отступ на высоту
// полосы, чтобы последний абзац и блок указателя не прятались под кнопкой. Если окно ниже 500 точек, полоса не
// закрепляется и стоит в конце содержимого (CSS). Кнопку с блоком обязательства (CMP-17) так не ставить.
//
// Закреплённая кнопка не лежит поверх блока указателя (D-209; CMP-38 «Нельзя»; решение оркестратора О-54): пока блок указателя
// (CMP-36) того же содержимого хотя бы частично в окне или выше него, полоса не закрепляется и стоит в потоке после блока
// (класс fixed-bar-docked у содержимого). Закреплена она, только пока блок целиком ниже окна. Проверка — при прокрутке и
// смене размера окна (до отрисовки кадра) и после вставки полосы на страницу.
export function fixedBar(buttonNode) {
  watchFixedBars();
  const bar = h('div', { class: 'fixed-bar' }, h('div', { class: 'fixed-bar-inner' }, buttonNode));
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(function () { updateFixedBars(); });
  return bar;
}

// Закрепить или поставить в поток каждую полосу на странице по положению блока указателя её содержимого.
export function updateFixedBars() {
  if (typeof document === 'undefined') return;
  const winH = window.innerHeight || document.documentElement.clientHeight;
  Array.prototype.forEach.call(document.querySelectorAll('.has-fixed-bar'), function (box) {
    const blocks = box.querySelectorAll('.pointer-block');
    const docked = Array.prototype.some.call(blocks, function (b) { return b.getBoundingClientRect().top < winH; });
    if (box.classList.contains('fixed-bar-docked') !== docked) box.classList.toggle('fixed-bar-docked', docked);
  });
}

let fixedBarsWatched = false;
function watchFixedBars() {
  if (fixedBarsWatched || typeof window === 'undefined') return;
  fixedBarsWatched = true;
  window.addEventListener('scroll', updateFixedBars, { passive: true });
  window.addEventListener('resize', updateFixedBars);
}

// Абзац из текста texts.yaml, у которого на местах подстановок — строки, числа или узлы (сумма CMP-14, момент dateText):
// значения — по порядку первых появлений подстановок (как t). attrs — атрибуты абзаца; data-text-id ставится сам.
export function para(textId, params, attrs, template) {
  const tpl = template || raw(textId);
  const names = placeholders(tpl);
  const values = params || [];
  const re = /\{([^{}|]+)\}/g;
  const parts = [];
  let last = 0;
  let m;
  while ((m = re.exec(tpl))) {
    const v = values[names.indexOf(m[1])];
    if (v === undefined || v === null) throw new Error('text-param-missing: ' + textId + ' {' + m[1] + '}');
    parts.push(tpl.slice(last, m.index));
    parts.push(v instanceof Node ? v : String(v));
    last = m.index + m[0].length;
  }
  parts.push(tpl.slice(last));
  return h('p', Object.assign({ 'data-text-id': textId }, attrs || {}), parts);
}

// CMP-14. Сумма в копейках → «136 363 ₽»: неразрывный пробел между разрядами и перед «₽». Суммы на экране —
// целые рубли (FR-AUC-006); сумма с копейками — ошибка в коде экрана, а не повод округлить (замечание PR-02).
export function formatMoney(kop) {
  if (typeof kop !== 'number' || !isFinite(kop) || Math.floor(kop) !== kop || kop % 100 !== 0) {
    throw new Error('money-not-whole-rubles: ' + kop);
  }
  const s = String(kop / 100).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return s + NBSP + '₽';
}

export function money(kop, large) {
  return h('span', { class: 'money' + (large ? ' money-large' : '') }, formatMoney(kop));
}

// CMP-08. Поле: подпись над полем, пояснение, ошибка под полем — связаны с полем.
// o: { key, label, hint, value, inputmode, autocomplete, multiline, error, suffix, onInput, maxlength }.
// key — постоянный ключ поля на экране: по нему оболочка возвращает фокус после перерисовки, а значение
// хранится в состоянии (ctx.bindField(key), раздел 11, пункт 13).
export function fieldId(key) {
  return 'f-' + key;
}

export function field(o) {
  const id = o.id || (o.key ? fieldId(o.key) : nextId('f'));
  const hintId = o.hint ? id + '-hint' : null;
  const errId = o.error ? id + '-err' : null;
  // describedBy — ещё пояснения к полю вне компонента (итог проверки адреса, блок «кто увидит» CMP-20), через пробел.
  const describedBy = [hintId, errId, o.describedBy].filter(Boolean).join(' ') || null;
  const attrs = {
    id: id, class: 'field-input', name: o.key || o.name || id, value: o.value || '', inputmode: o.inputmode || null,
    // enterkeyhint — подпись клавиши ввода на клавиатуре телефона (SCR-S02: «search»; замечание LC-17).
    enterkeyhint: o.enterkeyhint || null,
    // invalid — значение не принято, а слов для ошибки в texts.yaml нет (возвращено автору текстов): поле отмечено неверным
    // для программы чтения экрана и связано со своим пояснением; своих слов компонент не пишет.
    autocomplete: o.autocomplete || 'off', 'aria-describedby': describedBy, 'aria-invalid': o.error || o.invalid ? 'true' : null,
    // CMP-09 (design-system.md; замечание LC-10): ошибка у поля, рамка и пометка «неверное значение» снимаются, как только человек начал
    // править поле, — до обработчика экрана; новая проверка — при следующем нажатии (экран может поставить ошибку заново сам).
    maxlength: o.maxlength || null,
    oninput: function (e) {
      if (e.target.getAttribute('aria-invalid') === 'true') fieldError(e.target.id, null);
      if (o.onInput) o.onInput(e.target.value, e);
    },
    // labelledBy — вместо подписи над полем: поле подписывают заголовок и указание экрана (шаг съёмки с видом text).
    'aria-labelledby': o.labelledBy || null,
    // onChange — человек закончил ввод (ушёл из поля или нажал «ввод»): так экран адреса проверяет адрес «при вводе».
    onchange: o.onChange ? function (e) { o.onChange(e.target.value, e); } : null
  };
  const input = o.multiline ? h('textarea', attrs) : h('input', Object.assign({ type: 'text' }, attrs));
  if (o.multiline && o.value) input.value = o.value;
  return h('div', { class: 'field', 'data-pilot': o.pilot ? '' : null }, [
    o.label !== undefined && o.label !== null ? h('label', { class: 'field-label', for: id, 'data-text-id': o.labelTextId || null, text: o.label }) : null,
    o.hint ? h('p', { class: 'field-hint', id: hintId, 'data-text-id': o.hintTextId || null, text: o.hint }) : null,
    o.suffix ? h('div', { class: 'field-row' }, [input, h('span', { class: 'field-suffix', text: o.suffix })]) : input,
    o.error ? h('p', { class: 'field-error', id: errId, role: 'alert', 'data-text-id': o.errorTextId || null, text: o.error }) : null
  ]);
}

// CMP-08, CMP-09: поставить или снять ошибку у поля на месте, без перерисовки экрана (экран с полями — stable): ошибка исчезает,
// как только поле исправлено (SCR-S11 states.error, SCR-S08-E20, SCR-S12-E27, SCR-S13-E20). targetId — id поля (input, textarea) или
// группы выбора (fieldset CMP-06, группа отметок); строка ошибки — p.field-error с id targetId + '-err' в конце блока поля или группы,
// связана с полем (aria-describedby), поле отмечено неверным (aria-invalid; у группы — каждый вариант). Блок из нескольких полей (не
// поле и не группа) — строка в конце блока, связана с каждым полем внутри. text — null: снять. root — где искать (узлы, ещё не
// вставленные на страницу, — при отрисовке), по умолчанию — страница.
export function fieldError(targetId, text, textId, root) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope) return null;
  const target = scope.querySelector('#' + targetId);
  if (!target) return null;
  const errId = targetId + '-err';
  const tag = target.tagName;
  const inputs = tag === 'INPUT' || tag === 'TEXTAREA' ? [target] : Array.prototype.slice.call(target.querySelectorAll('input, textarea'));
  const holder = tag === 'INPUT' || tag === 'TEXTAREA' ? (target.closest('.field') || target.parentNode) : target;
  const owners = tag === 'FIELDSET' || tag === 'INPUT' || tag === 'TEXTAREA' ? [target] : inputs;
  let line = scope.querySelector('#' + errId);
  owners.forEach(function (o) {
    const ids = (o.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && x !== errId; });
    const next = text ? ids.concat([errId]) : ids;
    if (next.length) o.setAttribute('aria-describedby', next.join(' ')); else o.removeAttribute('aria-describedby');
  });
  if (!text) {
    if (line) line.parentNode.removeChild(line);
    inputs.forEach(function (i) { i.removeAttribute('aria-invalid'); });
    return null;
  }
  if (!line) {
    line = h('p', { class: 'field-error', id: errId, role: 'alert' });
    holder.appendChild(line);
  }
  line.setAttribute('data-text-id', textId || '');
  line.textContent = text;
  inputs.forEach(function (i) { i.setAttribute('aria-invalid', 'true'); });
  return line;
}

// CMP-09. Сообщение об ошибке для экрана или шага: первая строка — что не так, дальше — как исправить.
export function errorBlock(lines) {
  return h('div', { class: 'error-block', role: 'alert', tabindex: '-1' },
    lines.map(function (l) { return l instanceof Node ? l : h('p', { text: l }); }));
}

// CMP-10. Отказ, который нельзя исправить сейчас: без красного. other — строка о других способах.
// lines — строки или узлы (абзац с номером текста, ссылка); id — постоянный на экране.
export function refusalBlock(lines, other, id) {
  return h('div', { class: 'box', role: 'status', id: id || null }, lines.map(function (l) { return l instanceof Node ? l : h('p', { text: l }); })
    .concat(other ? [h('p', { 'data-pilot': '', text: other })] : []));
}

// CMP-16. Метка состояния — словом (ui/text.js: lotStateWord, dealStateWord).
export function chip(text) {
  return h('span', { class: 'chip', text: text });
}

// CMP-17. Блок обязательства — сразу над кнопкой, в одной группе с ней.
export function commitment(lines, buttonNode, pilot) {
  return h('div', { class: 'commit' }, [
    h('div', { class: 'box commit-box', 'data-pilot': pilot ? '' : null }, lines.map(function (l) { return l instanceof Node ? l : h('p', { text: l }); })),
    buttonNode
  ]);
}

// CMP-19. Строка учебного режима: всегда первый блок под шапкой. ids — TXT-COM-TRAIN-1 и/или -2.
export function trainingLine(ids) {
  return h('div', { class: 'training' }, ids.map(function (id) { return h('p', { 'data-text-id': id, text: t(id) }); }));
}

// Фото и видео вне шагов съёмки (FR-PRT-033; решение оркестратора О-102; design-system.md, CMP-19, «Исключение по месту»): в группе кнопки, над её
// подсказкой или ошибкой, — в учебном режиме строка TXT-COM-TRAIN-1 (тот же вид, что под шапкой), без него — предупреждение TXT-B09-PROP-1
// обычной подсказкой. Рядом они не стоят вместе. id — для aria-describedby кнопки (строка — пояснение кнопки, как подсказка).
export function photoWarning(id, training) {
  const n = training ? trainingLine(['TXT-COM-TRAIN-1']) : h('p', { class: 'field-hint', 'data-text-id': 'TXT-B09-PROP-1', text: t('TXT-B09-PROP-1') });
  n.id = id;
  return n;
}

// ---------------------------------------------------------------- CMP-12. Срок

// Метки мест в тексте срока: на месте подстановки {срок} — DL_DATE, на месте {Остаток} — DL_REMAINING.
export const DL_DATE = Object.freeze({ deadlinePart: 'date' });
export const DL_REMAINING = Object.freeze({ deadlinePart: 'remaining' });

// Дата и время (design-system.md, 3.3, CMP-12; TXT-DL-01, TXT-DL-01-Y, TXT-DL-05, TXT-DL-05-Y; PS-01, О-41):
// сначала перенос после запятой; у даты с годом, если «{день} {месяц} {год},» не помещается в строку, — ещё и
// между «{день} {месяц}» и «{год},». Группа с годом — строчный блок (inline-block): строка переносится перед
// ним целиком, а внутри него — только если он шире строки. «{день} {месяц}», «{год},», «{чч:мм} МСК» не
// разрываются.
function fillDate(span, text) {
  clear(span);
  dateChunks(text).forEach(function (group, i) {
    if (i) span.appendChild(document.createTextNode(' '));
    const parts = [];
    group.forEach(function (part, j) {
      if (j) parts.push(' ');
      parts.push(h('span', { class: 'nowrap', text: part }));
    });
    span.appendChild(group.length > 1 ? h('span', { class: 'date-group' }, parts) : parts[0]);
  });
  span.setAttribute('data-text', text);
}

// Прошедший момент или дата словами (TXT-DL-05, TXT-DL-05-Y — время ставки, события) с теми же переносами, что у
// срока. text — уже готовая запись (time.js, formatMoment).
export function dateText(text) {
  const span = h('span', { class: 'deadline-date' });
  fillDate(span, text);
  return span;
}

// Остаток: «{Ч} ч» и «{М} мин» не разрываются (PS-06); в начале предложения — с заглавной (TXT-DL-02).
function remainingText(at, now, cap) {
  const s = glueNumbers(formatRemaining(at, now));
  return cap ? capitalize(s) : s;
}

function a11yText(at, now, cap) {
  const s = formatRemainingA11y(at, now);
  return cap ? capitalize(s) : s;
}

// Подстановка стоит в начале предложения: перед ней в тексте только пробелы после точки или начало текста.
function startsSentence(before) {
  const s = before.replace(/\s+$/, '');
  return s === '' || /[.!?]$/.test(s);
}

// CMP-12. Срок: что за срок и когда — первой строкой, остаток — второй (TXT-DL-01…04). Остаток обновляет
// оболочка в моменты его смены (ticker.js) на месте, без перерисовки экрана, без смены цвета и анимации;
// изменение вслух не объявляется.
// o: { textId, params, at, now, yearRef, noRemaining } — текст срока из texts.yaml целиком, например
//   TXT-S08-E02-END «Торги закончатся {срок}. {Остаток}.»; params — значения подстановок по порядку их первых
//   появлений: строки, числа, узлы (сумма) и метки DL_DATE, DL_REMAINING на местах срока и остатка;
//   или o: { label, at, now, yearRef, noRemaining } — название срока (текст из texts.yaml), дата, остаток.
// yearRef — момент, с годом которого сравнивается год срока (в уведомлении — момент его создания;
// по умолчанию — время площадки при каждом обновлении). noRemaining — срок без остатка (уведомления).
export function deadline(o) {
  const at = o.at;
  const fixedRef = o.yearRef !== undefined && o.yearRef !== null ? o.yearRef : null;
  const dateSpan = h('span', { class: 'deadline-date' });
  const remSpan = o.noRemaining ? null : h('span', { class: 'deadline-remaining' });
  const sr = h('span', { class: 'sr-only deadline-sr' });
  let lines;
  let srParts;
  let cap = false;

  if (o.textId) {
    // choice — слово варианта группы {А | Б} в тексте срока (TXT-C04-E01-ROW: роль), выбранное по самому слову.
    // template — текст o.textId без части, которая ставится не всегда (ui/text.js, omitPart; TXT-S01-E04).
    const tpl = o.template || (o.choice ? chooseTemplate(o.textId, o.choice) : raw(o.textId));
    const names = placeholders(tpl);
    const values = o.params || [];
    const re = /\{([^{}|]+)\}/g;
    const line1 = [];
    const line2 = [];
    srParts = [];
    let target = line1;
    let last = 0;
    let m;
    while ((m = re.exec(tpl))) {
      const before = tpl.slice(last, m.index);
      const v = values[names.indexOf(m[1])];
      if (v === undefined || v === null) throw new Error('text-param-missing: ' + o.textId + ' {' + m[1] + '}');
      if (v === DL_REMAINING) {
        if (remSpan) {
          cap = startsSentence(tpl.slice(0, m.index));
          target.push(before.replace(/\s+$/, ''));
          srParts.push(before);
          target = line2;
          target.push(remSpan);
          srParts.push(v);
        }
      } else {
        target.push(before);
        srParts.push(before);
        if (v === DL_DATE) { target.push(dateSpan); srParts.push(v); } else { target.push(v instanceof Node ? v : String(v)); srParts.push(v instanceof Node ? v.textContent : String(v)); }
      }
      last = m.index + m[0].length;
    }
    target.push(tpl.slice(last));
    srParts.push(tpl.slice(last));
    lines = [h('p', { 'aria-hidden': 'true' }, line1), remSpan ? h('p', { 'aria-hidden': 'true' }, line2) : null];
  } else {
    srParts = [o.label ? o.label + ' ' : '', DL_DATE, remSpan ? ' ' : '', remSpan ? DL_REMAINING : ''];
    lines = [h('p', { 'aria-hidden': 'true' }, [o.label ? o.label + ' ' : '', dateSpan]), remSpan ? h('p', { 'aria-hidden': 'true' }, remSpan) : null];
  }

  const node = h('div', { class: 'deadline', 'data-deadline-at': String(at), 'data-no-remaining': o.noRemaining ? '1' : null, 'data-text-id': o.textId || null }, [lines, sr]);

  function refresh(now) {
    const ref = fixedRef !== null ? fixedRef : now;
    const date = formatDeadline(at, ref);
    if (dateSpan.getAttribute('data-text') !== date) fillDate(dateSpan, date);
    if (remSpan) {
      const r = remainingText(at, now, cap);
      if (remSpan.textContent !== r) remSpan.textContent = r;
    }
    const s = srParts.map(function (p) {
      if (p === DL_DATE) return date;
      if (p === DL_REMAINING) return a11yText(at, now, cap);
      return p;
    }).join('').replace(/\s+/g, ' ').trim();
    if (sr.textContent !== s) sr.textContent = s;
  }
  node.__deadlineRefresh = refresh;
  refresh(o.now);
  return node;
}

// Обновить даты и остатки у всех сроков внутри root по часам площадки — на месте, без перерисовки.
export function refreshDeadlines(root, now) {
  if (root.__deadlineRefresh) root.__deadlineRefresh(now);
  Array.prototype.forEach.call(root.querySelectorAll('[data-deadline-at]'), function (n) {
    if (n.__deadlineRefresh) n.__deadlineRefresh(now);
  });
}

// Сроки с остатком на странице — для пробуждений оболочки (ticker.js).
export function deadlinesOn(root) {
  return Array.prototype.filter.call(root.querySelectorAll('[data-deadline-at]'), function (n) {
    return n.getAttribute('data-no-remaining') !== '1';
  }).map(function (n) { return Number(n.getAttribute('data-deadline-at')); });
}

// CMP-36. Блок указателя для трудной ситуации: свой заголовок, пять строк текста по D-210,
// без кнопок и ссылок внутри (FR-REG-087, FR-REG-088). Вид к пилоту.
export function pointerBlock() {
  const id = nextId('ptr');
  return h('section', { class: 'box pointer-block', 'aria-labelledby': id, 'data-pilot': '' }, [
    h('h2', { id: id, 'data-text-id': 'TXT-PTR-0', text: t('TXT-PTR-0') }),
    ['TXT-PTR-1', 'TXT-PTR-2', 'TXT-PTR-3', 'TXT-PTR-4', 'TXT-PTR-5'].map(function (k) { return h('p', { 'data-text-id': k, text: t(k) }); })
  ]);
}

// CMP-40. Пометка «вид к пилоту» (TXT-PROTO-PILOT): только при включённом переключателе экрана ведущего
// (prototype.md, 8.6). Перед каждым блоком с data-pilot — строка с подписью; рамку рисует CSS.
export function decoratePilot(root, on) {
  Array.prototype.forEach.call(root.querySelectorAll('.pilot-label'), function (n) { n.parentNode.removeChild(n); });
  if (!on) return;
  Array.prototype.forEach.call(root.querySelectorAll('[data-pilot]'), function (el) {
    el.parentNode.insertBefore(h('p', { class: 'pilot-label', text: t('TXT-PROTO-PILOT') }), el);
  });
}

// Фото или видео учебного лота (prototype.md, 4.6): настоящий файл, если он есть, иначе нарисованная заглушка
// с подписью «Учебный снимок» (TXT-PROTO-PH-PHOTO) или «Учебное видео» (TXT-PROTO-PH-VIDEO).
// ref — { kind, lotId, stepId, index } из отчёта; alt — подпись снимка для программы чтения экрана.
export function lotMedia(ref, alt) {
  const m = mediaUrl(ref);
  if (m.placeholder) {
    // Подпись снимка (TXT-S06-A11Y-PHOTO…) — и у заглушки: программа чтения экрана называет, что это за фото, а подпись «Учебный снимок»
    // под ним говорит, что снимок нарисован (шаг Б1: в ленте и урезанном просмотре фото подписано назначением, CMP-29).
    // Пометка «Учебный снимок» у фото видна глазам, а для программы чтения экрана скрыта: подпись фото уже есть, две подписи на одно фото
    // мешали их различать (texts.yaml, заметка TXT-S06-A11Y-PHOTO-N; замечание LC-15). У заглушки видео подписи фото нет — пометка читается.
    return h('figure', { class: 'lot-media' }, [
      h('img', { src: m.url, alt: ref.kind === 'video' ? '' : (alt || ''), class: 'lot-media-img' }),
      h('figcaption', { 'aria-hidden': ref.kind === 'video' ? null : 'true', text: t(ref.kind === 'video' ? 'TXT-PROTO-PH-VIDEO' : 'TXT-PROTO-PH-PHOTO') })
    ]);
  }
  if (ref.kind === 'video') return h('video', { class: 'lot-media-img', src: m.url, controls: true, playsinline: true, preload: 'metadata', 'aria-label': alt || null });
  return h('img', { class: 'lot-media-img', src: m.url, alt: alt || '' });
}

// Подпись фото для программы чтения экрана (CMP-22, CMP-23, CMP-29; AT-UX-006): «Фото: {название шага для покупателя}» (TXT-S06-A11Y-PHOTO),
// у фото с пометкой «загружено из галереи» — TXT-S06-A11Y-PHOTO-GAL (у каждого варианта свой номер, texts.yaml 2026-11-29).
// У шага с несколькими фото (m больше 1) — ещё и номер «N из M»: TXT-S06-A11Y-PHOTO-N, -GAL-N (texts.yaml 2026-11-29; замечание LC-15).
export function photoAlt(label, fromGallery, n, m) {
  if (m > 1) return fromGallery ? t('TXT-S06-A11Y-PHOTO-GAL-N', [label, n, m]) : t('TXT-S06-A11Y-PHOTO-N', [label, n, m]);
  return fromGallery ? t('TXT-S06-A11Y-PHOTO-GAL', [label]) : t('TXT-S06-A11Y-PHOTO', [label]);
}

// CMP-29 (шаг Б1). Рамка фото внешнего вида 4 к 3: кадр целиком, поля — surface (design-system.md, CMP-29). photo — фото из
// rules/live.js (exteriorPhotos, feedPhoto) или null — место фото без снимка: та же рамка и строка TXT-B01-E02-NOPHOTO «Фото внешнего
// вида нет» обычным текстом по центру, без значка и без слов о причине (FR-LOT-086; О-72). o: { photo, label, src } — label — название
// шага для покупателя (подпись), src — адрес снимка участника в памяти вкладки (у учебных лотов — заглушка или файл data/media).
// Атрибуты data-step и data-pos — какой снимок стоит (для проверок; на экране не видны).
export function photoFrame(o) {
  const p = o.photo;
  if (!p) {
    return h('div', { class: 'feed-photo feed-nophoto' }, h('p', { 'data-text-id': 'TXT-B01-E02-NOPHOTO', text: t('TXT-B01-E02-NOPHOTO') }));
  }
  // o.n, o.m — номер фото в шаге и сколько фото шага показано (у шага с несколькими фото — «N из M», замечание LC-15).
  const alt = photoAlt(o.label, p.fromGallery, o.n, o.m);
  const inner = o.src ? h('img', { class: 'lot-media-img', src: o.src, alt: alt }) : lotMedia(p, alt);
  return h('div', { class: 'feed-photo', 'data-step': p.stepId, 'data-pos': String(p.pos) }, inner);
}

// CMP-29 (шаг Б1). Карточка лота в ленте: вся карточка — одна ссылка на карточку лота с подписью «категория, район, открыть лот»
// (TXT-B01-A11Y-CARD); внутри — фото (photoFrame) и строка «категория · район» (TXT-B01-E02; категория — заголовком строки). Цены,
// окончания и числа ставок нет (SCR-B01, open). o: { href, onClick, lotId, frame, category, district }.
// У учебного адреса на самой МКАД района нет (prototype.md, 4.4): с шага Г2 строка — TXT-PROTO-B01-NODIST «{категория} · адрес на самой
// МКАД, район в учебных данных не указан», подпись ссылки — TXT-PROTO-B01-NODIST-A11Y (screens.yaml, SCR-B01 a11y; texts.yaml 2026-11-29).
// districtLine — та же строка для урезанного просмотра SCR-B02-E01.
// Шаг Г1 (замечание BA-06): у карточки постоянный id — o.id или 'feed-card-' + номер лота в мире — и пометка data-focus-item: после
// фоновой перерисовки ленты фокус возвращается на ту же карточку, а если её лота в ленте больше нет — на соседнюю (shell.js).
export function districtLine(category, district, attrs) {
  const cat = h('strong', { class: 'row-title', text: category });
  return district ? para('TXT-B01-E02', [cat, district], attrs) : para('TXT-PROTO-B01-NODIST', [cat], attrs);
}

export function lotCard(o) {
  const line = districtLine(o.category, o.district, { class: 'feed-card-line' });
  return h('a', { class: 'feed-card', id: o.id || ('feed-card-' + o.lotId), 'data-focus-item': '', href: o.href, onclick: o.onClick || null, 'data-lot': o.lotId,
    'aria-label': o.district ? t('TXT-B01-A11Y-CARD', [o.category, o.district]) : t('TXT-PROTO-B01-NODIST-A11Y', [o.category]) }, [o.frame, line]);
}

// CMP-33 (шаг Б1; прежде — на месте в screens/scr-s08.js, questionItem). Текст вопроса или ответа по частям после фильтра контактов
// (rules/qna.js): на месте телефона — «контакт скрыт» (TXT-S08-E05-HIDDEN-1), на месте адреса — «адрес скрыт» (-2), в рамке как у CMP-22.
export function qaSegments(segments) {
  return (segments || []).map(function (s) {
    if (s.type === 'contact') return reportMark('TXT-S08-E05-HIDDEN-1');
    if (s.type === 'address') return reportMark('TXT-S08-E05-HIDDEN-2');
    return s.text;
  });
}

// CMP-30 (шаг Б1). Скрытое до допуска: блок surface в рамке — что скрыто и что откроется после допуска (TXT-B01-E03, TXT-B02-E01), без
// размытых значений (design-system.md, CMP-30). lines — абзацы; id — постоянный на экране.
export function hiddenUntilAdmitted(lines, id) {
  return h('div', { class: 'box hidden-until', id: id || null }, lines);
}

// CMP-34 (шаг Б1). Шаги допуска: список, у каждого шага — состояние словом (TXT-B04-E01-…: «Правила площадки — приняты»), без галочек
// (SCR-B04, a11y; DP-04). Строка текста целиком — номером: код её не режет на название и метку. rows — узлы строк (абзацы).
export function admissionStepsList(rows, id) {
  return h('ul', { class: 'admission-steps', id: id || null }, rows.map(function (r) { return h('li', null, r); }));
}

// Учебное фото другой стороны (prototype.md, 8.4: фото покупателя в претензии, фото при передаче от ведущего) — нарисованная заглушка
// с подписью «Учебный снимок» (TXT-PROTO-PH-PHOTO), тем же видом, что заглушки учебных лотов (шаг С4). alt — подпись фото для программы
// чтения экрана (фото сделки — «Фото N», TXT-COM-A11Y-FILE-PHOTO; замечание LC-04); пометка «Учебный снимок» тогда для программы скрыта.
export function trainingPhoto(alt) {
  return h('figure', { class: 'lot-media' }, [
    h('img', { src: PLACEHOLDER.photo, alt: alt || '', class: 'lot-media-img' }),
    h('figcaption', { 'aria-hidden': alt ? 'true' : null, text: t('TXT-PROTO-PH-PHOTO') })
  ]);
}

// ---------------------------------------------------------------- отчёт лота и съёмка (шаг С2)

// CMP-22. Пометка в отчёте: «со слов продавца» (TXT-S06-E02), «загружено из галереи» (TXT-S06-E03), «Пропущено»
// (TXT-S06-E04) — словами из texts.yaml, в рамке на белом фоне (не путать с меткой состояния CMP-16), сразу под тем, к
// чему относится. Без галочек и значков «проверено».
export function reportMark(textId) {
  return h('span', { class: 'report-mark', 'data-text-id': textId, text: t(textId) });
}

// CMP-23. Отчёт лота — один компонент для SCR-S06-E01, SCR-S08-E09 и SCR-B02-E10 (DP-08): сверху сведения лота (meta —
// узлы строк E05 от экрана), дальше шаги в порядке протокола, каждый — раздел с заголовком (название для покупателя или
// шага). o: { items, meta, mediaSrc(item) → адрес | null, after(item) → узел за рамкой шага | null, id }.
// items — rules/capture.js, reportItems. У снимка участника (mediaId) адрес даёт mediaSrc (память вкладки); у снимка
// учебного лота (lotId) — lotMedia (заглушка или файл из data/media). Фото — кнопкой: нажатие открывает просмотр (CMP-39);
// подпись — TXT-S06-A11Y-PHOTO с пометкой «загружено из галереи» (AT-UX-006). Видео — проигрыватель браузера со своими
// кнопками и звуком (FR-RPT-006). Файл не открылся — строка TXT-S06-ERR у шага (SCR-S06, error). Предварительной цены нет
// (FR-AI-026). Отличия мест — только снаружи рамок шагов (after: «Переснять шаг» у продавца перед публикацией).
// o.published — отчёт опубликованного лота участника (SCR-S08-E09, SCR-B02-E10): на месте файла, которого после перезагрузки
// вкладки нет в памяти, — TXT-PROTO-FILE-LOST (файл не сохранился, снимки хранятся только в открытой вкладке; без «переснять»:
// после публикации отчёт не меняется, FR-RPT-002; prototype.md, раздел 6). Ошибка проигрывателя у опубликованного — по-прежнему
// TXT-S06-ERR: что показывать в этом случае, решают авторы SCR-S08 и SCR-B02.
export function lotReport(o) {
  function fileError(section) {
    // Опубликованный лот (SCR-S08-E09, SCR-B02-E10): «Его можно переснять» — неправда, отчёт после публикации не меняется
    // (FR-RPT-002) — TXT-S08-ERR-FILE «Файл этого шага сейчас не открылся…» (texts.yaml 2026-11-29). Пропавший после перезагрузки
    // файл — TXT-PROTO-FILE-LOST (fileLost).
    const id = o.published ? 'TXT-S08-ERR-FILE' : 'TXT-S06-ERR';
    if (section.querySelector('[data-text-id="' + id + '"]')) return;
    section.appendChild(h('p', { class: 'report-file-error', 'data-text-id': id, text: t(id) }));
  }
  function fileLost(section) {
    if (!o.published) { fileError(section); return; }
    if (section.querySelector('[data-text-id="TXT-PROTO-FILE-LOST"]')) return;
    section.appendChild(h('p', { class: 'report-file-error', 'data-text-id': 'TXT-PROTO-FILE-LOST', text: t('TXT-PROTO-FILE-LOST') }));
  }
  function mediaNode(item, m, section, headId, index) {
    // С 2026-11-29 — два номера (texts.yaml): с пометкой «загружено из галереи» — TXT-S06-A11Y-PHOTO-GAL, остальные — TXT-S06-A11Y-PHOTO;
    // у шага с несколькими фото — «N из M» (-N, -GAL-N; замечание LC-15): номер — по порядку фото в шаге.
    const photos = item.media.filter(function (x) { return x.kind !== 'video'; });
    const alt = photoAlt(item.label, m.fromGallery, photos.indexOf(m) + 1, photos.length);
    // Шаг Г1 (замечание BA-06): у кнопки фото — постоянный id по отчёту, шагу и месту, если у отчёта есть id: после фоновой перерисовки
    // (новая ставка, вопрос) фокус возвращается на то же фото, а просмотр CMP-39 при закрытии находит кнопку заново.
    const photoId = o.id ? o.id + '-' + item.step.id + '-' + index : null;
    const mark = m.fromGallery ? reportMark('TXT-S06-E03') : null;
    if (!m.mediaId) return h('div', { class: 'report-media' }, [lotMedia(m, alt), mark]);
    const src = o.mediaSrc ? o.mediaSrc(m) : null;
    if (!src) { fileLost(section); return null; }
    let node;
    if (m.kind === 'video') {
      node = h('video', { class: 'report-video', src: src, controls: true, playsinline: true, preload: 'metadata', 'aria-labelledby': headId });
      node.playsInline = true;
    } else {
      const img = h('img', { class: 'report-photo-img', src: src, alt: alt });
      node = h('button', { type: 'button', class: 'report-photo', id: photoId }, img);
      node.addEventListener('click', function () {
        const back = node;
        photoViewer({ src: src, alt: alt, note: m.fromGallery ? t('TXT-S06-E03') : null, returnTo: function () { return (photoId && document.getElementById(photoId)) || back; } });
      });
      img.addEventListener('error', function () { fileError(section); });
    }
    // Видео: «не открылся» — только если ошибка пришла до начала показа (loadeddata или canplay). Safari на iPhone отмечал
    // ошибкой видео из галереи, которое человек досмотрел (capture-check.md, раздел 9, пункт 23, CAP-13; замечание SB-08):
    // строка у годного видео заставила бы переснимать. До итога проверки съёмки — предварительно.
    if (m.kind === 'video') {
      let started = false;
      const seen = function () { started = true; };
      node.addEventListener('loadeddata', seen);
      node.addEventListener('canplay', seen);
      node.addEventListener('error', function () { if (!started) fileError(section); });
    }
    return h('div', { class: 'report-media' }, [node, mark]);
  }
  const steps = [];
  o.items.forEach(function (item) {
    const headId = nextId('rpt');
    const section = h('section', { class: 'report-step', 'data-step': item.step.id, 'aria-labelledby': headId }, [h('h2', { id: headId, text: item.label })]);
    if (item.kind === 'skipped') {
      section.appendChild(h('p', null, reportMark('TXT-S06-E04')));
      section.appendChild(h('p', { 'data-text-id': 'TXT-S06-E04-WHY', text: t('TXT-S06-E04-WHY', [item.reason]) }));
    } else if (item.kind === 'choice' || item.kind === 'text') {
      section.appendChild(h('p', { class: 'report-answer', text: item.kind === 'choice' ? item.option.label : item.text }));
      section.appendChild(h('p', null, reportMark('TXT-S06-E02')));
    } else {
      item.media.forEach(function (m, i) { const n = mediaNode(item, m, section, headId, i); if (n) section.appendChild(n); });
    }
    steps.push(section);
    const after = o.after ? o.after(item) : null;
    if (after) steps.push(after);
  });
  return h('div', { class: 'report', id: o.id || null }, [
    o.meta && o.meta.length ? kvList(o.meta) : null,
    steps
  ]);
}

// CMP-26. Прибор записи: сколько записано и предел шага, счётом вверх (TXT-S05-E06), обычным текстом, цвет не меняется,
// не мигает. Вслух секунды не считаются: начало и конец записи объявляет экран (TXT-S05-A11Y-REC-ON, -OFF).
export function recordMeter(o) {
  return h('p', { class: 'record-meter tabular', id: o.id || null, 'aria-hidden': 'true', 'data-text-id': 'TXT-S05-E06', text: t('TXT-S05-E06', [o.seconds, o.limit]) });
}

export function setRecordMeter(node, seconds, limit) {
  const s = t('TXT-S05-E06', [seconds, limit]);
  if (node && node.textContent !== s) node.textContent = s;
}

// CMP-27. Совет о видео: оставить или переснять (FR-AI-015, FR-AI-016). Блок surface в рамке под снятым видео, тоном
// совета, не красным; под ним — пара равного веса (CMP-05), ни одна не выделена. textIds — тексты совета; buttons — две кнопки.
export function videoAdvice(textIds, buttons, labelId) {
  const id = labelId || nextId('adv');
  return h('div', { class: 'box video-advice', role: 'status' }, [
    textIds.map(function (k, i) { return h('p', { id: i === 0 ? id : null, 'data-text-id': k, text: t(k) }); }),
    equalGroup({ labelId: id, buttons: buttons })
  ]);
}

// CMP-28. Список невыполненных шагов (FR-PRT-007): блок ошибки над «Завершить»; первая строка — что протокол не завершён
// (TXT-S05-E26-ERR), ниже — строка-ссылка на каждый шаг (TXT-S05-E26-LINK). При появлении фокус встаёт на блок (делает экран).
// o: { id, steps: [{ id, title }], href, onPick(stepId) }.
export function unfinishedList(o) {
  const block = errorBlock([h('p', { 'data-text-id': 'TXT-S05-E26-ERR', text: t('TXT-S05-E26-ERR') })].concat(o.steps.map(function (s) {
    const a = linkRow({ text: t('TXT-S05-E26-LINK', [s.title]), textId: 'TXT-S05-E26-LINK', href: o.href, onClick: function (e) { e.preventDefault(); o.onPick(s.id); } });
    a.setAttribute('data-step', s.id);
    return a;
  })));
  if (o.id) block.id = o.id;
  return block;
}

// ---------------------------------------------------------------- окна на весь экран

// История браузера для окон (prototype.md, 11, пункт 15): оболочка ставит свои обработчики, чтобы кнопка
// «назад» при открытом окне закрывала окно, а не уводила с экрана. hooks: { opened(), closed(reason) },
// reason — 'button' (кнопка окна), 'pop' («назад»), 'route' (смена адреса).
let dialogHooks = null;

export function setDialogHooks(hooks) {
  dialogHooks = hooks;
}

let openModal = null;

function modalRoot() {
  let root = document.getElementById('modal-root');
  if (!root) {
    root = h('div', { id: 'modal-root' });
    document.body.appendChild(root);
  }
  return root;
}

// Что в окне можно выбрать клавишей Tab: кнопки, ссылки, поля, доступные и видимые.
function tabbables(node) {
  return Array.prototype.filter.call(node.querySelectorAll('button, a[href], input, textarea, select, [tabindex]'), function (el) {
    if (el.disabled || el.getAttribute('tabindex') === '-1' || el.closest('[hidden]')) return false;
    return el.getClientRects().length > 0;
  });
}

// С клавиатурой (CMP-18, «Доступность»; замечание LC-01): фокус не выходит из окна — Tab с последнего элемента окна на первый, Shift+Tab с
// первого (и с заголовка, на котором фокус при открытии) на последний; Escape — то же, что кнопка отмены окна (onEscape). Перехватом
// клавиш, а не свойством inert: в Safari оно есть только с iOS 15.5 (README, раздел 14).
function trapKeys(node, onEscape) {
  return function (e) {
    if (e.key === 'Escape' || e.key === 'Esc') {
      if (onEscape) { e.preventDefault(); onEscape(); }
      return;
    }
    if (e.key !== 'Tab') return;
    const items = tabbables(node);
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    const known = items.indexOf(active) >= 0;
    if (e.shiftKey && (!known || active === first)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (!known || active === last)) { e.preventDefault(); first.focus(); }
  };
}

function openFullScreen(node, focusEl, returnTo, onEscape) {
  closeDialog('route');
  const root = modalRoot();
  const hiddenSiblings = [];
  Array.prototype.forEach.call(document.body.children, function (el) {
    if (el !== root && el.getAttribute('aria-hidden') !== 'true') { el.setAttribute('aria-hidden', 'true'); hiddenSiblings.push(el); }
  });
  const keys = trapKeys(node, onEscape);
  document.addEventListener('keydown', keys, true);
  function close(reason) {
    if (!openModal || openModal.node !== node) return;
    document.removeEventListener('keydown', keys, true);
    root.removeChild(node);
    hiddenSiblings.forEach(function (el) { el.removeAttribute('aria-hidden'); });
    openModal = null;
    const back = typeof returnTo === 'function' ? returnTo() : returnTo;
    if (back && document.body.contains(back) && back.focus) back.focus();
    if (dialogHooks) dialogHooks.closed(reason || 'button');
  }
  root.appendChild(node);
  openModal = { node: node, close: close };
  if (dialogHooks) dialogHooks.opened();
  focusEl.focus();
  return close;
}

// CMP-18 (+ CMP-05). Окно подтверждения на весь экран. o: { title, body: [Node|string], buttons: [{ text,
// kind, onClick(close, btn) }], equal } — equal: true — варианты равного веса (все обычные, столбцом, ни один не
// выделен). Иначе первая кнопка — главное действие, вторая — отказ. При открытии фокус — на заголовке, остальной
// экран скрыт от программы чтения экрана; при закрытии фокус возвращается на кнопку, которая окно открыла.
export function confirmDialog(o) {
  const titleId = nextId('dlg');
  const opener = document.activeElement;
  let close = null;
  const buttons = o.buttons.map(function (b, i) {
    const kind = o.equal ? 'secondary' : (b.kind || (i === 0 ? 'primary' : 'secondary'));
    return button({ text: b.text, kind: kind, onClick: function (e, btn) { if (b.onClick) b.onClick(function () { close('button'); }, btn); else close('button'); } });
  });
  const title = h('h1', { id: titleId, tabindex: '-1', text: o.title });
  const node = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId }, [
    h('div', { class: 'wrap' }, [
      title,
      (o.body || []).map(function (b) { return b instanceof Node ? b : h('p', { text: b }); }),
      h('div', { class: 'btn-group block-gap' + (o.equal ? ' equal-group' : ''), role: o.equal ? 'group' : null, 'aria-labelledby': o.equal ? titleId : null }, buttons)
    ])
  ]);
  // Escape — то же, что кнопка отмены окна (CMP-18; замечание LC-01): по умолчанию последняя («Отмена», у отзыва согласия — «Не отзывать»).
  const cancelAt = typeof o.cancelIndex === 'number' ? o.cancelIndex : buttons.length - 1;
  close = openFullScreen(node, title, o.returnTo || opener, function () { if (buttons[cancelAt]) buttons[cancelAt].click(); });
  return { close: function () { close('button'); }, node: node };
}

// CMP-39. Просмотр фото на весь экран: фон camera_bg, фото целиком, вверху кнопка «Закрыть» с текстом
// (TXT-COM-PHOTO-CLOSE); пометка «загружено из галереи», если есть, — под фото. Увеличение жестом браузер не
// запрещает. Фокус при открытии — на «Закрыть», при закрытии — на фото в отчёте (returnTo).
export function photoViewer(o) {
  let close = null;
  const closeBtn = h('button', { type: 'button', class: 'btn photo-viewer-close', onclick: function () { close('button'); } }, t('TXT-COM-PHOTO-CLOSE'));
  const node = h('div', { class: 'photo-viewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.alt || null }, [
    closeBtn,
    h('img', { src: o.src, alt: o.alt || '' }),
    o.note ? h('p', { class: 'photo-viewer-note', text: o.note }) : null
  ]);
  close = openFullScreen(node, closeBtn, o.returnTo || document.activeElement, function () { close('button'); });
  return { close: function () { close('button'); }, node: node };
}

export function closeDialog(reason) {
  if (openModal) openModal.close(reason || 'button');
}

export function dialogOpen() {
  return !!openModal;
}
