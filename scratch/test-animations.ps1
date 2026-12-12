Write-Host "=========================================================="
Write-Host "TEST SUITE: SkillForge Public Homepage Text Animations"
Write-Host "=========================================================="

$script:passed = 0
$script:total = 0

function Check-Assert($cond, $label) {
    $script:total++
    if ($cond) {
        Write-Host "  [PASS] $label"
        $script:passed++
    } else {
        Write-Host "  [FAIL] $label"
    }
}

# 1. Hero Animations component
Write-Host "`n[TEST 1] Hero Animations Client Component"
$heroAnimPath = "src/components/ui/HeroAnimations.tsx"
Check-Assert (Test-Path $heroAnimPath) "src/components/ui/HeroAnimations.tsx exists"
if (Test-Path $heroAnimPath) {
    $content = Get-Content $heroAnimPath -Raw
    Check-Assert ($content.Contains('"use client"')) "Component has use client directive"
    Check-Assert ($content.Contains("useReducedMotion")) "Accessible useReducedMotion hook is implemented"
    Check-Assert ($content.Contains("AnimatedHeadline")) "AnimatedHeadline component is exported"
    Check-Assert ($content.Contains("RotatingTagline")) "RotatingTagline component is exported"
    Check-Assert ($content.Contains("animate-word-reveal")) "Word-by-word reveal animation class is applied"
    Check-Assert ($content.Contains("prefers-reduced-motion")) "Accessibility prefers-reduced-motion media query handled"
}

# 2. Scroll Reveal component
Write-Host "`n[TEST 2] Scroll Reveal Component"
$scrollRevealPath = "src/components/ui/ScrollReveal.tsx"
Check-Assert (Test-Path $scrollRevealPath) "src/components/ui/ScrollReveal.tsx exists"
if (Test-Path $scrollRevealPath) {
    $content = Get-Content $scrollRevealPath -Raw
    Check-Assert ($content.Contains('"use client"')) "Component has use client directive"
    Check-Assert ($content.Contains("IntersectionObserver")) "Lightweight IntersectionObserver handles viewport detection"
    Check-Assert ($content.Contains("prefers-reduced-motion")) "Respects user prefers-reduced-motion preference"
    Check-Assert ($content.Contains("delay")) "Supports staggered delay prop for sequential reveals"
}

# 3. CSS Animations and Keyframes
Write-Host "`n[TEST 3] Global CSS Animations"
$cssPath = "src/app/globals.css"
$css = Get-Content $cssPath -Raw
Check-Assert ($css.Contains("@keyframes word-reveal")) "@keyframes word-reveal is registered"
Check-Assert ($css.Contains("--animate-word-reveal")) "Tailwind theme contains animate-word-reveal"
Check-Assert ($css.Contains("prefers-reduced-motion: reduce")) "Global CSS includes prefers-reduced-motion override"

# 4. Homepage Integration and Section Preservation
Write-Host "`n[TEST 4] Homepage Integration and Section Preservation"
$pagePath = "src/app/page.tsx"
$page = Get-Content $pagePath -Raw
Check-Assert ($page.Contains("AnimatedHeadline")) "Hero headline uses AnimatedHeadline"
Check-Assert ($page.Contains("RotatingTagline")) "Hero uses RotatingTagline"
Check-Assert ($page.Contains("ScrollReveal")) "Lower sections use ScrollReveal"
Check-Assert ($page.Contains("SKILLFORGE")) "SKILLFORGE branding preserved"
Check-Assert ($page.Contains("Think. Build.") -and $page.Contains("Forge Your Future.")) "Tagline wording preserved"
Check-Assert ($page.Contains("brightness-[0.88]")) "Hero video brightness preserved"
Check-Assert ($page.Contains("bg-black/45")) "Hero base dark overlay preserved"
Check-Assert ($page.Contains("drop-shadow-2xl")) "Typography drop-shadow-2xl preserved"
Check-Assert ($page.Contains('id="paths"')) "Section #paths preserved"
Check-Assert ($page.Contains('id="journey"')) "Section #journey preserved"
Check-Assert ($page.Contains('id="courses"')) "Section #courses preserved"
Check-Assert ($page.Contains('id="practice"')) "Section #practice preserved"
Check-Assert ($page.Contains('id="projects"')) "Section #projects preserved"
Check-Assert ($page.Contains('id="placement"')) "Section #placement preserved"
Check-Assert ($page.Contains("Powered by CODE404")) "Code404 identity preserved"

Write-Host "`n=========================================================="
Write-Host "TEST SUMMARY: $script:passed / $script:total assertions passed"
Write-Host "=========================================================="

if ($script:passed -eq $script:total) {
    exit 0
} else {
    exit 1
}
