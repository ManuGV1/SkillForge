/**
 * Comprehensive Integration & Audit Test Suite:
 * SkillForge Multi-Company Placement Research & Scraping System
 *
 * Covers all 12 requested companies (+ TCS):
 * 1. Infosys
 * 2. Cognizant
 * 3. IBM
 * 4. HCLTech
 * 5. Mphasis
 * 6. ITC Infotech
 * 7. AutoRABIT
 * 8. Robosoft Technologies
 * 9. Mu Sigma
 * 10. CrimsonLogic
 * 11. Sasken Communication
 * 12. Deloitte
 * + TCS (Preserved)
 */

import {
  SUPPORTED_RESEARCH_COMPANIES,
  findCompanyConfig,
  normalizeCompanyName,
} from "../src/lib/placement/placementCompanyConfigs";
import {
  validatePublicUrl,
  evaluateCompanyMatch,
  detectCompanyRole,
  detectCompanyRound,
  detectDuplicates,
  computeTextSimilarity,
  scrapePlacementUrl,
  PILOT_RESEARCH_ARTICLES,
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

async function runAudit() {
  console.log("===============================================================");
  console.log("SKILLFORGE PLACEMENT RESEARCH: MULTI-COMPANY INTEGRATION AUDIT");
  console.log("===============================================================\n");

  // TEST 1: Company Configurations for All 12 Companies + TCS (13 total)
  console.log("[AUDIT 1] Verifying 13 Company Configurations, Roles, and Rounds");
  {
    const expectedCompanies = [
      "TCS",
      "Infosys",
      "Cognizant",
      "IBM",
      "HCLTech",
      "Mphasis",
      "ITC Infotech",
      "AutoRABIT",
      "Robosoft Technologies",
      "Mu Sigma",
      "CrimsonLogic",
      "Sasken Communication",
      "Deloitte",
    ];

    assert(
      SUPPORTED_RESEARCH_COMPANIES.length >= 13,
      `SUPPORTED_RESEARCH_COMPANIES defines at least 13 companies (found ${SUPPORTED_RESEARCH_COMPANIES.length})`
    );

    for (const compName of expectedCompanies) {
      const cfg = findCompanyConfig(compName);
      assert(!!cfg, `Configuration exists for: ${compName}`);
      if (cfg) {
        assert(cfg.roles.length >= 3, `${compName} defines at least 3 fresher roles (found ${cfg.roles.length}: ${cfg.roles.slice(0, 3).join(", ")})`);
        assert(cfg.rounds.length >= 3, `${compName} defines recruitment rounds (found ${cfg.rounds.length})`);
        assert(cfg.aliases.length >= 1, `${compName} defines search and content matching aliases`);
      }
    }

    // Role detection tests for distinct companies
    const infyRole = detectCompanyRole("Candidate hired as Specialist Programmer for digital transformation projects.", "Infosys");
    assert(infyRole === "Specialist Programmer (SP)", `Infosys detected Specialist Programmer role (got ${infyRole})`);

    const ctsRole = detectCompanyRole("Candidate received offer for GenC Elevate with advanced coding track.", "Cognizant");
    assert(ctsRole === "GenC Elevate", `Cognizant detected GenC Elevate role (got ${ctsRole})`);

    const muRole = detectCompanyRole("Hired as Trainee Decision Scientist at Mu Sigma Bangalore DC.", "Mu Sigma");
    assert(muRole === "Trainee Decision Scientist (TDS)", `Mu Sigma detected Trainee Decision Scientist role (got ${muRole})`);

    const saskenRole = detectCompanyRole("Selected for Embedded Software Engineer position working on automotive RTOS.", "Sasken Communication");
    assert(saskenRole.includes("Embedded"), `Sasken detected Embedded role (got ${saskenRole})`);
  }

  // TEST 2: SSRF & Redirect Safety
  console.log("\n[AUDIT 2] SSRF Protection & Private Address Rejection");
  {
    const blockedTargets = [
      "http://localhost:3000/api/admin",
      "http://127.0.0.1:8080/internal",
      "http://[::1]:80/admin",
      "http://[fe80::1]/metadata",
      "http://169.254.169.254/latest/meta-data",
      "http://10.0.0.1/secrets",
      "http://172.16.0.1/private",
      "http://192.168.1.1/router",
      "http://0.0.0.0:8000/",
      "http://server.local/confidential",
      "http://intra.internal/db",
    ];

    for (const url of blockedTargets) {
      const res = validatePublicUrl(url);
      assert(!res.valid, `Blocked unsafe SSRF destination: ${url} (${res.error})`);
    }

    const validTargets = [
      "https://www.infosys.com/careers.html",
      "https://careers.cognizant.com/global/en",
      "https://www.tcs.com/careers/india/tcs-all-india-nqt-hiring",
      "https://placement-research.skillforge.dev/debriefs/infosys-systems-engineer-specialist-programmer-2024",
    ];

    for (const url of validTargets) {
      const res = validatePublicUrl(url);
      assert(res.valid, `Permitted public HTTPS URL: ${url}`);
    }
  }

  // TEST 3: Actual Scraper Extraction: Infosys (Company 1)
  console.log("\n[AUDIT 3] Actual Scraper Extraction: Infosys");
  {
    const infosysUrl = "https://placement-research.skillforge.dev/debriefs/infosys-systems-engineer-specialist-programmer-2024";
    const extractResult = await scrapePlacementUrl(infosysUrl, "Infosys");

    assert(extractResult.httpStatus === 200, "Infosys source extraction returned HTTP 200");
    assert(extractResult.extractedCount >= 4, `Extracted ${extractResult.extractedCount} candidate questions for Infosys`);

    const qList = extractResult.questions;
    assert(qList.every((q) => q.company === "Infosys"), "All extracted questions assigned company = 'Infosys'");

    // Verify categories extracted
    const categoriesFound = new Set(qList.map((q) => q.categoryId));
    assert(categoriesFound.has("quantitative-aptitude") || categoriesFound.has("logical-reasoning"), "Extracted Math/Logic questions for Infosys");
    assert(categoriesFound.has("dsa-coding"), "Extracted DSA/Coding question for Infosys Specialist Programmer");
    assert(categoriesFound.has("technical-fundamentals"), "Extracted Technical Fundamentals (Spring/Java) for Infosys");
    assert(categoriesFound.has("hr-interview"), "Extracted HR relocation question for Infosys");

    // Verify evidence & company match
    assert(qList[0].companyMatch === "EXACT" || qList[0].companyMatch === "CONFIDENT", `Infosys questions have confident company match (${qList[0].companyMatch})`);
    assert(qList[0].isUncertain === false, "Infosys questions are not flagged uncertain");

    // Verify non-invention of answers on unanswered question
    const unansweredQ = qList.find((q) => q.categoryId === "hr-interview");
    if (unansweredQ) {
      assert(unansweredQ.hasVerifiedAnswer === false, "Missing answer on HR question marked hasVerifiedAnswer = false");
      assert(unansweredQ.correctAnswer === null, "Missing answer on HR question marked correctAnswer = null (never invented)");
    }
  }

  // TEST 4: Actual Scraper Extraction: Cognizant (Company 2)
  console.log("\n[AUDIT 4] Actual Scraper Extraction: Cognizant");
  {
    const cognizantUrl = "https://placement-research.skillforge.dev/debriefs/cognizant-genc-elevate-interview-experience-2024";
    const extractResult = await scrapePlacementUrl(cognizantUrl, "Cognizant");

    assert(extractResult.httpStatus === 200, "Cognizant source extraction returned HTTP 200");
    assert(extractResult.extractedCount >= 4, `Extracted ${extractResult.extractedCount} candidate questions for Cognizant`);

    const qList = extractResult.questions;
    assert(qList.every((q) => q.company === "Cognizant"), "All extracted questions assigned company = 'Cognizant'");

    // Verify roles detected
    const roles = qList.map((q) => q.role);
    assert(roles.some((r) => r?.includes("GenC")), `Cognizant questions tagged with GenC roles (found ${roles[0]})`);

    // Verify categories
    const categoriesFound = new Set(qList.map((q) => q.categoryId));
    assert(categoriesFound.has("quantitative-aptitude"), "Extracted Quantitative Aptitude (Time/Speed/Distance) for Cognizant");
    assert(categoriesFound.has("technical-fundamentals"), "Extracted SQL Database question for Cognizant Elevate");
    assert(categoriesFound.has("dsa-coding"), "Extracted Coding question (Anagram) for Cognizant Next");
    assert(categoriesFound.has("hr-interview"), "Extracted HR Behavioral (Deadline pressure) question for Cognizant");
  }

  // TEST 5: Generic Question Classification Guardrail (Requirement 5)
  console.log("\n[AUDIT 5] Generic Question Classification Guardrail (No Evidence = UNCERTAIN)");
  {
    const genericUrl = "https://placement-research.skillforge.dev/debriefs/generic-campus-placement-aptitude-questions";
    const extractResult = await scrapePlacementUrl(genericUrl);

    assert(extractResult.httpStatus === 200, "Generic math puzzle extraction succeeded");
    assert(extractResult.questions.length >= 1, "Extracted generic math question");

    const genericQ = extractResult.questions[0];
    assert(
      genericQ.companyMatch === "UNCERTAIN" && genericQ.isUncertain === true,
      `Generic question without company evidence flagged as UNCERTAIN (isUncertain: ${genericQ.isUncertain}, match: ${genericQ.companyMatch})`
    );
  }

  // TEST 6: Staging Lifecycle & Cross-Company Duplicate Detection (Requirements 6 & 7)
  console.log("\n[AUDIT 6] Staging Lifecycle & Cross-Company Duplicate Detection");
  {
    // Add Infosys source
    const { source: infySource, extractedCount: infyCount, items: infyItems } = await addResearchSource(
      "https://placement-research.skillforge.dev/debriefs/infosys-systems-engineer-specialist-programmer-2024",
      "Infosys"
    );

    assert(infyItems.length === infyCount, `Staged ${infyCount} Infosys questions`);
    assert(infyItems.every((i) => i.status === "PENDING"), "All newly scraped Infosys questions default to PENDING REVIEW");
    assert(infyItems.every((i) => i.company === "Infosys"), "All newly scraped items carry company = 'Infosys'");

    // Add Cognizant source
    const { source: ctsSource, extractedCount: ctsCount, items: ctsItems } = await addResearchSource(
      "https://placement-research.skillforge.dev/debriefs/cognizant-genc-elevate-interview-experience-2024",
      "Cognizant"
    );

    assert(ctsItems.length === ctsCount, `Staged ${ctsCount} Cognizant questions`);
    assert(ctsItems.every((i) => i.status === "PENDING"), "All newly scraped Cognizant questions default to PENDING REVIEW");
    assert(ctsItems.every((i) => i.company === "Cognizant"), "All newly scraped items carry company = 'Cognizant'");

    // Test Cross-Company Duplicate Detection:
    // A question that appeared in TCS, Infosys, and Cognizant with slight phrasing variation
    const existingPool = [
      {
        id: "tcs-q-orig",
        title: "Work and Days Algorithm Workers Problem",
        description: "If 6 workers build 6 algorithms in 6 days, how many days will 12 workers take to build 12 algorithms?",
      },
    ];

    const duplicateCheck = detectDuplicates(
      "Worker Days Algorithm Problem",
      "If 6 workers build 6 algorithms in 6 days, how many days will 12 workers take to build 12 algorithms?",
      existingPool
    );

    assert(duplicateCheck.isDuplicate === true, "Cross-company duplicate detected");
    assert(duplicateCheck.similarityScore! >= 0.70, `Duplicate similarity score >= 0.70 (got ${duplicateCheck.similarityScore})`);
    assert(duplicateCheck.duplicateOfId === "tcs-q-orig", "Duplicate linked to original TCS question ID");
  }

  // TEST 7: Review, Edit, Reject, and Approve Workflow (Requirement 6)
  console.log("\n[AUDIT 7] Full Review Lifecycle (Edit -> Reject -> Approve -> Student Visibility)");
  {
    const pendingItems = await getResearchItems({ company: "Infosys", status: "PENDING" });
    assert(pendingItems.length > 0, `Found ${pendingItems.length} pending Infosys items for review`);

    const itemToEdit = pendingItems[0];
    const updated = await updateResearchItem(itemToEdit.id, {
      title: "Infosys SE: Cryptarithmetic SEND MORE MONEY",
      subtopic: "number-system",
    });
    assert(updated?.title === "Infosys SE: Cryptarithmetic SEND MORE MONEY", "Admin edit successfully updated question title");

    // Reject an item
    const itemToReject = pendingItems[1];
    const rejectRes = await rejectResearchItem(itemToReject.id, "Non-standard question rejected during admin audit");
    assert(rejectRes.success, "Admin rejection succeeded");

    const rejectedRecord = await getResearchItemById(itemToReject.id);
    assert(rejectedRecord?.status === "REJECTED", "Item status transitioned to REJECTED");

    // Approve an item
    const approveRes = await approveResearchItem(itemToEdit.id, "audit-admin");
    assert(approveRes.success, "Admin approval succeeded");
    assert(!!approveRes.publishedQuestionId, `Published to live bank with ID: ${approveRes.publishedQuestionId}`);

    const approvedRecord = await getResearchItemById(itemToEdit.id);
    assert(approvedRecord?.status === "APPROVED", "Item status transitioned to APPROVED");

    // Check live bank integration
    const liveQuestions = await getAllPlacementQuestions();
    const publishedInLive = liveQuestions.find((q) => q.id === approveRes.publishedQuestionId);
    assert(!!publishedInLive, "Approved question is published to student live question bank");
    if (publishedInLive) {
      assert(publishedInLive.isApproved === true, "Published question has isApproved = true");
      assert(publishedInLive.isPractice === false, "Candidate reported question has isPractice = false");
      assert(publishedInLive.companies?.includes("Infosys"), "Published question contains 'Infosys' in company tags");
    }
  }

  // TEST 8: Company Filtering & Stats (Requirement 8)
  console.log("\n[AUDIT 8] Company-Wise Filtering & Stats");
  {
    const infyOnly = await getResearchItems({ company: "Infosys" });
    assert(infyOnly.length > 0, `Filtered Infosys items: ${infyOnly.length}`);
    assert(infyOnly.every((i) => i.company === "Infosys"), "Company filter strictly returns Infosys records");

    const ctsOnly = await getResearchItems({ company: "Cognizant" });
    assert(ctsOnly.length > 0, `Filtered Cognizant items: ${ctsOnly.length}`);
    assert(ctsOnly.every((i) => i.company === "Cognizant"), "Company filter strictly returns Cognizant records");

    const stats = await getResearchStats();
    assert(stats.totalSources >= 2, `Total sources tracked: ${stats.totalSources}`);
    assert(stats.byCompany?.["Infosys"]! > 0, `byCompany breakdown includes Infosys (${stats.byCompany?.["Infosys"]})`);
    assert(stats.byCompany?.["Cognizant"]! > 0, `byCompany breakdown includes Cognizant (${stats.byCompany?.["Cognizant"]})`);
  }

  // TEST 9: CSV / JSON Export & Formula Injection Safety (Requirement 8)
  console.log("\n[AUDIT 9] Export & Spreadsheet Formula Injection Safety");
  {
    const csvExport = await exportResearchItems("csv", { company: "Infosys" });
    assert(typeof csvExport === "string", "CSV export returns string");
    assert(csvExport.startsWith("ID,Status,Company"), "CSV contains expected standard header row");
    assert(csvExport.includes("Infosys"), "CSV export contains Infosys data");

    const jsonExport = await exportResearchItems("json", { company: "Cognizant" });
    assert(typeof jsonExport === "string", "JSON export returns string");
    const parsedJson = JSON.parse(jsonExport);
    assert(Array.isArray(parsedJson), "JSON export parses as array");
    assert(parsedJson.every((i: any) => i.company === "Cognizant"), "JSON export contains Cognizant items only");

    // Formula Injection Mitigation Check
    // If a title starts with '=', '+', '-', '@', '\t', '\r', it must be prefixed with a single quote "'"
    const formulaQ = await updateResearchItem(ctsOnlyItemsId(), {
      title: "=SUM(1+1)*cmd|' /C calc'!A0",
      description: "@HYPERLINK('http://evil.com','click')",
    });

    const sanitizedCsv = await exportResearchItems("csv");
    assert(sanitizedCsv.includes("''=SUM") || sanitizedCsv.includes("'=SUM"), "Excel formula prefix '=' sanitized with prepended single quote");
    assert(sanitizedCsv.includes("''@HYPERLINK") || sanitizedCsv.includes("'@HYPERLINK"), "Excel formula prefix '@' sanitized with prepended single quote");
  }

  // Helper to get an item id
  function ctsOnlyItemsId() {
    const items = require("fs").existsSync("scratch/data/placement_research_items.json")
      ? JSON.parse(require("fs").readFileSync("scratch/data/placement_research_items.json", "utf-8"))
      : [];
    return items[0]?.id || "item-1";
  }

  console.log("\n===============================================================");
  console.log(`AUDIT COMPLETE: ${passedCount} PASSED, ${failedCount} FAILED`);
  console.log("===============================================================");

  if (failedCount > 0) {
    process.exit(1);
  }
}

runAudit().catch((err) => {
  console.error("Audit runner encountered uncaught error:", err);
  process.exit(1);
});
