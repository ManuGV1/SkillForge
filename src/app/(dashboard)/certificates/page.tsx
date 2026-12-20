import React from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  evaluateCertificateEligibility,
  getUserCertificates,
} from "@/lib/certificates/certificateService";
import CertificatesClient from "@/components/certificates/CertificatesClient";

export const metadata = {
  title: "Certificates | SkillForge",
  description:
    "View, issue, print, and download your verified SkillForge Certificates of Completion.",
};

export const dynamic = "force-dynamic";

export default async function CertificatesPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [certificates, eligibility] = await Promise.all([
    getUserCertificates(session.user.id),
    evaluateCertificateEligibility(session.user.id),
  ]);

  return (
    <main className="min-h-[calc(100vh-4.5rem)] bg-bg-base">
      <CertificatesClient
        initialCertificates={certificates}
        initialEligibility={eligibility}
      />
    </main>
  );
}
