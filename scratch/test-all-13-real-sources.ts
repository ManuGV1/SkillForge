import { scrapePlacementUrl, validatePublicUrl } from "../src/lib/placement/placementScraper";

interface SourceTestTarget {
  company: string;
  url: string;
  notes: string;
}

const REAL_PUBLIC_SOURCES: SourceTestTarget[] = [
  // 1. TCS
  {
    company: "TCS",
    url: "https://www.indiabix.com/placement-papers/tcs/7175",
    notes: "TCS candidate debrief with TR/MR questions on Python, cloud platforms, numbers to words program, data types, why TCS",
  },
  {
    company: "TCS",
    url: "https://www.geeksforgeeks.org/tcs-interview-experience/",
    notes: "TCS National Qualifier Test and interview experience debrief on GeeksforGeeks",
  },
  // 2. Infosys
  {
    company: "Infosys",
    url: "https://www.indiabix.com/placement-papers/infosys/6816",
    notes: "Infosys candidate experience with number series aptitude, EXTC background switch to IT, project, challenging experience",
  },
  {
    company: "Infosys",
    url: "https://www.geeksforgeeks.org/infosys-interview-experience/",
    notes: "Infosys Systems Engineer and Specialist Programmer interview experience on GeeksforGeeks",
  },
  // 3. Cognizant
  {
    company: "Cognizant",
    url: "https://www.indiabix.com/placement-papers/cts/6813",
    notes: "Cognizant CTS technical interview debrief with array sorting in C, polymorphism, SQL join, SDLC waterfall",
  },
  {
    company: "Cognizant",
    url: "https://www.geeksforgeeks.org/cognizant-interview-experience/",
    notes: "Cognizant GenC and Elevate interview debrief on GeeksforGeeks",
  },
  // 4. IBM
  {
    company: "IBM",
    url: "https://www.indiabix.com/placement-papers/ibm/6807",
    notes: "IBM candidate interview with situational questions, deadline management, team conflict, pass by value vs reference",
  },
  {
    company: "IBM",
    url: "https://www.geeksforgeeks.org/ibm-interview-experience/",
    notes: "IBM Associate System Engineer interview experiences on GeeksforGeeks",
  },
  // 5. HCLTech
  {
    company: "HCLTech",
    url: "https://www.indiabix.com/placement-papers/hcl/7115",
    notes: "HCL Comnet campus interview debrief with AMCAT test, grammar test, technical, and GI rounds",
  },
  {
    company: "HCLTech",
    url: "https://www.geeksforgeeks.org/hcl-interview-experience/",
    notes: "HCL Technologies candidate interview experiences on GeeksforGeeks",
  },
  // 6. Mphasis
  {
    company: "Mphasis",
    url: "https://www.indiabix.com/placement-papers/mphasis/6802",
    notes: "Mphasis Specialization Trainee Level 1 debrief with SVAR communication test and HR questions",
  },
  {
    company: "Mphasis",
    url: "https://www.geeksforgeeks.org/mphasis-interview-experience/",
    notes: "Mphasis campus placement interview debriefs on GeeksforGeeks",
  },
  // 7. ITC Infotech
  {
    company: "ITC Infotech",
    url: "https://www.indiabix.com/placement-papers/itc-infotech/7043",
    notes: "ITC Infotech campus placement with online test on SI/CI, ratio & proportions, boats and streams, GD, TR, HR",
  },
  {
    company: "ITC Infotech",
    url: "https://www.geeksforgeeks.org/itc-infotech-interview-experience/",
    notes: "ITC Infotech interview experience Set 1 on GeeksforGeeks",
  },
  // 8. AutoRABIT
  {
    company: "AutoRABIT",
    url: "https://www.hackerearth.com/challenges/hiring/autorabit-hiring-challenge/",
    notes: "AutoRABIT developer hiring challenge on HackerEarth",
  },
  // 9. Robosoft Technologies
  {
    company: "Robosoft Technologies",
    url: "https://www.geeksforgeeks.org/robosoft-technologies-interview-experience/",
    notes: "Robosoft Technologies pool campus interview with logical round, written test, C/C++ OOP, string programming, HR",
  },
  // 10. Mu Sigma
  {
    company: "Mu Sigma",
    url: "https://www.indiabix.com/placement-papers/mu-sigma/7078",
    notes: "Mu Sigma written test with probability questions, colored balls problem, data interpretation, reasoning",
  },
  {
    company: "Mu Sigma",
    url: "https://www.geeksforgeeks.org/mu-sigma-interview-experience/",
    notes: "Mu Sigma Trainee Decision Scientist interview experiences on GeeksforGeeks",
  },
  // 11. CrimsonLogic
  {
    company: "CrimsonLogic",
    url: "https://dataford.io/interview-experience/crimsonlogic/",
    notes: "CrimsonLogic written test, Java/OOPs and web development interview debrief",
  },
  // 12. Sasken Communication
  {
    company: "Sasken Communication",
    url: "https://www.indiabix.com/placement-papers/sasken/4579",
    notes: "Sasken campus drive at Sir MVIT with Quant, Verbal, Logical, C/Pointers technical, and HR interview",
  },
  // 13. Deloitte
  {
    company: "Deloitte",
    url: "https://www.indiabix.com/placement-papers/deloitte/7181",
    notes: "Deloitte India Analyst T&T EAD ADMM on-campus interview experience with online test, GD, SQL/Java technical, and HR",
  },
  {
    company: "Deloitte",
    url: "https://www.geeksforgeeks.org/deloitte-interview-experience/",
    notes: "Deloitte on-campus and off-campus interview experiences on GeeksforGeeks",
  },
];

async function runAudit() {
  console.log("===============================================================");
  console.log("REAL PUBLIC PLACEMENT RESEARCH: 13-COMPANY LIVE AUDIT");
  console.log("===============================================================\n");

  const results: any[] = [];
  const failedSources: any[] = [];

  for (const target of REAL_PUBLIC_SOURCES) {
    console.log(`[TESTING] ${target.company} -> ${target.url}`);
    try {
      const res = await scrapePlacementUrl(target.url, target.company);
      if (res.httpStatus >= 400 || res.error) {
        console.log(`  -> FAILED: HTTP ${res.httpStatus} | Error: ${res.error}`);
        failedSources.push({
          company: target.company,
          url: target.url,
          status: res.httpStatus,
          error: res.error,
        });
      } else {
        console.log(`  -> SUCCESS: HTTP ${res.httpStatus} | Extracted: ${res.extractedCount} questions | Match: ${res.questions[0]?.companyMatch || "N/A"}`);
        results.push({
          company: target.company,
          url: target.url,
          title: res.pageTitle,
          status: res.httpStatus,
          count: res.extractedCount,
          questions: res.questions,
        });
      }
    } catch (e: any) {
      console.log(`  -> EXCEPTION: ${e.message}`);
      failedSources.push({
        company: target.company,
        url: target.url,
        status: 500,
        error: e.message,
      });
    }
  }

  console.log("\n===============================================================");
  console.log("AUDIT SUMMARY");
  console.log("===============================================================");
  console.log(`Successful Sources: ${results.length}`);
  console.log(`Failed Sources: ${failedSources.length}`);
  console.log("\nFailed Source Details:");
  for (const f of failedSources) {
    console.log(`  - [${f.company}] ${f.url} (Status: ${f.status}): ${f.error}`);
  }
}

runAudit();
