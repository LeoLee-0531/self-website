import type { ImageMetadata } from "astro";
import medicalLearningSystem from "../assets/projects/medical-learning-system.webp";

type Project = {
  title: string;
  summary: string;
  /** Tools found in the project's own code. */
  stack: string[];
  /** Write-up, live demo or repository. Without it the title is not a link. */
  href?: string;
};

export type FeaturedProject = Project & {
  category: string;
  /** Wall of screenshots. The edge next to the text fades out and the rest may be cropped. */
  image: ImageMetadata;
  imageAlt: string;
};

export type Experiment = Project & {
  /** Says openly how far it got. */
  stage: string;
};

export const featured: FeaturedProject = {
  title: "Medical Learning System",
  category: "Full-stack development",
  summary: "A full-stack platform for managing medical education and competency-based training.",
  stack: ["Next.js", "TypeScript", "Express", "Prisma", "MySQL", "Redis", "Docker"],
  // Sample data only, and the client's name and logo are left out.
  image: medicalLearningSystem,
  imageAlt: "Screens of the platform: grades, attendance, quizzes, evaluations and courses.",
};

// Unfinished work. The repositories stay unlinked until they are tidied up.
export const experiments: Experiment[] = [
  {
    title: "AI Voice Sales Agent",
    stage: "Hackathon prototype",
    summary: "A voice agent that asks what customers need before it recommends anything. Won 1st place at an AWS Generative AI Hackathon.",
    stack: ["Next.js", "Express", "Socket.IO", "AWS Transcribe", "GPT-SoVITS"],
  },
  {
    title: "Smart Information Sorting",
    stage: "Prototype",
    summary: "A LINE bot that explores how AI can turn saved messages into notes.",
    stack: ["Next.js", "TypeScript", "Express", "Prisma", "MongoDB", "LINE LIFF"],
  },
  {
    title: "Brain Age Prediction",
    stage: "Experiment",
    summary: "Estimating brain age from MRI scans with a lightweight deep learning model.",
    stack: ["Python", "SimpleITK", "ANTs"],
  },
];

export const allProjectsHref = "https://github.com/LeoLee-0531?tab=repositories";
