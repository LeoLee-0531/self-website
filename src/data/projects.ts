import type { ImageMetadata } from "astro";

export type Project = {
  title: string;
  category: string;
  summary: string;
  /** Write-up, live demo or repository. Without it the card is not clickable. */
  href?: string;
  /** Screenshot imported from src/assets. Without it the card shows an empty frame. */
  image?: ImageMetadata;
  imageAlt?: string;
};

const placeholder: Project = {
  title: "Project title",
  category: "Category",
  summary: "Placeholder: one sentence on what it does and who it is for.",
};

// The first two are shown large, the next two small.
export const projects: Project[] = [
  {
    title: "Medical Learning System",
    category: "Full-stack development",
    summary:
      "A full-stack, enterprise-grade management platform for medical education and competency-based training.",
  },
  // TODO: replace before publishing.
  placeholder,
  placeholder,
  placeholder,
];

export const allProjectsHref = "https://github.com/LeoLee-0531?tab=repositories";
