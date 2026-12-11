import type { ImageMetadata } from "astro";

export type Project = {
  title: string;
  category: string;
  summary: string;
  /** Write-up, live demo or repository. Without it the card is not clickable. */
  href?: string;
  /** Screenshot imported from src/assets. Without it the card is text only. */
  image?: ImageMetadata;
  imageAlt?: string;
};

// The first two are shown large, the next two small.
export const projects: Project[] = [
  {
    title: "Medical Learning System",
    category: "Full-stack development",
    summary:
      "A full-stack, enterprise-grade management platform for medical education and competency-based training.",
  },
  {
    title: "AI Voice Sales Agent",
    category: "Voice AI",
    summary:
      "A voice agent that listens to what customers need before it recommends anything. Won 1st place at an AWS Generative AI Hackathon.",
    href: "https://github.com/LeoLee-0531/ai-voice-sales-agent",
  },
  {
    title: "Smart Information Sorting",
    category: "LINE bot",
    summary: "Send anything to a LINE bot, and AI turns it into notes you can search and manage.",
    href: "https://github.com/LeoLee-0531/infosort_frontend",
  },
  {
    title: "Brain Age Prediction",
    category: "Deep learning",
    summary: "A lightweight deep learning model that estimates brain age from MRI scans.",
  },
];

export const allProjectsHref = "https://github.com/LeoLee-0531?tab=repositories";
