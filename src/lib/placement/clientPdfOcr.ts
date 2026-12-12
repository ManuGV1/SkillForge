"use client";

import { PdfPageInput } from "./placementPdfExtractor";

export interface PdfExtractionProgress {
  currentPage: number;
  totalPages: number;
  stage: "READING_PDF" | "RUNNING_OCR" | "DONE";
  message: string;
}

/**
 * Extracts text page-by-page from a PDF File using pdfjs-dist.
 * Automatically runs tesseract.js OCR on any page with low/empty text (scanned PDFs)
 * or when forceOcr is true. Also detects embedded images/diagrams per page.
 */
export async function extractPdfPagesWithOcr(
  file: File,
  options: {
    forceOcr?: boolean;
    onProgress?: (progress: PdfExtractionProgress) => void;
  } = {}
): Promise<{ pageCount: number; pages: PdfPageInput[] }> {
  const { forceOcr = false, onProgress } = options;

  const pdfjs = await import("pdfjs-dist");
  // Use local same-origin worker to avoid CDN/CORS failures
  if (pdfjs.GlobalWorkerOptions) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;

  const pages: PdfPageInput[] = [];
  let ocrWorker: Awaited<ReturnType<(typeof import("tesseract.js"))["createWorker"]>> | null =
    null;

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      onProgress?.({
        currentPage: pageNum,
        totalPages,
        stage: "READING_PDF",
        message: `Reading page ${pageNum} of ${totalPages}...`,
      });

      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const rawText = textContent.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      // Detect embedded images/diagrams via operator list
      let hasDiagram = false;
      try {
        const ops = await page.getOperatorList();
        const OPS = pdfjs.OPS;
        if (ops?.fnArray) {
          hasDiagram = ops.fnArray.some(
            (fn: number) =>
              fn === OPS.paintImageXObject ||
              fn === OPS.paintInlineImageXObject ||
              fn === OPS.paintImageMaskXObject
          );
        }
      } catch {
        hasDiagram = false;
      }

      const needsOcr = forceOcr || rawText.length < 35;

      if (needsOcr) {
        onProgress?.({
          currentPage: pageNum,
          totalPages,
          stage: "RUNNING_OCR",
          message: `Running OCR on scanned page ${pageNum} of ${totalPages}...`,
        });

        try {
          if (!ocrWorker) {
            const Tesseract = await import("tesseract.js");
            ocrWorker = await Tesseract.createWorker("eng");
          }

          const viewport = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);

          if (ctx) {
            await page.render({ canvasContext: ctx, viewport, canvas }).promise;
            const ocrResult = await ocrWorker.recognize(canvas);
            const ocrText = (ocrResult?.data?.text || "").trim();
            const confidence =
              typeof ocrResult?.data?.confidence === "number"
                ? ocrResult.data.confidence
                : null;

            pages.push({
              pageNumber: pageNum,
              text: ocrText.length > rawText.length ? ocrText : rawText,
              usedOcr: true,
              ocrConfidence: confidence,
              hasDiagram,
              ocrError: ocrText.length === 0 && rawText.length === 0 ? "OCR returned empty text" : null,
            });
            continue;
          }
        } catch (ocrErr) {
          pages.push({
            pageNumber: pageNum,
            text: rawText,
            usedOcr: true,
            ocrConfidence: 0,
            hasDiagram,
            ocrError: ocrErr instanceof Error ? ocrErr.message : "Browser OCR failed",
          });
          continue;
        }
      }

      pages.push({
        pageNumber: pageNum,
        text: rawText,
        usedOcr: false,
        ocrConfidence: null,
        hasDiagram,
      });
    }
  } finally {
    if (ocrWorker) {
      try {
        await ocrWorker.terminate();
      } catch {
        // Ignore worker cleanup errors
      }
    }
  }

  onProgress?.({
    currentPage: totalPages,
    totalPages,
    stage: "DONE",
    message: `Extracted ${totalPages} page${totalPages === 1 ? "" : "s"}.`,
  });

  return { pageCount: totalPages, pages };
}
