// Фото и видео учебных лотов (prototype.md, раздел 4.6). Настоящих файлов пока нет: на их месте —
// нарисованные заглушки из этой же папки (media/placeholder-photo.svg, media/placeholder-video.svg).
//
// Как подложить настоящие файлы: положить файл в prototype/app/data/media/ под ожидаемым именем
// (expectedName ниже) и вписать это имя в REAL_FILES. Проверять наличие файла запросом нельзя —
// сеть закрыта (раздел 11, пункт 2), поэтому список ведётся руками. Видео — до 20 секунд, сжатые;
// у файлов удалены геометки и служебные сведения (раздел 4.6).

export const PLACEHOLDER = Object.freeze({
  photo: 'data/media/placeholder-photo.svg',
  video: 'data/media/placeholder-video.svg'
});

// Имена настоящих файлов, которые уже лежат в data/media/. Пока пусто.
export const REAL_FILES = Object.freeze([]);

// Ожидаемое имя файла: <лот>-<шаг протокола>[-<номер>].<jpg|mp4>, например «L1-photo_front.jpg»,
// «L1-photo_sides-2.jpg», «L1-video_power.mp4».
export function expectedName(lotId, stepId, index, kind) {
  return lotId + '-' + stepId + (index > 1 ? '-' + index : '') + (kind === 'video' ? '.mp4' : '.jpg');
}

// Адрес файла для показа: настоящий, если он в списке, иначе заглушка.
export function mediaUrl(ref) {
  const name = expectedName(ref.lotId, ref.stepId, ref.index, ref.kind);
  if (REAL_FILES.indexOf(name) >= 0) return { url: 'data/media/' + name, placeholder: false, name: name };
  return { url: PLACEHOLDER[ref.kind], placeholder: true, name: name };
}
