export type Experience = {
  period: string;
  organisation: string;
  role: string;
  place: string;
  logo: { src: string; width: number; height: number };
  // One sentence: what changed, then how.
  summary: string;
  // The facts worth catching at a glance, three or four at most.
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
    tags: ["Curriculum design", "Hands-on projects"],
  },
  {
    period: "2024/08 - 2025/07",
    organisation: "Dormitory Network Management Team",
    role: "Leader",
    place: "National Yunlin University of Science and Technology",
    logo: { src: "/assets/logos/yunnet.svg", width: 40, height: 20 },
    summary:
      "Gave 2,000+ dorm residents a faster, more stable network by upgrading its switches and rebalancing bandwidth.",
    tags: ["2,000+ residents", "Cisco", "EdgeCore", "Traffic analysis"],
  },
  {
    period: "2023/08 - 2024/07",
    organisation: "Google Developer Group on Campus (GDGoC)",
    role: "Lead",
    place: "National Yunlin University of Science and Technology",
    logo: { src: "/assets/logos/gdg.svg", width: 40, height: 19 },
    summary:
      "Built a place for students to share technical knowledge by leading the core team, running workshops and bringing in industry speakers.",
    tags: ["Workshops", "Seminars", "Industry speakers"],
  },
];
