"use client";

import React, { useState, useEffect, useMemo, FormEvent } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  ShieldAlert,
  Loader2,
  Plus,
  Search,
  ArrowLeft,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Building2,
  BookOpenCheck,
  Check,
  X,
  AlertTriangle,
  Download,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Layers,
  Award,
  FileText,
  Copy,
  SlidersHorizontal,
  ChevronDown,
  Globe,
  Compass,
  ArrowRight,
} from "lucide-react";
import {
  PlacementResearchSource,
  PlacementResearchItem,
  ResearchStats,
} from "@/lib/placement/placementResearchTypes";
import { PLACEMENT_CATEGORIES } from "@/lib/placement/placementData";
import { SUPPORTED_RESEARCH_COMPANIES } from "@/lib/placement/placementCompanyConfigs";
import { PlacementCategoryKey, QuestionDifficulty } from "@/lib/placement/placementTypes";

export default function AdminPlacementResearchPage() {
  const { data: session, status: authStatus } = useSession();

  const [activeTab, setActiveTab] = useState<"items" | "sources">("items");
  const [sources, setSources] = useState<PlacementResearchSource[]>([]);
  const [items, setItems] = useState<PlacementResearchItem[]>([]);
  const [stats, setStats] = useState<ResearchStats | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedStatus, setSelectedStatus] = useState<string>("PENDING");
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState<string>("ALL");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedCompanyMatch, setSelectedCompanyMatch] = useState<string>("ALL");
  const [selectedDuplicateFilter, setSelectedDuplicateFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Source submission state
  const [newUrl, setNewUrl] = useState("");
  const [targetCompany, setTargetCompany] = useState<string>("Auto-Detect");
  const [crawling, setCrawling] = useState(false);

  // Edit / Review Modal state
  const [activeModal, setActiveModal] = useState<"edit" | "reject" | null>(null);
  const [selectedItem, setSelectedItem] = useState<PlacementResearchItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  // Edit form state
  const [editFormData, setEditFormData] = useState<{
    title: string;
    description: string;
    categoryId: PlacementCategoryKey;
    subtopic: string;
    difficulty: QuestionDifficulty;
    type: "MCQ" | "CODE";
    options: string[];
    correctAnswer: number;
    explanation: string;
    role: string;
    round: string;
    year: number;
    evidenceType: "CANDIDATE_REPORTED" | "SYLLABUS_ALIGNED" | "SKILLFORGE_PRACTICE";
  }>({
    title: "",
    description: "",
    categoryId: "quantitative-aptitude",
    subtopic: "percentages-pl",
    difficulty: "MEDIUM",
    type: "MCQ",
    options: ["", "", "", ""],
    correctAnswer: 0,
    explanation: "",
    role: "TCS Ninja",
    round: "Cognitive Assessment",
    year: 2024,
    evidenceType: "CANDIDATE_REPORTED",
  });

  // Batch selection
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());

  // Notification
  const [notification, setNotification] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const isAdmin = session?.user?.role === "ADMIN" || session?.user?.role === "SUPER_ADMIN";

  // Load data
  const loadData = async () => {
    try {
      setLoading(true);
      const [sourcesRes, itemsRes] = await Promise.all([
        fetch("/api/admin/placement/research/sources"),
        fetch("/api/admin/placement/research/items"),
      ]);

      const sourcesJson = await sourcesRes.json();
      const itemsJson = await itemsRes.json();

      if (sourcesJson.success) {
        setSources(sourcesJson.data.sources || []);
        setStats(sourcesJson.data.stats || null);
      }
      if (itemsJson.success) {
        setItems(itemsJson.data.items || []);
      }
    } catch {
      setNotification({
        type: "error",
        message: "Failed to load research data from server",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void loadData();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  // Handle adding source URL
  const handleAddSource = async (e?: FormEvent, directUrl?: string, directCompany?: string) => {
    if (e) e.preventDefault();
    const urlToCrawl = (directUrl || newUrl).trim();
    if (!urlToCrawl) return;
    const comp = directCompany || (targetCompany !== "Auto-Detect" ? targetCompany : undefined);

    setCrawling(true);
    setNotification(null);

    try {
      const res = await fetch("/api/admin/placement/research/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlToCrawl, company: comp }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setNotification({
          type: "success",
          message: json.message || "Content successfully extracted and staged for review!",
        });
        setNewUrl("");
        await loadData();
      } else {
        setNotification({
          type: "error",
          message: json.error || "Failed to process source URL",
        });
      }
    } catch {
      setNotification({
        type: "error",
        message: "Network error during extraction",
      });
    } finally {
      setCrawling(false);
    }
  };

  // Open Edit Modal
  const openEditModal = (item: PlacementResearchItem) => {
    setSelectedItem(item);
    setEditFormData({
      title: item.title,
      description: item.description,
      categoryId: item.categoryId,
      subtopic: item.subtopic,
      difficulty: item.difficulty,
      type: item.type,
      options: item.options.length >= 2 ? [...item.options] : ["", "", "", ""],
      correctAnswer: typeof item.correctAnswer === "number" ? item.correctAnswer : 0,
      explanation: item.explanation || "",
      role: item.role || "TCS Ninja",
      round: item.round || "Cognitive Assessment",
      year: item.year || 2024,
      evidenceType: item.evidenceType,
    });
    setActiveModal("edit");
  };

  // Handle Single Approve
  const handleApprove = async (id: string) => {
    setSubmittingAction(true);
    setNotification(null);

    try {
      const res = await fetch(`/api/admin/placement/research/items/${id}/approve`, {
        method: "POST",
      });
      const json = await res.json();

      if (res.ok && json.success) {
        setNotification({
          type: "success",
          message: "Question approved and published directly to live student Placement Question Bank!",
        });
        if (activeModal) setActiveModal(null);
        await loadData();
      } else {
        setNotification({
          type: "error",
          message: json.error || "Failed to approve question",
        });
      }
    } catch {
      setNotification({
        type: "error",
        message: "Network error during approval",
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  // Handle Single Reject
  const handleReject = async () => {
    if (!selectedItem) return;
    setSubmittingAction(true);
    setNotification(null);

    try {
      const res = await fetch(`/api/admin/placement/research/items/${selectedItem.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectReason }),
      });
      const json = await res.json();

      if (res.ok && json.success) {
        setNotification({
          type: "info",
          message: "Item marked as REJECTED",
        });
        setActiveModal(null);
        setRejectReason("");
        await loadData();
      } else {
        setNotification({
          type: "error",
          message: json.error || "Failed to reject item",
        });
      }
    } catch {
      setNotification({
        type: "error",
        message: "Network error during rejection",
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  // Save changes from Edit Modal
  const handleSaveEdit = async (e: FormEvent, andApprove: boolean = false) => {
    e.preventDefault();
    if (!selectedItem) return;
    setSubmittingAction(true);
    setNotification(null);

    try {
      const payload = {
        title: editFormData.title.trim(),
        description: editFormData.description.trim(),
        categoryId: editFormData.categoryId,
        subtopic: editFormData.subtopic.trim(),
        difficulty: editFormData.difficulty,
        type: editFormData.type,
        options: editFormData.options.map((o) => o.trim()).filter((o) => o.length > 0),
        correctAnswer: Number(editFormData.correctAnswer),
        hasVerifiedAnswer: true,
        explanation: editFormData.explanation.trim(),
        role: editFormData.role.trim(),
        round: editFormData.round.trim(),
        year: Number(editFormData.year),
        evidenceType: editFormData.evidenceType,
      };

      const res = await fetch(`/api/admin/placement/research/items/${selectedItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        if (andApprove) {
          // Immediately approve into live bank
          await handleApprove(selectedItem.id);
        } else {
          setNotification({
            type: "success",
            message: "Research item details updated successfully",
          });
          setActiveModal(null);
          await loadData();
        }
      } else {
        setNotification({
          type: "error",
          message: json.error || "Failed to update item",
        });
      }
    } catch {
      setNotification({
        type: "error",
        message: "Network error saving item",
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  // Handle Batch Actions
  const handleBatchAction = async (action: "APPROVE" | "REJECT") => {
    if (selectedItemIds.size === 0) return;
    setSubmittingAction(true);

    try {
      const res = await fetch("/api/admin/placement/research/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          itemIds: Array.from(selectedItemIds),
          reason: action === "REJECT" ? "Batch rejected by admin" : undefined,
        }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setNotification({
          type: "success",
          message: json.message || "Batch action completed successfully",
        });
        setSelectedItemIds(new Set());
        await loadData();
      } else {
        setNotification({
          type: "error",
          message: json.error || "Failed batch action",
        });
      }
    } catch {
      setNotification({
        type: "error",
        message: "Error executing batch operation",
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  // Toggle selection for an item
  const toggleSelect = (id: string) => {
    const next = new Set(selectedItemIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedItemIds(next);
  };

  // Filter items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedStatus !== "ALL" && item.status !== selectedStatus) return false;
      if (selectedCompanyFilter !== "ALL" && item.company?.toLowerCase() !== selectedCompanyFilter.toLowerCase()) return false;
      if (selectedCategory !== "all" && item.categoryId !== selectedCategory) return false;
      if (selectedCompanyMatch !== "ALL" && item.companyMatch !== selectedCompanyMatch) return false;
      if (selectedDuplicateFilter === "DUPLICATES_ONLY" && !item.isDuplicate) return false;
      if (selectedDuplicateFilter === "UNIQUE_ONLY" && item.isDuplicate) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchDesc = item.description.toLowerCase().includes(q);
        const matchRole = item.role?.toLowerCase().includes(q);
        const matchUrl = item.sourceUrl.toLowerCase().includes(q);
        const matchComp = item.company?.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchRole && !matchUrl && !matchComp) return false;
      }

      return true;
    });
  }, [items, selectedStatus, selectedCompanyFilter, selectedCategory, selectedCompanyMatch, selectedDuplicateFilter, searchQuery]);

  // Select all visible filtered items
  const toggleSelectAll = () => {
    if (selectedItemIds.size === filteredItems.length && filteredItems.length > 0) {
      setSelectedItemIds(new Set());
    } else {
      setSelectedItemIds(new Set(filteredItems.map((i) => i.id)));
    }
  };

  if (authStatus === "loading" || loading) {
    return (
      <div className="min-h-screen bg-bg-base flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!session || !isAdmin) {
    return (
      <div className="min-h-screen bg-bg-base flex items-center justify-center p-4">
        <div className="max-w-md w-full p-8 rounded-sm bg-bg-surface border border-border-sharp text-center space-y-4">
          <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-xl font-display font-bold text-text-main uppercase">
            Access Restricted
          </h2>
          <p className="text-xs text-text-dim">
            Administrator permissions (ADMIN or SUPER_ADMIN) are strictly required to access the Placement Research & Scraping Suite.
          </p>
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-primary text-bg-base font-bold text-xs uppercase"
          >
            Admin Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-base py-10 px-4 sm:px-6 lg:px-8 animate-in fade-in duration-300">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Navigation Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between border-b border-border-sharp pb-4 gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/admin/placement"
              className="inline-flex items-center gap-2 text-xs font-mono text-text-sub hover:text-primary transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Placement Question Bank
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-primary bg-primary/10 border border-primary/20 px-2.5 py-0.5 rounded-sm font-bold">
              ADMIN RESEARCH TOOL • TCS INTELLIGENCE
            </span>
            <span className="font-mono text-[10px] text-emerald-400 bg-emerald-950/30 border border-emerald-800/30 px-2.5 py-0.5 rounded-sm">
              STAGED PENDING REVIEW
            </span>
          </div>
        </div>

        {/* Header with Switcher Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-primary/10 border border-primary/30 text-primary">
              <Compass className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold text-text-main tracking-tight flex items-center gap-2">
                Placement Research & Scraping Suite
              </h1>
              <p className="text-xs text-text-dim mt-0.5">
                Collect public placement & interview article URLs across 13 IT companies (TCS, Infosys, Cognizant, IBM, HCLTech, etc.), extract candidate debriefs, detect duplicates, and review records before publishing to the live question bank.
              </p>
            </div>
          </div>

          {/* Quick Tab Switcher */}
          <div className="flex items-center gap-2 bg-bg-surface p-1 rounded-sm border border-border-sharp self-start md:self-auto">
            <Link
              href="/admin/placement"
              className="px-3 py-1.5 rounded-sm text-xs font-mono font-medium text-text-sub hover:text-text-main transition-colors"
            >
              Question Bank
            </Link>
            <span className="px-3 py-1.5 rounded-sm text-xs font-mono font-bold bg-primary text-bg-base">
              Research & Scraper
            </span>
          </div>
        </div>

        {/* Notifications */}
        {notification && (
          <div
            className={`p-3.5 rounded-sm border flex items-center justify-between text-xs font-sans ${
              notification.type === "success"
                ? "bg-emerald-950/40 border-emerald-800/60 text-emerald-300"
                : notification.type === "info"
                ? "bg-blue-950/40 border-blue-800/60 text-blue-300"
                : "bg-rose-950/40 border-rose-800/60 text-rose-300"
            }`}
          >
            <div className="flex items-center gap-2">
              {notification.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              ) : notification.type === "info" ? (
                <Check className="w-4 h-4 text-blue-400 flex-shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
              )}
              <span>{notification.message}</span>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="text-text-sub hover:text-text-main"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Aggregate KPI Stat Cards */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3.5 rounded-sm bg-bg-surface border border-border-sharp">
              <span className="font-mono text-[10px] text-text-sub uppercase block">Total Staged</span>
              <span className="font-mono text-xl font-bold text-text-main mt-1 block">
                {stats.totalItems}
              </span>
              <span className="font-mono text-[9px] text-text-dim mt-0.5 block">From {stats.totalSources} Sources</span>
            </div>

            <div className="p-3.5 rounded-sm bg-amber-950/20 border border-amber-800/30">
              <span className="font-mono text-[10px] text-amber-400 uppercase font-semibold block">Pending Review</span>
              <span className="font-mono text-xl font-bold text-amber-300 mt-1 block">
                {stats.pendingCount}
              </span>
              <span className="font-mono text-[9px] text-amber-400/70 mt-0.5 block">Requires Approval</span>
            </div>

            <div className="p-3.5 rounded-sm bg-emerald-950/20 border border-emerald-800/30">
              <span className="font-mono text-[10px] text-emerald-400 uppercase font-semibold block">Approved (Live)</span>
              <span className="font-mono text-xl font-bold text-emerald-400 mt-1 block">
                {stats.approvedCount}
              </span>
              <span className="font-mono text-[9px] text-emerald-400/70 mt-0.5 block">Published to Bank</span>
            </div>

            <div className="p-3.5 rounded-sm bg-rose-950/20 border border-rose-800/30">
              <span className="font-mono text-[10px] text-rose-400 uppercase font-semibold block">Rejected</span>
              <span className="font-mono text-xl font-bold text-rose-400 mt-1 block">
                {stats.rejectedCount}
              </span>
              <span className="font-mono text-[9px] text-rose-400/70 mt-0.5 block">Filtered Out</span>
            </div>

            <div className="p-3.5 rounded-sm bg-bg-surface border border-border-sharp">
              <span className="font-mono text-[10px] text-amber-300 uppercase block">Duplicate Flags</span>
              <span className="font-mono text-xl font-bold text-amber-400 mt-1 block">
                {stats.duplicateCount}
              </span>
              <span className="font-mono text-[9px] text-text-dim mt-0.5 block">&ge; 70% Similarity</span>
            </div>

            <div className="p-3.5 rounded-sm bg-bg-surface border border-border-sharp">
              <span className="font-mono text-[10px] text-cyan-400 uppercase block">Uncertain Match</span>
              <span className="font-mono text-xl font-bold text-cyan-300 mt-1 block">
                {stats.uncertainCount}
              </span>
              <span className="font-mono text-[9px] text-text-dim mt-0.5 block">Review Company</span>
            </div>
          </div>
        )}

        {/* Source Addition Card */}
        <div className="p-5 rounded-sm bg-bg-surface border border-border-sharp space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-text-main uppercase tracking-wider flex items-center gap-2">
                <Globe className="w-4 h-4 text-primary" /> Source Collection & Web Extraction
              </h2>
              <p className="text-xs text-text-dim mt-0.5">
                Input public placement articles or interview debrief URLs. Extract questions into PENDING REVIEW.
              </p>
            </div>
            <span className="font-mono text-[10px] text-text-sub border border-border-sharp px-2 py-1 rounded-sm bg-bg-base/60">
              Timeout: 8s • Rate Limited • Public Pages Only
            </span>
          </div>

          <form onSubmit={(e) => handleAddSource(e)} className="flex flex-col sm:flex-row gap-2">
            <select
              value={targetCompany}
              onChange={(e) => setTargetCompany(e.target.value)}
              className="bg-bg-base border border-border-sharp px-3 py-2 rounded-sm text-xs text-text-main focus:outline-none focus:border-primary font-mono sm:w-44 flex-shrink-0"
            >
              <option value="Auto-Detect">Auto-Detect Company</option>
              {SUPPORTED_RESEARCH_COMPANIES.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="url"
              required
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://example.com/company-placement-interview-questions-2024"
              className="flex-1 bg-bg-base border border-border-sharp px-3.5 py-2 rounded-sm text-xs text-text-main placeholder:text-text-sub focus:outline-none focus:border-primary font-mono"
            />
            <button
              type="submit"
              disabled={crawling}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-sm bg-primary hover:bg-primary-dim text-bg-base font-sans text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 flex-shrink-0"
            >
              {crawling ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Extracting...
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" /> Fetch & Extract Questions
                </>
              )}
            </button>
          </form>

          {/* Quick Pilot Pre-fills for Testing */}
          <div className="pt-2 border-t border-border-sharp/40 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono text-[10px] text-text-sub">Pilot Sample URLs:</span>
            <button
              type="button"
              onClick={() =>
                handleAddSource(
                  undefined,
                  "https://www.tcs.com/careers/india/tcs-all-india-nqt-hiring/pilot-syllabus-sample-papers",
                  "TCS"
                )
              }
              className="font-mono text-[10px] text-primary/80 hover:text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-sm transition-colors"
            >
              + TCS Cognitive Paper
            </button>
            <button
              type="button"
              onClick={() =>
                handleAddSource(
                  undefined,
                  "https://placement-research.skillforge.dev/debriefs/infosys-systems-engineer-specialist-programmer-2024",
                  "Infosys"
                )
              }
              className="font-mono text-[10px] text-blue-400 hover:text-blue-300 bg-blue-950/30 border border-blue-800/30 px-2 py-0.5 rounded-sm transition-colors"
            >
              + Infosys SE & SP Debrief
            </button>
            <button
              type="button"
              onClick={() =>
                handleAddSource(
                  undefined,
                  "https://placement-research.skillforge.dev/debriefs/cognizant-genc-elevate-interview-experience-2024",
                  "Cognizant"
                )
              }
              className="font-mono text-[10px] text-purple-400 hover:text-purple-300 bg-purple-950/30 border border-purple-800/30 px-2 py-0.5 rounded-sm transition-colors"
            >
              + Cognizant GenC Elevate
            </button>
            <button
              type="button"
              onClick={() =>
                handleAddSource(
                  undefined,
                  "https://placement-research.skillforge.dev/debriefs/generic-campus-placement-aptitude-questions",
                  "Auto-Detect"
                )
              }
              className="font-mono text-[10px] text-amber-400 hover:text-amber-300 bg-amber-950/30 border border-amber-800/30 px-2 py-0.5 rounded-sm transition-colors"
            >
              + Generic Math (Uncertain Test)
            </button>
          </div>
        </div>

        {/* Section View Tabs: Review Worklist vs Monitored Sources */}
        <div className="flex items-center justify-between border-b border-border-sharp pb-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab("items")}
              className={`font-mono text-xs uppercase font-bold px-3 py-1.5 rounded-sm transition-colors flex items-center gap-2 ${
                activeTab === "items"
                  ? "bg-primary text-bg-base"
                  : "text-text-sub hover:text-text-main"
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Review Worklist ({filteredItems.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("sources")}
              className={`font-mono text-xs uppercase font-bold px-3 py-1.5 rounded-sm transition-colors flex items-center gap-2 ${
                activeTab === "sources"
                  ? "bg-primary text-bg-base"
                  : "text-text-sub hover:text-text-main"
              }`}
            >
              <Globe className="w-3.5 h-3.5" /> Collected Sources ({sources.length})
            </button>
          </div>

          {/* Export Buttons */}
          <div className="flex items-center gap-2">
            <a
              href={`/api/admin/placement/research/export?format=csv&status=${selectedStatus}&category=${selectedCategory}&company=${selectedCompanyFilter}`}
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-bg-surface hover:bg-bg-elevated border border-border-sharp text-text-sub hover:text-text-main font-mono text-xs transition-colors"
            >
              <Download className="w-3 h-3 text-emerald-400" /> Export CSV
            </a>
            <a
              href={`/api/admin/placement/research/export?format=json&status=${selectedStatus}&category=${selectedCategory}&company=${selectedCompanyFilter}`}
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-bg-surface hover:bg-bg-elevated border border-border-sharp text-text-sub hover:text-text-main font-mono text-xs transition-colors"
            >
              <Download className="w-3 h-3 text-cyan-400" /> Export JSON
            </a>
          </div>
        </div>

        {/* VIEW 1: REVIEW WORKLIST (STAGED QUESTIONS) */}
        {activeTab === "items" && (
          <div className="space-y-4">
            {/* Filter Bar */}
            <div className="p-3.5 rounded-sm bg-bg-surface border border-border-sharp space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                {/* Status Tabs */}
                <div className="flex flex-wrap gap-1.5">
                  {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSelectedStatus(st)}
                      className={`px-3 py-1 rounded-sm font-mono text-[11px] font-bold uppercase tracking-wider transition-colors border ${
                        selectedStatus === st
                          ? st === "PENDING"
                            ? "bg-amber-500 text-bg-base border-amber-500"
                            : st === "APPROVED"
                            ? "bg-emerald-500 text-bg-base border-emerald-500"
                            : st === "REJECTED"
                            ? "bg-rose-500 text-bg-base border-rose-500"
                            : "bg-primary text-bg-base border-primary"
                          : "bg-bg-base border-border-sharp text-text-sub hover:text-text-main"
                      }`}
                    >
                      {st === "PENDING" ? "Pending Review" : st}
                    </button>
                  ))}
                </div>

                {/* Secondary Dropdown Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Company Filter */}
                  <select
                    value={selectedCompanyFilter}
                    onChange={(e) => setSelectedCompanyFilter(e.target.value)}
                    className="bg-bg-base border border-border-sharp px-2.5 py-1 rounded-sm text-xs font-mono text-text-main focus:outline-none"
                  >
                    <option value="ALL">All Companies (13)</option>
                    {SUPPORTED_RESEARCH_COMPANIES.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} {stats?.byCompany?.[c.name] ? `(${stats.byCompany[c.name]})` : ""}
                      </option>
                    ))}
                  </select>

                  {/* Category Filter */}
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="bg-bg-base border border-border-sharp px-2.5 py-1 rounded-sm text-xs font-mono text-text-main focus:outline-none"
                  >
                    <option value="all">All Categories</option>
                    <option value="quantitative-aptitude">Quantitative Aptitude & DI</option>
                    <option value="logical-reasoning">Logical Reasoning</option>
                    <option value="verbal-ability">Verbal Ability</option>
                    <option value="dsa-coding">DSA & Coding</option>
                    <option value="technical-fundamentals">Technical Fundamentals</option>
                    <option value="hr-interview">HR & Behavioral</option>
                  </select>

                  {/* Company Match Filter */}
                  <select
                    value={selectedCompanyMatch}
                    onChange={(e) => setSelectedCompanyMatch(e.target.value)}
                    className="bg-bg-base border border-border-sharp px-2.5 py-1 rounded-sm text-xs font-mono text-text-main focus:outline-none"
                  >
                    <option value="ALL">All Company Matches</option>
                    <option value="CONFIDENT">Confident Match</option>
                    <option value="UNCERTAIN">Uncertain Match Only</option>
                  </select>

                  {/* Duplicate Filter */}
                  <select
                    value={selectedDuplicateFilter}
                    onChange={(e) => setSelectedDuplicateFilter(e.target.value)}
                    className="bg-bg-base border border-border-sharp px-2.5 py-1 rounded-sm text-xs font-mono text-text-main focus:outline-none"
                  >
                    <option value="ALL">All Uniqueness</option>
                    <option value="DUPLICATES_ONLY">Duplicates Only (&ge;70%)</option>
                    <option value="UNIQUE_ONLY">Unique Records Only</option>
                  </select>
                </div>
              </div>

              {/* Search & Batch Actions Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-border-sharp/40">
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-xs font-mono text-text-sub cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        selectedItemIds.size > 0 && selectedItemIds.size === filteredItems.length
                      }
                      onChange={toggleSelectAll}
                      className="rounded border-border-sharp text-primary"
                    />
                    <span>Select All ({selectedItemIds.size})</span>
                  </label>

                  {selectedItemIds.size > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleBatchAction("APPROVE")}
                        disabled={submittingAction}
                        className="px-2.5 py-1 rounded-sm bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-[11px] font-bold uppercase transition-colors"
                      >
                        Batch Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBatchAction("REJECT")}
                        disabled={submittingAction}
                        className="px-2.5 py-1 rounded-sm bg-rose-600 hover:bg-rose-500 text-white font-mono text-[11px] font-bold uppercase transition-colors"
                      >
                        Batch Reject
                      </button>
                    </div>
                  )}
                </div>

                <div className="relative w-full sm:w-64">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search candidate questions..."
                    className="w-full bg-bg-base border border-border-sharp px-3 py-1.5 pl-8 rounded-sm text-xs text-text-main placeholder:text-text-sub focus:outline-none focus:border-primary"
                  />
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-text-sub" />
                </div>
              </div>
            </div>

            {/* Questions Grid */}
            {filteredItems.length === 0 ? (
              <div className="p-12 text-center border border-border-sharp rounded-sm bg-bg-surface/50 space-y-3">
                <p className="font-sans text-sm text-text-main font-semibold">
                  No research records match the current filter selection.
                </p>
                <p className="font-sans text-xs text-text-dim max-w-md mx-auto">
                  Try clearing the search query or changing the review status tabs.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredItems.map((item) => {
                  const isSelected = selectedItemIds.has(item.id);

                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-sm border transition-all space-y-3 ${
                        isSelected
                          ? "bg-bg-elevated border-primary"
                          : "bg-bg-surface border-border-sharp hover:border-border-sharp/80"
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(item.id)}
                            className="mt-1 rounded border-border-sharp text-primary cursor-pointer"
                          />

                          <div className="space-y-1.5">
                            {/* Badges Row */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              {/* Status Badge */}
                              <span
                                className={`font-mono text-[9px] font-bold px-2 py-0.5 rounded-sm uppercase tracking-wider ${
                                  item.status === "PENDING"
                                    ? "bg-amber-950/40 text-amber-300 border border-amber-800/40"
                                    : item.status === "APPROVED"
                                    ? "bg-emerald-950/40 text-emerald-400 border border-emerald-800/40"
                                    : "bg-rose-950/40 text-rose-400 border border-rose-800/40"
                                }`}
                              >
                                {item.status === "PENDING" ? "Pending Review" : item.status}
                              </span>

                              {/* Company Badge */}
                              <span className="font-mono text-[9px] font-bold text-primary bg-primary/10 border border-primary/30 px-2 py-0.5 rounded-sm flex items-center gap-1">
                                <Building2 className="h-2.5 w-2.5" /> {item.company}
                              </span>

                              {/* Role */}
                              {item.role && (
                                <span className="font-mono text-[9px] text-cyan-400 bg-cyan-950/30 border border-cyan-800/30 px-1.5 py-0.5 rounded-sm">
                                  {item.role}
                                </span>
                              )}

                              {/* Round */}
                              {item.round && (
                                <span className="font-mono text-[9px] text-amber-300 bg-amber-950/30 border border-amber-800/30 px-1.5 py-0.5 rounded-sm">
                                  {item.round}
                                </span>
                              )}

                              {/* Evidence Badge */}
                              <span className="font-mono text-[9px] text-text-sub border border-border-sharp px-1.5 py-0.5 rounded-sm">
                                {item.evidenceType.replace(/_/g, " ")}
                              </span>

                              {/* Difficulty */}
                              <span className="font-mono text-[9px] text-text-dim border border-border-sharp px-1.5 py-0.5 rounded-sm">
                                {item.difficulty}
                              </span>
                            </div>

                            {/* Warning Pills: Duplicate & Uncertain Flags */}
                            <div className="flex flex-wrap items-center gap-2">
                              {item.isDuplicate && (
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-300 bg-amber-950/50 border border-amber-700/60 px-2 py-0.5 rounded-sm font-semibold">
                                  <AlertTriangle className="w-3 h-3 text-amber-400" />
                                  Duplicate Flag ({Math.round((item.similarityScore || 0) * 100)}% match with &quot;{item.duplicateOfTitle || "Existing question"}&quot;)
                                </span>
                              )}

                              {item.isUncertain && (
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 bg-cyan-950/50 border border-cyan-700/60 px-2 py-0.5 rounded-sm font-semibold">
                                  <AlertTriangle className="w-3 h-3 text-cyan-400" />
                                  Uncertain Match (Ambiguous Company Context)
                                </span>
                              )}

                              {!item.hasVerifiedAnswer && (
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-text-sub bg-bg-base border border-border-sharp px-2 py-0.5 rounded-sm">
                                  <HelpCircle className="w-3 h-3 text-text-sub" />
                                  No Verified Answer in Source (Admin input required)
                                </span>
                              )}
                            </div>

                            {/* Title & Description */}
                            <h3 className="font-display text-sm font-bold text-text-main pt-1">
                              {item.title}
                            </h3>
                            <p className="font-sans text-xs text-text-sub line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>

                            {/* Options Preview */}
                            {item.options && item.options.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                                {item.options.map((opt, idx) => (
                                  <div
                                    key={idx}
                                    className={`px-2.5 py-1 rounded-sm text-xs font-mono flex items-center gap-2 border ${
                                      item.correctAnswer === idx
                                        ? "bg-emerald-950/30 border-emerald-800/40 text-emerald-300 font-semibold"
                                        : "bg-bg-base/50 border-border-sharp/40 text-text-sub"
                                    }`}
                                  >
                                    <span className="font-bold">{String.fromCharCode(65 + idx)}.</span>
                                    <span className="truncate">{opt}</span>
                                    {item.correctAnswer === idx && (
                                      <Check className="w-3 h-3 text-emerald-400 ml-auto flex-shrink-0" />
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Source URL Citation */}
                            <div className="pt-2 flex flex-wrap items-center gap-3 text-[11px] font-mono text-text-dim">
                              <a
                                href={item.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-primary inline-flex items-center gap-1 underline decoration-border-sharp underline-offset-2"
                              >
                                <ExternalLink className="w-2.5 h-2.5" /> Source: {item.sourceUrl}
                              </a>
                              {item.pageTitle && <span>• {item.pageTitle}</span>}
                              {item.year && <span>• Year: {item.year}</span>}
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex md:flex-col items-center gap-2 flex-shrink-0 self-end md:self-start">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm bg-bg-elevated hover:bg-bg-surface border border-border-sharp text-text-main font-mono text-xs transition-colors"
                          >
                            <Edit2 className="w-3 h-3 text-primary" /> Review / Edit
                          </button>

                          {item.status !== "APPROVED" && (
                            <button
                              type="button"
                              onClick={() => handleApprove(item.id)}
                              disabled={submittingAction}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm bg-emerald-600/90 hover:bg-emerald-500 text-white font-mono text-xs font-bold uppercase transition-colors"
                            >
                              <Check className="w-3 h-3" /> Approve
                            </button>
                          )}

                          {item.status !== "REJECTED" && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedItem(item);
                                setActiveModal("reject");
                              }}
                              disabled={submittingAction}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border border-rose-800/40 font-mono text-xs transition-colors"
                            >
                              <X className="w-3 h-3" /> Reject
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: COLLECTED SOURCES */}
        {activeTab === "sources" && (
          <div className="space-y-4">
            <div className="p-4 rounded-sm bg-bg-surface border border-border-sharp">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-border-sharp text-text-sub font-mono uppercase text-[10px]">
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Target Domain & URL</th>
                      <th className="py-2.5 px-3">Title</th>
                      <th className="py-2.5 px-3">Items Staged</th>
                      <th className="py-2.5 px-3">Extracted At</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-sharp/40">
                    {sources.map((src) => (
                      <tr key={src.id} className="hover:bg-bg-elevated/40 transition-colors">
                        <td className="py-3 px-3">
                          <span
                            className={`font-mono text-[9px] font-bold px-2 py-0.5 rounded-sm uppercase tracking-wider ${
                              src.status === "COMPLETED"
                                ? "bg-emerald-950/40 text-emerald-400 border border-emerald-800/40"
                                : src.status === "PROCESSING"
                                ? "bg-amber-950/40 text-amber-300 border border-amber-800/40"
                                : "bg-rose-950/40 text-rose-400 border border-rose-800/40"
                            }`}
                          >
                            {src.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <div className="font-bold text-text-main">{src.domain}</div>
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] text-primary/80 hover:text-primary truncate max-w-xs block underline decoration-border-sharp"
                          >
                            {src.url}
                          </a>
                        </td>
                        <td className="py-3 px-3 text-text-main font-medium max-w-sm truncate">
                          {src.title || "Untitled Article"}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-text-main">
                          {src.itemCount} Qs
                        </td>
                        <td className="py-3 px-3 font-mono text-text-dim text-[11px]">
                          {src.extractedAt ? new Date(src.extractedAt).toLocaleString() : "—"}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleAddSource(undefined, src.url)}
                            disabled={crawling}
                            className="p-1 rounded hover:bg-bg-base text-text-sub hover:text-primary transition-colors"
                            title="Re-extract source"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: EDIT / REVIEW RESEARCH ITEM */}
        {activeModal === "edit" && selectedItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col bg-bg-surface border border-border-sharp rounded-sm shadow-2xl overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-border-sharp px-6 py-4 bg-bg-base/70">
                <div>
                  <h3 className="font-display text-base font-bold text-text-main uppercase">
                    Review & Edit Research Item
                  </h3>
                  <p className="font-mono text-xs text-text-sub mt-0.5">
                    Source: {selectedItem.sourceUrl}
                  </p>
                </div>
                <button
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-sm text-text-sub hover:text-text-main"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Form Content */}
              <form
                onSubmit={(e) => handleSaveEdit(e, false)}
                className="flex-1 overflow-y-auto p-6 space-y-4 text-xs font-sans"
              >
                {/* Title */}
                <div className="space-y-1">
                  <label className="font-mono text-text-sub uppercase text-[10px]">Title</label>
                  <input
                    type="text"
                    required
                    value={editFormData.title}
                    onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                    className="w-full bg-bg-base border border-border-sharp px-3 py-2 rounded-sm text-text-main focus:outline-none focus:border-primary font-medium"
                  />
                </div>

                {/* Description */}
                <div className="space-y-1">
                  <label className="font-mono text-text-sub uppercase text-[10px]">
                    Question Description / Problem Statement
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={editFormData.description}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, description: e.target.value })
                    }
                    className="w-full bg-bg-base border border-border-sharp px-3 py-2 rounded-sm text-text-main focus:outline-none focus:border-primary leading-relaxed"
                  />
                </div>

                {/* Classification Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-mono text-text-sub uppercase text-[10px]">Category</label>
                    <select
                      value={editFormData.categoryId}
                      onChange={(e) =>
                        setEditFormData({
                          ...editFormData,
                          categoryId: e.target.value as PlacementCategoryKey,
                        })
                      }
                      className="w-full bg-bg-base border border-border-sharp px-2.5 py-1.5 rounded-sm font-mono text-text-main focus:outline-none"
                    >
                      <option value="quantitative-aptitude">Quantitative Aptitude & DI</option>
                      <option value="logical-reasoning">Logical Reasoning</option>
                      <option value="verbal-ability">Verbal Ability</option>
                      <option value="dsa-coding">DSA & Coding</option>
                      <option value="technical-fundamentals">Technical Fundamentals</option>
                      <option value="hr-interview">HR & Behavioral</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-mono text-text-sub uppercase text-[10px]">TCS Role</label>
                    <select
                      value={editFormData.role}
                      onChange={(e) => setEditFormData({ ...editFormData, role: e.target.value })}
                      className="w-full bg-bg-base border border-border-sharp px-2.5 py-1.5 rounded-sm font-mono text-text-main focus:outline-none"
                    >
                      <option value="TCS Ninja">TCS Ninja</option>
                      <option value="TCS Digital">TCS Digital</option>
                      <option value="TCS Prime">TCS Prime</option>
                      <option value="TCS ASE-T">TCS ASE-T</option>
                      <option value="TCS NQT Fresher">TCS NQT Fresher</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-mono text-text-sub uppercase text-[10px]">Difficulty</label>
                    <select
                      value={editFormData.difficulty}
                      onChange={(e) =>
                        setEditFormData({
                          ...editFormData,
                          difficulty: e.target.value as QuestionDifficulty,
                        })
                      }
                      className="w-full bg-bg-base border border-border-sharp px-2.5 py-1.5 rounded-sm font-mono text-text-main focus:outline-none"
                    >
                      <option value="EASY">EASY</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HARD">HARD</option>
                    </select>
                  </div>
                </div>

                {/* Options & Correct Answer */}
                <div className="space-y-2 pt-2 border-t border-border-sharp/40">
                  <div className="flex items-center justify-between">
                    <label className="font-mono text-text-sub uppercase text-[10px]">
                      Multiple Choice Options (Select Correct Answer)
                    </label>
                    <span className="font-mono text-[10px] text-text-dim">
                      Mark the radio button for the verified answer
                    </span>
                  </div>

                  <div className="space-y-2">
                    {editFormData.options.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correctOptionRadio"
                          checked={editFormData.correctAnswer === idx}
                          onChange={() => setEditFormData({ ...editFormData, correctAnswer: idx })}
                          className="text-primary focus:ring-0 cursor-pointer"
                        />
                        <span className="font-mono font-bold text-xs text-text-sub w-4">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const next = [...editFormData.options];
                            next[idx] = e.target.value;
                            setEditFormData({ ...editFormData, options: next });
                          }}
                          placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                          className="flex-1 bg-bg-base border border-border-sharp px-3 py-1.5 rounded-sm text-text-main focus:outline-none focus:border-primary font-mono text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Explanation */}
                <div className="space-y-1">
                  <label className="font-mono text-text-sub uppercase text-[10px]">
                    Explanation / Solution Details
                  </label>
                  <textarea
                    rows={3}
                    value={editFormData.explanation}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, explanation: e.target.value })
                    }
                    placeholder="Step-by-step verified explanation from source article..."
                    className="w-full bg-bg-base border border-border-sharp px-3 py-2 rounded-sm text-text-main focus:outline-none focus:border-primary"
                  />
                </div>

                {/* Modal Footer Buttons */}
                <div className="pt-4 border-t border-border-sharp flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="px-4 py-2 rounded-sm border border-border-sharp text-text-sub hover:text-text-main font-mono text-xs uppercase"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={submittingAction}
                      className="px-4 py-2 rounded-sm bg-bg-elevated hover:bg-bg-surface border border-border-sharp text-text-main font-mono text-xs font-bold uppercase transition-colors"
                    >
                      Save Changes
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleSaveEdit(e, true)}
                      disabled={submittingAction}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-primary hover:bg-primary-dim text-bg-base font-mono text-xs font-bold uppercase transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" /> Save & Publish to Live Bank
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: REJECT REASON */}
        {activeModal === "reject" && selectedItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="relative w-full max-w-md bg-bg-surface border border-border-sharp rounded-sm p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-text-main uppercase">
                  Reject Research Item
                </h3>
                <button
                  onClick={() => setActiveModal(null)}
                  className="text-text-sub hover:text-text-main"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-text-dim">
                Item &quot;{selectedItem.title}&quot; will be marked as REJECTED and excluded from student practice.
              </p>

              <div className="space-y-1">
                <label className="font-mono text-[10px] text-text-sub uppercase">
                  Rejection Reason (Optional)
                </label>
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Duplicate question / Low quality / Not TCS related"
                  className="w-full bg-bg-base border border-border-sharp px-3 py-1.5 rounded-sm text-xs text-text-main focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-3 py-1.5 rounded-sm border border-border-sharp text-text-sub text-xs font-mono uppercase"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleReject}
                  disabled={submittingAction}
                  className="px-4 py-1.5 rounded-sm bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono font-bold uppercase"
                >
                  Confirm Reject
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
