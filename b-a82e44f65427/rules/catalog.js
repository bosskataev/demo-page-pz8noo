// Каталог: категории, класс габарита, исключения пилота, поиск (prototype.md, разделы 9.16 и 9.19).
// Дерево и привычные названия категорий (поле aliases) — data/catalog.js (копия taxonomy.yaml), признаки — data/catalog-flags.js.

// Категории — узлы без детей; класс габарита наследуется от ближайшего родителя (taxonomy.yaml).
export function leaves(catalog) {
  const out = [];
  function walk(nodes, inheritedClass, path) {
    nodes.forEach(function (n) {
      const cls = n.size_class || inheritedClass;
      if (n.children && n.children.length) walk(n.children, cls, path.concat([n.title]));
      else out.push({ id: n.id, title: n.title, sizeClass: cls, path: path });
    });
  }
  walk(catalog.categories, null, []);
  return out;
}

export function findLeaf(catalog, titleOrId) {
  return leaves(catalog).filter(function (c) { return c.title === titleOrId || c.id === titleOrId; })[0] || null;
}

export function sizeClassOf(catalog, titleOrId) {
  const c = findLeaf(catalog, titleOrId);
  return c ? c.sizeClass : null;
}

// Любой узел дерева (раздел, подраздел или категория) по названию или номеру.
export function findNode(catalog, titleOrId) {
  let found = null;
  function walk(nodes) {
    nodes.forEach(function (n) {
      if (found) return;
      if (n.title === titleOrId || n.id === titleOrId) { found = n; return; }
      if (n.children) walk(n.children);
    });
  }
  walk(catalog.categories);
  return found;
}

export function isExcluded(title, flags) {
  return flags.EXCLUDED_TITLES.indexOf(title) >= 0;
}

// FR-CAT-002, FR-CAT-003: исключённые категории не показываются как те, что можно выбрать или открыть.
export function visibleChildren(node, flags) {
  return (node.children || []).filter(function (c) { return !isExcluded(c.title, flags); });
}

// FR-UTL-002.
export function acceptsUtilization(title, flags) {
  return flags.NOT_UTILIZATION_TITLES.indexOf(title) < 0 && !isExcluded(title, flags);
}

// FR-UTL-002, FR-NTF-079: принимается ли категория лота на утилизацию. Признак стоит у категорий (узлов без детей). У раздела и
// подраздела, выбранного по FR-CAT-007, он выводится: раздел принимается, только пока признак стоит у каждой доступной категории
// внутри него, включая подразделы (FR-UTL-056; D-244, пункт 3); исключённые из каталога MVP категории и
// подразделы в расчёт не входят (FR-CAT-002, FR-CAT-003). Узла нет в каталоге — null.
export function lotUtilizable(catalog, flags, id) {
  const n = id ? findNode(catalog, id) : null;
  if (!n || n.id !== id) return null;
  if (!(n.children && n.children.length)) return acceptsUtilization(n.title, flags);
  const inside = [];
  (function walk(nodes) {
    nodes.forEach(function (c) {
      if (isExcluded(c.title, flags)) return;
      if (c.children && c.children.length) walk(c.children); else inside.push(c);
    });
  })(n.children);
  return inside.length > 0 && inside.every(function (c) { return acceptsUtilization(c.title, flags); });
}

// FR-CAT-007 (заметка): класс габарита узла каталога — его собственный, а если не задан — ближайшего раздела выше. Для категории — тот
// же класс, что даёт sizeClassOf; для раздела и подраздела — класс узла (у каждого раздела верхнего уровня он задан в taxonomy.yaml).
export function nodeSizeClass(catalog, id) {
  let found = null;
  (function walk(nodes, inherited) {
    nodes.forEach(function (n) {
      if (found) return;
      const cls = n.size_class || inherited;
      if (n.id === id) { found = cls || null; return; }
      if (n.children) walk(n.children, cls);
    });
  })(catalog.categories, null);
  return found;
}

// ---------------------------------------------------------------- поиск по каталогу (prototype.md, 9.19; D-243, D-146)

// FR-CAT-015: заглавные — строчными, «ё» — «е».
export function normalize(s) {
  return String(s).toLowerCase().replace(/ё/g, 'е');
}

// 9.19, шаг 1 (FR-CAT-015): слово — непрерывный ряд русских и латинских букв и цифр; любой другой знак (пробел, дефис, знак
// препинания, скобка, «+», «№», «°», «/») разделяет слова. «Роботы-пылесосы» — два слова, «б/у» — два слова по одному символу.
export function searchWords(s) {
  return normalize(s).match(/[0-9a-zа-я]+/g) || [];
}

// FR-CAT-006: служебные слова — закрытый перечень формулировки (решения оркестратора О-80, О-85, О-86).
export const SERVICE_WORDS = Object.freeze(['без', 'для', 'до', 'за', 'из', 'на', 'от', 'по', 'под', 'при', 'или', 'не', 'бу']);

// 9.19, шаг 2 (FR-CAT-006): учитываемые слова запроса, каждое один раз. Слово из 1 символа не учитывается никогда; служебное слово
// не учитывается, только когда в запросе есть хотя бы одно неслужебное слово от 2 символов; если все слова от 2 символов служебные,
// учитываются они все (О-85). Пустой список — в запросе нет ни одного слова от 2 символов: поиска нет.
export function countedWords(query) {
  const long = [];
  searchWords(query || '').forEach(function (w) { if (w.length >= 2 && long.indexOf(w) < 0) long.push(w); });
  const plain = long.filter(function (w) { return SERVICE_WORDS.indexOf(w) < 0; });
  return plain.length ? plain : long;
}

// 9.19, шаг 3 (FR-CAT-015): слово запроса совпало со словом названия, если (1) слово названия начинается с него или (2) в слове
// запроса не меньше 4 символов, слово названия начинается с его основы и после основы в нём не больше 3 символов. Основа — слово
// запроса без последнего символа при 4–5 символах и без двух последних при 6 и больше. Оба слова — после searchWords.
export function wordMatches(queryWord, titleWord) {
  if (titleWord.indexOf(queryWord) === 0) return true;
  if (queryWord.length < 4) return false;
  const stem = queryWord.slice(0, queryWord.length <= 5 ? -1 : -2);
  return titleWord.indexOf(stem) === 0 && titleWord.length - stem.length <= 3;
}

// 9.19, шаг 4 (FR-CAT-016): слова категории — слова её названия и всех её привычных названий (поле aliases данных каталога);
// своих списков в коде нет. Сколько разных учитываемых слов запроса совпало хотя бы с одним из них.
function categoryScore(words, node) {
  const own = searchWords(node.title);
  (node.aliases || []).forEach(function (a) { searchWords(a).forEach(function (w) { own.push(w); }); });
  return words.filter(function (q) { return own.some(function (w) { return wordMatches(q, w); }); }).length;
}

// 9.19, шаг 5 (FR-CAT-006): из списка — те, что совпали с наибольшим числом слов, если хотя бы одна совпала хотя бы с одним.
function best(scored) {
  const top = scored.reduce(function (m, x) { return Math.max(m, x.score); }, 0);
  return top > 0 ? scored.filter(function (x) { return x.score === top; }).map(function (x) { return x.node; }) : [];
}

// Категории каталога (узлы без детей) с привычными названиями — для поиска.
function leafNodes(catalog) {
  const out = [];
  (function walk(nodes) {
    nodes.forEach(function (n) { if (n.children && n.children.length) walk(n.children); else out.push(n); });
  })(catalog.categories);
  return out;
}

// Поиск по каталогу (prototype.md, 9.19): null — в запросе нет ни одного слова от 2 символов, результатов нет (FR-CAT-006; О-83 в
// редакции О-85). Иначе: доступные категории, совпавшие с наибольшим числом разных учитываемых слов (FR-CAT-006, FR-CAT-016), и
// отдельно — исключённые, совпавшие с наибольшим числом слов среди исключённых, для пометки (FR-CAT-012; FR-CAT-002, FR-CAT-003 —
// выбрать их нельзя). Разделы и подразделы в результатах не бывают (D-146); каждая категория — один раз, названием из каталога,
// в порядке каталога (порядок требования не задают). Ответ: { selectable, excluded } — названия категорий.
function searchNodes(query, catalog, flags) {
  const words = countedWords(query);
  if (!words.length) return null;
  const open = [];
  const closed = [];
  leafNodes(catalog).forEach(function (n) {
    (isExcluded(n.title, flags) ? closed : open).push({ node: n, score: categoryScore(words, n) });
  });
  return { selectable: best(open), excluded: best(closed) };
}

function titlesOf(nodes) { return nodes.map(function (n) { return n.title; }); }

export function searchCatalog(query, catalog, flags) {
  const r = searchNodes(query, catalog, flags);
  return r ? { selectable: titlesOf(r.selectable), excluded: titlesOf(r.excluded) } : null;
}

// ---------------------------------------------------------------- экран выбора техники (SCR-S02)

// FR-CAT-001: разделы верхнего уровня в порядке каталога; исключённые не показываются (FR-CAT-002, FR-CAT-003).
export function sections(catalog, flags) {
  return catalog.categories.filter(function (n) { return !isExcluded(n.title, flags); });
}

// Название узла каталога (раздела, подраздела или категории) по номеру — категория лота (FR-CAT-001, FR-CAT-007).
export function nodeTitle(catalog, id) {
  const n = id ? findNode(catalog, id) : null;
  return n ? n.title : null;
}

// Можно ли сделать узел категорией лота: узел есть в каталоге и не исключён (FR-CAT-002, FR-CAT-003); раздел и
// подраздел — тоже, если человек не нашёл своей техники (FR-CAT-007).
export function selectable(catalog, flags, id) {
  const n = id ? findNode(catalog, id) : null;
  return !!n && n.id === id && !isExcluded(n.title, flags);
}

// FR-CAT-007: выбор раздела или подраздела категорией лота — разделы, у каждого его подразделы (узлы с детьми).
export function sectionChoices(catalog, flags) {
  return sections(catalog, flags).map(function (s) {
    return {
      id: s.id,
      title: s.title,
      subsections: visibleChildren(s, flags).filter(function (c) { return c.children && c.children.length; })
        .map(function (c) { return { id: c.id, title: c.title }; })
    };
  });
}

// FR-CAT-013: перечень техники, которая сейчас не принимается, — исключённые категории на момент показа.
export function excludedTitles(flags) {
  return flags.EXCLUDED_TITLES.slice();
}

// Что показывает экран выбора техники при этом вводе (screens.yaml, SCR-S02):
// - в запросе нет ни одного слова от 2 символов («3», «и», «3 p», «б/у») — mode 'browse': дерево и перечень E03, как до ввода
//   (states.empty; AT-CAT-015; О-83 в редакции О-85);
// - иначе mode 'search' (поиск по 9.19): selectable — категории, которые можно выбрать ({ id, title }); excluded — исключённые
//   совпадения для пометки E04 (FR-CAT-012); empty — не нашлось ничего, в том числе исключённого: пояснение E05 и выбор
//   раздела (FR-CAT-014, FR-CAT-007).
// other — нужна ли строка о других способах E06 «рядом с E03, E04, E05» (FR-REG-085).
export function catalogView(query, catalog, flags) {
  const r = searchNodes(query, catalog, flags);
  if (!r) return { mode: 'browse', selectable: [], excluded: [], empty: false, other: true };
  const items = r.selectable.map(function (n) { return { id: n.id, title: n.title }; });
  const empty = !items.length && !r.excluded.length;
  return { mode: 'search', selectable: items, excluded: titlesOf(r.excluded), empty: empty, other: empty || r.excluded.length > 0 };
}
