export type CompanyBusinessType =
  | "Service-Based"
  | "Product-Based"
  | "Consulting"
  | "Hybrid";

export interface CompanyProfileData {
  key: string; // matches COMPANY_TRACKS canonicalName (e.g. "TCS", "Infosys")
  officialName: string;
  companyType: CompanyBusinessType;
  headquarters: string;
  overview: string;
  productsAndServices: string[];
  technologiesAndDomains: string[];
  industriesAndClients: {
    industries: string[];
    clientsNote: string;
  };
  fresherRoles: string[];
  recruitmentRounds: Array<{
    step: string;
    title: string;
    focus: string;
  }>;
  technicalPrepTopics: string[];
  hrQuestions: Array<{
    question: string;
    sampleAnswer: string;
  }>;
  sources: Array<{
    label: string;
    url: string;
  }>;
  lastVerified: string;
}

export const COMPANY_PROFILES: CompanyProfileData[] = [
  {
    key: "TCS",
    officialName: "Tata Consultancy Services (TCS)",
    companyType: "Service-Based",
    headquarters: "Mumbai, India",
    overview:
      "Tata Consultancy Services is a global IT services, consulting, and business solutions organization and part of the Tata Group. Its All India NQT hiring framework recruits engineering graduates across Ninja, Digital, and Prime cadres.",
    productsAndServices: [
      "Enterprise IT Consulting & Application Development",
      "TCS BaNCS (Financial Services Platform)",
      "TCS iON (Digital Assessment & Learning Platform)",
      "Cloud Transformation, Data Analytics & Managed Services",
    ],
    technologiesAndDomains: [
      "Java, Python, C/C++, Full-Stack Web",
      "Cloud (AWS, Azure, GCP)",
      "Enterprise Databases & SQL",
      "AI/ML & Enterprise Automation",
    ],
    industriesAndClients: {
      industries: ["Banking & Financial Services", "Retail & CPG", "Telecom", "Manufacturing", "Healthcare"],
      clientsNote:
        "Serves global Fortune 500 enterprises across 50+ countries; individual client contracts are generally confidential unless publicly announced.",
    },
    fresherRoles: ["TCS Ninja", "TCS Digital", "TCS Prime", "TCS ASE-T", "TCS Smart Hiring"],
    recruitmentRounds: [
      { step: "Round 1", title: "Foundation Cognitive Assessment", focus: "Numerical, Reasoning & Verbal Ability" },
      { step: "Round 2", title: "Advanced Section & Coding", focus: "Advanced Quantitative/Logic + 2 Coding Problems" },
      { step: "Round 3", title: "Technical Interview", focus: "DSA, OOPs, DBMS, OS & Project Architecture" },
      { step: "Round 4", title: "HR & Managerial Interview", focus: "Behavioral Scenarios, Ethics & Relocation Readiness" },
    ],
    technicalPrepTopics: [
      "Arrays, Strings & Hashing fundamentals",
      "OOPs in Java/C++ (Inheritance, Polymorphism, Interfaces)",
      "SQL Joins, Normalization & B+ Tree Indexing",
      "OS Deadlocks, Processes vs Threads & SDLC basics",
    ],
    hrQuestions: [
      {
        question: "Why do you want to join TCS over other IT firms?",
        sampleAnswer:
          "Highlight Tata Group's ethical reputation, TCS's global enterprise scale across diverse industries, and your interest in structured upskilling pathways such as Wings 1 to grow from foundational delivery into Digital or Cloud engineering.",
      },
      {
        question: "Are you comfortable with relocation and supporting global client shifts?",
        sampleAnswer:
          "Confirm full flexibility for relocation and project shift timings, framing early-career mobility as an opportunity to collaborate with global teams and gain production exposure.",
      },
    ],
    sources: [
      { label: "TCS All India NQT Official Portal", url: "https://www.tcs.com/careers/india/tcs-all-india-nqt-hiring" },
      { label: "GeeksforGeeks TCS Experiences", url: "https://www.geeksforgeeks.org/tcs-interview-experience/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "Infosys",
    officialName: "Infosys Limited",
    companyType: "Service-Based",
    headquarters: "Bengaluru, India",
    overview:
      "Infosys is a global leader in next-generation digital services and consulting. Fresher hiring runs through campus drives, InfyTQ, and HackWithInfy for Systems Engineer, DSE, and Specialist Programmer tracks.",
    productsAndServices: [
      "Infosys Finacle (Core Banking Suite)",
      "Infosys Topaz (AI-first Services)",
      "Infosys Cobalt (Cloud Services)",
      "Custom Application Modernization & QA",
    ],
    technologiesAndDomains: [
      "Java, Python, TypeScript & Full-Stack",
      "DBMS, SQL & Data Engineering",
      "Cloud Native & Microservices",
      "Algorithms & Competitive Coding (DSE/SP)",
    ],
    industriesAndClients: {
      industries: ["Financial Services", "Retail", "Energy & Utilities", "Manufacturing", "Life Sciences"],
      clientsNote:
        "Works with global enterprise clients across North America, Europe, and APAC; specific client names are generally confidential.",
    },
    fresherRoles: [
      "Systems Engineer (SE)",
      "Digital Specialist Engineer (DSE)",
      "Specialist Programmer (SP)",
      "Operations Executive (OE)",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Online Assessment", focus: "Reasoning, Mathematical Ability, Verbal & Pseudocode" },
      { step: "Round 2", title: "Puzzle / Coding Round", focus: "Puzzle Solving (SE) or Hands-on DSA Coding (DSE/SP)" },
      { step: "Round 3", title: "Technical Interview", focus: "Core CS (DBMS, OOPs), Coding & Final-Year Project" },
      { step: "Round 4", title: "HR Interview", focus: "Communication, Adaptability & Career Goals" },
    ],
    technicalPrepTopics: [
      "Pseudocode tracing (loops, recursion, bitwise operators)",
      "Dynamic Programming & Trees (essential for DSE/SP)",
      "SQL Queries (GROUP BY, HAVING, Subqueries)",
      "OOPs concepts and SDLC / Agile basics",
    ],
    hrQuestions: [
      {
        question: "Tell me about a challenging technical bug in your project and how you fixed it.",
        sampleAnswer:
          "Use the STAR structure: describe the project context, the exact symptom/root cause you isolated via logs or debugging, the fix you implemented, and the measurable improvement.",
      },
      {
        question: "How do you keep your technical skills updated?",
        sampleAnswer:
          "Mention structured practice in DSA and system fundamentals, building end-to-end projects, and reading official documentation.",
      },
    ],
    sources: [
      { label: "Infosys Careers", url: "https://www.infosys.com/careers.html" },
      { label: "GeeksforGeeks Infosys Experiences", url: "https://www.geeksforgeeks.org/infosys-interview-experience/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "Cognizant",
    officialName: "Cognizant Technology Solutions",
    companyType: "Service-Based",
    headquarters: "Teaneck, New Jersey, USA (Major Delivery in India)",
    overview:
      "Cognizant provides IT services, digital engineering, and consulting globally. Campus recruitment is organized into GenC, GenC Elevate, GenC Pro, and GenC Next tiers based on coding and technical depth.",
    productsAndServices: [
      "Digital Engineering & Cloud Modernization",
      "Enterprise Application Services (SAP, Salesforce, ServiceNow)",
      "Data, AI & Quality Engineering",
      "Industry-Specific Healthcare & Financial Platforms",
    ],
    technologiesAndDomains: [
      "Java, C#, Python, SQL",
      "Web Development & REST APIs",
      "Cloud Platforms & Automation Testing",
      "Data Structures & Pseudocode",
    ],
    industriesAndClients: {
      industries: ["Healthcare & Life Sciences", "Banking & Insurance", "Retail", "Communications & Media"],
      clientsNote:
        "Supports enterprise clients worldwide; individual client portfolios are not publicly enumerated for campus drives.",
    },
    fresherRoles: [
      "GenC",
      "GenC Elevate",
      "GenC Pro",
      "GenC Next",
      "Programmer Analyst Trainee (PAT)",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Communication & Aptitude", focus: "English Grammar, Reading & Quantitative/Logical" },
      { step: "Round 2", title: "Technical & Coding", focus: "Pseudocode, SQL/DBMS + Coding (higher for Elevate/Next)" },
      { step: "Round 3", title: "Technical Interview", focus: "Programming Fundamentals, Projects & Core CS" },
      { step: "Round 4", title: "HR Interview", focus: "Role Fit, Flexibility & Teamwork" },
    ],
    technicalPrepTopics: [
      "Java/Python syntax, collections & exception handling",
      "SQL joins, aggregate functions & basic database design",
      "Arrays, Strings & basic sorting/searching",
      "Explain your resume projects clearly end-to-end",
    ],
    hrQuestions: [
      {
        question: "Are you willing to learn a technology stack different from your college projects?",
        sampleAnswer:
          "Express enthusiasm for learning new enterprise stacks, explaining how strong CS fundamentals help you pick up new frameworks quickly.",
      },
      {
        question: "How do you handle tight deadlines in a team project?",
        sampleAnswer:
          "Describe breaking tasks into milestones, communicating blockers early, and prioritizing core deliverables first.",
      },
    ],
    sources: [
      { label: "Cognizant Global Careers", url: "https://careers.cognizant.com/global/en" },
      { label: "GeeksforGeeks Cognizant Experiences", url: "https://www.geeksforgeeks.org/cognizant-interview-experience/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "IBM",
    officialName: "International Business Machines (IBM)",
    companyType: "Hybrid",
    headquarters: "Armonk, New York, USA (Major Labs & Consulting in India)",
    overview:
      "IBM combines hybrid cloud and AI software products with global technology consulting. In India, IBM hires freshers for Associate System Engineer (IBM Consulting) and software developer roles across its labs.",
    productsAndServices: [
      "Red Hat OpenShift & Hybrid Cloud",
      "IBM watsonx (Enterprise AI & Data Platform)",
      "IBM Z Mainframe & Enterprise Infrastructure",
      "IBM Consulting Services",
    ],
    technologiesAndDomains: [
      "Java, Python, C++, Go",
      "Linux, Containers & Cloud Native",
      "SQL, Distributed Systems & Security",
      "AI/ML & Enterprise Integration",
    ],
    industriesAndClients: {
      industries: ["Banking & Financial Markets", "Telecommunications", "Government", "Healthcare", "Energy"],
      clientsNote:
        "Serves global enterprise and public-sector clients; specific customer lists depend on public case studies.",
    },
    fresherRoles: [
      "Associate System Engineer (ASE)",
      "Software Developer Trainee",
      "Application Developer",
      "Cloud & Data Associate",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Cognitive & English Assessment", focus: "Problem Solving, Logic & Language Proficiency" },
      { step: "Round 2", title: "Coding Assessment", focus: "HackerRank Algorithmic & String/Array Coding" },
      { step: "Round 3", title: "Technical Interview", focus: "DSA, OOPs, OS, Networking & Project Deep Dive" },
      { step: "Round 4", title: "HR & Values Interview", focus: "Growth Mindset, Collaboration & Ethics" },
    ],
    technicalPrepTopics: [
      "String parsing, arrays & time-complexity optimization",
      "Operating Systems (processes, memory, synchronization)",
      "Computer Networks (HTTP, TCP/IP, DNS) & REST APIs",
      "OOPs, DBMS & Linux command-line basics",
    ],
    hrQuestions: [
      {
        question: "What interests you about IBM's hybrid cloud and AI direction?",
        sampleAnswer:
          "Reference IBM's focus on open hybrid cloud (Red Hat) and enterprise AI (watsonx), connecting it to your interest in scalable, reliable software engineering.",
      },
      {
        question: "Describe a time you resolved a disagreement with a teammate.",
        sampleAnswer:
          "Focus on listening objectively, comparing trade-offs with data or prototypes, and aligning on the best outcome for the project.",
      },
    ],
    sources: [
      { label: "IBM India Careers", url: "https://www.ibm.com/in-en/careers" },
      { label: "GeeksforGeeks IBM Experiences", url: "https://www.geeksforgeeks.org/ibm-interview-experience/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "HCLTech",
    officialName: "HCLTech (HCL Technologies)",
    companyType: "Service-Based",
    headquarters: "Noida, India",
    overview:
      "HCLTech is a global technology company delivering digital, engineering, cloud, and AI-powered services, along with enterprise software products through HCLSoftware.",
    productsAndServices: [
      "Digital Foundation & Hybrid Cloud Services",
      "Engineering and R&D Services (ERS)",
      "Application Modernization & Cybersecurity",
      "HCLSoftware Enterprise Products",
    ],
    technologiesAndDomains: [
      "C, C++, Java, Python",
      "Networking, Linux & Infrastructure",
      "DBMS, SQL & Web Technologies",
      "Embedded & Engineering Software",
    ],
    industriesAndClients: {
      industries: ["Financial Services", "Manufacturing", "Life Sciences", "Telecom & Media", "Public Services"],
      clientsNote:
        "Partners with global enterprises across 60+ countries; individual client accounts are confidential.",
    },
    fresherRoles: [
      "Graduate Trainee Engineer",
      "Associate Software Engineer",
      "Software Engineer",
      "Design & Development Trainee",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Aptitude & Verbal Test", focus: "Quantitative, Logical Reasoning & English" },
      { step: "Round 2", title: "Technical & Coding", focus: "C/Java MCQs, Debugging & Basic Coding" },
      { step: "Round 3", title: "Technical Interview", focus: "Core Programming, DBMS, OS & Projects" },
      { step: "Round 4", title: "HR Interview", focus: "Career Motivation, Shifts & Relocation" },
    ],
    technicalPrepTopics: [
      "C/C++ pointers, memory & output-tracing questions",
      "Core Java OOPs and exception handling",
      "SQL basics and normalization",
      "OSI model, TCP vs UDP & basic Linux",
    ],
    hrQuestions: [
      {
        question: "Why do you want to start your career at HCLTech?",
        sampleAnswer:
          "Emphasize HCLTech's strong engineering & R&D heritage alongside digital/cloud services, which provides broad learning opportunities for freshers.",
      },
      {
        question: "What are your key strengths as a fresh graduate?",
        sampleAnswer:
          "Pair a technical strength (e.g., structured debugging or strong CS basics) with a collaborative habit backed by a project example.",
      },
    ],
    sources: [
      { label: "HCLTech Careers", url: "https://www.hcltech.com/careers" },
      { label: "GeeksforGeeks HCL Experiences", url: "https://www.geeksforgeeks.org/hcl-interview-experience/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "Mphasis",
    officialName: "Mphasis Limited",
    companyType: "Service-Based",
    headquarters: "Bengaluru, India",
    overview:
      "Mphasis is an applied technology services company focusing on cloud, cognitive solutions, and application modernization, particularly for banking, financial services, and insurance enterprises.",
    productsAndServices: [
      "Cloud & Cognitive Application Services",
      "Next-Gen Infrastructure & Cybersecurity",
      "Digital Transformation & Data Engineering",
      "Quality Assurance & Automation",
    ],
    technologiesAndDomains: [
      "Java, Python, C#, SQL",
      "Cloud Computing & DevOps",
      "Web Applications & Microservices",
      "English Communication (SVAR)",
    ],
    industriesAndClients: {
      industries: ["Banking & Capital Markets", "Insurance", "Logistics", "Healthcare"],
      clientsNote:
        "Primarily serves global BFSI and enterprise clients; specific client names are confidential.",
    },
    fresherRoles: [
      "Associate Software Engineer",
      "Specialty Software Engineer Trainee",
      "Trainee Software Engineer",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Aptitude & CS Assessment", focus: "AMCAT/CoCubes Quant, Logic & Programming MCQs" },
      { step: "Round 2", title: "SVAR Communication Test", focus: "Spoken English, Pronunciation & Comprehension" },
      { step: "Round 3", title: "Technical Interview", focus: "Java/C++, SQL, OOPs & Academic Projects" },
      { step: "Round 4", title: "HR Interview", focus: "Communication Clarity & Service Agreement Readiness" },
    ],
    technicalPrepTopics: [
      "Core Java / C++ syntax and OOPs principles",
      "Basic data structures (Arrays, Strings, Linked Lists)",
      "SQL queries and DBMS ACID properties",
      "Clear spoken explanation of your final-year project",
    ],
    hrQuestions: [
      {
        question: "How do you ensure clear communication when working with non-technical stakeholders?",
        sampleAnswer:
          "Explain that you avoid jargon, focus on user impact and timelines, and confirm shared understanding with brief written summaries.",
      },
      {
        question: "Are you open to working across different locations and shifts?",
        sampleAnswer:
          "Confirm openness to relocation and shift schedules as required by client delivery.",
      },
    ],
    sources: [
      { label: "Mphasis Careers", url: "https://www.mphasis.com/home/careers.html" },
      { label: "GeeksforGeeks Mphasis Experiences", url: "https://www.geeksforgeeks.org/mphasis-interview-experience/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "ITC Infotech",
    officialName: "ITC Infotech India Limited",
    companyType: "Service-Based",
    headquarters: "Bengaluru, India",
    overview:
      "ITC Infotech is a global technology services and solutions provider and a wholly owned subsidiary of ITC Limited, combining domain expertise with digital engineering and enterprise IT.",
    productsAndServices: [
      "Digital Experience & Enterprise Applications",
      "Data & Analytics Solutions",
      "Cloud Infrastructure & Cybersecurity",
      "PLM, Supply Chain & Hospitality Tech",
    ],
    technologiesAndDomains: [
      "Java, .NET, Python, JavaScript",
      "Enterprise ERP / CRM & Cloud",
      "SQL, Data Warehousing & BI",
      "Software Testing & Automation",
    ],
    industriesAndClients: {
      industries: ["Consumer Packaged Goods", "Hospitality", "Banking & Financial Services", "Manufacturing", "Healthcare"],
      clientsNote:
        "Parent group is ITC Limited alongside global enterprise customers; specific external client contracts are confidential.",
    },
    fresherRoles: [
      "Associate IT Consultant",
      "Graduate Engineer Trainee (GET)",
      "Software Engineer Trainee",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Online Aptitude Test", focus: "Quantitative, Logical & Verbal Reasoning" },
      { step: "Round 2", title: "Technical & Coding", focus: "CS Fundamentals + Problem-Solving Coding" },
      { step: "Round 3", title: "Technical Interview", focus: "OOPs, DBMS, Coding Logic & Projects" },
      { step: "Round 4", title: "HR Interview", focus: "Cultural Alignment, Learning Agility & Mobility" },
    ],
    technicalPrepTopics: [
      "OOPs (Abstraction, Encapsulation, Inheritance, Polymorphism)",
      "DBMS normalization, keys & SQL queries",
      "Basic programming logic (loops, arrays, string manipulation)",
      "SDLC models and software testing fundamentals",
    ],
    hrQuestions: [
      {
        question: "What attracts you to an Associate IT Consultant role at ITC Infotech?",
        sampleAnswer:
          "Highlight the blend of technical engineering and business-domain problem solving, plus the stability and governance values of the ITC group.",
      },
      {
        question: "How do you handle feedback when your code or approach is critiqued?",
        sampleAnswer:
          "Explain that you welcome constructive review as the fastest way to catch blind spots and improve code quality.",
      },
    ],
    sources: [
      { label: "ITC Infotech Careers", url: "https://www.itcinfotech.com/careers/" },
      { label: "GeeksforGeeks ITC Infotech Experiences", url: "https://www.geeksforgeeks.org/itc-infotech-interview-experience/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "AutoRABIT",
    officialName: "AutoRABIT",
    companyType: "Product-Based",
    headquarters: "San Ramon, California, USA (Engineering Center in Hyderabad, India)",
    overview:
      "AutoRABIT is a product-based SaaS company building DevSecOps, CI/CD, backup/recovery, and static code analysis platforms specifically for Salesforce and enterprise cloud ecosystems.",
    productsAndServices: [
      "ARM (Automated Release Management / CI/CD for Salesforce)",
      "CodeScan (Static Code Analysis & Security)",
      "Vault (Data Backup & Recovery)",
      "Record Migrator & Test Automation",
    ],
    technologiesAndDomains: [
      "Java, Python, Apex, JavaScript",
      "Git, CI/CD Pipelines & DevSecOps",
      "Salesforce Platform & Cloud APIs",
      "QA Automation & Distributed Data Backup",
    ],
    industriesAndClients: {
      industries: ["Enterprise SaaS", "Financial Services", "Healthcare", "Technology"],
      clientsNote:
        "Serves global enterprise Salesforce teams; individual customer logos are governed by public case studies.",
    },
    fresherRoles: [
      "Trainee Software Engineer",
      "Associate Salesforce Developer",
      "QA Automation Trainee",
      "DevOps Trainee",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Aptitude & Core Programming", focus: "Logical Reasoning, Java/Python & DSA MCQs" },
      { step: "Round 2", title: "Machine Coding / HackerEarth", focus: "Hands-on Problem Solving & Clean Code" },
      { step: "Round 3", title: "Technical Interview", focus: "DSA, OOPs, Git/CI-CD Concepts & Projects" },
      { step: "Round 4", title: "HR & Culture Fit", focus: "Product Mindset, Ownership & Collaboration" },
    ],
    technicalPrepTopics: [
      "Core Java / Python & Object-Oriented Design",
      "Git branching, merge conflicts & CI/CD pipeline basics",
      "Data structures (HashMaps, Stacks, Trees) & debugging",
      "REST APIs, JSON & automated testing concepts",
    ],
    hrQuestions: [
      {
        question: "Why do you want to work in a DevSecOps / product engineering company?",
        sampleAnswer:
          "Mention your interest in building developer tools, release automation, and shipping reliable software products where code quality directly impacts enterprise customers.",
      },
      {
        question: "Tell us about a time you automated a repetitive task.",
        sampleAnswer:
          "Share any script, build check, or workflow improvement you created during college projects or hackathons.",
      },
    ],
    sources: [
      { label: "AutoRABIT Official Website", url: "https://www.autorabit.com/" },
      { label: "AutoRABIT HackerEarth Hiring", url: "https://www.hackerearth.com/challenges/hiring/autorabit-hiring-challenge/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "Robosoft Technologies",
    officialName: "Robosoft Technologies",
    companyType: "Service-Based",
    headquarters: "Udupi, Karnataka, India (Global Offices)",
    overview:
      "Robosoft Technologies is a digital experiences and engineering services company specializing in mobile apps, web platforms, UX design, cloud engineering, and enterprise digital transformation.",
    productsAndServices: [
      "Mobile App Engineering (iOS, Android, Cross-Platform)",
      "Full-Stack Web & Cloud Engineering",
      "UI/UX Design & Digital Strategy",
      "Data Analytics & QA Engineering",
    ],
    technologiesAndDomains: [
      "Swift, Kotlin, React Native, Flutter",
      "Java, Node.js, React, Python",
      "Cloud (AWS/Azure) & REST/GraphQL APIs",
      "Data Structures & OOPs",
    ],
    industriesAndClients: {
      industries: ["Media & Entertainment", "BFSI", "Retail & E-Commerce", "Healthcare", "Automotive"],
      clientsNote:
        "Builds consumer-facing and enterprise digital products globally; specific client engagements vary by public portfolio.",
    },
    fresherRoles: [
      "Trainee Software Engineer (Mobile)",
      "Trainee Software Engineer (Web & Backend)",
      "Associate Software Engineer",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Technical & Aptitude Test", focus: "Quant, Logic & Programming Fundamentals" },
      { step: "Round 2", title: "Hands-on DSA Coding", focus: "Arrays, Strings & Problem Solving" },
      { step: "Round 3", title: "Technical Interview", focus: "DSA, OOPs, Mobile/Web Fundamentals & Projects" },
      { step: "Round 4", title: "HR Evaluation", focus: "Communication, Curiosity & Team Fit" },
    ],
    technicalPrepTopics: [
      "OOPs, memory management & asynchronous programming basics",
      "Arrays, Strings, Linked Lists & Hashing",
      "HTTP lifecycle, REST APIs & frontend/mobile state concepts",
      "Walkthrough of live apps or web projects you built",
    ],
    hrQuestions: [
      {
        question: "What excites you about building user-facing mobile or web applications?",
        sampleAnswer:
          "Discuss balancing clean backend/state logic with responsive UI and performance so end users get a seamless experience.",
      },
      {
        question: "How do you prioritize tasks when learning a new framework on the job?",
        sampleAnswer:
          "Explain starting with official docs, building a minimal working prototype, and verifying edge cases with tests.",
      },
    ],
    sources: [
      { label: "Robosoft Technologies Official", url: "https://www.robosoftin.com/" },
      { label: "GeeksforGeeks Robosoft Experiences", url: "https://www.geeksforgeeks.org/robosoft-technologies-interview-experience/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "Mu Sigma",
    officialName: "Mu Sigma",
    companyType: "Consulting",
    headquarters: "Bengaluru, India",
    overview:
      "Mu Sigma is a decision sciences and big data analytics consulting firm that helps enterprises solve complex business problems using mathematics, behavioral science, and technology.",
    productsAndServices: [
      "Decision Sciences & Business Analytics Consulting",
      "muPDNA & Art of Problem Solving Frameworks",
      "Data Engineering, Predictive Modeling & BI",
    ],
    technologiesAndDomains: [
      "SQL, Python, R",
      "Statistics, Probability & Data Interpretation",
      "Data Visualization & Business Case Synthesis",
      "Pseudocode & Algorithmic Logic",
    ],
    industriesAndClients: {
      industries: ["Retail & CPG", "Healthcare & Pharma", "Banking & Insurance", "Technology & Telecom"],
      clientsNote:
        "Advises Fortune 500 enterprises on analytics and decision-making; individual client names are generally confidential.",
    },
    fresherRoles: [
      "Trainee Decision Scientist (TDS)",
      "Associate Decision Scientist",
      "Junior Data Analyst",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "muApt Assessment", focus: "Quant, Data Interpretation, Puzzles & Verbal" },
      { step: "Round 2", title: "Pseudo-Code & Synthesis", focus: "Logic Tracing & Structured Problem Synthesis" },
      { step: "Round 3", title: "GD / Video Pitch", focus: "Communication, Guesstimates & Analytical Clarity" },
      { step: "Round 4", title: "Technical & HR Interview", focus: "SQL, Python/Stats, Puzzles & Business Thinking" },
    ],
    technicalPrepTopics: [
      "Probability, Permutations, Puzzles & Guesstimates",
      "SQL aggregations, window/group queries & joins",
      "Basic statistics (mean, variance, correlation, hypothesis intuition)",
      "Structured frameworks to break down ambiguous business problems",
    ],
    hrQuestions: [
      {
        question: "Why Decision Sciences instead of a traditional software development role?",
        sampleAnswer:
          "Explain your interest in combining coding and data analysis with real-world business reasoning to guide measurable decisions.",
      },
      {
        question: "How would you approach a problem with incomplete data?",
        sampleAnswer:
          "Describe stating explicit assumptions, identifying proxy metrics, validating sensitivity, and iterating as new data arrives.",
      },
    ],
    sources: [
      { label: "Mu Sigma Careers", url: "https://www.mu-sigma.com/careers" },
      { label: "GeeksforGeeks Mu Sigma Experiences", url: "https://www.geeksforgeeks.org/mu-sigma-interview-experience/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "CrimsonLogic",
    officialName: "CrimsonLogic",
    companyType: "Hybrid",
    headquarters: "Singapore (Engineering Centers in India)",
    overview:
      "CrimsonLogic is a global digital government and trade facilitation technology company that builds e-government, customs/trade, judiciary, and enterprise workflow platforms.",
    productsAndServices: [
      "e-Government & Citizen Service Portals",
      "Trade Facilitation & Customs Platforms (TradeNet heritage)",
      "Digital Judiciary & Case Management Systems",
      "Enterprise Integration & Managed Services",
    ],
    technologiesAndDomains: [
      "Java, Spring Boot, .NET, JavaScript",
      "Relational Databases (Oracle, PostgreSQL, SQL Server)",
      "Enterprise Web Security & Microservices",
      "QA Automation & System Integration",
    ],
    industriesAndClients: {
      industries: ["Public Sector & e-Government", "Global Trade & Logistics", "Legal / Judiciary"],
      clientsNote:
        "Primarily serves government agencies, port/customs authorities, and trade bodies globally; specific contract details depend on public releases.",
    },
    fresherRoles: [
      "Associate Software Engineer",
      "Junior Software Developer",
      "Associate QA Engineer",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Online Aptitude & Technical", focus: "Quant, Logic & CS Fundamentals" },
      { step: "Round 2", title: "Coding & Problem Solving", focus: "DSA & String/Array Implementations" },
      { step: "Round 3", title: "Technical Interview", focus: "Java/OOPs, DBMS/SQL & Project Architecture" },
      { step: "Round 4", title: "HR Interview", focus: "Stability, Communication & Team Fit" },
    ],
    technicalPrepTopics: [
      "Core Java, OOPs & Collections framework",
      "SQL queries, transactions (ACID) & normalization",
      "Basic Data Structures (Arrays, Stacks, Queues, Linked Lists)",
      "Web application security & REST API fundamentals",
    ],
    hrQuestions: [
      {
        question: "What interests you about building digital government and trade platforms?",
        sampleAnswer:
          "Highlight the high societal and economic impact of reliable public-sector systems where security, correctness, and uptime truly matter.",
      },
      {
        question: "How do you test your code before submitting it?",
        sampleAnswer:
          "Describe checking boundary inputs, null/empty cases, and writing unit or integration checks to verify expected behavior.",
      },
    ],
    sources: [
      { label: "CrimsonLogic Official", url: "https://www.crimsonlogic.com/" },
      { label: "Dataford CrimsonLogic Experience", url: "https://dataford.io/interview-experience/crimsonlogic/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "Sasken Communication",
    officialName: "Sasken Technologies (Sasken Communication)",
    companyType: "Service-Based",
    headquarters: "Bengaluru, India",
    overview:
      "Sasken Technologies is a specialist engineering R&D and digital product engineering company known for embedded systems, automotive electronics, telecom/5G, and semiconductor software.",
    productsAndServices: [
      "Embedded Systems & Firmware Engineering",
      "Automotive Infotainment, ADAS & Connected Vehicle Software",
      "5G / Telecom Protocol & Networking Engineering",
      "Android / Linux BSP & Device Engineering",
    ],
    technologiesAndDomains: [
      "C, C++, Embedded C",
      "RTOS, Embedded Linux & Device Drivers",
      "Computer Networks, TCP/IP & Telecom Protocols",
      "Data Structures & Bitwise Manipulation",
    ],
    industriesAndClients: {
      industries: ["Automotive", "Semiconductors", "Telecommunications", "Industrial & Consumer Electronics"],
      clientsNote:
        "Partners with global OEMs, Tier-1 automotive suppliers, and chipset vendors; specific client programs are confidential.",
    },
    fresherRoles: [
      "Associate Software Engineer (Embedded)",
      "Associate Software Engineer (Automotive)",
      "Software Engineer Trainee (Telecom)",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Technical Aptitude", focus: "C/C++, Pointers, OS, Digital Logic & Quant" },
      { step: "Round 2", title: "Hands-on Coding", focus: "C/C++ Bitwise, Pointers & DSA Problems" },
      { step: "Round 3", title: "Technical Interview", focus: "C Internals, Memory Layout, RTOS/OS & Networking" },
      { step: "Round 4", title: "HR Interview", focus: "Interest in Embedded/Core Tech & Mobility" },
    ],
    technicalPrepTopics: [
      "C Pointers, volatile/const/static keywords & memory segments",
      "Bitwise operations, endianness & struct padding",
      "Operating Systems (interrupts, mutexes, semaphores, scheduling)",
      "OSI/TCP-IP layers and socket programming basics",
    ],
    hrQuestions: [
      {
        question: "Why do you prefer core/embedded engineering over pure web development?",
        sampleAnswer:
          "Explain your interest in low-level systems, hardware-software interaction, deterministic performance, and real-world automotive/telecom impact.",
      },
      {
        question: "How do you debug a crash such as a segmentation fault?",
        sampleAnswer:
          "Explain checking pointer initialization, array bounds, memory allocation/free lifecycles, and using debuggers/logs to isolate the offending frame.",
      },
    ],
    sources: [
      { label: "Sasken Technologies Official", url: "https://www.sasken.com/" },
      { label: "IndiaBIX Sasken Experiences", url: "https://www.indiabix.com/placement-papers/sasken/4579" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "Deloitte",
    officialName: "Deloitte (Deloitte USI / India)",
    companyType: "Consulting",
    headquarters: "Global Network (Major Offices in Hyderabad, Bengaluru, Mumbai, Gurugram)",
    overview:
      "Deloitte is one of the Big Four professional services networks, delivering technology consulting, cloud engineering, risk advisory, and enterprise transformation through Deloitte India and Deloitte US-India (USI).",
    productsAndServices: [
      "Technology Consulting & Enterprise Cloud Transformation",
      "Risk, Cyber & Financial Advisory",
      "ERP Implementation (SAP, Oracle, Workday)",
      "Data Analytics & AI Strategy",
    ],
    technologiesAndDomains: [
      "Python, Java, SQL",
      "Cloud Platforms & Enterprise SaaS",
      "Data Analytics, Visualization & Business Analysis",
      "Business Communication & Case Problem Solving",
    ],
    industriesAndClients: {
      industries: ["Financial Services", "Consumer & Retail", "Life Sciences & Healthcare", "Energy & Public Sector"],
      clientsNote:
        "Advises global enterprises and government bodies; client engagements are strictly confidential.",
    },
    fresherRoles: [
      "Analyst",
      "Associate Analyst",
      "Business Technology Analyst (BTA)",
      "Consultant Trainee",
    ],
    recruitmentRounds: [
      { step: "Round 1", title: "Aptitude & Versant Communication", focus: "Quant, Logic, Programming MCQ & Spoken English" },
      { step: "Round 2", title: "JAM / Case Study / Group Activity", focus: "Structured Communication & Business Case Reasoning" },
      { step: "Round 3", title: "Technical Interview", focus: "Resume Projects, SQL/DBMS, OOPs & Tech Awareness" },
      { step: "Round 4", title: "Director / HR Interview", focus: "Leadership, Consulting Mindset & Culture Fit" },
    ],
    technicalPrepTopics: [
      "Resume deep-dive: architecture, impact & trade-offs of your projects",
      "DBMS, SQL queries & basic Python/Java OOPs",
      "Guesstimates and structured business-technology case studies",
      "Clear, concise verbal articulation (Versant & JAM prep)",
    ],
    hrQuestions: [
      {
        question: "Why consulting and why Deloitte specifically?",
        sampleAnswer:
          "Connect your interest in solving diverse business-technology problems across industries with Deloitte's collaborative culture and learning ecosystem.",
      },
      {
        question: "Tell me about a time you took ownership in an ambiguous situation.",
        sampleAnswer:
          "Use STAR to show how you clarified goals, aligned stakeholders, and delivered a structured outcome.",
      },
    ],
    sources: [
      { label: "Deloitte India Careers", url: "https://www2.deloitte.com/in/en/careers.html" },
      { label: "GeeksforGeeks Deloitte Experiences", url: "https://www.geeksforgeeks.org/deloitte-interview-experience/" },
    ],
    lastVerified: "2026-12-03",
  },
  {
    key: "Amazon",
    officialName: "Amazon",
    companyType: "Product-Based",
    headquarters: "Seattle, Washington, USA (Major Dev Centers in Bengaluru, Hyderabad, Chennai)",
    overview:
      "Amazon is a global technology company spanning e-commerce, cloud computing (AWS), digital streaming, and AI devices. Campus hiring focuses on SDE-1 and internship tracks grounded in DSA and Leadership Principles.",
    productsAndServices: [
      "Amazon Web Services (AWS Cloud)",
      "Amazon Retail & Logistics Marketplace",
      "Prime Video, Alexa & Consumer Devices",
    ],
    technologiesAndDomains: [
      "Distributed Systems & Microservices",
      "Data Structures, Algorithms & Complexity",
      "Java, C++, Python, TypeScript",
      "AWS Cloud Infrastructure & Databases",
    ],
    industriesAndClients: {
      industries: ["E-Commerce & Logistics", "Cloud Computing (AWS)", "Digital Media", "AI & Consumer Tech"],
      clientsNote:
        "Serves millions of consumers and enterprise AWS customers globally.",
    },
    fresherRoles: ["SDE-1", "SDE Intern", "Cloud Support Associate"],
    recruitmentRounds: [
      { step: "Round 1", title: "Online Assessment", focus: "2 DSA Coding Problems + Work Simulation / Leadership Principles" },
      { step: "Round 2", title: "Technical Rounds (2–3)", focus: "Live DSA Coding, Time/Space Complexity & Core CS" },
      { step: "Round 3", title: "Bar Raiser / LP Round", focus: "Behavioral Deep-Dive on Amazon Leadership Principles" },
    ],
    technicalPrepTopics: [
      "Trees, Graphs (BFS/DFS), Sliding Window & Two Pointers",
      "Dynamic Programming, Heaps & Hash Maps",
      "Operating Systems, Concurrency & Object-Oriented Design",
      "STAR stories mapped to Amazon's Leadership Principles",
    ],
    hrQuestions: [
      {
        question: "Tell me about a time you disagreed with a teammate or took a calculated risk.",
        sampleAnswer:
          "Use a concrete STAR story emphasizing Customer Obsession, Ownership, and data-backed decision making ('Have Backbone; Disagree and Commit').",
      },
    ],
    sources: [{ label: "Amazon Jobs", url: "https://www.amazon.jobs/" }],
    lastVerified: "2026-12-03",
  },
  {
    key: "Microsoft",
    officialName: "Microsoft Corporation",
    companyType: "Product-Based",
    headquarters: "Redmond, Washington, USA (IDC in Hyderabad, Bengaluru, Noida)",
    overview:
      "Microsoft develops enterprise and consumer software, cloud platforms (Azure), developer tools, and AI ecosystems. Campus hiring evaluates algorithmic problem solving, clean code, and systems understanding.",
    productsAndServices: [
      "Microsoft Azure Cloud Platform",
      "Microsoft 365 & Windows",
      "GitHub, VS Code & TypeScript",
    ],
    technologiesAndDomains: [
      "C++, C#, Java, Python, TypeScript",
      "Algorithms, Graphs & Binary Search",
      "Operating Systems, Concurrency & Distributed Systems",
      "Cloud & AI Infrastructure",
    ],
    industriesAndClients: {
      industries: ["Enterprise Cloud", "Developer Tools", "Productivity Software", "Gaming & AI"],
      clientsNote:
        "Serves individual developers, consumers, and global enterprise customers.",
    },
    fresherRoles: ["Software Engineer (FTE)", "SWE Intern", "Support Engineer"],
    recruitmentRounds: [
      { step: "Round 1", title: "Online Coding Assessment", focus: "2–3 Algorithmic Problems (Codility / HackerRank)" },
      { step: "Round 2", title: "Technical Rounds", focus: "DSA, Edge Cases, Clean Modular Code & CS Core" },
      { step: "Round 3", title: "AA (As Appropriate) Round", focus: "System Design Basics, Culture & Growth Mindset" },
    ],
    technicalPrepTopics: [
      "Binary Search, Trees, Graphs & Linked Lists",
      "Clean, bug-free code with thorough edge-case testing",
      "OS threads, locks, virtual memory & DBMS indexing",
    ],
    hrQuestions: [
      {
        question: "Tell me about a time you learned from a failure or bug in your project.",
        sampleAnswer:
          "Demonstrate Microsoft's Growth Mindset: own the mistake, explain what root-cause lesson you learned, and show how you prevented recurrence.",
      },
    ],
    sources: [{ label: "Microsoft Careers", url: "https://careers.microsoft.com/" }],
    lastVerified: "2026-12-03",
  },
  {
    key: "Accenture",
    officialName: "Accenture",
    companyType: "Consulting",
    headquarters: "Dublin, Ireland (Major Delivery Centers across India)",
    overview:
      "Accenture is a global professional services and technology consulting firm providing strategy, digital, cloud, and operations services across industries.",
    productsAndServices: [
      "Technology Consulting & Cloud First Services",
      "Application Development & Enterprise Platforms",
      "Security, Data & AI Services",
    ],
    technologiesAndDomains: [
      "Java, Python, Cloud, SQL",
      "Pseudocode, Networking & Cloud Basics",
      "Communication & Agile Delivery",
    ],
    industriesAndClients: {
      industries: ["Communications & Media", "Financial Services", "Health & Public Service", "Products & Resources"],
      clientsNote:
        "Serves global Fortune Global 500 clients; individual client contracts are confidential.",
    },
    fresherRoles: ["Associate Software Engineer (ASE)", "Full Stack Engineer (FSE)"],
    recruitmentRounds: [
      { step: "Round 1", title: "Cognitive & Technical Assessment", focus: "Aptitude, Pseudocode, Networking & Cloud MCQs" },
      { step: "Round 2", title: "Coding Assessment", focus: "2 Programming Problems" },
      { step: "Round 3", title: "Communication Assessment", focus: "Spoken English & Comprehension" },
      { step: "Round 4", title: "Technical + HR Interview", focus: "Project Walkthrough, Basics & Behavioral Fit" },
    ],
    technicalPrepTopics: [
      "Pseudocode output tracing & common algorithms",
      "Basic cloud concepts (IaaS/PaaS/SaaS) and networking",
      "Clear walkthrough of college projects and team roles",
    ],
    hrQuestions: [
      {
        question: "How do you adapt when project requirements change mid-way?",
        sampleAnswer:
          "Explain staying calm, clarifying the updated scope, estimating impact, and collaborating with teammates to reprioritize.",
      },
    ],
    sources: [{ label: "Accenture India Careers", url: "https://www.accenture.com/in-en/careers" }],
    lastVerified: "2026-12-03",
  },
  {
    key: "Wipro",
    officialName: "Wipro Limited",
    companyType: "Service-Based",
    headquarters: "Bengaluru, India",
    overview:
      "Wipro is a leading global IT services, consulting, and business process services company. Fresher hiring runs through Wipro Elite (NLTH) and Turbo engineering tracks.",
    productsAndServices: [
      "IT Consulting & Application Services",
      "Cloud, Cybersecurity & Data Analytics",
      "Engineering & R&D Services",
    ],
    technologiesAndDomains: [
      "Java, C, C++, Python, SQL",
      "Data Structures & String Manipulation",
      "Quantitative Aptitude & Written Communication",
    ],
    industriesAndClients: {
      industries: ["Banking & Financial Services", "Consumer & Retail", "Energy", "Healthcare", "Manufacturing"],
      clientsNote:
        "Serves global enterprise clients; specific client engagements are confidential.",
    },
    fresherRoles: ["Project Engineer (Elite)", "Turbo Engineer", "SIM / WILP Tracks"],
    recruitmentRounds: [
      { step: "Round 1", title: "Aptitude & Written Communication", focus: "Quant, Logical, Verbal & Essay Writing" },
      { step: "Round 2", title: "Coding Test", focus: "2 Programming Questions (Strings/Arrays/Logic)" },
      { step: "Round 3", title: "Technical & HR Interview", focus: "Core CS, Projects & Behavioral Readiness" },
    ],
    technicalPrepTopics: [
      "Strings, arrays & basic number problems",
      "OOPs, DBMS & SQL fundamentals",
      "Structured essay writing with clear intro, body & conclusion",
    ],
    hrQuestions: [
      {
        question: "Why do you want to join Wipro?",
        sampleAnswer:
          "Highlight Wipro's global engineering scale, training programs for fresh graduates, and your eagerness to contribute to enterprise software delivery.",
      },
    ],
    sources: [{ label: "Wipro Careers", url: "https://careers.wipro.com/" }],
    lastVerified: "2026-12-03",
  },
  {
    key: "Tata Elxsi",
    officialName: "Tata Elxsi Limited",
    companyType: "Service-Based",
    headquarters: "Bengaluru, India",
    overview:
      "Tata Elxsi is a global design and technology services company (part of the Tata Group) focused on automotive, media/broadcast, communications, and healthcare engineering.",
    productsAndServices: [
      "Embedded Product Engineering & Automotive Software",
      "Media, Broadcast & OTT Platform Engineering",
      "Healthcare & Medical Device Software",
      "Industrial Design & Digital Transformation",
    ],
    technologiesAndDomains: [
      "C, C++, Embedded C, Python",
      "Embedded Linux, RTOS, AUTOSAR",
      "Computer Vision, AI/ML & Cloud",
      "Data Structures & Core CS",
    ],
    industriesAndClients: {
      industries: ["Automotive", "Media & Communications", "Healthcare", "Consumer Electronics"],
      clientsNote:
        "Partners with global automotive OEMs, Tier-1 suppliers, and media enterprises; individual client contracts are confidential.",
    },
    fresherRoles: ["Engineer", "Embedded Software Engineer", "Associate Software Engineer"],
    recruitmentRounds: [
      { step: "Round 1", title: "Online Aptitude & Technical", focus: "Quant, Logic, C/C++ & Core CS" },
      { step: "Round 2", title: "Coding / Domain Test", focus: "Problem Solving & Domain Logic" },
      { step: "Round 3", title: "Technical Interview", focus: "C/C++, Pointers, OS & Projects" },
      { step: "Round 4", title: "HR Interview", focus: "Tata Values, Learning Agility & Mobility" },
    ],
    technicalPrepTopics: [
      "C/C++ pointers, memory allocation & bitwise operators",
      "Operating Systems, interrupts & concurrency basics",
      "Data structures (arrays, linked lists, strings)",
    ],
    hrQuestions: [
      {
        question: "Why do you want to join Tata Elxsi?",
        sampleAnswer:
          "Highlight Tata Elxsi's blend of deep engineering R&D and design-led product development within the Tata Group.",
      },
    ],
    sources: [{ label: "Tata Elxsi Careers", url: "https://www.tataelxsi.com/careers" }],
    lastVerified: "2026-12-09",
  },
  {
    key: "Idea Infinity",
    officialName: "Idea Infinity IT Solutions",
    companyType: "Service-Based",
    headquarters: "Bengaluru, India",
    overview:
      "Idea Infinity is an IT services and enterprise software solutions provider delivering custom application development, e-governance, and digital platforms.",
    productsAndServices: [
      "Enterprise Application Development & Integration",
      "Digital Governance & Workflow Solutions",
      "QA Testing & Managed IT Services",
    ],
    technologiesAndDomains: [
      "Java, JavaScript, Python, SQL",
      "Web Frameworks & REST APIs",
      "Relational Databases & Testing",
    ],
    industriesAndClients: {
      industries: ["Enterprise IT", "Public Sector & Governance", "Commercial Services"],
      clientsNote:
        "Specific client engagements and contract details are not publicly enumerated in SkillForge's verified catalog.",
    },
    fresherRoles: ["Associate Software Engineer", "Junior Software Developer", "QA Trainee"],
    recruitmentRounds: [
      { step: "Round 1", title: "Aptitude & Reasoning", focus: "Quantitative, Logical & Verbal Ability" },
      { step: "Round 2", title: "Technical / Coding", focus: "Programming Basics & SQL/DBMS" },
      { step: "Round 3", title: "Technical Interview", focus: "Projects, OOPs & Problem Solving" },
      { step: "Round 4", title: "HR Interview", focus: "Communication & Role Readiness" },
    ],
    technicalPrepTopics: [
      "OOPs concepts and core Java/Python syntax",
      "SQL queries, joins & normalization",
      "Basic arrays, strings & debugging",
    ],
    hrQuestions: [
      {
        question: "Tell us about a project you built during your degree.",
        sampleAnswer:
          "Summarize the problem solved, your specific technical contribution, and one challenge you debugged.",
      },
    ],
    sources: [{ label: "Company Catalog (Drive Pattern)", url: "https://www.skillforge.local/placement" }],
    lastVerified: "2026-12-09",
  },
  {
    key: "ADVI",
    officialName: "ADVI",
    companyType: "Service-Based",
    headquarters: "India (Drive-Dependent Location)",
    overview:
      "ADVI recruits engineering freshers through campus placement drives for entry-level software engineering, support, and technology analyst roles.",
    productsAndServices: [
      "Application Development & IT Services",
      "Software Support & Technology Operations",
    ],
    technologiesAndDomains: [
      "Core Programming (C/Java/Python)",
      "Databases & SQL",
      "Quantitative & Logical Problem Solving",
    ],
    industriesAndClients: {
      industries: ["Information Technology", "Enterprise Services"],
      clientsNote:
        "Client portfolio and specific project details are not publicly verified; confirm during campus drive briefing.",
    },
    fresherRoles: ["Trainee Software Engineer", "Associate Engineer", "Analyst Trainee"],
    recruitmentRounds: [
      { step: "Round 1", title: "Aptitude & Reasoning", focus: "Quantitative & Logical Ability" },
      { step: "Round 2", title: "Technical / Coding", focus: "Core CS & Programming" },
      { step: "Round 3", title: "Technical Interview", focus: "Resume Projects & Fundamentals" },
      { step: "Round 4", title: "HR Interview", focus: "Culture Fit & Relocation" },
    ],
    technicalPrepTopics: [
      "Quantitative aptitude & logical puzzles",
      "OOPs, DBMS & basic coding logic",
      "Clear explanation of academic projects",
    ],
    hrQuestions: [
      {
        question: "How do you approach learning an unfamiliar technology?",
        sampleAnswer:
          "Explain reading official documentation, building a small working example, and testing edge cases.",
      },
    ],
    sources: [{ label: "Company Catalog (Drive Pattern)", url: "https://www.skillforge.local/placement" }],
    lastVerified: "2026-12-09",
  },
  {
    key: "Prerana",
    officialName: "Prerana",
    companyType: "Service-Based",
    headquarters: "India (Drive-Dependent Location)",
    overview:
      "Prerana conducts campus recruitment for fresher software engineers and developer trainees across aptitude, technical, and interview rounds.",
    productsAndServices: [
      "Software Development & IT Services",
      "Enterprise Web & Database Solutions",
    ],
    technologiesAndDomains: [
      "Java, Python, SQL, Web Technologies",
      "Quantitative, Logical & Verbal Ability",
    ],
    industriesAndClients: {
      industries: ["Information Technology", "Enterprise Software"],
      clientsNote:
        "Specific client names are not publicly disclosed; details are shared during campus placement drives.",
    },
    fresherRoles: ["Junior Software Engineer", "Associate Developer", "Trainee Engineer"],
    recruitmentRounds: [
      { step: "Round 1", title: "Aptitude & Verbal", focus: "Arithmetic, Reasoning & English" },
      { step: "Round 2", title: "Technical & Coding", focus: "CS Fundamentals & Coding" },
      { step: "Round 3", title: "Technical Interview", focus: "Programming, DBMS & Projects" },
      { step: "Round 4", title: "HR Interview", focus: "Communication & Adaptability" },
    ],
    technicalPrepTopics: [
      "Basic programming constructs, arrays & strings",
      "SQL basics & OOPs principles",
      "Aptitude speed and accuracy",
    ],
    hrQuestions: [
      {
        question: "What are your career goals for the first two years?",
        sampleAnswer:
          "Focus on mastering production engineering standards, contributing reliably to team deliverables, and growing domain expertise.",
      },
    ],
    sources: [{ label: "Company Catalog (Drive Pattern)", url: "https://www.skillforge.local/placement" }],
    lastVerified: "2026-12-09",
  },
];

export function getCompanyProfile(companyKey: string): CompanyProfileData | undefined {
  if (!companyKey) return undefined;
  const q = companyKey.trim().toLowerCase();
  return COMPANY_PROFILES.find(
    (p) => p.key.toLowerCase() === q || p.officialName.toLowerCase() === q
  );
}
