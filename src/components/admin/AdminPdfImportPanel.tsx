"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Upload,
  FileText,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Edit2,
  Trash2,
  Loader2,
  ScanText,
  Building2,
  Check,
  X,
  Copy,
  Image as ImageIcon,
} from "lucide-react";
import { SUPPORTED_RESEARCH_COMPANIES } from "@/lib/placement/placementCompanyConfigs";
import { PLACEMENT_CATEGORIES } from "@/lib/placement/placementData";
import { extractPdfPagesWithOcr, PdfExtractionProgress } from "@/lib/placement/clientPdfOcr";

interface PdfSourceRecord {
  id: string;
  title: string | null;
  company: string;
  status: string;
  itemCount: number;
  pageCount: number | null;
  uploadedBy: string | null;
  createdAt: string;
}

interface PdfExtractedItem {
  id: string;
  sourceId: string | null;
  pageTitle: string | null;
  pageNumber: number | null;
  company: string;
  categoryId: string;
  subtopic: string;
  title: string;
  description: string;
  difficulty: string;
  type: string;
  options: string[];
  correctAnswer: number | null;
  hasVerifiedAnswer: boolean;
  explanation: string | null;
  status: string;
  isDuplicate: boolean;
  duplicateOfTitle: string | null;
  similarityScore: number | null;
  ocrConfidence: number | null;
  hasDiagram: boolean;
  needsManualReview: boolean;
  reviewNotes: string | null;
  publishedQuestionId: string | null;
  reviewedBy: string | null;
}

interface AdminPdfImportPanelProps {
  onQuestionPublished?: () => void;
}

export default function AdminPdfImportPanel({ onQuestionPublished }: AdminPdfImportPanelProps) {
  const [sources, setSources] = useState<PdfSourceRecord[]>([]);
  const [items, setItems] = useState<PdfExtractedItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Upload state
  const [companyMode, setCompanyMode] = useState<"existing" | "custom">("existing");
  const [selectedCompany, setSelectedCompany] = useState<string>("Tata Elxsi");
  const [customCompany, setCustomCompany] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [forceOcr, setForceOcr] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [progress, setProgress] = useState<PdfExtractionProgress | null>(null);

  // Filters & batch selection
  const [statusFilter, setStatusFilter] = useState<string>("PENDING");
  const [companyFilter, setCompanyFilter] = useState<string>("ALL");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Edit modal state
  const [editingItem, setEditingItem] = useState<PdfExtractedItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCompany, setEditCompany] = useState("");
  const [editCategory, setEditCategory] = useState("quantitative-aptitude");
  const [editDifficulty, setEditDifficulty] = useState("MEDIUM");
  const [editType, setEditType] = useState("MCQ");
  const [editOptionsText, setEditOptionsText] = useState("");
  const [editCorrectAnswer, setEditCorrectAnswer] = useState<string>("");
  const [editExplanation, setEditExplanation] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/placement/pdf-import");
      const json = await res.json();
      if (res.ok && json.success) {
        setSources(json.data.sources || []);
        setItems(json.data.items || []);
      } else {
        setBanner({ type: "error", text: json.error || "Failed to load PDF import queue" });
      }
    } catch {
      setBanner({ type: "error", text: "Network error loading PDF import queue" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initLoad = async () => {
      try {
        const res = await fetch("/api/admin/placement/pdf-import");
        const json = await res.json();
        if (!active) return;
        if (res.ok && json.success) {
          setSources(json.data.sources || []);
          setItems(json.data.items || []);
        }
      } catch {
        // Ignore initial load error
      } finally {
        if (active) setLoading(false);
      }
    };
    void initLoad();
    return () => {
      active = false;
    };
  }, []);

  const handleUploadAndExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    const targetCompany =
      companyMode === "custom" ? customCompany.trim() : selectedCompany.trim();
    if (!targetCompany) {
      setBanner({ type: "error", text: "Please select or enter a company name." });
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".pdf") && selectedFile.type !== "application/pdf") {
      setBanner({ type: "error", text: "Please select a valid .pdf file." });
      return;
    }
    if (selectedFile.size > 25 * 1024 * 1024) {
      setBanner({ type: "error", text: "PDF file size exceeds the 25 MB limit." });
      return;
    }

    setBanner(null);
    setUploading(true);
    setProgress({
      currentPage: 0,
      totalPages: 0,
      stage: "READING_PDF",
      message: "Starting PDF text & OCR extraction...",
    });

    try {
      let res: Response;
      try {
        const { pageCount, pages } = await extractPdfPagesWithOcr(selectedFile, {
          forceOcr,
          onProgress: setProgress,
        });

        res = await fetch("/api/admin/placement/pdf-import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "extract",
            fileName: selectedFile.name,
            selectedCompany: targetCompany,
            pageCount,
            pages,
          }),
        });
      } catch (browserErr) {
        // Fallback to direct multipart upload if browser PDF/OCR worker fails
        setProgress({
          currentPage: 0,
          totalPages: 0,
          stage: "READING_PDF",
          message: `Browser OCR unavailable (${
            browserErr instanceof Error ? browserErr.message : "worker error"
          }); uploading PDF to server...`,
        });
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("selectedCompany", targetCompany);
        res = await fetch("/api/admin/placement/pdf-import", {
          method: "POST",
          body: formData,
        });
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "PDF extraction failed");
      }

      setBanner({
        type: "success",
        text: `Extracted ${json.data.extractedCount} question(s) from "${selectedFile.name}" (${json.data.source?.pageCount || "?"} pages) into Pending Review.`,
      });
      setSelectedFile(null);
      setSourceFilter(json.data.source.id);
      setStatusFilter("PENDING");
      await loadData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to process PDF",
      });
    } finally {
      setUploading(false);
      setProgress(null);
    }
  };

  const openEditor = (item: PdfExtractedItem) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditDescription(item.description);
    setEditCompany(item.company);
    setEditCategory(item.categoryId);
    setEditDifficulty(item.difficulty);
    setEditType(item.type);
    setEditOptionsText(item.options.join("\n"));
    setEditCorrectAnswer(
      item.correctAnswer !== null && item.correctAnswer !== undefined
        ? String(item.correctAnswer)
        : ""
    );
    setEditExplanation(item.explanation || "");
  };

  const handleSaveEdit = async (publishAfterSave: boolean) => {
    if (!editingItem) return;
    setSavingEdit(true);
    setBanner(null);

    try {
      const optionsArr = editOptionsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const parsedAns =
        editCorrectAnswer.trim() === "" ? null : parseInt(editCorrectAnswer.trim(), 10);

      const res = await fetch(`/api/admin/placement/pdf-import/${editingItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          description: editDescription,
          company: editCompany,
          categoryId: editCategory,
          difficulty: editDifficulty,
          type: editType,
          options: optionsArr,
          correctAnswer: Number.isNaN(parsedAns) ? null : parsedAns,
          explanation: editExplanation,
          action: publishAfterSave ? "approve" : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to update question");
      }

      setBanner({
        type: "success",
        text: publishAfterSave
          ? "Question updated, approved, and published to the live Question Bank."
          : "Extracted question updated.",
      });
      setEditingItem(null);
      await loadData();
      if (publishAfterSave) onQuestionPublished?.();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Update failed",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSingleAction = async (
    item: PdfExtractedItem,
    action: "approve" | "reject" | "delete"
  ) => {
    setBanner(null);
    try {
      if (action === "delete") {
        const res = await fetch(`/api/admin/placement/pdf-import/${item.id}`, {
          method: "DELETE",
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Delete failed");
        setBanner({ type: "success", text: "Extracted question removed." });
      } else {
        const res = await fetch(`/api/admin/placement/pdf-import/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Action failed");
        setBanner({
          type: "success",
          text:
            action === "approve"
              ? "Question approved and published to live students."
              : "Question marked as rejected.",
        });
        if (action === "approve") onQuestionPublished?.();
      }
      await loadData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Request failed",
      });
    }
  };

  const handleBatchAction = async (action: "batch-approve" | "batch-reject") => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBanner(null);

    try {
      const res = await fetch("/api/admin/placement/pdf-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Batch action failed");

      if (action === "batch-approve") {
        const skippedCount = json.data.skipped?.length || 0;
        setBanner({
          type: "success",
          text: `Published ${json.data.publishedCount} question(s).${
            skippedCount > 0
              ? ` Skipped ${skippedCount} item(s) missing verified answers or already published.`
              : ""
          }`,
        });
        onQuestionPublished?.();
      } else {
        setBanner({
          type: "success",
          text: `Rejected ${json.data.rejectedCount} item(s).`,
        });
      }
      setSelectedIds(new Set());
      await loadData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Batch action failed",
      });
    }
  };

  const handleDeleteSource = async (sourceId: string) => {
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/placement/pdf-import/${sourceId}?target=source`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to delete document");
      setBanner({ type: "success", text: "Uploaded PDF document and staged items deleted." });
      if (sourceFilter === sourceId) setSourceFilter("ALL");
      await loadData();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Delete failed",
      });
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (companyFilter !== "ALL" && item.company !== companyFilter) return false;
      if (sourceFilter !== "ALL" && item.sourceId !== sourceFilter) return false;
      return true;
    });
  }, [items, statusFilter, companyFilter, sourceFilter]);

  const distinctCompanies = useMemo(() => {
    const s = new Set<string>(items.map((i) => i.company));
    return Array.from(s).sort();
  }, [items]);

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`p-3.5 rounded-sm border text-xs font-sans flex items-center justify-between gap-2 ${
            banner.type === "success"
              ? "bg-emerald-950/40 border-emerald-800/50 text-emerald-300"
              : "bg-rose-950/40 border-rose-800/50 text-rose-300"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="hover:opacity-75">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Upload Form */}
      <form
        onSubmit={handleUploadAndExtract}
        className="p-5 rounded-sm bg-bg-surface border border-primary/30 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-sharp/50 pb-3">
          <div>
            <span className="font-mono text-[10px] text-primary font-bold uppercase tracking-wider">
              PDF + OCR Question Paper Importer
            </span>
            <h2 className="font-display text-lg font-bold text-text-main">
              Upload Company Question Paper (.pdf)
            </h2>
          </div>
          <span className="font-mono text-[10px] text-text-dim">
            Tata Elxsi Page 13 (&quot;TCS Pattern 2&quot;) auto-classified as TCS
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-mono text-[10px] text-text-sub uppercase">
                Target Company
              </label>
              <button
                type="button"
                onClick={() => setCompanyMode(companyMode === "existing" ? "custom" : "existing")}
                className="font-mono text-[10px] text-primary hover:underline"
              >
                {companyMode === "existing" ? "+ Add Custom Company" : "Select Existing"}
              </button>
            </div>
            {companyMode === "existing" ? (
              <select
                value={selectedCompany}
                onChange={(e) => setSelectedCompany(e.target.value)}
                className="w-full bg-bg-base border border-border-sharp rounded-sm px-3 py-2 text-xs font-sans text-text-main focus:outline-none focus:border-primary"
              >
                {SUPPORTED_RESEARCH_COMPANIES.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                <option value="Amazon">Amazon</option>
                <option value="Microsoft">Microsoft</option>
                <option value="Accenture">Accenture</option>
                <option value="Wipro">Wipro</option>
              </select>
            ) : (
              <input
                type="text"
                value={customCompany}
                onChange={(e) => setCustomCompany(e.target.value)}
                placeholder="Enter company name..."
                className="w-full bg-bg-base border border-border-sharp rounded-sm px-3 py-2 text-xs font-sans text-text-main focus:outline-none focus:border-primary"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-[10px] text-text-sub uppercase block">
              Select PDF File
            </label>
            <label className="w-full flex items-center gap-2 px-3 py-2 rounded-sm bg-bg-base border border-border-sharp hover:border-primary/50 text-xs font-sans text-text-main cursor-pointer truncate">
              <Upload className="h-3.5 w-3.5 text-primary shrink-0" />
              <span className="truncate">
                {selectedFile ? selectedFile.name : "Choose .pdf question paper..."}
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex flex-col justify-end space-y-2">
            <label className="inline-flex items-center gap-2 text-xs font-mono text-text-dim cursor-pointer">
              <input
                type="checkbox"
                checked={forceOcr}
                onChange={(e) => setForceOcr(e.target.checked)}
                className="accent-primary"
              />
              <span>Force OCR on all pages</span>
            </label>
            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="w-full py-2 px-4 rounded-sm bg-primary hover:bg-primary-dim text-bg-base font-sans text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Extracting...
                </>
              ) : (
                <>
                  <ScanText className="h-4 w-4" /> Extract &amp; Stage for Review
                </>
              )}
            </button>
          </div>
        </div>

        {progress && (
          <div className="p-3 rounded-sm bg-bg-base border border-primary/30 text-xs font-mono text-primary flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            <span>{progress.message}</span>
          </div>
        )}
      </form>

      {/* Uploaded Documents List */}
      <div className="p-5 rounded-sm bg-bg-surface border border-border-sharp space-y-3">
        <div className="flex items-center justify-between border-b border-border-sharp/50 pb-2">
          <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            Uploaded PDF Documents ({sources.length})
          </h3>
        </div>

        {loading ? (
          <div className="py-4 text-xs font-mono text-text-dim">Loading documents...</div>
        ) : sources.length === 0 ? (
          <p className="text-xs font-sans text-text-dim">
            No PDF question papers uploaded yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sources.map((src) => (
              <div
                key={src.id}
                className={`p-3 rounded-sm border text-xs flex flex-col justify-between gap-2 ${
                  sourceFilter === src.id
                    ? "border-primary bg-primary/5"
                    : "border-border-sharp bg-bg-base"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-sm bg-primary/15 text-primary font-bold">
                      {src.company}
                    </span>
                    <span className="font-mono text-[10px] text-emerald-400">{src.status}</span>
                  </div>
                  <div className="font-sans font-semibold text-text-main truncate">
                    {src.title || "Uploaded PDF"}
                  </div>
                  <div className="font-mono text-[10px] text-text-dim">
                    {src.pageCount || "?"} pages • {src.itemCount} extracted •{" "}
                    {new Date(src.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-border-sharp/40">
                  <button
                    type="button"
                    onClick={() => setSourceFilter(sourceFilter === src.id ? "ALL" : src.id)}
                    className="font-mono text-[10px] text-primary hover:underline"
                  >
                    {sourceFilter === src.id ? "Show All Docs" : "Filter Questions"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSource(src.id)}
                    className="font-mono text-[10px] text-rose-400 hover:underline flex items-center gap-1"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Extracted Questions Review Queue */}
      <div className="p-5 rounded-sm bg-bg-surface border border-border-sharp space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-border-sharp/50 pb-3">
          <div>
            <h3 className="font-display text-base font-bold text-text-main">
              Extracted Questions Review Queue ({filteredItems.length})
            </h3>
            <p className="font-sans text-xs text-text-dim">
              Edit, verify answers, resolve duplicate warnings, and approve before publishing to students.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-bg-base border border-border-sharp rounded-sm px-2.5 py-1.5 text-xs font-mono text-text-main"
            >
              <option value="ALL">Status: All</option>
              <option value="PENDING">Pending Review</option>
              <option value="APPROVED">Approved &amp; Published</option>
              <option value="REJECTED">Rejected</option>
            </select>

            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="bg-bg-base border border-border-sharp rounded-sm px-2.5 py-1.5 text-xs font-mono text-text-main"
            >
              <option value="ALL">Company: All</option>
              {distinctCompanies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {selectedIds.size > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => handleBatchAction("batch-approve")}
                  className="px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-[11px] font-bold flex items-center gap-1"
                >
                  <Check className="h-3.5 w-3.5" /> Approve &amp; Publish ({selectedIds.size})
                </button>
                <button
                  type="button"
                  onClick={() => handleBatchAction("batch-reject")}
                  className="px-3 py-1.5 rounded-sm bg-rose-700 hover:bg-rose-600 text-white font-mono text-[11px] font-bold flex items-center gap-1"
                >
                  <X className="h-3.5 w-3.5" /> Reject ({selectedIds.size})
                </button>
              </>
            )}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <p className="text-xs font-sans text-text-dim py-6 text-center">
            No extracted PDF questions match the selected filters.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredItems.map((item) => {
              const checked = selectedIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-sm bg-bg-base border border-border-sharp space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = new Set(selectedIds);
                          if (checked) next.delete(item.id);
                          else next.add(item.id);
                          setSelectedIds(next);
                        }}
                        className="mt-1 accent-primary"
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-primary/15 text-primary border border-primary/30 font-bold flex items-center gap-1">
                            <Building2 className="h-3 w-3" /> {item.company}
                          </span>
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-bg-surface border border-border-sharp text-text-dim">
                            {item.pageTitle} • Page {item.pageNumber ?? "?"}
                          </span>
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded-sm uppercase font-bold ${
                              item.status === "APPROVED"
                                ? "bg-emerald-950/50 text-emerald-400 border border-emerald-800/40"
                                : item.status === "REJECTED"
                                ? "bg-rose-950/50 text-rose-400 border border-rose-800/40"
                                : "bg-amber-950/50 text-amber-300 border border-amber-800/40"
                            }`}
                          >
                            {item.status}
                          </span>
                          {item.ocrConfidence !== null && (
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-bg-surface border border-border-sharp text-cyan-300">
                              OCR {Math.round(item.ocrConfidence)}%
                            </span>
                          )}
                          {item.hasDiagram && (
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-purple-950/50 text-purple-300 border border-purple-800/40 flex items-center gap-1">
                              <ImageIcon className="h-3 w-3" /> Diagram/Image
                            </span>
                          )}
                          {item.isDuplicate && (
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-rose-950/50 text-rose-300 border border-rose-800/40 flex items-center gap-1">
                              <Copy className="h-3 w-3" /> Possible Duplicate (
                              {Math.round((item.similarityScore || 0) * 100)}%)
                            </span>
                          )}
                          {!item.hasVerifiedAnswer && (
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded-sm bg-amber-950/50 text-amber-300 border border-amber-800/40 flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> Missing Verified Answer
                            </span>
                          )}
                        </div>

                        <h4 className="font-sans text-sm font-bold text-text-main">{item.title}</h4>
                        <p className="font-sans text-xs text-text-dim whitespace-pre-line">
                          {item.description}
                        </p>
                        {item.options.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {item.options.map((opt, idx) => (
                              <span
                                key={idx}
                                className={`font-mono text-[11px] px-2 py-0.5 rounded-sm border ${
                                  item.correctAnswer === idx
                                    ? "border-emerald-600 bg-emerald-950/40 text-emerald-300 font-bold"
                                    : "border-border-sharp bg-bg-surface text-text-dim"
                                }`}
                              >
                                {String.fromCharCode(65 + idx)}) {opt}
                              </span>
                            ))}
                          </div>
                        )}
                        {item.reviewNotes && (
                          <p className="font-mono text-[10px] text-amber-300/90 pt-1">
                            Note: {item.reviewNotes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditor(item)}
                        className="px-2.5 py-1.5 rounded-sm border border-border-sharp bg-bg-surface hover:border-primary text-xs font-mono text-text-main flex items-center gap-1"
                      >
                        <Edit2 className="h-3 w-3" /> Edit
                      </button>
                      {item.status !== "APPROVED" && (
                        <button
                          type="button"
                          onClick={() => handleSingleAction(item, "approve")}
                          className="px-2.5 py-1.5 rounded-sm bg-emerald-600/20 border border-emerald-600/40 hover:bg-emerald-600/30 text-emerald-300 text-xs font-mono flex items-center gap-1"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Publish
                        </button>
                      )}
                      {item.status === "PENDING" && (
                        <button
                          type="button"
                          onClick={() => handleSingleAction(item, "reject")}
                          className="px-2.5 py-1.5 rounded-sm bg-rose-950/40 border border-rose-800/40 hover:bg-rose-900/50 text-rose-300 text-xs font-mono flex items-center gap-1"
                        >
                          <XCircle className="h-3 w-3" /> Reject
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSingleAction(item, "delete")}
                        className="p-1.5 rounded-sm border border-border-sharp text-text-sub hover:text-rose-400"
                        title="Delete staged item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-bg-surface border border-border-sharp rounded-sm p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border-sharp pb-3">
              <h3 className="font-display text-base font-bold text-text-main">
                Edit Extracted Question (Page {editingItem.pageNumber ?? "?"})
              </h3>
              <button type="button" onClick={() => setEditingItem(null)}>
                <X className="h-4 w-4 text-text-sub" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-mono text-[10px] text-text-sub uppercase block mb-1">
                  Company
                </label>
                <input
                  value={editCompany}
                  onChange={(e) => setEditCompany(e.target.value)}
                  className="w-full bg-bg-base border border-border-sharp rounded-sm px-2.5 py-1.5 text-xs text-text-main"
                />
              </div>
              <div>
                <label className="font-mono text-[10px] text-text-sub uppercase block mb-1">
                  Category
                </label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full bg-bg-base border border-border-sharp rounded-sm px-2.5 py-1.5 text-xs text-text-main"
                >
                  {PLACEMENT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-mono text-[10px] text-text-sub uppercase block mb-1">
                  Difficulty / Type
                </label>
                <div className="flex gap-2">
                  <select
                    value={editDifficulty}
                    onChange={(e) => setEditDifficulty(e.target.value)}
                    className="w-1/2 bg-bg-base border border-border-sharp rounded-sm px-2 py-1.5 text-xs text-text-main"
                  >
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                  </select>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value)}
                    className="w-1/2 bg-bg-base border border-border-sharp rounded-sm px-2 py-1.5 text-xs text-text-main"
                  >
                    <option value="MCQ">MCQ</option>
                    <option value="CODE">CODE</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="font-mono text-[10px] text-text-sub uppercase block mb-1">
                Title
              </label>
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full bg-bg-base border border-border-sharp rounded-sm px-3 py-2 text-xs text-text-main"
              />
            </div>

            <div>
              <label className="font-mono text-[10px] text-text-sub uppercase block mb-1">
                Question Text &amp; Code Snippet
              </label>
              <textarea
                rows={4}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full bg-bg-base border border-border-sharp rounded-sm p-3 text-xs text-text-main font-mono"
              />
            </div>

            <div>
              <label className="font-mono text-[10px] text-text-sub uppercase block mb-1">
                Options (One per line — supports 4 or more)
              </label>
              <textarea
                rows={4}
                value={editOptionsText}
                onChange={(e) => setEditOptionsText(e.target.value)}
                className="w-full bg-bg-base border border-border-sharp rounded-sm p-3 text-xs text-text-main"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-mono text-[10px] text-text-sub uppercase block mb-1">
                  Correct Answer Index (0=A, 1=B, 2=C, 3=D...)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editCorrectAnswer}
                  onChange={(e) => setEditCorrectAnswer(e.target.value)}
                  placeholder="Leave blank if unverified"
                  className="w-full bg-bg-base border border-border-sharp rounded-sm px-3 py-2 text-xs text-text-main"
                />
              </div>
              <div>
                <label className="font-mono text-[10px] text-text-sub uppercase block mb-1">
                  Explanation (Optional)
                </label>
                <input
                  value={editExplanation}
                  onChange={(e) => setEditExplanation(e.target.value)}
                  className="w-full bg-bg-base border border-border-sharp rounded-sm px-3 py-2 text-xs text-text-main"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border-sharp">
              <button
                type="button"
                onClick={() => handleSaveEdit(false)}
                disabled={savingEdit}
                className="px-4 py-2 rounded-sm border border-border-sharp bg-bg-base text-xs font-mono text-text-main hover:border-primary"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => handleSaveEdit(true)}
                disabled={savingEdit}
                className="px-4 py-2 rounded-sm bg-primary text-bg-base text-xs font-bold uppercase tracking-wider hover:bg-primary-dim"
              >
                {savingEdit ? "Saving..." : "Approve & Publish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
