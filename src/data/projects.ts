import type { ImageMetadata } from "astro";
import medicalLearningSystem from "../assets/projects/medical-learning-system.webp";
import type { Localized } from "../i18n";

type Project = {
  title: Localized;
  summary: Localized;
  /** Tools found in the project's own code. */
  stack: string[];
  /** Write-up, live demo or repository. Without it the title is not a link. */
  href?: string;
};

export type FeaturedProject = Project & {
  category: Localized;
  /** Wall of screenshots. The edge next to the text fades out and the rest may be cropped. */
  image: ImageMetadata;
  imageAlt: Localized;
};

export type Experiment = Project & {
  /** Says openly how far it got. */
  stage: Localized;
};

export const featured: FeaturedProject = {
  title: { en: "Medical Learning System", zh: "醫學教育學習系統" },
  category: { en: "Full-stack development", zh: "全端開發" },
  summary: {
    en: "A full-stack platform for managing medical education and competency-based training.",
    zh: "管理醫學教育與勝任能力導向訓練的全端平台。",
  },
  stack: ["Next.js", "TypeScript", "Express", "Prisma", "MySQL", "Redis", "Docker"],
  // Sample data only, and the client's name and logo are left out.
  image: medicalLearningSystem,
  imageAlt: {
    en: "Screens of the platform: grades, attendance, quizzes, evaluations and courses.",
    zh: "平台畫面：成績、出缺勤、測驗、評量與課程。",
  },
};

// Unfinished work. The repositories stay unlinked until they are tidied up.
export const experiments: Experiment[] = [
  {
    title: { en: "AI Voice Sales Agent", zh: "AI 語音銷售助理" },
    stage: { en: "Hackathon prototype", zh: "黑客松原型" },
    summary: {
      en: "A voice agent that asks what customers need before it recommends anything. Won 1st place at an AWS Generative AI Hackathon.",
      zh: "先問清楚需求才推薦的語音助理。在 AWS 生成式 AI 黑客松獲得第一名。",
    },
    stack: ["Next.js", "Express", "Socket.IO", "AWS Transcribe", "GPT-SoVITS"],
  },
  {
    title: { en: "Smart Information Sorting", zh: "智慧資訊整理" },
    stage: { en: "Prototype", zh: "原型" },
    summary: {
      en: "A LINE bot that explores how AI can turn saved messages into notes.",
      zh: "一個 LINE 機器人，嘗試用 AI 把存下來的訊息整理成筆記。",
    },
    stack: ["Next.js", "TypeScript", "Express", "Prisma", "MongoDB", "LINE LIFF"],
  },
  {
    title: { en: "Brain Age Prediction", zh: "腦齡預測" },
    stage: { en: "Experiment", zh: "實驗" },
    summary: {
      en: "Estimating brain age from MRI scans with a lightweight deep learning model.",
      zh: "用輕量的深度學習模型，從 MRI 影像推估大腦年齡。",
    },
    stack: ["Python", "SimpleITK", "ANTs"],
  },
];

export const allProjectsHref = "https://github.com/LeoLee-0531?tab=repositories";
