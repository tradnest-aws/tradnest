export type IsraelSeedProduct = {
  title: string
  handle: string
  category: string
  description: string
  priceIls: number
  imageUrl: string
}

export type IsraelSeedSeller = {
  name: string
  email: string
  first_name: string
  last_name: string
  city: string
  address_1: string
  description: string
}

export const ISRAEL_COUNTRY = "il"
export const ISRAEL_CURRENCY = "ils"
export const ISRAEL_PRIMARY_SELLER_EMAIL = "pack@tradnest.il"

export const israelSellerEmailByCategory: Record<string, string> = {
  "אריזות": "pack@tradnest.il",
  "מזון סיטונאי": "galil@tradnest.il",
  "חומרי בניין": "steel@tradnest.il",
  "ציוד משרדי": "office@tradnest.il",
  "ניקיון תעשייתי": "clean@tradnest.il",
  "בטיחות וציוד מגן": "safety@tradnest.il",
}

export const findMissingIsraelCategories = <
  T extends { name: string; handle: string },
>(
  wanted: readonly T[],
  existing: readonly { name?: string | null; handle?: string | null }[]
): T[] => {
  const names = new Set(
    existing.map((category) => category.name).filter((name): name is string => Boolean(name))
  )
  const handles = new Set(
    existing
      .map((category) => category.handle)
      .filter((handle): handle is string => Boolean(handle))
  )
  return wanted.filter(
    (category) => !names.has(category.name) && !handles.has(category.handle)
  )
}

export const isDuplicateCategoryError = (error: unknown): boolean => {
  const message = error instanceof Error ? error.message : String(error)
  return /already exists/i.test(message)
}

export const israelSellers: IsraelSeedSeller[] = [
  {
    name: "מחסני ברק",
    email: "pack@tradnest.il",
    first_name: "יוסי",
    last_name: "ברק",
    city: "פתח תקווה",
    address_1: "המלאכה 18",
    description: "ספק סיטונאי לאריזות קרטון, משטחים וציוד מחסן לכל הארץ.",
  },
  {
    name: "שדות הגליל",
    email: "galil@tradnest.il",
    first_name: "נועה",
    last_name: "לוי",
    city: "עפולה",
    address_1: "העמק 7",
    description: "תוצרת חקלאית סיטונאית: ירקות, פירות יבשים וקטניות למטבחים מוסדיים.",
  },
  {
    name: "פלדה וברזל דרום",
    email: "steel@tradnest.il",
    first_name: "דוד",
    last_name: "מזרחי",
    city: "אשדוד",
    address_1: "הנמל 4",
    description: "חומרי בניין ומתכת: ברזל בניין, רשתות וברגים בכמויות משטחים.",
  },
  {
    name: "נייר ומשרד תל אביב",
    email: "office@tradnest.il",
    first_name: "מיכל",
    last_name: "כהן",
    city: "תל אביב",
    address_1: "הרצל 92",
    description: "נייר, טונר וציוד משרדי למשרדים, רשתות ומוסדות.",
  },
  {
    name: "כימיה נקייה",
    email: "clean@tradnest.il",
    first_name: "אמיר",
    last_name: "חדד",
    city: "חיפה",
    address_1: "העצמאות 55",
    description: "חומרי ניקוי תעשייתיים, חומרי חיטוי וציוד לניקיון מוסדי.",
  },
  {
    name: "מגן ובטיחות הנגב",
    email: "safety@tradnest.il",
    first_name: "רותם",
    last_name: "עמר",
    city: "באר שבע",
    address_1: "ההסתדרות 21",
    description: "ציוד מגן אישי לקבלנים ולאתרי בנייה: כובעים, אפודים, נעליים וכפפות.",
  },
]

export const israelCategories = [
  {
    name: "אריזות",
    handle: "packaging",
    iconUrl:
      "https://images.unsplash.com/photo-1553413077-190dd305871c?auto=format&fit=crop&w=400&h=400&q=80",
  },
  {
    name: "מזון סיטונאי",
    handle: "food",
    iconUrl:
      "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&h=400&q=80",
  },
  {
    name: "חומרי בניין",
    handle: "building",
    iconUrl:
      "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=400&h=400&q=80",
  },
  {
    name: "ציוד משרדי",
    handle: "office",
    iconUrl:
      "https://images.unsplash.com/photo-1497032628192-86f99bcd76bc?auto=format&fit=crop&w=400&h=400&q=80",
  },
  {
    name: "ניקיון תעשייתי",
    handle: "cleaning",
    iconUrl:
      "https://images.unsplash.com/photo-1563453392212-326f5e854473?auto=format&fit=crop&w=400&h=400&q=80",
  },
  {
    name: "בטיחות וציוד מגן",
    handle: "safety",
    iconUrl:
      "https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?auto=format&fit=crop&w=400&h=400&q=80",
  },
] as const

export const israelProducts: IsraelSeedProduct[] = [
  {
    title: "קרטונים גליים דופן כפולה — חבילת 100",
    handle: "corrugated-boxes-100",
    category: "אריזות",
    description: "קרטוני משלוח 40×30×30 ס״מ, חוזק גבוה למשטחים. מינימום הזמנה חבילה.",
    priceIls: 189,
    imageUrl:
      "https://images.unsplash.com/photo-1607344647950-fa8e29525533?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "משטחי עץ אירו 120×80",
    handle: "euro-pallets",
    category: "אריזות",
    description: "משטחי עץ משומשים במצב טוב, מתאימים למחסן ולמשאיות. מחיר ליחידה במשטח מלא.",
    priceIls: 42,
    imageUrl:
      "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "סרט הדבקה שקוף 48 מ״מ — ארגז 36",
    handle: "packing-tape-36",
    category: "אריזות",
    description: "סרט אריזה תעשייתי, גליל 66 מטר. ארגז סיטונאי של 36 יחידות.",
    priceIls: 96,
    imageUrl:
      "https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "ניילון נצמד למשטחים — גליל 20 ק״ג",
    handle: "stretch-film-20kg",
    category: "אריזות",
    description: "סרט מתיחה ידני לאריזת משטחים במחסן. מתאים לעומס כבד.",
    priceIls: 118,
    imageUrl:
      "https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "ניילון בועות — גליל 50 מטר",
    handle: "bubble-wrap-50m",
    category: "אריזות",
    description: "הגנה למשלוחי ציוד שביר. גליל סיטונאי למחסן אריזה.",
    priceIls: 74,
    imageUrl:
      "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "שקיות נייר חומות — חבילת 250",
    handle: "brown-paper-bags-250",
    category: "אריזות",
    description: "שקיות נייר לנקודות מכירה ולמשלוחים. חבילת סיטונאות.",
    priceIls: 58,
    imageUrl:
      "https://images.unsplash.com/photo-1578662996442-48f60103fc96?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "עגבניות שרי — קרטון 5 ק״ג",
    handle: "cherry-tomatoes-5kg",
    category: "מזון סיטונאי",
    description: "תוצרת ישראל, אריזה למוסדות ומסעדות. אספקה שבועית לצפון ולמרכז.",
    priceIls: 38,
    imageUrl:
      "https://images.unsplash.com/photo-1546470427-e26264be0d17?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "חומוס יבש — שק 25 ק״ג",
    handle: "dry-chickpeas-25kg",
    category: "מזון סיטונאי",
    description: "קטניות לבישול מוסדי. שקים אטומים, מתאים למטבחים גדולים.",
    priceIls: 124,
    imageUrl:
      "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "שמן זית כתית מעולה — מיכל 5 ליטר",
    handle: "olive-oil-5l",
    category: "מזון סיטונאי",
    description: "שמן זית ישראלי לבישול מוסדי. מיכל פלסטיק עם פקק מזיגה.",
    priceIls: 98,
    imageUrl:
      "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "אורז עגול — שק 25 ק״ג",
    handle: "round-rice-25kg",
    category: "מזון סיטונאי",
    description: "אורז לבישול מוסדי ומסעדות. שק תעשייתי אטום.",
    priceIls: 86,
    imageUrl:
      "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "אפונה קפואה — קרטון 10 ק״ג",
    handle: "frozen-peas-10kg",
    category: "מזון סיטונאי",
    description: "ירק קפוא למטבחים מוסדיים. שמירה בשרשרת קור.",
    priceIls: 52,
    imageUrl:
      "https://images.unsplash.com/photo-1587735243615-c03f25aaff15?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "ברזל בניין 12 מ״מ — צרור 1 טון",
    handle: "rebar-12mm-ton",
    category: "חומרי בניין",
    description: "מוטות ברזל מצולע לפי תקן. איסוף ממחסן אשדוד או משלוח אתר.",
    priceIls: 2850,
    imageUrl:
      "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "רשת ברזל 150×150 — גליל",
    handle: "welded-mesh-roll",
    category: "חומרי בניין",
    description: "רשת ריתוך לעבודות בטון וגדרות. גליל סטנדרטי לאתר בנייה.",
    priceIls: 410,
    imageUrl:
      "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "ברגי גבס 3.5×25 — קופסה 1000",
    handle: "drywall-screws-1000",
    category: "חומרי בניין",
    description: "ברגי גבס שחורים, ראש שקוע. אריזה סיטונאית לקבלנים.",
    priceIls: 54,
    imageUrl:
      "https://images.unsplash.com/photo-1530124566582-a618bc2615dc?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "מלט פורטלנד — שק 50 ק״ג",
    handle: "portland-cement-50kg",
    category: "חומרי בניין",
    description: "מלט לאתרי בנייה. איסוף ממחסן או משלוח לאתר.",
    priceIls: 28,
    imageUrl:
      "https://images.unsplash.com/photo-1517581178692-b1184aa6946e?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "בלוקי בטון — משטח 100",
    handle: "concrete-blocks-100",
    category: "חומרי בניין",
    description: "בלוקים סטנדרטיים לקירות. מכירה במשטח מלא.",
    priceIls: 620,
    imageUrl:
      "https://images.unsplash.com/photo-1590496793929-36417d3117de?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "נייר A4 80 גרם — חבילת 5 רים",
    handle: "a4-paper-5ream",
    category: "ציוד משרדי",
    description: "נייר לבן למדפסות לייזר והזרקה. חבילת סיטונאות למשרד.",
    priceIls: 89,
    imageUrl:
      "https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "טונר תואם מדפסת לייזר — מארז 4",
    handle: "laser-toner-4pack",
    category: "ציוד משרדי",
    description: "מארז טונר תואם נפוץ למשרדים. בדיקת התאמה לפי דגם לפני הזמנה.",
    priceIls: 276,
    imageUrl:
      "https://images.unsplash.com/photo-1612815154858-60aa4c59eaa6?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "עטים כדוריים כחול — קרטון 50",
    handle: "ballpoint-pens-50",
    category: "ציוד משרדי",
    description: "עטי כתיבה למשרד ולמוסדות חינוך. קרטון סיטונאי.",
    priceIls: 32,
    imageUrl:
      "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "קרטוני ארכיון — חבילת 25",
    handle: "archive-boxes-25",
    category: "ציוד משרדי",
    description: "קופסאות קרטון לתיעוד משרדי. חבילת סיטונאות.",
    priceIls: 64,
    imageUrl:
      "https://images.unsplash.com/photo-1568667256549-094345857637?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "טושי מחיקה ללוח — מארז 48",
    handle: "whiteboard-markers-48",
    category: "ציוד משרדי",
    description: "טושים לחדרי ישיבות ולהדרכות. מארז מעורב צבעים.",
    priceIls: 79,
    imageUrl:
      "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "חומר ניקוי רצפות תעשייתי — מיכל 10 ליטר",
    handle: "floor-cleaner-10l",
    category: "ניקיון תעשייתי",
    description: "תרכיז לניקוי אולמות ומחסנים. מתאים למכונות שטיפה.",
    priceIls: 67,
    imageUrl:
      "https://images.unsplash.com/photo-1563453392212-326f5e854473?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "מגבוני חיטוי משטחים — דלי 300",
    handle: "disinfectant-wipes-300",
    category: "ניקיון תעשייתי",
    description: "מגבונים לחיטוי משטחי עבודה במטבח מוסדי ובמעבדה.",
    priceIls: 48,
    imageUrl:
      "https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "כפפות ניטריל L — קרטון 10 קופסאות",
    handle: "nitrile-gloves-l-carton",
    category: "ניקיון תעשייתי",
    description: "כפפות חד־פעמיות ללא אבקה. קרטון סיטונאי למוסדות.",
    priceIls: 155,
    imageUrl:
      "https://images.unsplash.com/photo-1583947581924-860bda6a26df?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "שקי אשפה תעשייתיים — גליל 200",
    handle: "trash-bags-200",
    category: "ניקיון תעשייתי",
    description: "שקי ניילון עבים לפחים גדולים במחסן ובמפעל.",
    priceIls: 91,
    imageUrl:
      "https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "אקונומיקה תעשייתית — מיכל 20 ליטר",
    handle: "industrial-bleach-20l",
    category: "ניקיון תעשייתי",
    description: "תרכיז חיטוי למשטחים ולחדרי שירות. מיכל גדול למוסדות.",
    priceIls: 58,
    imageUrl:
      "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "עדשים אדומות — שק 25 ק״ג",
    handle: "red-lentils-25kg",
    category: "מזון סיטונאי",
    description: "עדשים לבישול מוסדי. שק תעשייתי אטום.",
    priceIls: 112,
    imageUrl:
      "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "צבע קיר לבן — דלי 18 ליטר",
    handle: "wall-paint-white-18l",
    category: "חומרי בניין",
    description: "צבע אקרילי פנים לקבלנים. דלי סיטונאי.",
    priceIls: 145,
    imageUrl:
      "https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "תיקיות תלייה — קרטון 50",
    handle: "hanging-folders-50",
    category: "ציוד משרדי",
    description: "תיקיות ארכיון למשרדים ולמוסדות. קרטון סיטונאי.",
    priceIls: 47,
    imageUrl:
      "https://images.unsplash.com/photo-1568667256549-094345857637?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "מטאטא תעשייתי — מארז 10",
    handle: "industrial-broom-10",
    category: "ניקיון תעשייתי",
    description: "מטאטאים למחסן ולמפעל. מארז סיטונאי.",
    priceIls: 89,
    imageUrl:
      "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "כובע מגן קשיח",
    handle: "hard-hat",
    category: "בטיחות וציוד מגן",
    description: "קסדת מגן לאתר בנייה, תקן בטיחות. מינימום הזמנה 10 יחידות.",
    priceIls: 36,
    imageUrl:
      "https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "אפוד זוהר — מארז 20",
    handle: "hi-vis-vest-20",
    category: "בטיחות וציוד מגן",
    description: "אפוד זוהר לעובדי שטח ואתר. מארז סיטונאי.",
    priceIls: 84,
    imageUrl:
      "https://images.unsplash.com/photo-1581092795360-fd1ca04f0952?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "נעלי עבודה עם מגן פלדה",
    handle: "steel-toe-boots",
    category: "בטיחות וציוד מגן",
    description: "נעלי בטיחות לאתר ולמחסן. מידות מעורבות לפי הזמנה.",
    priceIls: 129,
    imageUrl:
      "https://images.unsplash.com/photo-1605810230434-7631ac76ec81?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "כפפות עבודה עור — קרטון 60",
    handle: "leather-work-gloves-60",
    category: "בטיחות וציוד מגן",
    description: "כפפות עור לקבלנים. קרטון סיטונאי.",
    priceIls: 198,
    imageUrl:
      "https://images.unsplash.com/photo-1520903920243-00d26545e48b?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "משקפי מגן — מארז 24",
    handle: "safety-goggles-24",
    category: "בטיחות וציוד מגן",
    description: "משקפי מגן שקופים לעבודות חיתוך וריתוך קל.",
    priceIls: 72,
    imageUrl:
      "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=800&h=800&q=80",
  },
  {
    title: "אוזניות מגן — מארז 12",
    handle: "ear-muffs-12",
    category: "בטיחות וציוד מגן",
    description: "הגנת שמיעה לאתר בנייה ולמפעל.",
    priceIls: 156,
    imageUrl:
      "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=800&h=800&q=80",
  },
]
