/**
 * Test Suite: TCS Placement Research & Scraping Tool
 * Verifies:
 * 1. SSRF prevention and URL validation (rejection of private IP ranges, localhost, AWS metadata)
 * 2. HTML extraction and parsing across all 6 categories (Aptitude, Logical, Verbal, DSA, Tech, HR)
 * 3. Non-invention of answers (when no answer is present, hasVerifiedAnswer is false, correctAnswer is null)
 * 4. Company match scoring (EXACT / CONFIDENT vs UNCERTAIN flags)
 * 5. Deduplication engine (detecting near-duplicate questions with similarity >= 0.70)
 * 6. Staging & Review lifecycle (PENDING default, edit, reject, approve -> live PlacementQuestion bank)
 * 7. CSV and JSON export data integrity
 */

import {
  validatePublicUrl,
  cleanHtmlText,
  extractPageTitle,
  computeTextSimilarity,
  detectDuplicates,
  detectCategory,
  detectRecruitmentRound,
  evaluateCompanyMatch,
  parseQuestionBlock,
  scrapePlacementUrl,
  PILOT_TCS_ARTICLES,
} from "../src/lib/placement/placementScraper";
import {
  addResearchSource,
  getResearchSources,
  getResearchItems,
  getResearchItemById,
  updateResearchItem,
  rejectResearchItem,
  approveResearchItem,
  exportResearchItems,
  getResearchStats,
  deleteResearchSource,
} from "../src/lib/placement/placementResearchDb";
import { getAllPlacementQuestions } from "../src/lib/placement/placementDb";

let passedCount = 0;
let failedCount = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passedCount++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failedCount++;
  }
}

async function runTests() {
  console.log("=================================================");
  console.log("TEST SUITE: TCS Placement Research & Scraping Tool");
  console.log("=================================================\n");

  // TEST 1: SSRF Protection & Safe URL Validation
  console.log("Test Group 1: SSRF Protection & Safe URL Validation");
  {
    const privateUrls = [
      "http://localhost:3000/api",
      "http://127.0.0.1:8080/internal",
      "http://192.168.1.1/secret",
      "http://10.0.0.1/admin",
      "http://172.16.0.1/dashboard",
      "http://169.254.169.254/latest/meta-data",
      "ftp://example.com/file.txt",
      "file:///etc/passwd",
      "not-a-valid-url",
    ];

    for (const url of privateUrls) {
      const res = validatePublicUrl(url);
      assert(!res.valid, `Should reject unsafe URL: ${url} (${res.error})`);
    }

    const publicUrls = [
      "https://example.com/tcs-nqt-questions",
      "http://subdomain.placementprep.org/tcs-questions-2024",
      "https://careers.tcs.com/india/nqt-syllabus",
    ];

    for (const url of publicUrls) {
      const res = validatePublicUrl(url);
      assert(res.valid, `Should accept valid public HTTP(S) URL: ${url}`);
    }
  }

  // TEST 2: Extraction and Category Classification
  console.log("\nTest Group 2: Question Extraction & Classification");
  {
    // Test pilot articles scraping
    const scrapeResult = await scrapePlacementUrl(PILOT_TCS_ARTICLES[0].url);
    assert(scrapeResult.httpStatus === 200, "Scraping pilot URL returned status 200");
    assert(scrapeResult.questions.length >= 4, `Extracted ${scrapeResult.questions.length} questions from pilot article`);

    // Verify category detection
    const catApt = detectCategory("A shopkeeper sells an article at 20% profit. Calculate cost price.");
    assert(catApt.categoryId === "quantitative-aptitude", "Profit/Loss classified as quantitative-aptitude");

    const catLog = detectCategory("Eight friends are seated around a circular table facing center.");
    assert(catLog.categoryId === "logical-reasoning", "Seating arrangement classified as logical-reasoning");

    const catVerbal = detectCategory("Find the synonym of the word 'EPHEMERAL' in the given reading comprehension passage.");
    assert(catVerbal.categoryId === "verbal-ability", "Synonym/Reading classified as verbal-ability");

    const catDsa = detectCategory("Find maximum subarray sum using Kadane algorithm in an array of integers.");
    assert(catDsa.categoryId === "dsa-coding", "Kadane subarray algorithm classified as dsa-coding");

    const catTech = detectCategory("Explain the difference between abstract class and interface in Java with respect to multiple inheritance.");
    assert(catTech.categoryId === "technical-fundamentals", "Java interface classified as technical-fundamentals");

    const catHr = detectCategory("Tell me about a challenging situation where you had a disagreement with your project teammate in HR round.");
    assert(catHr.categoryId === "hr-interview", "Disagreement question classified as hr-interview");
  }

  // TEST 3: Strict Non-Invention of Answers
  console.log("\nTest Group 3: Strict Non-Invention of Answers");
  {
    const answeredBlock = `
Question: A shopkeeper sells an article at 20% profit. If cost price was 500, find the selling price.
A) 550
B) 600
C) 620
D) 650
Answer: Option B
Explanation: Profit = 20% of 500 = 100. SP = 500 + 100 = 600.
    `;

    const parsedAnswered = parseQuestionBlock(answeredBlock);
    assert(parsedAnswered.hasVerifiedAnswer === true, "Explicit answer marked hasVerifiedAnswer = true");
    assert(parsedAnswered.correctAnswer === 1, `Correct answer index is 1 (B), got ${parsedAnswered.correctAnswer}`);
    assert(parsedAnswered.options.length === 4, `Extracted 4 options: ${parsedAnswered.options.join(", ")}`);

    const unansweredBlock = `
Question: A train 150m long is running at 60 km/hr. How much time does it take to cross a pole?
A) 7 seconds
B) 8 seconds
C) 9 seconds
D) 10 seconds
    `;

    const parsedUnanswered = parseQuestionBlock(unansweredBlock);
    assert(parsedUnanswered.hasVerifiedAnswer === false, "Missing answer marked hasVerifiedAnswer = false");
    assert(parsedUnanswered.correctAnswer === null, "Missing answer marked correctAnswer = null (never invented)");
  }

  // TEST 4: Company Match & Role Intelligence
  console.log("\nTest Group 4: Company Match Scoring");
  {
    const tcsMatch = evaluateCompanyMatch(
      "TCS NQT Ninja Placement Papers and Digital Interview questions for TCS Prime 2024 hiring cycle.",
      "https://prep.example.com/tcs-questions"
    );
    assert(tcsMatch.match === "EXACT", `Expected EXACT match for TCS title, got ${tcsMatch.match}`);
    assert(!tcsMatch.isUncertain, "EXACT match is not marked uncertain");

    const uncertainMatch = evaluateCompanyMatch(
      "Practice questions for tech companies like Google, Amazon, Infosys and others.",
      "https://prep.example.com/general-coding"
    );
    assert(uncertainMatch.match === "UNCERTAIN", `Expected UNCERTAIN match for generic article, got ${uncertainMatch.match}`);
    assert(uncertainMatch.isUncertain, "UNCERTAIN match is flagged as uncertain");
  }

  // TEST 5: Deduplication Engine
  console.log("\nTest Group 5: Deduplication Engine & Similarity Scoring");
  {
    const qText1 = "A shopkeeper sells an article at 20% profit. If cost price was 500, find the selling price.";
    const qText2 = "A shopkeeper sells an article at 20 percent profit. If the cost price was 500, find selling price.";
    const qText3 = "Find the shortest path in a weighted graph using Dijkstra algorithm.";

    const sim1 = computeTextSimilarity(qText1, qText2);
    assert(sim1 >= 0.70, `Near duplicate similarity is >= 0.70 (got ${sim1.toFixed(2)})`);

    const sim2 = computeTextSimilarity(qText1, qText3);
    assert(sim2 < 0.20, `Different questions similarity is < 0.20 (got ${sim2.toFixed(2)})`);

    const dupResult = detectDuplicates(
      "Percentages Shopkeeper Profit",
      qText2,
      [
        {
          id: "item-existing-1",
          title: "Aptitude: Shopkeeper Profit",
          description: qText1,
        },
      ]
    );

    assert(dupResult.isDuplicate, "detectDuplicates detected near-duplicate");
    assert(dupResult.similarityScore! >= 0.70, `Duplicate score is >= 0.70 (got ${dupResult.similarityScore})`);
    assert(dupResult.duplicateOfId === "item-existing-1", "Duplicate points to correct existing question ID");
  }

  // TEST 6: Staging, Review Lifecycle, and Live Bank Publishing
  console.log("\nTest Group 6: DB Persistence & Staging Lifecycle");
  {
    // Add pilot research source
    const pilotSource = PILOT_TCS_ARTICLES[0];
    const { source, extractedCount, items } = await addResearchSource(pilotSource.url);

    assert(!!source.id, `Created research source with ID: ${source.id}`);
    assert(extractedCount > 0, `Extracted ${extractedCount} questions from source`);

    // Check newly added items default to PENDING status
    const pendingItems = await getResearchItems({
      status: "PENDING",
    });

    assert(pendingItems.length >= extractedCount, `Staged pending review questions count: ${pendingItems.length}`);
    for (const item of items) {
      assert(item.status === "PENDING", "Item status is strictly PENDING");
      assert(item.company === "TCS", "Item company is TCS");
    }

    // Verify stats calculation
    const stats = await getResearchStats();
    assert(stats.totalSources >= 1, `Stats show totalSources >= 1 (${stats.totalSources})`);
    assert(stats.pendingCount >= 1, `Stats show pendingCount >= 1 (${stats.pendingCount})`);

    // Test Item Updating (Edit flow)
    const testItem = items[0];
    const updated = await updateResearchItem(testItem.id, {
      title: "Updated Test Question Title",
      subtopic: "percentages-pl",
      hasVerifiedAnswer: true,
      correctAnswer: 1,
    });

    assert(updated?.title === "Updated Test Question Title", "Admin edit updated title successfully");
    assert(updated?.subtopic === "percentages-pl", "Admin edit updated subtopic successfully");

    // Test Rejection flow
    const itemToReject = items[1];
    const rejectRes = await rejectResearchItem(
      itemToReject.id,
      "Off-topic question not asked in TCS fresher drive"
    );

    assert(rejectRes.success, "Admin reject operation returned success");
    const rejectedItem = await getResearchItemById(itemToReject.id);
    assert(rejectedItem?.status === "REJECTED", "Item status transitioned to REJECTED");
    assert(rejectedItem?.rejectionReason?.includes("Off-topic") ?? false, "Rejection reason saved accurately");

    // Verify rejected item is excluded from PENDING list
    const remainingPending = await getResearchItems({
      status: "PENDING",
    });
    assert(
      !remainingPending.some((i) => i.id === itemToReject.id),
      "Rejected item is excluded from pending review list"
    );

    // Test Approval & Publishing flow into live Placement Question Bank
    const itemToApprove = updated!;
    const approveResult = await approveResearchItem(itemToApprove.id, "admin-reviewer");

    assert(approveResult.success, "Item approved successfully");
    assert(!!approveResult.publishedQuestionId, `Published to live bank with ID: ${approveResult.publishedQuestionId}`);

    const approvedItem = await getResearchItemById(itemToApprove.id);
    assert(approvedItem?.status === "APPROVED", "Research item status transitioned to APPROVED");
    assert(approvedItem?.publishedQuestionId === approveResult.publishedQuestionId, "Research item linked to published question ID");

    // Verify published question in live PlacementQuestion collection
    const liveQuestions = await getAllPlacementQuestions();
    const foundInLive = liveQuestions.find((q) => q.id === approveResult.publishedQuestionId);

    assert(!!foundInLive, "Published question is present in live approved PlacementQuestion bank");
    if (foundInLive) {
      assert(foundInLive.isApproved === true, "Published question has isApproved = true");
      assert(foundInLive.isPractice === false, "Candidate reported question has isPractice = false");
      assert(foundInLive.companies?.includes("TCS"), "Published question includes TCS company tag");
    }
  }

  // TEST 7: CSV & JSON Export
  console.log("\nTest Group 7: CSV & JSON Export Integrity");
  {
    const csvData = await exportResearchItems("csv");
    assert(typeof csvData === "string", "CSV export returns string");
    assert(csvData.startsWith("ID,Status,Company"), "CSV export contains expected column headers");
    assert(csvData.includes("TCS"), "CSV export contains TCS data");

    const jsonData = await exportResearchItems("json");
    assert(typeof jsonData === "string", "JSON export returns string");
    const parsed = JSON.parse(jsonData);
    assert(Array.isArray(parsed), "JSON export parses as array");
    assert(parsed.length > 0, `JSON export contains ${parsed.length} items`);
    assert(parsed[0].hasOwnProperty("sourceUrl"), "Exported item contains sourceUrl");
    assert(parsed[0].hasOwnProperty("status"), "Exported item contains status");
  }

  // SUMMARY
  console.log("\n=================================================");
  console.log(`SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
  console.log("=================================================");

  if (failedCount > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test runner threw uncaught error:", err);
  process.exit(1);
});
