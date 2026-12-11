export const introduction =
  "I’m a master’s student in electrical engineering who loves building for the web. I like taking something complicated and making it simple to use.";

export type Education = {
  degree: string;
  school: string;
  period: string;
};

// Newest first.
export const education: Education[] = [
  {
    degree: "M.S. in Electrical Engineering",
    school: "National Chung Cheng University",
    period: "2026 – Present",
  },
  {
    degree: "B.S. in Electrical Engineering",
    school: "National Yunlin University of Science and Technology",
    period: "Graduated 2026",
  },
];
