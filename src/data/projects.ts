import type { ImageMetadata } from "astro";
import adminAuthorization from "../assets/projects/medical-learning-system/admin-authorization.webp";
import adminCourses from "../assets/projects/medical-learning-system/admin-courses.webp";
import adminManagers from "../assets/projects/medical-learning-system/admin-managers.webp";
import adminStudents from "../assets/projects/medical-learning-system/admin-students.webp";
import attendance from "../assets/projects/medical-learning-system/attendance.webp";
import authorization from "../assets/projects/medical-learning-system/authorization.webp";
import certificates from "../assets/projects/medical-learning-system/certificates.webp";
import courseCatalogue from "../assets/projects/medical-learning-system/course-catalogue.webp";
import courseSettings from "../assets/projects/medical-learning-system/course-settings.webp";
import epa from "../assets/projects/medical-learning-system/epa.webp";
import epaEditor from "../assets/projects/medical-learning-system/epa-editor.webp";
import epas from "../assets/projects/medical-learning-system/epas.webp";
import evaluationGrading from "../assets/projects/medical-learning-system/evaluation-grading.webp";
import evaluations from "../assets/projects/medical-learning-system/evaluations.webp";
import grades from "../assets/projects/medical-learning-system/grades.webp";
import home from "../assets/projects/medical-learning-system/home.webp";
import lessons from "../assets/projects/medical-learning-system/lessons.webp";
import myCourses from "../assets/projects/medical-learning-system/my-courses.webp";
import organisationSettings from "../assets/projects/medical-learning-system/organisation-settings.webp";
import quizEditor from "../assets/projects/medical-learning-system/quiz-editor.webp";
import quizPreview from "../assets/projects/medical-learning-system/quiz-preview.webp";
import quizStatistics from "../assets/projects/medical-learning-system/quiz-statistics.webp";
import quizSubmissions from "../assets/projects/medical-learning-system/quiz-submissions.webp";
import quizzes from "../assets/projects/medical-learning-system/quizzes.webp";
import signIn from "../assets/projects/medical-learning-system/sign-in.webp";
import studentAttendance from "../assets/projects/medical-learning-system/student-attendance.webp";
import studentCourse from "../assets/projects/medical-learning-system/student-course.webp";
import studentEvaluation from "../assets/projects/medical-learning-system/student-evaluation.webp";
import studentGrades from "../assets/projects/medical-learning-system/student-grades.webp";
import studentQuiz from "../assets/projects/medical-learning-system/student-quiz.webp";
import students from "../assets/projects/medical-learning-system/students.webp";
import surveyEditor from "../assets/projects/medical-learning-system/survey-editor.webp";
import surveyPreview from "../assets/projects/medical-learning-system/survey-preview.webp";
import surveyResults from "../assets/projects/medical-learning-system/survey-results.webp";
import tags from "../assets/projects/medical-learning-system/tags.webp";
import teacherHome from "../assets/projects/medical-learning-system/teacher-home.webp";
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
  /**
   * Desktop screens, all 2304 x 1440, laid out as a wall of six to a row and opened
   * one at a time. Keep the last row full, and alternate tables with cards.
   */
  screens: { image: ImageMetadata; title: Localized }[];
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
  // A local copy with sample data. The client's name and logo and the hospitals'
  // names were replaced before the pictures were taken.
  screens: [
    { image: grades, title: { en: "Grades across quizzes, evaluations and EPAs", zh: "成績：測驗、評量與 EPA" } },
    { image: courseCatalogue, title: { en: "Course catalogue", zh: "所有課程" } },
    { image: quizPreview, title: { en: "Quiz preview", zh: "測驗預覽" } },
    { image: adminStudents, title: { en: "Administrator: students", zh: "管理員：學生管理" } },
    { image: attendance, title: { en: "Attendance", zh: "點名" } },
    { image: epa, title: { en: "EPA details", zh: "EPA 詳情" } },
    { image: studentGrades, title: { en: "Student: grade overview", zh: "學生：成績總覽" } },
    { image: quizzes, title: { en: "Quizzes", zh: "測驗" } },
    { image: surveyResults, title: { en: "Survey results", zh: "問卷統計" } },
    { image: evaluationGrading, title: { en: "Grading an evaluation", zh: "評量評分" } },
    { image: home, title: { en: "Home page", zh: "首頁" } },
    { image: students, title: { en: "Students of a course", zh: "課程學生" } },
    { image: quizStatistics, title: { en: "Quiz statistics", zh: "測驗統計" } },
    { image: studentEvaluation, title: { en: "Student: evaluation result", zh: "學生：評量結果" } },
    { image: courseSettings, title: { en: "Course settings", zh: "課程基本資料" } },
    { image: adminCourses, title: { en: "Administrator: courses", zh: "管理員：課程管理" } },
    { image: evaluations, title: { en: "Evaluations", zh: "評量" } },
    { image: myCourses, title: { en: "Student: my courses", zh: "學生：我的課程" } },
    { image: quizEditor, title: { en: "Editing a quiz", zh: "編輯測驗" } },
    { image: studentAttendance, title: { en: "Student: attendance record", zh: "學生：出席率統計" } },
    { image: certificates, title: { en: "Certificates", zh: "證書管理" } },
    { image: surveyPreview, title: { en: "Survey preview", zh: "問卷預覽" } },
    { image: authorization, title: { en: "Invitations and bulk import", zh: "授權管理：邀請與批次匯入" } },
    { image: quizSubmissions, title: { en: "Quiz submissions", zh: "測驗提交列表" } },
    { image: epaEditor, title: { en: "Editing an EPA", zh: "編輯 EPA" } },
    { image: studentCourse, title: { en: "Student: course page", zh: "學生：課程頁面" } },
    { image: tags, title: { en: "Course tags", zh: "標籤管理" } },
    { image: teacherHome, title: { en: "Teacher dashboard", zh: "教師面板" } },
    { image: surveyEditor, title: { en: "Editing a survey", zh: "編輯問卷" } },
    { image: studentQuiz, title: { en: "Student: before a quiz", zh: "學生：測驗說明" } },
    { image: lessons, title: { en: "Lessons", zh: "課堂" } },
    { image: organisationSettings, title: { en: "Organisation settings", zh: "機構設定" } },
    { image: epas, title: { en: "EPA list", zh: "EPA 管理" } },
    { image: signIn, title: { en: "Sign in", zh: "登入" } },
    { image: adminManagers, title: { en: "Administrator: organisation managers", zh: "管理員：機構管理員" } },
    { image: adminAuthorization, title: { en: "Administrator: invitations", zh: "管理員：授權管理" } },
  ],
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
