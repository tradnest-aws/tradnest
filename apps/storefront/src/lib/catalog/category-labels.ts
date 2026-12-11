import { AZTRADE_CATEGORY_TREE } from "@/lib/catalog/aztrade-categories"
import type { StorefrontLanguage } from "@/lib/i18n/language"

const labels: Record<string, { en: string; ar: string }> = {
  "vehicle-and-accessories": {
    en: "Vehicles & accessories",
    ar: "المركبات والإكسسوارات",
  },
  "exterior-accessories-and-design": {
    en: "Exterior accessories",
    ar: "إكسسوارات خارجية وتصميم",
  },
  "accessories-for-the-interior-of-the-vehicle": {
    en: "Interior accessories",
    ar: "إكسسوارات داخلية",
  },
  "electronics-multimedia-and-cameras": {
    en: "Electronics, media & cameras",
    ar: "إلكترونيات ووسائط وكاميرات",
  },
  "parts-and-spare-parts-for-routine-maintenance": {
    en: "Maintenance parts",
    ar: "قطع غيار الصيانة",
  },
  "care-cleaning-and-detailing": {
    en: "Care, cleaning & detailing",
    ar: "العناية والتنظيف",
  },
  "carriers-carriers-and-travel-equipment": {
    en: "Racks & travel gear",
    ar: "حوامل ومعدات السفر",
  },
  "emergency-safety-and-rescue-equipment": {
    en: "Emergency & safety",
    ar: "طوارئ وسلامة",
  },
  "oils-fluids-and-additives": {
    en: "Oils, fluids & additives",
    ar: "زيوت وسوائل وإضافات",
  },
  "lighting-and-peripheral-electronics": {
    en: "Lighting & electronics",
    ar: "إضاءة وإلكترونيات",
  },
  "pharm-and-cleaning": { en: "Pharmacy & cleaning", ar: "الصيدلة والتنظيف" },
  "make-up-and-cosmetics": { en: "Makeup & cosmetics", ar: "مكياج ومستحضرات" },
  "personal-and-oral-hygiene": {
    en: "Personal & oral care",
    ar: "نظافة شخصية وفموية",
  },
  "household-cleaners": { en: "Household cleaners", ar: "منظفات منزلية" },
  "facial-and-skin-care": { en: "Face & skin care", ar: "العناية بالوجه والبشرة" },
  "hair-care": { en: "Hair care", ar: "العناية بالشعر" },
  "washing-and-caring-for-textiles": {
    en: "Laundry & textiles",
    ar: "غسيل والعناية بالأقمشة",
  },
  "washing-and-care-of-clothes": { en: "Garment care", ar: "العناية بالملابس" },
  "home-cleaning-products": { en: "Home cleaning", ar: "منتجات تنظيف المنزل" },
  "cleaning-dishes-and-kitchen": {
    en: "Dishes & kitchen",
    ar: "تنظيف الأطباق والمطبخ",
  },
  "first-aid-and-health": { en: "First aid & health", ar: "إسعافات وصحة" },
  "bathing-and-body-care": { en: "Bath & body", ar: "الاستحمام والعناية بالجسم" },
  "locksmithing-security-and-ironwork": {
    en: "Locks, security & hardware",
    ar: "الأقفال والأمن والحدادة",
  },
  "tools-and-equipment-for-locksmiths": {
    en: "Locksmith tools",
    ar: "أدوات ومعدات الأقفال",
  },
  "locks-and-cylinders": { en: "Locks & cylinders", ar: "أقفال وأسطوانات" },
  "remotes-pods-and-keys": { en: "Remotes & keys", ar: "أجهزة تحكم ومفاتيح" },
  "smart-security-and-access-control": {
    en: "Smart security & access",
    ar: "أمن ذكي وتحكم بالدخول",
  },
  "safes-and-secure-storage-products": {
    en: "Safes & secure storage",
    ar: "خزن وتخزين آمن",
  },
  "car-lock-assemblies": { en: "Vehicle lock assemblies", ar: "أقفال المركبات" },
  "ironing-for-doors": { en: "Door hardware", ar: "إكسسوارات الأبواب" },
  "ironing-for-windows-and-blinds": {
    en: "Window & shutter hardware",
    ar: "إكسسوارات النوافذ والستائر",
  },
  "ironwork-for-furniture-and-kitchens": {
    en: "Furniture & kitchen hardware",
    ar: "إكسسوارات الأثاث والمطابخ",
  },
  "electricity-lighting": { en: "Electrical & lighting", ar: "الكهرباء والإضاءة" },
  "command-devices-batteries-and-chargers": {
    en: "Controls, batteries & chargers",
    ar: "تحكم وبطاريات وشواحن",
  },
  "smart-home-and-automation": {
    en: "Smart home & automation",
    ar: "المنزل الذكي والأتمتة",
  },
  "cables-conductors-and-data-transitions": {
    en: "Cables & data",
    ar: "كابلات وموصلات وبيانات",
  },
  "electrical-panels-protection-and-installation-accessories": {
    en: "Panels & installation",
    ar: "لوحات وحماية وتركيب",
  },
  "bulbs-leds-and-led-strips": { en: "Bulbs & LED strips", ar: "لمبات وشرائط LED" },
  "electrical-equipment-accessories-and-infrastructure": {
    en: "Electrical supplies",
    ar: "معدات كهرباء وبنية تحتية",
  },
  "work-equipment-measuring-and-safety-tools-for-the-qualified": {
    en: "Tools, meters & safety",
    ar: "معدات قياس وسلامة",
  },
  "garden-lighting-and-solar-flood-lights": {
    en: "Garden & solar lighting",
    ar: "إضاءة حدائق وكشافات شمسية",
  },
  "interior-lighting-for-home-and-office": {
    en: "Home & office lighting",
    ar: "إضاءة داخلية للمنزل والمكتب",
  },
  "plumbing-and-construction": {
    en: "Plumbing & construction",
    ar: "السباكة والبناء",
  },
  faucets: { en: "Faucets", ar: "حنفيات" },
  "sealing-adhesive-and-coating-materials": {
    en: "Sealants & adhesives",
    ar: "عزل ولصق وطلاء",
  },
  "construction-materials-and-plaster": {
    en: "Building materials & plaster",
    ar: "مواد بناء وجبس",
  },
  "water-purification": { en: "Water purification", ar: "تنقية المياه" },
  tools: { en: "Tools", ar: "أدوات" },
  "sanitary-ware-and-shower": { en: "Sanitary ware & showers", ar: "أدوات صحية ودش" },
  "water-heating-systems-and-boilers": {
    en: "Water heating & boilers",
    ar: "تسخين المياه والغلايات",
  },
  "drainage-pumps": { en: "Drainage & pumps", ar: "تصريف ومضخات" },
  "pneumatics-fire-fighting": { en: "Pneumatics & fire", ar: "هواء مضغوط وإطفاء" },
  "forging-fixing-and-connections": {
    en: "Fixings & connectors",
    ar: "تثبيت ووصلات",
  },
  "paint-plaster-and-finishing-materials": {
    en: "Paint & finishes",
    ar: "دهان ولياسة وتشطيب",
  },
  "piping-connectors-and-accessories": {
    en: "Pipes & fittings",
    ar: "أنابيب ووصلات",
  },
}

const tones = ["peach", "rose", "sage", "amber", "blue"] as const

export type CategoryTone = (typeof tones)[number]

export const categoryTone = (index: number): CategoryTone =>
  tones[index % tones.length]

export const categoryMark = (handle: string) => {
  const words = handle.split("-").filter((word) => word.length > 2)
  const letters = (words[0]?.[0] ?? "A") + (words[1]?.[0] ?? words[0]?.[1] ?? "")
  return letters.toUpperCase()
}

export const buildTradeCategories = (language: StorefrontLanguage) =>
  AZTRADE_CATEGORY_TREE.map((parent, index) => ({
    handle: parent.handle,
    name: categoryLabel(parent.handle, parent.name, language),
    tone: categoryTone(index),
    mark: categoryMark(parent.handle),
    image: parent.icon,
    children: parent.children.map((child) => ({
      handle: child.handle,
      name: categoryLabel(child.handle, child.name, language),
    })),
  }))

export const categoryLabel = (
  handle: string,
  hebrewName: string,
  language: StorefrontLanguage
) => {
  if (language === "he") return hebrewName
  return labels[handle]?.[language] ?? hebrewName
}
