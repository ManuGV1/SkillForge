"use client";

import { jsPDF } from "jspdf";
import type { CertificateRecordDto } from "./certificateService";

async function loadImageDataUrl(src: string): Promise<string | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Failed to read image"));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function formatReadableDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso.slice(0, 10);
  }
}

/**
 * Generates and downloads a print-ready A4 landscape PDF certificate
 * matching SkillForge's white, navy blue, and gold certificate design.
 */
export async function downloadCertificatePdf(
  cert: CertificateRecordDto
): Promise<void> {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const W = 297;
  const H = 210;

  // 1. Crisp white background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, W, H, "F");

  // Subtle warm ivory inner panel
  doc.setFillColor(253, 252, 248);
  doc.rect(11, 11, W - 22, H - 22, "F");

  // 2. Outer Navy Blue Frame
  doc.setDrawColor(15, 39, 68); // #0F2744
  doc.setLineWidth(1.6);
  doc.rect(9, 9, W - 18, H - 18);

  // Inner Gold Frame
  doc.setDrawColor(197, 155, 39); // #C59B27
  doc.setLineWidth(0.75);
  doc.rect(12.5, 12.5, W - 25, H - 25);

  // Fine inner navy hairline
  doc.setDrawColor(22, 58, 99); // #163A63
  doc.setLineWidth(0.25);
  doc.rect(14.5, 14.5, W - 29, H - 29);

  // Corner gold L-accents
  const cornerLen = 10;
  doc.setDrawColor(197, 155, 39);
  doc.setLineWidth(1.2);
  // Top-left
  doc.line(14.5, 14.5, 14.5 + cornerLen, 14.5);
  doc.line(14.5, 14.5, 14.5, 14.5 + cornerLen);
  // Top-right
  doc.line(W - 14.5, 14.5, W - 14.5 - cornerLen, 14.5);
  doc.line(W - 14.5, 14.5, W - 14.5, 14.5 + cornerLen);
  // Bottom-left
  doc.line(14.5, H - 14.5, 14.5 + cornerLen, H - 14.5);
  doc.line(14.5, H - 14.5, 14.5, H - 14.5 - cornerLen);
  // Bottom-right
  doc.line(W - 14.5, H - 14.5, W - 14.5 - cornerLen, H - 14.5);
  doc.line(W - 14.5, H - 14.5, W - 14.5, H - 14.5 - cornerLen);

  // 3. Top Header: SkillForge Logo + CODE404 Branding
  const logoDataUrl = await loadImageDataUrl("/images/skillforge-mark.png");
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", W / 2 - 22, 20, 11, 11.3);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(15, 39, 68);
    doc.text("SKILLFORGE", W / 2 - 8, 25.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(154, 120, 32);
    doc.text("BY CODE404", W / 2 - 8, 29.8);
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(15, 39, 68);
    doc.text("SKILLFORGE  •  BY CODE404", W / 2, 27, { align: "center" });
  }

  // Gold header divider
  doc.setDrawColor(197, 155, 39);
  doc.setLineWidth(0.45);
  doc.line(78, 35, W - 78, 35);

  // 4. Large Certificate of Completion Heading
  doc.setFont("times", "bold");
  doc.setFontSize(28);
  doc.setTextColor(15, 39, 68);
  doc.text("CERTIFICATE OF COMPLETION", W / 2, 48, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(95, 108, 128);
  doc.text("THIS CREDENTIAL IS PROUDLY AWARDED TO", W / 2, 57, {
    align: "center",
  });

  // 5. Student Name
  doc.setFont("times", "bolditalic");
  doc.setFontSize(27);
  doc.setTextColor(15, 39, 68);
  doc.text(cert.studentName, W / 2, 72, { align: "center" });

  // Gold underline under student name
  doc.setDrawColor(197, 155, 39);
  doc.setLineWidth(0.6);
  doc.line(86, 76, W - 86, 76);

  // 6. Achievement + Course Name
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(65, 78, 98);
  doc.text(
    "for successfully completing all curriculum modules and required skill assessments in",
    W / 2,
    85,
    { align: "center" }
  );

  doc.setFont("times", "bold");
  doc.setFontSize(19);
  doc.setTextColor(22, 58, 99);
  doc.text(cert.courseName, W / 2, 96, { align: "center" });

  // 7. Structured Metrics Strip (Completion Date, Progress, Assessment Result, Duration)
  const boxY = 104;
  const boxH = 22;
  const boxX = 28;
  const boxW = W - 56;
  doc.setFillColor(246, 248, 252);
  doc.setDrawColor(214, 222, 234);
  doc.setLineWidth(0.35);
  doc.roundedRect(boxX, boxY, boxW, boxH, 2, 2, "FD");

  const metrics = [
    { label: "COMPLETION DATE", value: formatReadableDate(cert.completionDate) },
    { label: "PROGRESS", value: `${cert.progressPercent}% Completed` },
    { label: "ASSESSMENT RESULT", value: cert.assessmentResult },
    { label: "DURATION", value: cert.durationLabel },
  ];

  const colW = boxW / metrics.length;
  metrics.forEach((m, idx) => {
    const cx = boxX + colW * idx + colW / 2;
    if (idx > 0) {
      doc.setDrawColor(214, 222, 234);
      doc.line(boxX + colW * idx, boxY + 4, boxX + colW * idx, boxY + boxH - 4);
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(154, 120, 32);
    doc.text(m.label, cx, boxY + 8, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 39, 68);
    const clipped =
      m.value.length > 28 ? `${m.value.slice(0, 26)}...` : m.value;
    doc.text(clipped, cx, boxY + 15.5, { align: "center" });
  });

  // 8. Bottom Section: Signature Flourish | Gold Seal | QR & Credential ID
  const footerY = 148;

  // Left: Generic calligraphic signature flourish + Team CODE404
  doc.setDrawColor(15, 39, 68);
  doc.setLineWidth(0.7);
  // Abstract calligraphic flourish (not a real person's signature)
  doc.lines(
    [
      [8, -6, 15, -7, 19, -2],
      [3, 4, -4, 7, 2, 3],
      [8, -5, 16, -6, 24, -1],
      [6, 3, 14, -1, 20, -4],
    ],
    40,
    footerY + 8
  );
  doc.setDrawColor(197, 155, 39);
  doc.setLineWidth(0.5);
  doc.line(32, footerY + 17, 94, footerY + 17);

  doc.setFont("times", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 39, 68);
  doc.text(cert.issuingAuthority || "Team CODE404", 63, footerY + 23, {
    align: "center",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 112, 130);
  doc.text("ISSUING AUTHORITY", 63, footerY + 27.5, { align: "center" });

  // Center: Premium Gold Seal
  const sealX = W / 2;
  const sealY = footerY + 11;
  // Ribbon tails
  doc.setFillColor(15, 39, 68);
  doc.triangle(sealX - 9, sealY + 6, sealX - 3, sealY + 6, sealX - 11, sealY + 23, "F");
  doc.triangle(sealX + 9, sealY + 6, sealX + 3, sealY + 6, sealX + 11, sealY + 23, "F");

  // Outer gold rosette
  doc.setFillColor(197, 155, 39);
  doc.circle(sealX, sealY, 13.5, "F");
  doc.setDrawColor(255, 243, 204);
  doc.setLineWidth(0.6);
  doc.circle(sealX, sealY, 11.2, "S");
  doc.setFillColor(15, 39, 68);
  doc.circle(sealX, sealY, 9.2, "F");
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(0.4);
  doc.circle(sealX, sealY, 8.2, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(245, 210, 102);
  doc.text("VERIFIED", sealX, sealY - 1.2, { align: "center" });
  doc.setFontSize(5.5);
  doc.text("CODE404", sealX, sealY + 3.2, { align: "center" });

  // Right: Real QR Code + Credential ID
  if (cert.qrDataUrl) {
    doc.setDrawColor(197, 155, 39);
    doc.setLineWidth(0.4);
    doc.rect(225, footerY - 3, 26, 26);
    doc.addImage(cert.qrDataUrl, "PNG", 226, footerY - 2, 24, 24);
  }

  doc.setFont("courier", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 39, 68);
  doc.text(cert.credentialId, 238, footerY + 28, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 112, 130);
  doc.text("SCAN TO VERIFY CREDENTIAL", 238, footerY + 32, {
    align: "center",
  });

  // Bottom status watermark line
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(120, 130, 145);
  doc.text(
    `Issued ${formatReadableDate(cert.issueDate)}  •  Verify at ${cert.verificationUrl}`,
    W / 2,
    H - 17,
    { align: "center" }
  );

  doc.save(`SkillForge-Certificate-${cert.credentialId}.pdf`);
}
