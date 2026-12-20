import { jsPDF } from "jspdf";
import type { ResumeData } from "@/components/resume/ResumePreview";

const A4_WIDTH = 210;
const A4_HEIGHT = 297;
const MARGIN_X = 14;
const MARGIN_TOP = 14;
const MARGIN_BOTTOM = 14;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_X * 2;
const MAX_Y = A4_HEIGHT - MARGIN_BOTTOM;

type Rgb = [number, number, number];
type FontFamily = "helvetica" | "times" | "courier";
type FontStyle = "normal" | "bold" | "italic" | "bolditalic";

function formatUrl(url?: string): string {
  if (!url) return "";
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

function buildSafeFilename(data: ResumeData): string {
  const base = (data.fullName || data.title || "SkillForge-Resume")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "SkillForge-Resume"}-A4.pdf`;
}

class PdfWriter {
  public readonly doc: jsPDF;
  public y: number;

  constructor() {
    this.doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });
    this.y = MARGIN_TOP;
  }

  ensureSpace(neededMm: number): void {
    if (this.y + neededMm > MAX_Y) {
      this.doc.addPage("a4", "portrait");
      this.y = MARGIN_TOP;
    }
  }

  setFont(family: FontFamily, style: FontStyle, sizePt: number, color: Rgb): void {
    this.doc.setFont(family, style);
    this.doc.setFontSize(sizePt);
    this.doc.setTextColor(color[0], color[1], color[2]);
  }

  drawWrappedText(
    text: string,
    options: {
      x?: number;
      maxWidth?: number;
      family: FontFamily;
      style?: FontStyle;
      sizePt: number;
      lineHeightMm: number;
      color: Rgb;
      align?: "left" | "center" | "right";
    }
  ): void {
    const clean = text.trim();
    if (!clean) return;

    const x = options.x ?? MARGIN_X;
    const maxWidth = options.maxWidth ?? CONTENT_WIDTH;
    this.setFont(options.family, options.style ?? "normal", options.sizePt, options.color);

    const lines = this.doc.splitTextToSize(clean, maxWidth) as string[];
    for (const line of lines) {
      this.ensureSpace(options.lineHeightMm + 1);
      this.doc.text(line, x, this.y, { align: options.align ?? "left" });
      this.y += options.lineHeightMm;
    }
  }

  drawBullets(
    bullets: string[],
    options: {
      x?: number;
      indentMm?: number;
      maxWidth?: number;
      family: FontFamily;
      sizePt: number;
      lineHeightMm: number;
      color: Rgb;
    }
  ): void {
    const baseX = options.x ?? MARGIN_X;
    const indent = options.indentMm ?? 4;
    const textX = baseX + indent;
    const textWidth = (options.maxWidth ?? CONTENT_WIDTH) - indent;

    for (const raw of bullets) {
      const bullet = raw.trim();
      if (!bullet) continue;
      this.setFont(options.family, "normal", options.sizePt, options.color);
      const lines = this.doc.splitTextToSize(bullet, textWidth) as string[];
      if (lines.length === 0) continue;

      this.ensureSpace(options.lineHeightMm + 1);
      this.doc.text("•", baseX + 1, this.y);
      this.doc.text(lines[0], textX, this.y);
      this.y += options.lineHeightMm;

      for (let i = 1; i < lines.length; i++) {
        this.ensureSpace(options.lineHeightMm + 1);
        this.doc.text(lines[i], textX, this.y);
        this.y += options.lineHeightMm;
      }
    }
  }

  drawRowLeftRight(
    leftText: string,
    rightText: string,
    options: {
      x?: number;
      rightX?: number;
      leftFamily: FontFamily;
      leftStyle?: FontStyle;
      leftSizePt: number;
      leftColor: Rgb;
      rightFamily: FontFamily;
      rightStyle?: FontStyle;
      rightSizePt: number;
      rightColor: Rgb;
      lineHeightMm: number;
    }
  ): void {
    const x = options.x ?? MARGIN_X;
    const rightX = options.rightX ?? A4_WIDTH - MARGIN_X;
    this.ensureSpace(options.lineHeightMm + 2);

    this.setFont(
      options.rightFamily,
      options.rightStyle ?? "normal",
      options.rightSizePt,
      options.rightColor
    );
    const rightWidth = rightText ? this.doc.getTextWidth(rightText) + 4 : 0;

    this.setFont(
      options.leftFamily,
      options.leftStyle ?? "bold",
      options.leftSizePt,
      options.leftColor
    );
    const leftLines = this.doc.splitTextToSize(
      leftText.trim(),
      Math.max(40, rightX - x - rightWidth)
    ) as string[];

    if (leftLines.length > 0) {
      this.doc.text(leftLines[0], x, this.y);
    }
    if (rightText) {
      this.setFont(
        options.rightFamily,
        options.rightStyle ?? "normal",
        options.rightSizePt,
        options.rightColor
      );
      this.doc.text(rightText, rightX, this.y, { align: "right" });
    }
    this.y += options.lineHeightMm;

    for (let i = 1; i < leftLines.length; i++) {
      this.ensureSpace(options.lineHeightMm + 1);
      this.setFont(
        options.leftFamily,
        options.leftStyle ?? "bold",
        options.leftSizePt,
        options.leftColor
      );
      this.doc.text(leftLines[i], x, this.y);
      this.y += options.lineHeightMm;
    }
  }
}

function renderModernAts(writer: PdfWriter, data: ResumeData): void {
  const { doc } = writer;
  const ZINC_950: Rgb = [9, 9, 11];
  const ZINC_900: Rgb = [24, 24, 27];
  const ZINC_700: Rgb = [63, 63, 70];
  const ZINC_600: Rgb = [82, 82, 91];
  const ZINC_500: Rgb = [113, 113, 122];
  const ZINC_200: Rgb = [228, 228, 231];
  const AMBER_500: Rgb = [245, 158, 11];
  const AMBER_700: Rgb = [180, 83, 9];
  const AMBER_800: Rgb = [146, 64, 14];

  const drawSectionHeading = (title: string) => {
    writer.ensureSpace(14);
    writer.setFont("courier", "bold", 9.5, ZINC_900);
    doc.text(title.toUpperCase(), MARGIN_X, writer.y);
    writer.y += 1.8;
    doc.setDrawColor(ZINC_200[0], ZINC_200[1], ZINC_200[2]);
    doc.setLineWidth(0.35);
    doc.line(MARGIN_X, writer.y, A4_WIDTH - MARGIN_X, writer.y);
    writer.y += 4.2;
  };

  // Header
  writer.drawWrappedText((data.fullName || "Your Full Name").toUpperCase(), {
    family: "helvetica",
    style: "bold",
    sizePt: 20,
    lineHeightMm: 7.5,
    color: ZINC_950,
  });

  if (data.headline?.trim()) {
    writer.drawWrappedText(data.headline, {
      family: "helvetica",
      style: "bold",
      sizePt: 10.5,
      lineHeightMm: 4.8,
      color: AMBER_700,
    });
  }

  const contacts = [
    data.email?.trim(),
    data.phone?.trim(),
    data.location?.trim(),
    data.githubUrl ? `github: ${formatUrl(data.githubUrl)}` : "",
    data.linkedinUrl ? `linkedin: ${formatUrl(data.linkedinUrl)}` : "",
    data.portfolioUrl ? formatUrl(data.portfolioUrl) : "",
  ].filter(Boolean) as string[];

  if (contacts.length > 0) {
    writer.y += 1;
    writer.drawWrappedText(contacts.join("   •   "), {
      family: "helvetica",
      style: "normal",
      sizePt: 8.8,
      lineHeightMm: 4.2,
      color: ZINC_600,
    });
  }

  writer.y += 1.5;
  doc.setDrawColor(AMBER_500[0], AMBER_500[1], AMBER_500[2]);
  doc.setLineWidth(0.8);
  doc.line(MARGIN_X, writer.y, A4_WIDTH - MARGIN_X, writer.y);
  writer.y += 6;

  // Summary
  if (data.summary?.trim()) {
    drawSectionHeading("Professional Summary");
    writer.drawWrappedText(data.summary, {
      family: "helvetica",
      style: "normal",
      sizePt: 9.6,
      lineHeightMm: 4.4,
      color: ZINC_700,
    });
    writer.y += 3.5;
  }

  // Skills
  if (data.skills.length > 0) {
    drawSectionHeading("Technical Skills");
    for (const s of data.skills) {
      if (!s.category?.trim() && !s.items?.trim()) continue;
      writer.ensureSpace(6);
      const label = s.category?.trim() ? `${s.category.trim()}: ` : "";
      writer.setFont("helvetica", "bold", 9.2, ZINC_900);
      const labelW = doc.getTextWidth(label);
      const textLines = doc.splitTextToSize(
        s.items?.trim() || "",
        Math.max(40, CONTENT_WIDTH - Math.max(labelW, 42))
      ) as string[];
      const xOffset = Math.max(labelW + 1, 44);

      if (label) {
        doc.text(label, MARGIN_X, writer.y);
      }
      writer.setFont("helvetica", "normal", 9.2, ZINC_700);
      if (textLines.length > 0) {
        doc.text(textLines[0], MARGIN_X + xOffset, writer.y);
      }
      writer.y += 4.3;
      for (let i = 1; i < textLines.length; i++) {
        writer.ensureSpace(4.5);
        doc.text(textLines[i], MARGIN_X + xOffset, writer.y);
        writer.y += 4.3;
      }
    }
    writer.y += 3;
  }

  // Projects
  if (data.projects.length > 0) {
    drawSectionHeading("Key Technical Projects");
    for (const proj of data.projects) {
      const links = [
        proj.liveUrl ? `Live: ${formatUrl(proj.liveUrl)}` : "",
        proj.githubUrl ? `Code: ${formatUrl(proj.githubUrl)}` : "",
      ]
        .filter(Boolean)
        .join("  |  ");

      const titleLine = proj.techStack?.trim()
        ? `${proj.title}  [${proj.techStack.trim()}]`
        : proj.title;

      writer.drawRowLeftRight(titleLine, links, {
        leftFamily: "helvetica",
        leftStyle: "bold",
        leftSizePt: 10.2,
        leftColor: ZINC_950,
        rightFamily: "courier",
        rightSizePt: 8.2,
        rightColor: AMBER_800,
        lineHeightMm: 4.6,
      });

      if (proj.description?.trim()) {
        writer.drawWrappedText(proj.description, {
          family: "helvetica",
          sizePt: 9.2,
          lineHeightMm: 4.1,
          color: ZINC_700,
        });
      }
      if (proj.bullets?.length) {
        writer.drawBullets(proj.bullets, {
          family: "helvetica",
          sizePt: 9.2,
          lineHeightMm: 4.1,
          color: ZINC_700,
        });
      }
      writer.y += 2.6;
    }
    writer.y += 1.5;
  }

  // Experience
  if (data.experience.length > 0) {
    drawSectionHeading("Experience & Internships");
    for (const exp of data.experience) {
      writer.drawRowLeftRight(exp.role, exp.duration || "", {
        leftFamily: "helvetica",
        leftStyle: "bold",
        leftSizePt: 10.2,
        leftColor: ZINC_950,
        rightFamily: "courier",
        rightSizePt: 8.5,
        rightColor: ZINC_500,
        lineHeightMm: 4.4,
      });
      const companyLine = `${exp.company}${exp.location ? ` — ${exp.location}` : ""}`;
      if (companyLine.trim()) {
        writer.drawWrappedText(companyLine, {
          family: "helvetica",
          style: "bold",
          sizePt: 9.2,
          lineHeightMm: 4.2,
          color: ZINC_700,
        });
      }
      if (exp.bullets?.length) {
        writer.drawBullets(exp.bullets, {
          family: "helvetica",
          sizePt: 9.2,
          lineHeightMm: 4.1,
          color: ZINC_700,
        });
      }
      writer.y += 2.6;
    }
    writer.y += 1.5;
  }

  // Education
  if (data.education.length > 0) {
    drawSectionHeading("Education");
    for (const edu of data.education) {
      const degreeLine = `${edu.degree}${edu.branch ? ` in ${edu.branch}` : ""}`;
      writer.drawRowLeftRight(degreeLine, edu.gradYear || "", {
        leftFamily: "helvetica",
        leftStyle: "bold",
        leftSizePt: 9.6,
        leftColor: ZINC_950,
        rightFamily: "courier",
        rightSizePt: 8.5,
        rightColor: ZINC_500,
        lineHeightMm: 4.2,
      });
      const instLine = `${edu.institution}${edu.score ? ` • ${edu.score}` : ""}`;
      writer.drawWrappedText(instLine, {
        family: "helvetica",
        sizePt: 9.2,
        lineHeightMm: 4.1,
        color: ZINC_700,
      });
      writer.y += 2;
    }
    writer.y += 1.5;
  }

  // Certifications
  if (data.certifications.length > 0) {
    drawSectionHeading("Certifications");
    for (const c of data.certifications) {
      writer.drawWrappedText(
        `${c.name} — ${c.issuer}${c.issueDate ? ` (${c.issueDate})` : ""}`,
        {
          family: "helvetica",
          sizePt: 9.2,
          lineHeightMm: 4.2,
          color: ZINC_700,
        }
      );
    }
    writer.y += 2.5;
  }

  // Achievements
  if (data.achievements.length > 0) {
    drawSectionHeading("Key Achievements");
    for (const ach of data.achievements) {
      writer.drawWrappedText(`${ach.title}: ${ach.description}`, {
        family: "helvetica",
        sizePt: 9.2,
        lineHeightMm: 4.2,
        color: ZINC_700,
      });
    }
  }
}

function renderClassicAts(writer: PdfWriter, data: ResumeData): void {
  const { doc } = writer;
  const BLACK: Rgb = [0, 0, 0];
  const ZINC_800: Rgb = [39, 39, 42];
  const ZINC_700: Rgb = [63, 63, 70];

  const drawSectionHeading = (title: string) => {
    writer.ensureSpace(13);
    writer.setFont("helvetica", "bold", 9.5, BLACK);
    doc.text(title.toUpperCase(), MARGIN_X, writer.y);
    writer.y += 1.6;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.line(MARGIN_X, writer.y, A4_WIDTH - MARGIN_X, writer.y);
    writer.y += 4;
  };

  // Centered Header
  writer.drawWrappedText((data.fullName || "Your Full Name").toUpperCase(), {
    x: A4_WIDTH / 2,
    family: "times",
    style: "bold",
    sizePt: 20,
    lineHeightMm: 7.2,
    color: BLACK,
    align: "center",
  });

  if (data.headline?.trim()) {
    writer.drawWrappedText(data.headline, {
      x: A4_WIDTH / 2,
      family: "times",
      style: "italic",
      sizePt: 9.8,
      lineHeightMm: 4.4,
      color: ZINC_800,
      align: "center",
    });
  }

  const contacts = [
    data.location?.trim(),
    data.phone?.trim(),
    data.email?.trim(),
    data.linkedinUrl ? formatUrl(data.linkedinUrl) : "",
    data.githubUrl ? formatUrl(data.githubUrl) : "",
  ].filter(Boolean) as string[];

  if (contacts.length > 0) {
    writer.drawWrappedText(contacts.join("  |  "), {
      x: A4_WIDTH / 2,
      family: "helvetica",
      sizePt: 8.8,
      lineHeightMm: 4.2,
      color: ZINC_800,
      align: "center",
    });
  }

  writer.y += 1.5;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.45);
  doc.line(MARGIN_X, writer.y, A4_WIDTH - MARGIN_X, writer.y);
  writer.y += 5;

  // Education (first in Classic Ivy/Harvard)
  if (data.education.length > 0) {
    drawSectionHeading("Education");
    for (const edu of data.education) {
      writer.drawRowLeftRight(edu.institution, edu.gradYear || "", {
        leftFamily: "times",
        leftStyle: "bold",
        leftSizePt: 10,
        leftColor: BLACK,
        rightFamily: "helvetica",
        rightSizePt: 8.8,
        rightColor: BLACK,
        lineHeightMm: 4.2,
      });
      const subLeft = `${edu.degree}${edu.branch ? ` in ${edu.branch}` : ""}`;
      writer.drawRowLeftRight(subLeft, edu.score || "", {
        leftFamily: "times",
        leftStyle: "italic",
        leftSizePt: 9.2,
        leftColor: ZINC_800,
        rightFamily: "helvetica",
        rightSizePt: 8.8,
        rightColor: ZINC_800,
        lineHeightMm: 4.2,
      });
      writer.y += 1.5;
    }
    writer.y += 1.5;
  }

  // Summary (if filled)
  if (data.summary?.trim()) {
    drawSectionHeading("Summary");
    writer.drawWrappedText(data.summary, {
      family: "times",
      sizePt: 9.6,
      lineHeightMm: 4.3,
      color: ZINC_800,
    });
    writer.y += 2.5;
  }

  // Skills
  if (data.skills.length > 0) {
    drawSectionHeading("Technical Skills");
    for (const s of data.skills) {
      if (!s.category?.trim() && !s.items?.trim()) continue;
      writer.drawWrappedText(
        `${s.category ? `${s.category}: ` : ""}${s.items}`,
        {
          family: "helvetica",
          sizePt: 9.2,
          lineHeightMm: 4.2,
          color: ZINC_800,
        }
      );
    }
    writer.y += 2.5;
  }

  // Projects
  if (data.projects.length > 0) {
    drawSectionHeading("Projects");
    for (const proj of data.projects) {
      const left = `${proj.title}${proj.techStack ? ` | ${proj.techStack}` : ""}`;
      const right = formatUrl(proj.liveUrl || proj.githubUrl);
      writer.drawRowLeftRight(left, right, {
        leftFamily: "times",
        leftStyle: "bold",
        leftSizePt: 10,
        leftColor: BLACK,
        rightFamily: "helvetica",
        rightSizePt: 8.4,
        rightColor: ZINC_700,
        lineHeightMm: 4.3,
      });
      if (proj.description?.trim()) {
        writer.drawWrappedText(proj.description, {
          family: "times",
          sizePt: 9.2,
          lineHeightMm: 4.1,
          color: ZINC_800,
        });
      }
      if (proj.bullets?.length) {
        writer.drawBullets(proj.bullets, {
          family: "times",
          sizePt: 9.3,
          lineHeightMm: 4.1,
          color: BLACK,
        });
      }
      writer.y += 2.2;
    }
    writer.y += 1.5;
  }

  // Work Experience
  if (data.experience.length > 0) {
    drawSectionHeading("Work Experience");
    for (const exp of data.experience) {
      writer.drawRowLeftRight(`${exp.role} — ${exp.company}`, exp.duration || "", {
        leftFamily: "times",
        leftStyle: "bold",
        leftSizePt: 10,
        leftColor: BLACK,
        rightFamily: "helvetica",
        rightSizePt: 8.8,
        rightColor: ZINC_700,
        lineHeightMm: 4.3,
      });
      if (exp.bullets?.length) {
        writer.drawBullets(exp.bullets, {
          family: "times",
          sizePt: 9.3,
          lineHeightMm: 4.1,
          color: BLACK,
        });
      }
      writer.y += 2.2;
    }
    writer.y += 1.5;
  }

  // Honors & Certifications
  if (data.certifications.length > 0 || data.achievements.length > 0) {
    drawSectionHeading("Honors & Certifications");
    const items = [
      ...data.certifications.map(
        (c) => `${c.name} — ${c.issuer}${c.issueDate ? ` (${c.issueDate})` : ""}`
      ),
      ...data.achievements.map((a) => `${a.title}: ${a.description}`),
    ];
    writer.drawBullets(items, {
      family: "times",
      sizePt: 9.2,
      lineHeightMm: 4.1,
      color: BLACK,
    });
  }
}

function renderMinimalTech(writer: PdfWriter, data: ResumeData): void {
  const { doc } = writer;
  const ZINC_950: Rgb = [9, 9, 11];
  const ZINC_900: Rgb = [24, 24, 27];
  const ZINC_700: Rgb = [63, 63, 70];
  const ZINC_500: Rgb = [113, 113, 122];
  const ZINC_200: Rgb = [228, 228, 231];
  const ZINC_100: Rgb = [244, 244, 245];
  const EMERALD_800: Rgb = [6, 95, 70];

  const drawSectionBadge = (title: string) => {
    writer.ensureSpace(14);
    writer.setFont("courier", "bold", 8.8, ZINC_900);
    const w = doc.getTextWidth(title) + 5;
    doc.setFillColor(ZINC_100[0], ZINC_100[1], ZINC_100[2]);
    doc.rect(MARGIN_X, writer.y - 3.6, w, 5.2, "F");
    doc.text(title, MARGIN_X + 2.5, writer.y);
    writer.y += 5;
  };

  // Left-bordered mono header
  const headerStartY = writer.y - 3;
  writer.drawWrappedText(data.fullName || "Your Full Name", {
    x: MARGIN_X + 4,
    maxWidth: CONTENT_WIDTH - 4,
    family: "courier",
    style: "bold",
    sizePt: 18,
    lineHeightMm: 6.5,
    color: ZINC_950,
  });
  writer.drawWrappedText(`> ${data.headline || "Software Development Engineer"}`, {
    x: MARGIN_X + 4,
    maxWidth: CONTENT_WIDTH - 4,
    family: "courier",
    style: "normal",
    sizePt: 9.5,
    lineHeightMm: 4.5,
    color: EMERALD_800,
  });

  const contacts = [
    data.email?.trim(),
    data.phone?.trim(),
    data.location?.trim(),
    data.githubUrl ? `gh/${formatUrl(data.githubUrl)}` : "",
    data.linkedinUrl ? `in/${formatUrl(data.linkedinUrl)}` : "",
  ].filter(Boolean) as string[];

  if (contacts.length > 0) {
    writer.drawWrappedText(contacts.join("  •  "), {
      x: MARGIN_X + 4,
      maxWidth: CONTENT_WIDTH - 4,
      family: "courier",
      sizePt: 8.2,
      lineHeightMm: 4,
      color: ZINC_500,
    });
  }

  doc.setDrawColor(ZINC_900[0], ZINC_900[1], ZINC_900[2]);
  doc.setLineWidth(1.2);
  doc.line(MARGIN_X + 0.6, headerStartY, MARGIN_X + 0.6, writer.y - 2);
  writer.y += 4;

  // Summary (if present)
  if (data.summary?.trim()) {
    drawSectionBadge("// 00. SUMMARY");
    writer.drawWrappedText(data.summary, {
      family: "helvetica",
      sizePt: 9.3,
      lineHeightMm: 4.2,
      color: ZINC_700,
    });
    writer.y += 3;
  }

  // Technical Stack
  if (data.skills.length > 0) {
    drawSectionBadge("// 01. TECHNICAL_STACK");
    for (const s of data.skills) {
      writer.drawWrappedText(`[${s.category}]  ${s.items}`, {
        family: "courier",
        sizePt: 8.8,
        lineHeightMm: 4.1,
        color: ZINC_700,
      });
    }
    writer.y += 3;
  }

  // Projects
  if (data.projects.length > 0) {
    drawSectionBadge("// 02. FEATURED_PROJECTS");
    for (const proj of data.projects) {
      const startY = writer.y - 2.5;
      writer.drawRowLeftRight(
        proj.title,
        proj.techStack ? `[${proj.techStack}]` : "",
        {
          x: MARGIN_X + 3,
          leftFamily: "courier",
          leftStyle: "bold",
          leftSizePt: 9.5,
          leftColor: ZINC_950,
          rightFamily: "courier",
          rightSizePt: 8,
          rightColor: ZINC_500,
          lineHeightMm: 4.2,
        }
      );
      if (proj.description?.trim()) {
        writer.drawWrappedText(proj.description, {
          x: MARGIN_X + 3,
          maxWidth: CONTENT_WIDTH - 3,
          family: "helvetica",
          sizePt: 9,
          lineHeightMm: 4,
          color: ZINC_700,
        });
      }
      if (proj.bullets?.length) {
        writer.drawBullets(proj.bullets, {
          x: MARGIN_X + 3,
          maxWidth: CONTENT_WIDTH - 3,
          family: "helvetica",
          sizePt: 9,
          lineHeightMm: 4,
          color: ZINC_700,
        });
      }
      doc.setDrawColor(ZINC_200[0], ZINC_200[1], ZINC_200[2]);
      doc.setLineWidth(0.35);
      doc.line(MARGIN_X, startY, MARGIN_X, writer.y - 2);
      writer.y += 2.2;
    }
    writer.y += 2;
  }

  // Experience
  if (data.experience.length > 0) {
    drawSectionBadge("// 03. EXPERIENCE");
    for (const exp of data.experience) {
      const startY = writer.y - 2.5;
      writer.drawRowLeftRight(`${exp.role} @ ${exp.company}`, exp.duration || "", {
        x: MARGIN_X + 3,
        leftFamily: "helvetica",
        leftStyle: "bold",
        leftSizePt: 9.5,
        leftColor: ZINC_900,
        rightFamily: "courier",
        rightSizePt: 8.2,
        rightColor: ZINC_500,
        lineHeightMm: 4.2,
      });
      if (exp.bullets?.length) {
        writer.drawBullets(exp.bullets, {
          x: MARGIN_X + 3,
          maxWidth: CONTENT_WIDTH - 3,
          family: "helvetica",
          sizePt: 9,
          lineHeightMm: 4,
          color: ZINC_700,
        });
      }
      doc.setDrawColor(ZINC_200[0], ZINC_200[1], ZINC_200[2]);
      doc.setLineWidth(0.35);
      doc.line(MARGIN_X, startY, MARGIN_X, writer.y - 2);
      writer.y += 2.2;
    }
    writer.y += 2;
  }

  // Education
  if (data.education.length > 0) {
    drawSectionBadge("// 04. EDUCATION");
    for (const edu of data.education) {
      writer.drawRowLeftRight(
        `${edu.degree}${edu.branch ? ` (${edu.branch})` : ""}`,
        edu.gradYear || "",
        {
          leftFamily: "helvetica",
          leftStyle: "bold",
          leftSizePt: 9.3,
          leftColor: ZINC_900,
          rightFamily: "courier",
          rightSizePt: 8.2,
          rightColor: ZINC_500,
          lineHeightMm: 4.1,
        }
      );
      writer.drawWrappedText(
        `${edu.institution}${edu.score ? ` • ${edu.score}` : ""}`,
        {
          family: "helvetica",
          sizePt: 8.8,
          lineHeightMm: 4,
          color: ZINC_500,
        }
      );
      writer.y += 1.5;
    }
    writer.y += 2;
  }

  // Certifications & Achievements
  if (data.certifications.length > 0 || data.achievements.length > 0) {
    drawSectionBadge("// 05. CERTIFICATIONS_AND_ACHIEVEMENTS");
    for (const c of data.certifications) {
      writer.drawWrappedText(`${c.name} — ${c.issuer}`, {
        family: "helvetica",
        sizePt: 9,
        lineHeightMm: 4.1,
        color: ZINC_700,
      });
    }
    for (const a of data.achievements) {
      writer.drawWrappedText(`${a.title}: ${a.description}`, {
        family: "helvetica",
        sizePt: 9,
        lineHeightMm: 4.1,
        color: ZINC_700,
      });
    }
  }
}

/**
 * Build an A4 portrait jsPDF document containing ONLY the formatted resume preview
 * matching the selected template (`modern-ats`, `classic-ats`, or `minimal-tech`).
 */
export function buildResumePdfDocument(data: ResumeData): jsPDF {
  const writer = new PdfWriter();
  const template = data.templateId || "modern-ats";

  if (template === "classic-ats") {
    renderClassicAts(writer, data);
  } else if (template === "minimal-tech") {
    renderMinimalTech(writer, data);
  } else {
    renderModernAts(writer, data);
  }

  return writer.doc;
}

/**
 * Generate and download the clean A4 PDF resume directly without any editor/UI elements.
 */
export function downloadResumePdf(data: ResumeData): string {
  const doc = buildResumePdfDocument(data);
  const filename = buildSafeFilename(data);
  doc.save(filename);
  return filename;
}
