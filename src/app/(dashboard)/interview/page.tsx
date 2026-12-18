import React from "react";
import { COMPANY_PROFILES } from "@/lib/placement/companyProfiles";
import InterviewSetupClient, {
  type InterviewCompanyOption,
} from "@/components/interview/InterviewSetupClient";

export const metadata = {
  title: "AI Interview | SkillForge",
  description:
    "Configure resume-based, company-specific, technical, HR, and mixed AI mock interviews on SkillForge.",
};

export default function AiInterviewPage() {
  const companies: InterviewCompanyOption[] = COMPANY_PROFILES.map((profile) => ({
    key: profile.key,
    officialName: profile.officialName,
    companyType: profile.companyType,
    fresherRoles: profile.fresherRoles,
    recruitmentRoundCount: profile.recruitmentRounds.length,
  }));

  return (
    <main className="min-h-[calc(100vh-4.5rem)] bg-bg-base">
      <InterviewSetupClient companies={companies} />
    </main>
  );
}
