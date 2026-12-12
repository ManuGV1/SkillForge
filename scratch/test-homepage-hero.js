const fs = require("fs");
const path = require("path");

function runHomepageHeroTests() {
  console.log("==========================================================");
  console.log("TEST SUITE: SkillForge Public Homepage Cinematic Hero Visual Adjustment");
  console.log("==========================================================");

  let passed = 0;
  let total = 0;

  function assert(condition, name, detail) {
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
  console.log("\n[TEST 2] Hero Section Video & Visibility Settings");
  const pagePath = path.join(process.cwd(), "src", "app", "page.tsx");
  assert(fs.existsSync(pagePath), "src/app/page.tsx exists");
  const pageContent = fs.readFileSync(pagePath, "utf-8");

  // Video brightness adjustment
  assert(pageContent.includes("brightness-[0.88]"), "Video brightness increased to 0.88 for enhanced developer visibility");
  assert(pageContent.includes("<video"), "Hero section contains <video> element");
  assert(pageContent.includes('src="/intro/skillforge-intro.mp4"'), "Video source points to /intro/skillforge-intro.mp4");
  assert(pageContent.includes("autoPlay"), "Video autoPlay is enabled");
  assert(pageContent.includes("muted"), "Video muted attribute is present");
  assert(pageContent.includes("loop"), "Video loop attribute is present");
  assert(pageContent.includes("playsInline"), "Video playsInline attribute is present for mobile Safari");
  assert(pageContent.includes("object-cover"), "Video uses object-cover without distortion");

  // 3. Moderated Overlays & Readability
  console.log("\n[TEST 3] Moderated Overlays and High-Contrast Readability");
  assert(pageContent.includes("bg-black/45"), "Base dark overlay moderately reduced to bg-black/45");
  assert(pageContent.includes("rgba(10,14,23,0.15)"), "Center vignette opacity reduced to 0.15 for crisp developer clarity");
  assert(pageContent.includes("drop-shadow-2xl"), "Drop-shadow protection preserved on title");

  // 4. Headline, Tagline and CTAs
  console.log("\n[TEST 4] Branding, Tagline and Buttons");
  assert(pageContent.includes("SKILLFORGE"), "SKILLFORGE brand title is present");
  assert(
    pageContent.includes("Think. Build.") && pageContent.includes("Forge Your Future."),
    "Tagline 'Think. Build. Forge Your Future.' is present"
  );
  assert(pageContent.includes("Get Started"), "'Get Started' button is present");
  assert(pageContent.includes('href="/register"'), "'Get Started' button links to /register");
  assert(pageContent.includes("Explore Features"), "'Explore Features' button is present");
  assert(pageContent.includes('href="#paths"'), "'Explore Features' button links to #paths");

  // 5. Subsequent sections preservation
  console.log("\n[TEST 5] Preservation of Existing Homepage Sections");
  assert(pageContent.includes('id="paths"'), "Career paths discovery section (#paths) preserved");
  assert(pageContent.includes('id="journey"'), "Interactive journey roadmap section (#journey) preserved");
  assert(pageContent.includes('id="courses"'), "LMS and courses curriculum section (#courses) preserved");
  assert(pageContent.includes('id="practice"'), "Practice compiler sandbox section (#practice) preserved");
  assert(pageContent.includes('id="projects"'), "Project hub checklist section (#projects) preserved");
  assert(pageContent.includes('id="placement"'), "Placement preparation section (#placement) preserved");
  assert(pageContent.includes("Powered by CODE404"), "Code404 identity preserved");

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
