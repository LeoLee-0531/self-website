import type { ImageMetadata } from "astro";

type Project = {
  title: string;
  summary: string;
  /** Write-up, live demo or repository. Without it the title is not a link. */
  href?: string;
};

export type FeaturedProject = Project & {
  category: string;
  /** Screenshot imported from src/assets, shown full width under the text. */
  image?: ImageMetadata;
  imageAlt?: string;
};

export type Experiment = Project & {
  /** Says openly how far it got. */
  stage: string;
};

export const featured: FeaturedProject = {
  title: "Medical Learning System",
  category: "Full-stack development",
  summary: "A full-stack platform for managing medical education and competency-based training.",
};

// Unfinished work. The repositories stay unlinked until they are tidied up.
export const experiments: Experiment[] = [
  {
    title: "AI Voice Sales Agent",
    stage: "Hackathon prototype",
    summary:
      "A voice agent that asks what customers need before it recommends anything. Won 1st place at an AWS Generative AI Hackathon.",
  },
  {
    title: "Smart Information Sorting",
    stage: "Prototype",
    summary: "A LINE bot that explores how AI can turn saved messages into notes.",
  },
  {
    title: "Brain Age Prediction",
    stage: "Experiment",
    summary: "Estimating brain age from MRI scans with a lightweight deep learning model.",
  },
];

export const allProjectsHref = "https://github.com/LeoLee-0531?tab=repositories";
