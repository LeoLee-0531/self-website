import type { Localized } from "../i18n";

// The same in both languages, by the owner's choice.
export const name = "You-Cheng, Li";

export const introduction: Localized = {
  en: "I’m a master’s student in electrical engineering who loves building for the web. I like taking something complicated and making it simple to use.",
  zh: "我是電機所碩士生，熱愛網頁開發，喜歡把複雜的東西變得簡單好用。",
};

export type Education = {
  degree: Localized;
  school: Localized;
  period: Localized;
};

// Newest first.
export const education: Education[] = [
  {
    degree: { en: "M.S. in Electrical Engineering", zh: "電機工程碩士班" },
    school: { en: "National Chung Cheng University", zh: "國立中正大學" },
    period: { en: "2026 – Present", zh: "2026 年至今" },
  },
  {
    degree: { en: "B.S. in Electrical Engineering", zh: "電機工程學士" },
    school: { en: "National Yunlin University of Science and Technology", zh: "國立雲林科技大學" },
    period: { en: "Graduated 2026", zh: "2026 年畢業" },
  },
];
