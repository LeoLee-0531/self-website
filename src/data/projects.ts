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
import onboardingEditor from "../assets/projects/onboarding-system/questionnaire-editor.webp";
import onboardingReminders from "../assets/projects/onboarding-system/reminders.webp";
import onboardingExports from "../assets/projects/onboarding-system/data-exports.webp";
import onboardingTemplate from "../assets/projects/onboarding-system/email-template.webp";
import onboardingStudent from "../assets/projects/onboarding-system/student.webp";
import onboardingStudents from "../assets/projects/onboarding-system/students.webp";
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
  /** Says openly where it stands. */
  stage: Localized;
  /** Shown in the project's dialog. Everything here comes from the repository. */
  details: {
    intro: Localized;
    features: Localized[];
    build: Localized[];
  };
};

/** A second lead project, with a few pictures laid out beside its text. */
export type Showcase = Experiment & {
  category: Localized;
  /**
   * Six desktop screens, 2880 x 1800. The first is the large one, the next two
   * stand beside it and the last three beneath. Under each: the feature in a few words (label) and
   * what it is good for (point).
   */
  screens: { image: ImageMetadata; title: Localized; label: Localized; point: Localized }[];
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

export const showcase: Showcase = {
  // The university's office is not named. The repository is private.
  title: { en: "Student Onboarding System", zh: "境外新生報到系統" },
  category: { en: "Full-stack development", zh: "全端開發" },
  stage: { en: "In development", zh: "開發中" },
  summary: {
    en: "Pre-arrival check-in for a university's new international students: rosters, dynamic forms, file uploads and bulk email.",
    zh: "大學境外新生的入學前報到系統：學生名冊、動態表單、附件上傳與批次寄信。",
  },
  stack: ["Next.js", "TypeScript", "Express", "Prisma", "PostgreSQL", "MinIO", "Docker"],
  details: {
    intro: {
      en: "A web system a university's international office uses to prepare new international students before they arrive. Staff send questionnaires to each intake and collect the answers and documents in one place.",
      zh: "大學國際事務單位在境外新生抵台前使用的報到系統。承辦人員把問卷發給各梯次學生，回覆和文件都集中在同一處。",
    },
    features: [
      {
        en: "Intakes and rosters: students are imported by intake and sign in with their email and date of birth.",
        zh: "入學批次與名冊：依批次匯入學生，學生用 email 和生日登入。",
      },
      {
        en: "Questionnaires that staff build themselves, in Chinese and English, with text, choice, date, time and file questions.",
        zh: "承辦人員自己設計的中英雙語問卷，題型有文字、單選、複選、日期、時間與檔案上傳。",
      },
      {
        en: "Tags, email templates, and invitations and reminders sent by email in bulk.",
        zh: "標籤、信件範本，以及批次寄出的邀請信和提醒信。",
      },
      {
        en: "Excel import and export of the data other offices need.",
        zh: "其他處室需要的資料，可用 Excel 匯入匯出。",
      },
    ],
    build: [
      {
        en: "A pnpm monorepo: a Next.js web app and an Express API share Zod schemas for every request and response.",
        zh: "pnpm monorepo：Next.js 前端與 Express API 共用 Zod schema，定義每個請求與回應。",
      },
      {
        en: "PostgreSQL through Prisma. Files go from the browser straight to MinIO with presigned URLs, so the API never handles their bytes.",
        zh: "資料庫是 PostgreSQL（Prisma）。檔案用 presigned URL 從瀏覽器直傳 MinIO，API 不經手檔案內容。",
      },
      {
        en: "Runs in Docker Compose, and is tested with Vitest, Testcontainers and Playwright.",
        zh: "以 Docker Compose 執行，用 Vitest、Testcontainers 和 Playwright 測試。",
      },
    ],
  },
  // A local copy with made-up students. The university's name, crest and staff
  // were replaced before the pictures were taken.
  screens: [
    {
      image: onboardingStudents,
      title: { en: "Roster with status, needs and unanswered questionnaires", zh: "學生名冊：報到狀態、需求標籤與未填問卷" },
      label: { en: "Roster", zh: "學生名冊" },
      point: { en: "Who has checked in and who still owes an answer, on one page.", zh: "誰報到了、誰還沒填，一頁看完。" },
    },
    {
      image: onboardingExports,
      title: { en: "Data for other offices: student numbers, dormitory, fees and buddies", zh: "給其他處室的資料：學號、宿舍、繳費與學伴" },
      label: { en: "Data for other offices", zh: "跨處室資料" },
      point: { en: "Student numbers, dormitory, fees and buddies: download a list, upload the result.", zh: "學號、宿舍、繳費、學伴：下載名單，回填結果。" },
    },
    {
      image: onboardingEditor,
      title: { en: "Editing a questionnaire in Chinese and English", zh: "編輯中英雙語問卷" },
      label: { en: "Custom questionnaires", zh: "自訂問卷" },
      point: { en: "Staff write their own, in Chinese and English.", zh: "承辦人員自己出題，中英雙語。" },
    },
    {
      image: onboardingReminders,
      title: { en: "Sending reminders to chosen students", zh: "寄提醒信給選取的學生" },
      label: { en: "Bulk email", zh: "批次寄信" },
      point: { en: "Tick students, send every reminder at once.", zh: "勾選學生，一次寄出提醒信。" },
    },
    {
      image: onboardingTemplate,
      title: { en: "An email template with its variables", zh: "信件範本與可用的變數" },
      label: { en: "Email templates", zh: "信件範本" },
      point: { en: "Written once; the name and deadline fill themselves in.", zh: "寫一次，姓名和期限自動帶入。" },
    },
    {
      image: onboardingStudent,
      title: { en: "One student's record", zh: "單一學生的資料" },
      label: { en: "Student record", zh: "學生資料" },
      point: { en: "Everything about one student on one page.", zh: "一位學生的資料，集中在一頁。" },
    },
  ],
};

// Smaller projects. Only public repositories are linked.
export const experiments: Experiment[] = [
  {
    title: { en: "YunTech Course Bot", zh: "雲科大選課機器人" },
    stage: { en: "Open source", zh: "開源" },
    summary: {
      en: "Watches chosen courses during add/drop and enrols as soon as a seat opens, reading the captcha with OCR and reporting to Discord.",
      zh: "加退選期間監看指定課程，一有名額就自動加選；用 OCR 辨識驗證碼，結果傳到 Discord。",
    },
    stack: ["Python", "Requests", "Beautiful Soup", "EasyOCR", "Docker"],
    details: {
      intro: {
        en: "A bot for YunTech's add/drop period. It checks the courses each user wants and enrols them as soon as a seat opens, so nobody has to sit refreshing the page.",
        zh: "雲科大加退選期間用的機器人。它定時查詢每位使用者想選的課，一有名額就替他們加選，不必一直守著網頁重新整理。",
      },
      features: [
        {
          en: "Checks the seats on a set interval, every 30 seconds by default.",
          zh: "依設定的間隔查詢名額，預設每 30 秒一次。",
        },
        {
          en: "Signs in and enrols by itself, then stops watching that course.",
          zh: "自動登入並加選，成功後就不再監看那門課。",
        },
        {
          en: "Several accounts, each with its own course list. Changes apply without a restart.",
          zh: "支援多個帳號，各自有自己的課程清單；修改設定不必重新啟動。",
        },
        {
          en: "Reports each result to Discord through a webhook.",
          zh: "每次的結果都透過 Webhook 傳到 Discord。",
        },
      ],
      build: [
        {
          en: "Requests and Beautiful Soup work the school system's ASP.NET forms, carrying their state fields from page to page.",
          zh: "用 Requests 和 Beautiful Soup 操作學校系統的 ASP.NET 表單，在頁面之間帶著表單的狀態欄位。",
        },
        {
          en: "EasyOCR reads the captcha. When it reads nothing, the bot fetches a new image.",
          zh: "EasyOCR 辨識驗證碼，讀不出來就重新取得一張。",
        },
        {
          en: "Runs in Docker, with the CPU build of PyTorch to keep the image small.",
          zh: "以 Docker 執行，PyTorch 用 CPU 版本，讓映像檔小一點。",
        },
      ],
    },
    href: "https://github.com/LeoLee-0531/yuntech-course-bot",
  },
  {
    title: { en: "Ebook Downloader", zh: "電子書下載工具" },
    stage: { en: "Open source", zh: "開源" },
    summary: {
      en: "A browser extension that saves books you have bought in the Books.com.tw reader as PDFs, whole or by chapter.",
      zh: "瀏覽器擴充套件，把博客來閱讀器裡已購買的書存成 PDF，可整本或依章節下載。",
    },
    stack: ["JavaScript", "Chrome Extension", "Tampermonkey", "pdf-lib"],
    details: {
      intro: {
        en: "A Chrome extension and a Tampermonkey script for the Books.com.tw ebook reader. They save a book you have bought, whole or by chapter, as a PDF for your own backup.",
        zh: "給博客來電子書閱讀器用的 Chrome 擴充套件和 Tampermonkey 腳本，把已購買的書整本或依章節存成 PDF，作為個人備份。",
      },
      features: [
        {
          en: "Whole books or chosen chapters, taken from the reader's own table of contents.",
          zh: "整本或勾選章節下載，章節取自閱讀器本身的目錄。",
        },
        {
          en: "Fixed-layout books are saved page by page; in the extension, reflowable books keep their text selectable.",
          zh: "固定版面的書逐頁儲存；擴充套件版的文字 EPUB 會保留可選取的文字。",
        },
        {
          en: "Every page number is checked. On a problem it stops and says why, rather than saving a PDF with pages missing.",
          zh: "每一頁都核對頁碼；出問題就停下來說明原因，不會存出缺頁的 PDF。",
        },
        {
          en: "A live diagnostic log that can be exported, with image addresses and tokens hidden.",
          zh: "可匯出的即時診斷紀錄，會隱藏圖片網址和權杖。",
        },
      ],
      build: [
        {
          en: "Moves through the book with the reader's own EPUB engine instead of simulated clicks, and checks where it landed.",
          zh: "用閱讀器本身的 EPUB 引擎翻到目標章節，不靠模擬點擊，並核對是否真的到了。",
        },
        {
          en: "Builds PDFs with pdf-lib. Large files reach an offscreen document in 1 MiB pieces, under Chrome's message size limit.",
          zh: "用 pdf-lib 產生 PDF；大型檔案切成 1 MiB 傳到 offscreen document，避開 Chrome 的訊息大小上限。",
        },
        {
          en: "Reflowable chapters are laid out on a print page and saved with Chrome's own PDF engine. Covered by automated tests with Node's test runner.",
          zh: "文字書的章節在列印頁排版，交給 Chrome 原生的 PDF 引擎輸出；並用 Node 內建的測試工具寫了自動化測試。",
        },
      ],
    },
    href: "https://github.com/LeoLee-0531/ebooks_downloader",
  },
];

export const allProjectsHref = "https://github.com/LeoLee-0531?tab=repositories";
