import fs from "fs";
import path from "path";

function runHomepageHeroTests() {
  console.log("==========================================================");
  console.log("TEST SUITE: SkillForge Public Homepage Cinematic Hero");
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

  // 1. Video asset check
  console.log("\n[TEST 1] Video Asset Verification");
  const videoPath = path.join(process.cwd(), "public", "intro", "skillforge-intro.mp4");
  const videoExists = fs.existsSync(videoPath);
  assert(videoExists, "public/intro/skillforge-intro.mp4 exists on disk");
  if (videoExists) {
    const stats = fs.statSync(videoPath);
    assert(stats.size > 1000000, `Video file size is valid (> 1MB, found ${(stats.size / (1024 * 1024)).toFixed(2)} MB)`);
  }

  // 2. Page code inspection
  console.log("\n[TEST 2] Hero Section Code Architecture");
  const pagePath = path.join(process.cwd(), "src", "app", "page.tsx");
  assert(fs.existsSync(pagePath), "src/app/page.tsx exists");
  const pageContent = fs.readFileSync(pagePath, "utf-8");

  // Video element and attributes
  assert(pageContent.includes("<video"), "Hero section contains a <video> element");
  assert(pageContent.includes('src="/intro/skillforge-intro.mp4"'), "Video source correctly points to /intro/skillforge-intro.mp4");
  assert(pageContent.includes("autoPlay"), "Video has autoPlay enabled");
  assert(pageContent.includes("muted"), "Video is muted for browser autoplay compliance");
  assert(pageContent.includes("loop"), "Video is configured to loop seamlessly");
  assert(pageContent.includes("playsInline"), "Video has playsInline attribute for mobile / iOS compatibility");
  assert(pageContent.includes("object-cover"), "Video uses object-cover to prevent distortion across all aspect ratios");

  // 3. Branding, Tagline and Typography
  console.log("\n[TEST 3] Branding and Tagline Overlay");
  assert(pageContent.includes("SKILLFORGE"), "SkillForge name is displayed prominently");
  assert(
    pageContent.includes("Think. Build.") && pageContent.includes("Forge Your Future."),
    "Official tagline 'Think. Build. Forge Your Future.' is prominently rendered"
  );

  // 4. Action Buttons
  console.log("\n[TEST 4] Call-to-Action Buttons");
  assert(pageContent.includes("Get Started"), "'Get Started' button is present");
  assert(pageContent.includes('href="/register"'), "'Get Started' button directs user to /register");
  assert(pageContent.includes("Explore Features"), "'Explore Features' button is present");
  assert(pageContent.includes('href="#paths"'), "'Explore Features' button links to features/paths anchor");

  // 5. Dark Overlay & Readability
  console.log("\n[TEST 5] Dark Overlay and Contrast Protection");
  assert(
    pageContent.includes("bg-black/") || pageContent.includes("bg-bg-base"),
    "Dark overlay tint is applied over the video for high contrast text readability"
  );
  assert(pageContent.includes("drop-shadow-2xl"), "Text includes drop-shadow protection for legibility");

  // 6. Responsive Design Check
  console.log("\n[TEST 6] Responsive Design Architecture (Mobile & Desktop)");
  assert(
    pageContent.includes("text-4xl") && pageContent.includes("lg:text-8xl"),
    "Headline has responsive scaling from mobile (text-4xl) to desktop (lg:text-8xl)"
  );
  assert(
    pageContent.includes("flex-col") && pageContent.includes("sm:flex-row"),
    "Action buttons stack vertically on mobile (flex-col) and align horizontally on desktop (sm:flex-row)"
  );
  assert(
    pageContent.includes("min-h-[92vh]") || pageContent.includes("min-h-screen"),
    "Hero area covers full viewport height"
  );

  // 7. Preservation of Subsequent Sections
  console.log("\n[TEST 7] Preservation of Existing Homepage Sections");
  assert(pageContent.includes('id="paths"'), "Career paths discovery section (#paths) is preserved");
  assert(pageContent.includes('id="journey"'), "Interactive journey roadmap section (#journey) is preserved");
  assert(pageContent.includes('id="courses"'), "LMS and courses curriculum section (#courses) is preserved");
  assert(pageContent.includes('id="practice"'), "Practice compiler sandbox section (#practice) is preserved");
  assert(pageContent.includes('id="projects"'), "Project hub checklist section (#projects) is preserved");
  assert(pageContent.includes('id="placement"'), "Placement preparation section (#placement) is preserved");
  assert(pageContent.includes("Powered by CODE404"), "Code404 engineering stamp is preserved");

  // 8. Git Checkpoint Verification
  console.log("\n[TEST 8] Git Checkpoint Availability");
  const backupPath = path.join(process.cwd(), "src", "app", "page.tsx.backup-pre-cinematic-hero");
  assert(fs.existsSync(backupPath), "Backup file src/app/page.tsx.backup-pre-cinematic-hero is available on disk");

  console.log("\n==========================================================");
  console.log(`TEST SUMMARY: ${passed} / ${total} assertions passed`);
  console.log("==========================================================");

  if (passed === total) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runHomepageHeroTests();
