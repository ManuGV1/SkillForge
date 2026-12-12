export interface CompanyPlacementConfig {
  id: string;
  name: string;
  aliases: string[];
  roles: string[];
  rounds: string[];
  sampleSourceUrls?: string[];
  description: string;
}

export const SUPPORTED_RESEARCH_COMPANIES: CompanyPlacementConfig[] = [
  {
    id: "tcs",
    name: "TCS",
    aliases: ["tata consultancy services", "tcs", "tcs nqt", "tcs ninja", "tcs digital", "tcs prime"],
    roles: ["TCS Ninja", "TCS Digital", "TCS Prime", "TCS ASE-T", "TCS Smart Hiring"],
    rounds: [
      "Cognitive Assessment - Numerical Ability",
      "Cognitive Assessment - Reasoning Ability",
      "Cognitive Assessment - Verbal Ability",
      "Advanced Coding Round",
      "Technical Interview",
      "HR & Behavioral Interview",
    ],
    sampleSourceUrls: [
      "https://www.tcs.com/careers/india/tcs-all-india-nqt-hiring",
      "https://www.indiabix.com/placement-papers/tcs/7175",
      "https://www.geeksforgeeks.org/tcs-interview-experience/",
    ],
    description: "Tata Consultancy Services recruitment rounds for NQT Ninja, Digital, and Prime bands.",
  },
  {
    id: "infosys",
    name: "Infosys",
    aliases: ["infosys", "infy", "infytq", "hackwithinfy", "infosys nasscom"],
    roles: [
      "Systems Engineer (SE)",
      "Digital Specialist Engineer (DSE)",
      "Specialist Programmer (SP)",
      "Operations Executive (OE)",
    ],
    rounds: [
      "Infosys Online Test - Reasoning Ability",
      "Infosys Online Test - Mathematical Ability",
      "Infosys Online Test - Verbal Ability",
      "Infosys Online Test - Pseudocode & Technical MCQ",
      "Infosys Online Test - Puzzle Solving",
      "Hands-on Coding Round (DSE/SP)",
      "Technical Interview",
      "HR Interview",
    ],
    sampleSourceUrls: [
      "https://www.indiabix.com/placement-papers/infosys/6816",
      "https://www.geeksforgeeks.org/infosys-interview-experience/",
      "https://www.infosys.com/careers.html",
    ],
    description: "Infosys campus hiring tracks for Systems Engineer, Digital Specialist, and Specialist Programmer.",
  },
  {
    id: "cognizant",
    name: "Cognizant",
    aliases: ["cognizant", "cts", "genc", "genc elevate", "genc pro", "genc next"],
    roles: [
      "GenC",
      "GenC Elevate",
      "GenC Pro",
      "GenC Next",
      "Programmer Analyst Trainee (PAT)",
    ],
    rounds: [
      "GenC Communication & Aptitude Assessment",
      "GenC Analytical & Reasoning Round",
      "GenC Technical & Pseudocode Assessment",
      "GenC Advanced Coding Assessment",
      "Technical Interview",
      "HR Interview",
    ],
    sampleSourceUrls: [
      "https://www.indiabix.com/placement-papers/cts/6813",
      "https://www.geeksforgeeks.org/cognizant-interview-experience/",
      "https://careers.cognizant.com/global/en",
    ],
    description: "Cognizant Technology Solutions fresher tracks covering GenC, Elevate, Pro, and Next cadres.",
  },
  {
    id: "ibm",
    name: "IBM",
    aliases: ["ibm", "international business machines", "ibm ase", "ibm isdl", "ibm india"],
    roles: [
      "Associate System Engineer (ASE)",
      "Software Developer Trainee",
      "Application Developer",
      "Cloud & Data Associate",
    ],
    rounds: [
      "Cognitive Ability Assessment (Cognify)",
      "English Language Proficiency Test",
      "Coding Assessment (HackerRank)",
      "Technical Interview",
      "HR & Values Interview",
    ],
    sampleSourceUrls: [
      "https://www.indiabix.com/placement-papers/ibm/6807",
      "https://www.geeksforgeeks.org/ibm-interview-experience/",
    ],
    description: "IBM India campus hiring for Associate System Engineer and Software Developer roles.",
  },
  {
    id: "hcltech",
    name: "HCLTech",
    aliases: ["hcltech", "hcl", "hcl technologies", "hcl first careers"],
    roles: [
      "Graduate Trainee Engineer",
      "Associate Software Engineer",
      "Software Engineer",
      "Design & Development Trainee",
    ],
    rounds: [
      "Quantitative & Reasoning Aptitude",
      "Verbal Ability & Technical Fundamentals",
      "Coding & Debugging Assessment",
      "Technical Interview",
      "HR Interview",
    ],
    sampleSourceUrls: [
      "https://www.indiabix.com/placement-papers/hcl/7115",
      "https://www.geeksforgeeks.org/hcl-interview-experience/",
    ],
    description: "HCLTech fresher recruitment drives for software engineering and technical roles.",
  },
  {
    id: "mphasis",
    name: "Mphasis",
    aliases: ["mphasis", "mphasis limited", "mphasis bpo"],
    roles: [
      "Associate Software Engineer",
      "Specialty Software Engineer Trainee",
      "Trainee Software Engineer",
    ],
    rounds: [
      "AMCAT / CoCubes Aptitude & Reasoning Assessment",
      "Computer Science & Programming Assessment",
      "SVAR English Communication Test",
      "Technical Interview",
      "HR Interview",
    ],
    sampleSourceUrls: [
      "https://www.indiabix.com/placement-papers/mphasis/6802",
      "https://www.geeksforgeeks.org/mphasis-interview-experience/",
    ],
    description: "Mphasis fresher hiring through AMCAT/CoCubes with coding and SVAR voice rounds.",
  },
  {
    id: "itc-infotech",
    name: "ITC Infotech",
    aliases: ["itc infotech", "itc info", "itc-infotech"],
    roles: [
      "Associate IT Consultant",
      "Graduate Engineer Trainee (GET)",
      "Software Engineer Trainee",
    ],
    rounds: [
      "Online Aptitude Test (Quantitative, Logical, Verbal)",
      "Core Technical Assessment",
      "Problem Solving & Coding Test",
      "Technical Interview",
      "HR Interview",
    ],
    sampleSourceUrls: [
      "https://www.indiabix.com/placement-papers/itc-infotech/7043",
      "https://www.geeksforgeeks.org/itc-infotech-interview-experience/",
    ],
    description: "ITC Infotech campus recruitment for Associate IT Consultants and Trainees.",
  },
  {
    id: "autorabit",
    name: "AutoRABIT",
    aliases: ["autorabit", "auto rabit", "autorabit inc"],
    roles: [
      "Trainee Software Engineer",
      "Associate Salesforce Developer",
      "QA Automation Trainee",
      "DevOps Trainee",
    ],
    rounds: [
      "Aptitude & Logical Ability Test",
      "Core Programming (Java, Python, DSA)",
      "Hands-on Machine Coding Round",
      "Technical Interview (OOP, Cloud, CI/CD)",
      "HR & Culture Fit Interview",
    ],
    sampleSourceUrls: [
      "https://www.hackerearth.com/challenges/hiring/autorabit-hiring-challenge/",
      "https://dataford.io/interview-experience/autorabit/",
    ],
    description: "AutoRABIT product engineering campus hiring with focus on Java, Salesforce, and DevOps.",
  },
  {
    id: "robosoft",
    name: "Robosoft Technologies",
    aliases: ["robosoft", "robosoft technologies", "robosoft tech"],
    roles: [
      "Trainee Software Engineer (Mobile)",
      "Trainee Software Engineer (Web & Backend)",
      "Associate Software Engineer",
    ],
    rounds: [
      "Written Technical & Aptitude Assessment",
      "Hands-on DSA Coding Round",
      "Technical Interview (DSA, OOP, System Concepts)",
      "HR & Cultural Evaluation",
    ],
    sampleSourceUrls: [
      "https://www.geeksforgeeks.org/robosoft-technologies-interview-experience/",
      "https://myinternships.in/company/robosoft-technologies-interview-experience/",
    ],
    description: "Robosoft Technologies digital engineering hiring for mobile, full-stack, and cloud.",
  },
  {
    id: "mu-sigma",
    name: "Mu Sigma",
    aliases: ["mu sigma", "musigma", "mu-sigma"],
    roles: [
      "Trainee Decision Scientist (TDS)",
      "Associate Decision Scientist",
      "Junior Data Analyst",
    ],
    rounds: [
      "muApt (Quantitative, Logic, Puzzles & Data Interpretation)",
      "Pseudo-Code & Synthesis Round",
      "Group Discussion / Video Pitch",
      "Technical & Problem Solving Interview",
      "Leadership / HR Interview",
    ],
    sampleSourceUrls: [
      "https://www.indiabix.com/placement-papers/mu-sigma/7078",
      "https://www.geeksforgeeks.org/mu-sigma-interview-experience/",
    ],
    description: "Mu Sigma decision science recruitment with emphasis on mathematical modeling and puzzles.",
  },
  {
    id: "crimsonlogic",
    name: "CrimsonLogic",
    aliases: ["crimsonlogic", "crimson logic", "crimsonlogic pte"],
    roles: [
      "Associate Software Engineer",
      "Junior Software Developer",
      "Associate QA Engineer",
    ],
    rounds: [
      "Online Aptitude & Technical Fundamentals",
      "Algorithmic Coding & Problem Solving",
      "Technical Interview (Data Structures & Database)",
      "HR Interview",
    ],
    sampleSourceUrls: [
      "https://dataford.io/interview-experience/crimsonlogic/",
      "https://myinternships.in/company/crimsonlogic-interview-experience/",
    ],
    description: "CrimsonLogic digital government solutions fresher engineering drives.",
  },
  {
    id: "sasken",
    name: "Sasken Communication",
    aliases: ["sasken", "sasken communication", "sasken technologies", "sasken communication technologies"],
    roles: [
      "Associate Software Engineer (Embedded)",
      "Associate Software Engineer (Automotive)",
      "Software Engineer Trainee (Telecom)",
    ],
    rounds: [
      "Online Technical Aptitude (C/C++, Pointers, OS, Networking)",
      "Hands-on Coding Round (C/C++ DSA)",
      "Technical Interview (Microcontrollers, RTOS, C Concepts)",
      "HR Interview",
    ],
    sampleSourceUrls: [
      "https://www.indiabix.com/placement-papers/sasken/4579",
    ],
    description: "Sasken Communication Technologies hiring for embedded systems, automotive, and telecom software.",
  },
  {
    id: "deloitte",
    name: "Deloitte",
    aliases: ["deloitte", "deloitte usi", "deloitte consulting", "deloitte advisory", "deloitte india"],
    roles: [
      "Analyst",
      "Associate Analyst",
      "Business Technology Analyst (BTA)",
      "Consultant Trainee",
    ],
    rounds: [
      "Versant Communication & Speaking Assessment",
      "Online Aptitude & Logical Assessment",
      "Computer Programming & Technical MCQ",
      "JAM (Just-A-Minute) / Case Study / Group Activity",
      "Technical Interview",
      "Partner / Director & HR Interview",
    ],
    sampleSourceUrls: [
      "https://www.indiabix.com/placement-papers/deloitte/7181",
      "https://www.geeksforgeeks.org/deloitte-interview-experience/",
    ],
    description: "Deloitte USI / India recruitment for Analyst and Business Technology Analyst cadres.",
  },
  {
    id: "tata-elxsi",
    name: "Tata Elxsi",
    aliases: ["tata elxsi", "elxsi"],
    roles: ["Engineer", "Embedded Software Engineer", "Associate Software Engineer"],
    rounds: [
      "Online Aptitude & Technical Test",
      "Coding / Domain Assessment",
      "Technical Interview",
      "HR Interview",
    ],
    description: "Tata Elxsi engineering R&D, embedded, automotive, and digital software campus recruitment.",
  },
  {
    id: "idea-infinity",
    name: "Idea Infinity",
    aliases: ["idea infinity", "idea infinity it"],
    roles: ["Associate Software Engineer", "Junior Software Developer", "QA Trainee"],
    rounds: [
      "Aptitude & Logical Reasoning Test",
      "Technical & Programming Assessment",
      "Technical Interview",
      "HR Interview",
    ],
    description: "Idea Infinity IT Solutions campus hiring for software engineering and enterprise applications.",
  },
  {
    id: "advi",
    name: "ADVI",
    aliases: ["advi", "advi group"],
    roles: ["Trainee Software Engineer", "Associate Engineer", "Analyst Trainee"],
    rounds: [
      "Aptitude & Reasoning Assessment",
      "Technical / Coding Round",
      "Technical Interview",
      "HR Interview",
    ],
    description: "ADVI campus recruitment for entry-level engineering and technology roles.",
  },
  {
    id: "prerana",
    name: "Prerana",
    aliases: ["prerana", "prerana infotech"],
    roles: ["Junior Software Engineer", "Associate Developer", "Trainee Engineer"],
    rounds: [
      "Aptitude & Verbal Assessment",
      "Technical & Coding Test",
      "Technical Interview",
      "HR Interview",
    ],
    description: "Prerana campus hiring for fresher software development and engineering trainees.",
  },
];

/**
 * Finds matching company configuration by company name, alias, or slug.
 */
export function findCompanyConfig(query: string): CompanyPlacementConfig | undefined {
  if (!query) return undefined;
  const q = query.trim().toLowerCase();
  return SUPPORTED_RESEARCH_COMPANIES.find(
    (c) => c.id === q || c.name.toLowerCase() === q || c.aliases.some((alias) => alias.toLowerCase() === q || q.includes(alias.toLowerCase()))
  );
}

/**
 * Normalizes user/scraped company string to canonical company name.
 */
export function normalizeCompanyName(company: string): string {
  const config = findCompanyConfig(company);
  return config ? config.name : company.trim();
}
