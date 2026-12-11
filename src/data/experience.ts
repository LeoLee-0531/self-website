export type Experience = {
  period: string;
  organisation: string;
  role: string;
  place: string;
  logo: { src: string; width: number; height: number };
  highlights: string[];
};

// Newest first.
export const experience: Experience[] = [
  {
    period: "2025/09 - 2026/06",
    organisation: "Information Research Club",
    role: "Instructor",
    place: "Douliu Senior High School, Yunlin",
    logo: { src: "/assets/logos/douliu-senior-high.png", width: 40, height: 39 },
    highlights: [
      "Designed and executed comprehensive IT club curriculum tailored for high school students.",
      "Translated complex technical concepts into accessible materials and guided hands-on projects.",
      "Fostered an interactive learning environment to encourage autonomous exploration in technology.",
    ],
  },
  {
    period: "2024/08 - 2025/07",
    organisation: "Dormitory Network Management Team",
    role: "Leader",
    place: "National Yunlin University of Science and Technology",
    logo: { src: "/assets/logos/yunnet.svg", width: 40, height: 20 },
    highlights: [
      "Led network operations for 2,000+ residents, ensuring high availability.",
      "Spearheaded dorm-wide equipment upgrades (Cisco, EdgeCore switches), boosting speed and stability.",
      "Optimized bandwidth allocation via traffic analysis.",
    ],
  },
  {
    period: "2023/08 - 2024/07",
    organisation: "Google Developer Group on Campus (GDGoC)",
    role: "Lead",
    place: "National Yunlin University of Science and Technology",
    logo: { src: "/assets/logos/gdg.svg", width: 40, height: 19 },
    highlights: [
      "Led the core team to manage the campus tech community and establish a technical exchange platform.",
      "Organized and executed various hands-on workshops and seminars to foster a culture of technical learning.",
      "Connected external resources and negotiated with industry speakers to expand community impact.",
    ],
  },
];
