import type { Localized } from "../i18n";

export type Experience = {
  period: string;
  organisation: Localized;
  role: Localized;
  place: Localized;
  logo: { src: string; width: number; height: number };
  // One sentence: what changed, then how.
  summary: Localized;
  // Skills the owner can talk about with ease, not results or brands. Three at most.
  tags: Localized<string[]>;
};

// Newest first.
export const experience: Experience[] = [
  {
    period: "2025/09 - 2026/06",
    organisation: { en: "Information Research Club", zh: "資訊研究社" },
    role: { en: "Instructor", zh: "講師" },
    place: { en: "Douliu Senior High School, Yunlin", zh: "國立斗六高中（雲林）" },
    logo: { src: "/assets/logos/douliu-senior-high.png", width: 40, height: 39 },
    summary: {
      en: "Helped high school students explore technology on their own by turning complex concepts into approachable lessons and hands-on projects.",
      zh: "把複雜的概念變成好懂的課程和動手做的專題，帶高中生自己探索科技。",
    },
    tags: { en: ["Teaching", "Curriculum design"], zh: ["教學", "課程設計"] },
  },
  {
    period: "2024/08 - 2025/07",
    organisation: { en: "Dormitory Network Management Team", zh: "宿舍網路管理團隊" },
    role: { en: "Leader", zh: "組長" },
    place: { en: "National Yunlin University of Science and Technology", zh: "國立雲林科技大學" },
    logo: { src: "/assets/logos/yunnet.svg", width: 40, height: 20 },
    summary: {
      en: "Led the team that kept dorm residents online, and made their network faster and more stable by upgrading its switches.",
      zh: "帶領團隊維護宿舍網路，並更換交換器，讓網路更快也更穩定。",
    },
    tags: {
      en: ["Network operations", "Switch configuration", "User support"],
      zh: ["網路維運", "交換器設定", "使用者支援"],
    },
  },
  {
    period: "2023/09 - 2024/08",
    organisation: {
      en: "Google Developer Group on Campus (GDGoC)",
      zh: "Google Developer Group on Campus (GDGoC)",
    },
    role: { en: "Lead", zh: "社群召集人" },
    place: { en: "National Yunlin University of Science and Technology", zh: "國立雲林科技大學" },
    logo: { src: "/assets/logos/gdg.svg", width: 40, height: 19 },
    summary: {
      en: "Built a place for students to share technical knowledge by leading the core team, running workshops and bringing in industry speakers.",
      zh: "帶領核心團隊、舉辦工作坊並邀請業界講者，讓學生有一個交流技術的地方。",
    },
    tags: {
      en: ["Community building", "Team leadership", "Event planning"],
      zh: ["社群經營", "團隊領導", "活動企劃"],
    },
  },
];
