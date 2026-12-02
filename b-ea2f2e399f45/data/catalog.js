// Сгенерировано prototype/app/dev/build_data.py из catalog/taxonomy.yaml.
// Руками не править: правится источник, затем запуск скрипта. Сверка — ключ --check.
// Копия дерева каталога. Исключения пилота и признак утилизации — data/catalog-flags.js.
// Привычные названия категорий (FR-CAT-016) — поле aliases у категории; поиск берёт их только отсюда.
export const CATALOG_SOURCE = {
 "file": "catalog/taxonomy.yaml",
 "sha256": "5449ce5e2a5e5e4c390a055f9cdd4cedb140005d70cb7132ce952e99be06bccf",
 "version": 1
};
export const CATALOG = {
 "version": 1,
 "status": "draft",
 "default_protocol": "universal",
 "categories": [
  {
   "id": "large-appliances",
   "title": "Крупная бытовая техника",
   "size_class": "large",
   "wave": 1,
   "children": [
    {
     "id": "washing-machines",
     "title": "Стиральные машины",
     "aliases": [
      "стиралка",
      "стиральная машинка"
     ]
    },
    {
     "id": "washer-dryers",
     "title": "Стирально-сушильные машины"
    },
    {
     "id": "tumble-dryers",
     "title": "Сушильные машины",
     "aliases": [
      "сушилка"
     ]
    },
    {
     "id": "refrigerators",
     "title": "Холодильники"
    },
    {
     "id": "freezers",
     "title": "Морозильные камеры",
     "aliases": [
      "морозилка"
     ]
    },
    {
     "id": "wine-cabinets",
     "title": "Винные шкафы",
     "size_class": "medium"
    },
    {
     "id": "dishwashers",
     "title": "Посудомоечные машины",
     "aliases": [
      "посудомойка",
      "посудомоечная машинка"
     ]
    },
    {
     "id": "cookers",
     "title": "Плиты"
    },
    {
     "id": "ovens",
     "title": "Духовые шкафы",
     "size_class": "medium"
    },
    {
     "id": "hobs",
     "title": "Варочные панели",
     "size_class": "medium"
    },
    {
     "id": "range-hoods",
     "title": "Вытяжки",
     "size_class": "medium"
    }
   ]
  },
  {
   "id": "small-kitchen-appliances",
   "title": "Мелкая техника для кухни",
   "size_class": "small",
   "children": [
    {
     "id": "microwaves",
     "title": "Микроволновые печи",
     "size_class": "medium",
     "aliases": [
      "микроволновка",
      "СВЧ-печь"
     ]
    },
    {
     "id": "kettles",
     "title": "Электрочайники и термопоты",
     "aliases": [
      "чайник",
      "электрический чайник"
     ]
    },
    {
     "id": "coffee-machines",
     "title": "Кофемашины автоматические",
     "size_class": "medium"
    },
    {
     "id": "coffee-makers",
     "title": "Кофеварки"
    },
    {
     "id": "blenders",
     "title": "Блендеры"
    },
    {
     "id": "mixers",
     "title": "Миксеры"
    },
    {
     "id": "food-processors",
     "title": "Кухонные комбайны и машины"
    },
    {
     "id": "meat-grinders",
     "title": "Мясорубки"
    },
    {
     "id": "juicers",
     "title": "Соковыжималки"
    },
    {
     "id": "multicookers",
     "title": "Мультиварки и рисоварки"
    },
    {
     "id": "electric-grills",
     "title": "Электрогрили"
    },
    {
     "id": "air-fryers",
     "title": "Аэрогрили и аэрофритюрницы"
    },
    {
     "id": "toasters",
     "title": "Тостеры"
    },
    {
     "id": "mini-ovens",
     "title": "Мини-печи",
     "size_class": "medium"
    },
    {
     "id": "bread-makers",
     "title": "Хлебопечки"
    },
    {
     "id": "multi-bakers",
     "title": "Вафельницы, сэндвичницы, мультипекари"
    },
    {
     "id": "kitchen-scales",
     "title": "Кухонные весы"
    },
    {
     "id": "tabletop-hobs",
     "title": "Настольные плитки"
    },
    {
     "id": "vacuum-sealers",
     "title": "Вакуумные упаковщики"
    },
    {
     "id": "food-dehydrators",
     "title": "Сушилки для овощей и фруктов"
    },
    {
     "id": "water-coolers",
     "title": "Кулеры для воды",
     "size_class": "medium"
    }
   ]
  },
  {
   "id": "home-care",
   "title": "Техника для дома",
   "size_class": "small",
   "children": [
    {
     "id": "vacuum-cleaners",
     "title": "Пылесосы",
     "size_class": "medium"
    },
    {
     "id": "robot-vacuums",
     "title": "Роботы-пылесосы"
    },
    {
     "id": "steam-cleaners",
     "title": "Пароочистители"
    },
    {
     "id": "window-cleaners",
     "title": "Стеклоочистители и роботы-мойщики окон"
    },
    {
     "id": "pressure-washers",
     "title": "Мойки высокого давления",
     "size_class": "medium"
    },
    {
     "id": "irons",
     "title": "Утюги"
    },
    {
     "id": "ironing-systems",
     "title": "Паровые гладильные системы"
    },
    {
     "id": "garment-steamers",
     "title": "Отпариватели"
    },
    {
     "id": "sewing-machines",
     "title": "Швейные машины",
     "size_class": "medium"
    },
    {
     "id": "shoe-dryers",
     "title": "Сушилки для обуви"
    },
    {
     "id": "electric-drying-racks",
     "title": "Электросушилки для белья",
     "size_class": "medium"
    }
   ]
  },
  {
   "id": "climate",
   "title": "Климатическая техника",
   "size_class": "medium",
   "children": [
    {
     "id": "split-systems",
     "title": "Кондиционеры сплит-системы",
     "size_class": "large"
    },
    {
     "id": "mobile-air-conditioners",
     "title": "Мобильные кондиционеры",
     "size_class": "large"
    },
    {
     "id": "air-purifiers",
     "title": "Очистители воздуха"
    },
    {
     "id": "humidifiers",
     "title": "Увлажнители воздуха"
    },
    {
     "id": "dehumidifiers",
     "title": "Осушители воздуха"
    },
    {
     "id": "storage-water-heaters",
     "title": "Накопительные водонагреватели",
     "size_class": "large"
    },
    {
     "id": "instant-water-heaters",
     "title": "Проточные водонагреватели"
    },
    {
     "id": "fans",
     "title": "Вентиляторы"
    },
    {
     "id": "electric-heaters",
     "title": "Обогреватели"
    },
    {
     "id": "heat-guns-curtains",
     "title": "Тепловые пушки и завесы"
    },
    {
     "id": "electric-fireplaces",
     "title": "Электрокамины"
    },
    {
     "id": "floor-heating",
     "title": "Тёплые полы"
    },
    {
     "id": "weather-stations",
     "title": "Метеостанции",
     "size_class": "small"
    }
   ]
  },
  {
   "id": "tv-audio-video",
   "title": "Телевизоры, аудио и видео",
   "size_class": "medium",
   "children": [
    {
     "id": "tvs",
     "title": "Телевизоры"
    },
    {
     "id": "projectors",
     "title": "Проекторы"
    },
    {
     "id": "set-top-boxes",
     "title": "ТВ-приставки и ресиверы",
     "size_class": "small"
    },
    {
     "id": "home-theaters",
     "title": "Домашние кинотеатры и саундбары"
    },
    {
     "id": "portable-speakers",
     "title": "Портативная акустика",
     "size_class": "small"
    },
    {
     "id": "headphones",
     "title": "Наушники",
     "size_class": "small"
    },
    {
     "id": "hifi-audio",
     "title": "Музыкальные центры и Hi-Fi"
    },
    {
     "id": "portable-players",
     "title": "Портативные плееры",
     "size_class": "small"
    },
    {
     "id": "radios",
     "title": "Радиоприёмники",
     "size_class": "small"
    }
   ]
  },
  {
   "id": "computers",
   "title": "Компьютеры, ноутбуки и планшеты",
   "size_class": "small",
   "risk": "high",
   "children": [
    {
     "id": "laptops",
     "title": "Ноутбуки"
    },
    {
     "id": "desktops",
     "title": "Настольные компьютеры и моноблоки",
     "size_class": "medium"
    },
    {
     "id": "monitors",
     "title": "Мониторы",
     "size_class": "medium"
    },
    {
     "id": "tablets",
     "title": "Планшеты"
    },
    {
     "id": "e-readers",
     "title": "Электронные книги"
    },
    {
     "id": "servers",
     "title": "Серверы",
     "size_class": "medium"
    },
    {
     "id": "pc-components",
     "title": "Комплектующие для ПК",
     "children": [
      {
       "id": "video-cards",
       "title": "Видеокарты"
      },
      {
       "id": "processors",
       "title": "Процессоры"
      },
      {
       "id": "motherboards",
       "title": "Материнские платы"
      },
      {
       "id": "memory-modules",
       "title": "Оперативная память"
      },
      {
       "id": "storage-drives",
       "title": "Жёсткие диски и SSD"
      },
      {
       "id": "power-supply-units",
       "title": "Блоки питания для ПК"
      },
      {
       "id": "cooling-systems",
       "title": "Системы охлаждения"
      }
     ]
    },
    {
     "id": "pc-peripherals",
     "title": "Периферия",
     "children": [
      {
       "id": "keyboards",
       "title": "Клавиатуры"
      },
      {
       "id": "mice",
       "title": "Мыши",
       "aliases": [
        "мышка"
       ]
      },
      {
       "id": "webcams",
       "title": "Веб-камеры"
      },
      {
       "id": "graphics-tablets",
       "title": "Графические планшеты"
      },
      {
       "id": "external-drives",
       "title": "Внешние накопители"
      }
     ]
    }
   ]
  },
  {
   "id": "network-equipment",
   "title": "Сетевое оборудование",
   "size_class": "small",
   "children": [
    {
     "id": "routers",
     "title": "Маршрутизаторы"
    },
    {
     "id": "switches",
     "title": "Коммутаторы"
    },
    {
     "id": "access-points",
     "title": "Точки доступа и усилители Wi-Fi"
    },
    {
     "id": "modems",
     "title": "Модемы и мобильные роутеры"
    },
    {
     "id": "nas-storage",
     "title": "Сетевые хранилища"
    }
   ]
  },
  {
   "id": "phones-gadgets",
   "title": "Смартфоны и гаджеты",
   "size_class": "small",
   "risk": "high",
   "children": [
    {
     "id": "smartphones",
     "title": "Смартфоны"
    },
    {
     "id": "feature-phones",
     "title": "Кнопочные телефоны"
    },
    {
     "id": "smart-watches",
     "title": "Умные часы"
    },
    {
     "id": "fitness-bands",
     "title": "Фитнес-браслеты"
    },
    {
     "id": "power-banks",
     "title": "Внешние аккумуляторы"
    },
    {
     "id": "two-way-radios",
     "title": "Рации"
    },
    {
     "id": "trackers",
     "title": "GPS- и Bluetooth-трекеры"
    }
   ]
  },
  {
   "id": "photo-video",
   "title": "Фото- и видеотехника",
   "size_class": "small",
   "children": [
    {
     "id": "digital-cameras",
     "title": "Цифровые фотоаппараты"
    },
    {
     "id": "instant-cameras",
     "title": "Фотоаппараты моментальной печати"
    },
    {
     "id": "action-cameras",
     "title": "Экшн-камеры"
    },
    {
     "id": "camcorders",
     "title": "Видеокамеры"
    },
    {
     "id": "drones",
     "title": "Квадрокоптеры"
    },
    {
     "id": "camera-lenses",
     "title": "Объективы"
    },
    {
     "id": "studio-lighting",
     "title": "Вспышки и студийный свет"
    },
    {
     "id": "gimbals",
     "title": "Стабилизаторы и электрические штативы"
    }
   ]
  },
  {
   "id": "gaming",
   "title": "Игровые приставки",
   "size_class": "small",
   "risk": "high",
   "children": [
    {
     "id": "game-consoles",
     "title": "Стационарные игровые консоли",
     "size_class": "medium"
    },
    {
     "id": "handheld-consoles",
     "title": "Портативные консоли"
    },
    {
     "id": "retro-consoles",
     "title": "Ретро-консоли и ТВ-приставки"
    },
    {
     "id": "vr-headsets",
     "title": "Шлемы виртуальной реальности"
    },
    {
     "id": "gamepads",
     "title": "Геймпады"
    },
    {
     "id": "sim-controllers",
     "title": "Игровые рули и джойстики"
    }
   ]
  },
  {
   "id": "office-equipment",
   "title": "Офисная техника",
   "size_class": "medium",
   "children": [
    {
     "id": "printers",
     "title": "Принтеры"
    },
    {
     "id": "mfps",
     "title": "МФУ"
    },
    {
     "id": "scanners",
     "title": "Сканеры",
     "size_class": "small"
    },
    {
     "id": "3d-printers",
     "title": "3D-принтеры"
    },
    {
     "id": "shredders",
     "title": "Уничтожители документов"
    },
    {
     "id": "laminators",
     "title": "Ламинаторы",
     "size_class": "small"
    },
    {
     "id": "label-printers",
     "title": "Принтеры этикеток",
     "size_class": "small"
    },
    {
     "id": "calculators",
     "title": "Калькуляторы",
     "size_class": "small"
    },
    {
     "id": "desk-phones",
     "title": "Стационарные и IP-телефоны",
     "size_class": "small"
    }
   ]
  },
  {
   "id": "power-tools",
   "title": "Электроинструмент и садовая техника",
   "size_class": "medium",
   "children": [
    {
     "id": "power-hand-tools",
     "title": "Ручной электроинструмент",
     "children": [
      {
       "id": "drills-screwdrivers",
       "title": "Дрели и шуруповёрты"
      },
      {
       "id": "hammer-drills",
       "title": "Перфораторы"
      },
      {
       "id": "angle-grinders",
       "title": "Болгарки (угловые шлифмашины)"
      },
      {
       "id": "circular-saws",
       "title": "Циркулярные пилы"
      },
      {
       "id": "jigsaws",
       "title": "Лобзики"
      },
      {
       "id": "reciprocating-saws",
       "title": "Сабельные пилы"
      },
      {
       "id": "sanders",
       "title": "Шлифовальные машины"
      },
      {
       "id": "planers",
       "title": "Рубанки"
      },
      {
       "id": "wood-routers",
       "title": "Фрезеры"
      },
      {
       "id": "impact-wrenches",
       "title": "Гайковерты"
      },
      {
       "id": "construction-hair-dryers",
       "title": "Строительные фены"
      }
     ]
    },
    {
     "id": "workshop-machines",
     "title": "Станки и стационарное оборудование",
     "children": [
      {
       "id": "table-saws",
       "title": "Распиловочные станки"
      },
      {
       "id": "miter-saws",
       "title": "Торцовочные пилы"
      },
      {
       "id": "drill-presses",
       "title": "Сверлильные станки"
      },
      {
       "id": "bench-grinders",
       "title": "Заточные станки"
      },
      {
       "id": "tile-cutters",
       "title": "Электрические плиткорезы"
      },
      {
       "id": "concrete-mixers",
       "title": "Бетономешалки"
      }
     ]
    },
    {
     "id": "welding-and-air",
     "title": "Сварка, пайка, компрессоры",
     "children": [
      {
       "id": "welding-machines",
       "title": "Сварочные аппараты"
      },
      {
       "id": "soldering-stations",
       "title": "Паяльные станции"
      },
      {
       "id": "air-compressors",
       "title": "Воздушные компрессоры"
      },
      {
       "id": "paint-sprayers",
       "title": "Краскопульты"
      },
      {
       "id": "industrial-vacuums",
       "title": "Строительные пылесосы"
      }
     ]
    },
    {
     "id": "measuring-tools",
     "title": "Измерительные приборы",
     "size_class": "small",
     "children": [
      {
       "id": "laser-levels",
       "title": "Лазерные уровни"
      },
      {
       "id": "laser-rangefinders",
       "title": "Лазерные дальномеры"
      },
      {
       "id": "multimeters",
       "title": "Мультиметры"
      },
      {
       "id": "thermal-imagers",
       "title": "Тепловизоры"
      }
     ]
    },
    {
     "id": "garden-tech",
     "title": "Садовая техника",
     "children": [
      {
       "id": "lawn-mowers",
       "title": "Газонокосилки",
       "size_class": "large",
       "aliases": [
        "косилка"
       ]
      },
      {
       "id": "robotic-lawn-mowers",
       "title": "Роботы-газонокосилки"
      },
      {
       "id": "trimmers",
       "title": "Триммеры"
      },
      {
       "id": "chainsaws",
       "title": "Цепные пилы",
       "aliases": [
        "бензопила"
       ]
      },
      {
       "id": "hedge-trimmers",
       "title": "Кусторезы"
      },
      {
       "id": "leaf-blowers",
       "title": "Воздуходувки и садовые пылесосы"
      },
      {
       "id": "snow-blowers",
       "title": "Снегоуборщики",
       "size_class": "large"
      },
      {
       "id": "cultivators",
       "title": "Культиваторы и мотоблоки",
       "size_class": "large"
      },
      {
       "id": "garden-shredders",
       "title": "Садовые измельчители"
      },
      {
       "id": "water-pumps",
       "title": "Насосы и насосные станции"
      }
     ]
    }
   ]
  },
  {
   "id": "beauty-health",
   "title": "Красота и здоровье",
   "size_class": "small",
   "children": [
    {
     "id": "hair-dryers",
     "title": "Фены"
    },
    {
     "id": "hair-stylers",
     "title": "Щипцы, выпрямители и стайлеры"
    },
    {
     "id": "hair-clippers",
     "title": "Машинки для стрижки и триммеры"
    },
    {
     "id": "electric-shavers",
     "title": "Электробритвы"
    },
    {
     "id": "epilators",
     "title": "Эпиляторы и фотоэпиляторы"
    },
    {
     "id": "oral-care",
     "title": "Электрические зубные щётки и ирригаторы"
    },
    {
     "id": "face-care-devices",
     "title": "Приборы для ухода за лицом"
    },
    {
     "id": "manicure-devices",
     "title": "Приборы для маникюра"
    },
    {
     "id": "massagers",
     "title": "Массажёры"
    },
    {
     "id": "massage-chairs",
     "title": "Массажные кресла",
     "size_class": "large"
    },
    {
     "id": "blood-pressure-monitors",
     "title": "Тонометры"
    },
    {
     "id": "inhalers",
     "title": "Ингаляторы"
    },
    {
     "id": "thermometers",
     "title": "Электронные термометры"
    },
    {
     "id": "bathroom-scales",
     "title": "Напольные весы"
    }
   ]
  },
  {
   "id": "personal-transport",
   "title": "Электротранспорт",
   "size_class": "medium",
   "risk": "high",
   "children": [
    {
     "id": "electric-scooters",
     "title": "Электросамокаты"
    },
    {
     "id": "electric-bikes",
     "title": "Электровелосипеды"
    },
    {
     "id": "hoverboards",
     "title": "Гироскутеры"
    },
    {
     "id": "monowheels",
     "title": "Моноколёса"
    },
    {
     "id": "electric-skateboards",
     "title": "Электроскейтборды"
    },
    {
     "id": "electric-mopeds",
     "title": "Электромопеды и электромотоциклы",
     "size_class": "large"
    }
   ]
  },
  {
   "id": "smart-home",
   "title": "Умный дом и безопасность",
   "size_class": "small",
   "children": [
    {
     "id": "smart-speakers",
     "title": "Умные колонки"
    },
    {
     "id": "ip-cameras",
     "title": "IP-камеры видеонаблюдения"
    },
    {
     "id": "video-intercoms",
     "title": "Видеодомофоны и умные звонки"
    },
    {
     "id": "alarm-systems",
     "title": "Охранные системы"
    },
    {
     "id": "smart-locks",
     "title": "Умные замки"
    },
    {
     "id": "smart-hubs-sensors",
     "title": "Хабы, датчики, умные розетки"
    },
    {
     "id": "smart-thermostats",
     "title": "Умные термостаты"
    }
   ]
  },
  {
   "id": "car-electronics",
   "title": "Автоэлектроника",
   "size_class": "small",
   "children": [
    {
     "id": "dash-cams",
     "title": "Видеорегистраторы"
    },
    {
     "id": "car-navigators",
     "title": "Автомобильные навигаторы"
    },
    {
     "id": "car-head-units",
     "title": "Автомагнитолы и мультимедиа"
    },
    {
     "id": "car-acoustics",
     "title": "Автоакустика, усилители, сабвуферы"
    },
    {
     "id": "car-alarms",
     "title": "Автосигнализации"
    },
    {
     "id": "car-compressors",
     "title": "Автомобильные компрессоры"
    },
    {
     "id": "car-jump-starters",
     "title": "Пуско-зарядные и зарядные устройства для АКБ"
    },
    {
     "id": "car-vacuums",
     "title": "Автопылесосы"
    },
    {
     "id": "car-refrigerators",
     "title": "Автохолодильники",
     "size_class": "medium"
    },
    {
     "id": "radar-detectors",
     "title": "Радар-детекторы"
    }
   ]
  },
  {
   "id": "kids-electronics",
   "title": "Детская электроника",
   "size_class": "small",
   "children": [
    {
     "id": "baby-monitors",
     "title": "Радионяни и видеоняни"
    },
    {
     "id": "bottle-warmers-sterilizers",
     "title": "Подогреватели и стерилизаторы для бутылочек"
    },
    {
     "id": "breast-pumps",
     "title": "Электрические молокоотсосы"
    },
    {
     "id": "kids-smartwatches",
     "title": "Детские умные часы"
    },
    {
     "id": "rc-toys",
     "title": "Радиоуправляемые модели"
    },
    {
     "id": "interactive-toys",
     "title": "Интерактивные игрушки и роботы"
    },
    {
     "id": "kids-electric-vehicles",
     "title": "Детские электромобили",
     "size_class": "large"
    }
   ]
  },
  {
   "id": "musical-equipment",
   "title": "Музыкальное оборудование",
   "size_class": "medium",
   "children": [
    {
     "id": "digital-pianos",
     "title": "Цифровые пианино"
    },
    {
     "id": "synthesizers",
     "title": "Синтезаторы"
    },
    {
     "id": "electric-guitars",
     "title": "Электрогитары и бас-гитары"
    },
    {
     "id": "guitar-amps-effects",
     "title": "Гитарные усилители и процессоры эффектов"
    },
    {
     "id": "electronic-drums",
     "title": "Электронные ударные"
    },
    {
     "id": "dj-equipment",
     "title": "DJ-оборудование"
    },
    {
     "id": "studio-audio",
     "title": "Микрофоны и звуковые интерфейсы",
     "size_class": "small"
    },
    {
     "id": "pa-systems",
     "title": "Концертная акустика и микшеры"
    }
   ]
  },
  {
   "id": "sports-outdoor",
   "title": "Спорт и активный отдых",
   "size_class": "medium",
   "children": [
    {
     "id": "treadmills",
     "title": "Беговые дорожки",
     "size_class": "large"
    },
    {
     "id": "exercise-bikes",
     "title": "Велотренажёры",
     "size_class": "large"
    },
    {
     "id": "elliptical-trainers",
     "title": "Эллиптические тренажёры",
     "size_class": "large"
    },
    {
     "id": "echo-sounders",
     "title": "Эхолоты",
     "size_class": "small"
    },
    {
     "id": "metal-detectors",
     "title": "Металлоискатели",
     "size_class": "small"
    }
   ]
  },
  {
   "id": "power-supply",
   "title": "Автономное питание",
   "size_class": "medium",
   "children": [
    {
     "id": "generators",
     "title": "Электрогенераторы",
     "size_class": "large",
     "aliases": [
      "генератор"
     ]
    },
    {
     "id": "uninterruptible-power-supplies",
     "title": "Источники бесперебойного питания"
    },
    {
     "id": "voltage-stabilizers",
     "title": "Стабилизаторы напряжения"
    },
    {
     "id": "portable-power-stations",
     "title": "Портативные электростанции"
    },
    {
     "id": "solar-inverters",
     "title": "Инверторы и контроллеры для солнечных панелей"
    }
   ]
  },
  {
   "id": "lighting",
   "title": "Освещение",
   "size_class": "medium",
   "children": [
    {
     "id": "luminaires",
     "title": "Светильники и люстры"
    },
    {
     "id": "flashlights",
     "title": "Фонари",
     "size_class": "small"
    }
   ]
  },
  {
   "id": "commercial-equipment",
   "title": "Профессиональное и торговое оборудование",
   "size_class": "large",
   "children": [
    {
     "id": "commercial-kitchen",
     "title": "Оборудование для кухни и бара",
     "children": [
      {
       "id": "refrigerated-display-cases",
       "title": "Холодильные витрины и шкафы"
      },
      {
       "id": "commercial-coffee-machines",
       "title": "Профессиональные кофемашины",
       "size_class": "medium"
      },
      {
       "id": "ice-makers",
       "title": "Льдогенераторы",
       "size_class": "medium"
      },
      {
       "id": "commercial-cooking-equipment",
       "title": "Тепловое оборудование для кухни"
      },
      {
       "id": "food-slicers",
       "title": "Слайсеры",
       "size_class": "medium"
      }
     ]
    },
    {
     "id": "retail-equipment",
     "title": "Торговое оборудование",
     "size_class": "medium",
     "children": [
      {
       "id": "pos-equipment",
       "title": "Кассы, POS-терминалы, сканеры штрихкодов",
       "size_class": "small"
      },
      {
       "id": "commercial-scales",
       "title": "Торговые весы",
       "size_class": "small"
      },
      {
       "id": "banknote-counters",
       "title": "Счётчики банкнот",
       "size_class": "small"
      },
      {
       "id": "vending-machines",
       "title": "Торговые автоматы",
       "size_class": "large"
      },
      {
       "id": "digital-signage",
       "title": "Рекламные дисплеи"
      }
     ]
    },
    {
     "id": "industrial-sewing-machines",
     "title": "Промышленные швейные машины",
     "size_class": "medium"
    },
    {
     "id": "salon-equipment",
     "title": "Оборудование для салонов красоты",
     "size_class": "medium"
    }
   ]
  }
 ]
};
