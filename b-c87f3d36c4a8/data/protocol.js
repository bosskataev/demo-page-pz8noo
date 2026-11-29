// Сгенерировано prototype/app/dev/build_data.py из catalog/protocols/universal.yaml.
// Руками не править: правится источник, затем запуск скрипта. Сверка — ключ --check.
// Копия протокола с пометкой версии (ADR-0002): экран съёмки строится из этих данных.
export const PROTOCOL_SOURCE = {
 "file": "catalog/protocols/universal.yaml",
 "sha256": "5b6764e8b9e92408be2badf54e2950d0b6f8091746a76ac5c90d56e8e3bc54a7",
 "version": 1
};
export const PROTOCOL = {
 "id": "universal",
 "title": "Универсальный протокол оценки",
 "version": 1,
 "status": "draft",
 "applies_to": [
  "*"
 ],
 "steps": [
  {
   "id": "working_state",
   "kind": "single_choice",
   "title": "В каком состоянии техника",
   "instruction": "Выберите, что ближе всего. Если не проверяли — так и отметьте, это нормально.",
   "required": true,
   "options": [
    {
     "id": "works",
     "label": "Работает полностью"
    },
    {
     "id": "works_with_fault",
     "label": "Работает, но есть неисправность"
    },
    {
     "id": "not_working",
     "label": "Не работает"
    },
    {
     "id": "unknown",
     "label": "Не знаю, не проверяли"
    }
   ],
   "buyer_label": "Состояние со слов продавца"
  },
  {
   "id": "photo_front",
   "kind": "photo",
   "title": "Фото спереди",
   "instruction": "Отойдите так, чтобы техника целиком попала в кадр. Снимайте при свете.",
   "required": true,
   "ai_checks": [
    "in_frame",
    "sharpness",
    "lighting"
   ]
  },
  {
   "id": "photo_back",
   "kind": "photo",
   "title": "Фото сзади",
   "instruction": "Снимите заднюю стенку целиком. Если технику не отодвинуть — встроена, тяжёлая, подключена к воде или газу — пропустите и напишите почему.",
   "required": true,
   "allow_skip_reason": true,
   "ai_checks": [
    "in_frame",
    "sharpness",
    "lighting"
   ]
  },
  {
   "id": "photo_sides",
   "kind": "photo",
   "title": "Фото с боков и сверху",
   "instruction": "Снимите левую и правую стороны, верх. По одному кадру на сторону.",
   "required": true,
   "multiple": true,
   "allow_skip_reason": true,
   "ai_checks": [
    "in_frame",
    "sharpness",
    "lighting"
   ]
  },
  {
   "id": "photo_nameplate",
   "kind": "photo",
   "title": "Фото шильдика",
   "instruction": "Найдите наклейку или табличку с моделью и серийным номером — обычно на задней стенке, за дверцей или на дне. Снимите крупно, чтобы текст читался.",
   "required": true,
   "allow_skip_reason": true,
   "ai_checks": [
    "sharpness",
    "nameplate_ocr"
   ],
   "buyer_label": "Шильдик"
  },
  {
   "id": "appearance",
   "kind": "single_choice",
   "title": "Внешний вид",
   "instruction": "Выберите, что ближе всего. Покупатель решает по этому ответу.",
   "required": true,
   "options": [
    {
     "id": "like_new",
     "label": "Как новая"
    },
    {
     "id": "used",
     "label": "Следы использования"
    },
    {
     "id": "visible_defects",
     "label": "Заметные дефекты"
    },
    {
     "id": "heavy_damage",
     "label": "Сильные повреждения"
    }
   ]
  },
  {
   "id": "photo_defects",
   "kind": "photo",
   "title": "Фото дефектов",
   "instruction": "Снимите крупно каждую царапину, вмятину, скол, ржавчину. Нет дефектов — пропустите.",
   "required": false,
   "multiple": true,
   "ai_checks": [
    "sharpness"
   ]
  },
  {
   "id": "video_power",
   "kind": "video",
   "title": "Видео включения и выключения",
   "instruction": "Включите технику — в розетку или от батареи, нажмите кнопку включения, покажите, что загорается и запускается, затем выключите. Снимайте без остановки, со звуком. Если техника не включается, снимите саму попытку.",
   "required": true,
   "allow_skip_reason": true,
   "max_duration_sec": 60,
   "ai_checks": [
    "duration",
    "audio_present"
   ],
   "buyer_label": "Включение"
  },
  {
   "id": "video_fault",
   "kind": "video",
   "title": "Видео поломки",
   "instruction": "Покажите на видео, как проявляется поломка — что не включается, шумит, течёт, показывает ошибку.",
   "required": true,
   "allow_skip_reason": true,
   "max_duration_sec": 90,
   "when": {
    "step": "working_state",
    "in": [
     "works_with_fault",
     "not_working"
    ]
   },
   "ai_checks": [
    "duration",
    "audio_present"
   ],
   "buyer_label": "Поломка на видео"
  },
  {
   "id": "fault_description",
   "kind": "text",
   "title": "Описание поломки",
   "instruction": "Расскажите своими словами, что не так, когда началось и что уже пробовали сделать.",
   "required": true,
   "when": {
    "step": "working_state",
    "in": [
     "works_with_fault",
     "not_working"
    ]
   },
   "buyer_label": "Поломка со слов продавца"
  },
  {
   "id": "operation_notes",
   "kind": "text",
   "title": "Замечания к работе",
   "instruction": "Если заметили что-то в работе техники — шум, запах, нагрев, сбои время от времени — опишите словами, даже когда считаете технику исправной.",
   "required": false,
   "buyer_label": "Замечания продавца к работе"
  },
  {
   "id": "completeness",
   "kind": "text",
   "title": "Комплектность",
   "instruction": "Что отдаёте вместе с техникой — пульт, шнур, полки, насадки, документы, коробку.",
   "required": false
  },
  {
   "id": "comment",
   "kind": "text",
   "title": "Что ещё важно знать покупателю",
   "instruction": "Возраст техники, был ли ремонт и что ещё важно о ней знать — по желанию.",
   "required": false
  }
 ]
};
