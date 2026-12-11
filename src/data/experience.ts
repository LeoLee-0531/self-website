export type Experience = {
  period: string;
  organisation: string;
  role: string;
  place: string;
  logo: { src: string; width: number; height: number };
  // One sentence: what changed, then how.
  summary: string;
  // Skills the owner can talk about with ease, not results or brands. Three at most.
  tags: string[];
};

// Newest first.
export const experience: Experience[] = [
  {
    period: "2025/09 - 2026/06",
    organisation: "Information Research Club",
    role: "Instructor",
    place: "Douliu Senior High School, Yunlin",
    logo: { src: "/assets/logos/douliu-senior-high.png", width: 40, height: 39 },
    summary:
      "Helped high school students explore technology on their own by turning complex concepts into approachable lessons and hands-on projects.",
    tags: ["Teaching", "Curriculum design"],
  },
  {
    period: "2024/08 - 2025/07",
    organisation: "Dormitory Network Management Team",
    role: "Leader",
    place: "National Yunlin University of Science and Technology",
    logo: { src: "/assets/logos/yunnet.svg", width: 40, height: 20 },
    summary:
      "Led the team that kept 2,000+ dorm residents online, and made their network faster and more stable by upgrading its switches.",
    tags: ["Network operations", "Switch configuration", "User support"],
  },
  {
    period: "2023/09 - 2024/08",
    organisation: "Google Developer Group on Campus (GDGoC)",
    role: "Lead",
    place: "National Yunlin University of Science and Technology",
    logo: { src: "/assets/logos/gdg.svg", width: 40, height: 19 },
    summary:
      "Built a place for students to share technical knowledge by leading the core team, running workshops and bringing in industry speakers.",
    tags: ["Community building", "Team leadership", "Event planning"],
  },
];
