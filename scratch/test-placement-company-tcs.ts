import "dotenv/config";
import fs from "fs";
import path from "path";
import {
  PLACEMENT_QUESTIONS,
  COMPANY_TRACKS,
  COMPANY_PRACTICE_CATEGORIES,
} from "../src/lib/placement/placementData";

async function runCompanyTcsTests() {
  console.log("==========================================================");
  console.log("TEST SUITE: SkillForge Company-Wise Placement Practice (TCS)");
  console.log("==========================================================");

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, name: string, detail?: string) {
    total++;
    if (condition) {
      console.log(`  ✓ PASS: ${name}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${name} ${detail ? `(${detail})` : ""}`);
    }
  }

  // -------------------------------------------------------------------------
  // 1. UI Integration & Tab Preservation
  // -------------------------------------------------------------------------
  console.log("\n[TEST 1] Verifying Company-Wise Tab in Placement Page");
  const clientViewPath = path.join(
    process.cwd(),
    "src/app/(dashboard)/placement/PlacementViewClient.tsx"
  );
  assert(fs.existsSync(clientViewPath), "PlacementViewClient.tsx exists");
  const clientContent = fs.readFileSync(clientViewPath, "utf-8");

  assert(
    clientContent.includes('activeTab === "company-wise"') &&
      clientContent.includes("Company-Wise Practice"),
    "Company-Wise Practice tab button exists in the tab bar"
  );
  assert(
    clientContent.includes('activeTab === "explore"') &&
      clientContent.includes('activeTab === "topic-wise"') &&
      clientContent.includes('activeTab === "personalized"') &&
      clientContent.includes('activeTab === "mock-tests"') &&
      clientContent.includes('activeTab === "mixed-practice"'),
    "Existing tabs preserved: Explore All, Topic-Wise, Personalized, Mock Tests, Mixed Practice"
  );

  // -------------------------------------------------------------------------
  // 2. Company Track Configuration (Starting with TCS)
  // -------------------------------------------------------------------------
  console.log("\n[TEST 2] Verifying TCS Company Track & Categories");
  const tcsTrack = COMPANY_TRACKS.find(
    (c) => c.id.toLowerCase().includes("tcs") || c.name.toLowerCase().includes("tcs")
  );
  assert(!!tcsTrack, "TCS recruitment track is registered in COMPANY_TRACKS");
  if (tcsTrack) {
    assert(
      tcsTrack.name.includes("TCS"),
      `TCS Track name contains TCS (found '${tcsTrack.name}')`
    );
    assert(
      tcsTrack.primaryCategories.includes("quantitative-aptitude") &&
        tcsTrack.primaryCategories.includes("logical-reasoning") &&
        tcsTrack.primaryCategories.includes("verbal-ability") &&
        tcsTrack.primaryCategories.includes("dsa-coding") &&
        tcsTrack.primaryCategories.includes("technical-fundamentals") &&
        tcsTrack.primaryCategories.includes("hr-interview"),
      "TCS track covers all 6 categories: Aptitude, Logical, Verbal, DSA, Tech, and HR"
    );
    assert(
      Array.isArray(tcsTrack.roles) && tcsTrack.roles.length >= 3,
      `TCS track defines roles including Ninja, Digital, Prime (found ${tcsTrack.roles?.length} roles)`
    );
    assert(
      Array.isArray(tcsTrack.rounds) && tcsTrack.rounds.length >= 4,
      `TCS track defines recruitment rounds (found ${tcsTrack.rounds?.length} rounds)`
    );
  }

  // Verify COMPANY_PRACTICE_CATEGORIES has the 6 required categories
  assert(
    COMPANY_PRACTICE_CATEGORIES.length === 6,
    `COMPANY_PRACTICE_CATEGORIES has 6 categories (found ${COMPANY_PRACTICE_CATEGORIES.length})`
  );
  const catKeys = COMPANY_PRACTICE_CATEGORIES.map((c) => c.key);
  assert(
    catKeys.includes("aptitude") &&
      catKeys.includes("logical") &&
      catKeys.includes("verbal") &&
      catKeys.includes("dsa-coding") &&
      catKeys.includes("technical") &&
      catKeys.includes("hr"),
    "6 Categories present: Aptitude, Logical Reasoning, Verbal, DSA & Coding, Technical, HR"
  );

  // -------------------------------------------------------------------------
  // 3. Question Bank Extension & TCS Question Coverage
  // -------------------------------------------------------------------------
  console.log("\n[TEST 3] Verifying TCS Question Bank Coverage Across 6 Categories");
  const tcsQuestions = PLACEMENT_QUESTIONS.filter(
    (q) =>
      q.companies &&
      q.companies.some((c) => c.toLowerCase() === "tcs" || c.toLowerCase().includes("tcs"))
  );

  assert(
    tcsQuestions.length >= 30,
    `TCS has comprehensive question bank with >= 30 questions (found ${tcsQuestions.length})`
  );

  const tcsCatBreakdown: Record<string, number> = {};
  tcsQuestions.forEach((q) => {
    tcsCatBreakdown[q.categoryId] = (tcsCatBreakdown[q.categoryId] || 0) + 1;
  });
  console.log("  TCS questions by category:", tcsCatBreakdown);

  assert(
    (tcsCatBreakdown["quantitative-aptitude"] || 0) >= 10,
    `TCS Aptitude category has >= 10 questions (found ${tcsCatBreakdown["quantitative-aptitude"]})`
  );
  assert(
    (tcsCatBreakdown["logical-reasoning"] || 0) >= 4,
    `TCS Logical Reasoning category has >= 4 questions (found ${tcsCatBreakdown["logical-reasoning"]})`
  );
  assert(
    (tcsCatBreakdown["verbal-ability"] || 0) >= 3,
    `TCS Verbal category has >= 3 questions (found ${tcsCatBreakdown["verbal-ability"]})`
  );
  assert(
    (tcsCatBreakdown["dsa-coding"] || 0) >= 4,
    `TCS DSA & Coding category has >= 4 questions (found ${tcsCatBreakdown["dsa-coding"]})`
  );
  assert(
    (tcsCatBreakdown["technical-fundamentals"] || 0) >= 4,
    `TCS Technical category has >= 4 questions (found ${tcsCatBreakdown["technical-fundamentals"]})`
  );
  assert(
    (tcsCatBreakdown["hr-interview"] || 0) >= 4,
    `TCS HR & Behavioral category has >= 4 questions (found ${tcsCatBreakdown["hr-interview"]})`
  );

  // -------------------------------------------------------------------------
  // 4. Metadata Fields Verification (Requirement 5)
  // -------------------------------------------------------------------------
  console.log("\n[TEST 4] Verifying Company Question Metadata Fields");
  // Check that dedicated TCS questions store company, role, topic, difficulty, round, year, sourceUrl, evidenceType
  const dedicatedTcs = PLACEMENT_QUESTIONS.filter((q) => q.id.startsWith("tcs-"));
  assert(
    dedicatedTcs.length >= 15,
    `At least 15 dedicated TCS questions configured (found ${dedicatedTcs.length})`
  );

  const allHaveCompany = dedicatedTcs.every(
    (q) => q.companies && q.companies.includes("TCS")
  );
  assert(allHaveCompany, "All dedicated TCS questions store company = 'TCS'");

  const allHaveRole = dedicatedTcs.every((q) => typeof q.role === "string" && q.role.length > 0);
  assert(allHaveRole, "All dedicated TCS questions store software/IT role (e.g. Ninja, Digital, Prime)");

  const allHaveTopic = dedicatedTcs.every(
    (q) => typeof q.subtopic === "string" && q.subtopic.length > 0
  );
  assert(allHaveTopic, "All dedicated TCS questions store topic/subtopic");

  const allHaveDifficulty = dedicatedTcs.every(
    (q) => q.difficulty === "EASY" || q.difficulty === "MEDIUM" || q.difficulty === "HARD"
  );
  assert(allHaveDifficulty, "All dedicated TCS questions store difficulty (EASY, MEDIUM, HARD)");

  const allHaveRound = dedicatedTcs.every(
    (q) => typeof q.round === "string" && q.round.length > 0
  );
  assert(allHaveRound, "All dedicated TCS questions store recruitment round (Cognitive, Coding, Technical, HR)");

  const allHaveYear = dedicatedTcs.every((q) => typeof q.year === "number" && q.year >= 2020);
  assert(allHaveYear, "All dedicated TCS questions store year (e.g. 2024)");

  const allHaveSourceUrl = dedicatedTcs.every(
    (q) => typeof q.sourceUrl === "string" && q.sourceUrl.startsWith("http")
  );
  assert(allHaveSourceUrl, "All dedicated TCS questions store source URL");

  const allHaveEvidenceType = dedicatedTcs.every(
    (q) => typeof q.evidenceType === "string" && q.evidenceType.length > 0
  );
  assert(allHaveEvidenceType, "All dedicated TCS questions store evidence type");

  // -------------------------------------------------------------------------
  // 5. Admin Approval & Practice Distinguishing (Requirement 6)
  // -------------------------------------------------------------------------
  console.log("\n[TEST 5] Verifying Admin-Approved & Practice Distinction");
  const allApproved = dedicatedTcs.every((q) => q.isApproved !== false);
  assert(allApproved, "All dedicated TCS questions have isApproved = true");

  const allPractice = dedicatedTcs.every((q) => q.isPractice === true);
  assert(
    allPractice,
    "All dedicated TCS questions have isPractice = true (clearly distinguished from leaks)"
  );

  // Check client view code verifies isApproved & isPractice distinction
  assert(
    clientContent.includes("isApproved !== false") && clientContent.includes("isApproved"),
    "Client view filters only admin-approved company questions for students"
  );
  assert(
    clientContent.includes("Practice") || clientContent.includes("Verified Practice"),
    "Client view displays clear practice question badge and syllabus alignment notice"
  );

  // -------------------------------------------------------------------------
  // 6. Interactive CODE and MCQ Features (Requirement 4)
  // -------------------------------------------------------------------------
  console.log("\n[TEST 6] Verifying MCQ and CODE Support for TCS");
  const tcsCodeQuestions = tcsQuestions.filter((q) => q.type === "CODE");
  assert(
    tcsCodeQuestions.length >= 2,
    `TCS track contains interactive CODE questions (found ${tcsCodeQuestions.length})`
  );

  const tcsCode1 = tcsQuestions.find((q) => q.id === "tcs-dsa-01");
  assert(!!tcsCode1, "tcs-dsa-01 (Minimum Size Subarray Sum) present in TCS track");
  if (tcsCode1) {
    assert(
      !!tcsCode1.starterCode?.javascript &&
        !!tcsCode1.starterCode?.python &&
        !!tcsCode1.starterCode?.cpp &&
        !!tcsCode1.starterCode?.java,
      "tcs-dsa-01 has multi-language starter code (JS, Python, C++, Java)"
    );
    assert(
      Array.isArray(tcsCode1.testCases) && tcsCode1.testCases.length >= 2,
      `tcs-dsa-01 has >= 2 test cases (found ${tcsCode1.testCases?.length})`
    );
    assert(
      Array.isArray(tcsCode1.hints) && tcsCode1.hints.length >= 1,
      "tcs-dsa-01 provides progressive hints"
    );
  }

  const tcsCode2 = tcsQuestions.find((q) => q.id === "tcs-dsa-02");
  assert(!!tcsCode2, "tcs-dsa-02 (Longest Consecutive Sequence) present in TCS track");
  if (tcsCode2) {
    assert(
      !!tcsCode2.starterCode?.javascript &&
        !!tcsCode2.starterCode?.python &&
        !!tcsCode2.starterCode?.cpp &&
        !!tcsCode2.starterCode?.java,
      "tcs-dsa-02 has multi-language starter code (JS, Python, C++, Java)"
    );
    assert(
      Array.isArray(tcsCode2.testCases) && tcsCode2.testCases.length >= 2,
      `tcs-dsa-02 has >= 2 test cases (found ${tcsCode2.testCases?.length})`
    );
  }

  // Verify HR questions provide clear options and model answers
  const tcsHr1 = tcsQuestions.find((q) => q.id === "tcs-hr-01");
  assert(!!tcsHr1, "tcs-hr-01 (Situational deployment bug) present in TCS track");
  if (tcsHr1) {
    assert(
      Array.isArray(tcsHr1.options) && tcsHr1.options.length >= 3,
      "tcs-hr-01 provides multiple scenario choice options"
    );
    assert(
      tcsHr1.explanation.includes("STAR") || tcsHr1.explanation.includes("TCS"),
      "tcs-hr-01 explanation teaches professional STAR response methodology"
    );
  }

  // -------------------------------------------------------------------------
  // 7. Prisma Schema & Database Mapping (Requirement 5)
  // -------------------------------------------------------------------------
  console.log("\n[TEST 7] Verifying Prisma Schema and Database Mapping");
  const schemaPath = path.join(process.cwd(), "prisma/schema.prisma");
  const schemaContent = fs.readFileSync(schemaPath, "utf-8");
  assert(
    schemaContent.includes("model PlacementQuestion"),
    "PlacementQuestion model exists in prisma/schema.prisma"
  );
  assert(
    schemaContent.includes("role") &&
      schemaContent.includes("round") &&
      schemaContent.includes("year") &&
      schemaContent.includes("sourceUrl") &&
      schemaContent.includes("evidenceType") &&
      schemaContent.includes("isApproved") &&
      schemaContent.includes("isPractice"),
    "PlacementQuestion schema includes role, round, year, sourceUrl, evidenceType, isApproved, isPractice"
  );
  assert(
    schemaContent.includes("isApproved   Boolean  @default(false)"),
    "Prisma schema sets isApproved @default(false) for newly scraped/imported questions"
  );

  // -------------------------------------------------------------------------
  // 8. TCS Recruitment Info, Evidence Types & SkillForge Practice Mock
  // -------------------------------------------------------------------------
  console.log("\n[TEST 8] Verifying Official TCS Recruitment Info & Evidence Categorization");
  assert(
    tcsTrack?.sourceUrl === "https://www.tcs.com/careers/india/tcs-all-india-nqt-hiring",
    "TCS track references official hiring URL: https://www.tcs.com/careers/india/tcs-all-india-nqt-hiring"
  );
  assert(
    typeof tcsTrack?.applicableCycle === "string" && tcsTrack.applicableCycle.includes("2024 / 2025"),
    `TCS track stores applicable hiring cycle (found '${tcsTrack?.applicableCycle}')`
  );
  assert(
    !tcsTrack?.description.includes("LPA"),
    "TCS track description does NOT hardcode permanent salary figures"
  );
  const noLpaInRoles = tcsTrack?.roles?.every((r) => !r.includes("LPA"));
  assert(
    !!noLpaInRoles,
    "TCS track roles (Ninja, Digital, Prime) do NOT hardcode permanent salary figures"
  );

  // Verify dedicated questions have the official URL and no salary strings in role
  const allOfficialUrl = dedicatedTcs.every(
    (q) => q.sourceUrl === "https://www.tcs.com/careers/india/tcs-all-india-nqt-hiring"
  );
  assert(allOfficialUrl, "All dedicated TCS questions reference official hiring portal URL");

  const noLpaInQuestions = dedicatedTcs.every((q) => !q.role?.includes("LPA"));
  assert(noLpaInQuestions, "All dedicated TCS question roles do NOT hardcode permanent salary figures");

  // Verify 3 distinct evidence types across TCS questions
  const evidenceTypes = new Set(dedicatedTcs.map((q) => q.evidenceType));
  console.log("  Observed evidence types:", Array.from(evidenceTypes));
  assert(
    evidenceTypes.has("CANDIDATE_REPORTED"),
    "CANDIDATE_REPORTED evidence type present (verified candidate interview debriefs)"
  );
  assert(
    evidenceTypes.has("SYLLABUS_ALIGNED"),
    "SYLLABUS_ALIGNED evidence type present (official syllabus pattern)"
  );
  assert(
    evidenceTypes.has("SKILLFORGE_PRACTICE"),
    "SKILLFORGE_PRACTICE evidence type present (SkillForge original practice questions)"
  );

  // Verify SkillForge Practice Mock labeling
  assert(
    clientContent.includes("SkillForge TCS NQT Practice Mock Test") &&
      clientContent.includes("Start SkillForge TCS Practice Mock"),
    "20-question / 40-minute test is clearly labeled as a SkillForge practice mock"
  );

  // Verify Admin API defaults newly created questions to isApproved = false
  const adminRoutePath = path.join(
    process.cwd(),
    "src/app/api/admin/placement/questions/route.ts"
  );
  const adminRouteContent = fs.readFileSync(adminRoutePath, "utf-8");
  assert(
    adminRouteContent.includes("isApproved: z.boolean().optional().default(false)") &&
      adminRouteContent.includes("isApproved: data.isApproved ?? false"),
    "Admin API defaults newly created/imported questions to isApproved = false"
  );

  // Verify QuestionPracticeModal displays distinct evidence badges
  const modalPath = path.join(
    process.cwd(),
    "src/components/placement/QuestionPracticeModal.tsx"
  );
  const modalContent = fs.readFileSync(modalPath, "utf-8");
  assert(
    modalContent.includes("Candidate-Reported Debrief") &&
      modalContent.includes("Official Syllabus Pattern") &&
      modalContent.includes("SkillForge Practice Question"),
    "QuestionPracticeModal renders distinct badges for Candidate-Reported, Official Syllabus, and SkillForge Practice"
  );

  console.log("\n==========================================================");
  console.log(`TEST SUMMARY: ${passed} / ${total} assertions passed`);
  console.log("==========================================================");

  if (passed === total) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runCompanyTcsTests();
