"use client";

import React, { useState } from "react";
import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import Image from "next/image";
import {
  Menu,
  X,
  ArrowRight,
  LogOut,
  User,
  LayoutDashboard,
  Map,
  Code,
  Sparkles,
  LifeBuoy,
  Activity,
  FileText,
  Briefcase,
  Video,
  Award,
  Users,
} from "lucide-react";

export default function Navbar() {
  const { data: session } = useSession();
  const [isOpen, setIsOpen] = useState(false);

  const isLoggedIn = !!session?.user;
  const role = session?.user?.role?.toUpperCase();
  const isSuperAdmin = role === "SUPER_ADMIN";
  const isAdmin = role === "ADMIN" || isSuperAdmin;

  const publicLinks = [
    { label: "Discover", href: "/#paths" },
    { label: "Journey", href: "/#journey" },
    { label: "Courses", href: "/#courses" },
    { label: "Practice", href: "/#practice" },
    { label: "Projects", href: "/#projects" },
    { label: "Placement", href: "/placement" },
    { label: "Resume", href: "/resume" },
    { label: "AI Interview", href: "/interview" },
    { label: "About", href: "/about" },
  ];

  const handleOpenAiTutor = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("open-ai-tutor"));
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border-sharp bg-bg-base/70 backdrop-blur-md transition-all duration-300">
      <div className="mx-auto max-w-7xl px-3 sm:px-5 lg:px-6">
        <div className="flex h-18 items-center justify-between gap-3">
          {/* Logo & Wordmark Brand Group */}
          <Link
            href="/"
            aria-label="SkillForge Home"
            className="group inline-flex shrink-0 items-center gap-2.5 sm:gap-3 lg:-ml-1 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-4"
          >
            <Image
              src="/images/skillforge-mark.png"
              alt="SkillForge"
              width={500}
              height={512}
              priority
              unoptimized
              className="h-8 w-auto select-none object-contain transition-transform duration-200 group-hover:scale-105 sm:h-9 lg:h-10"
            />
            <span className="flex flex-col items-start justify-center leading-none">
              <span className="font-display text-lg font-bold tracking-tight text-text-main transition-colors duration-200 group-hover:text-primary sm:text-xl">
                SKILLFORGE
              </span>
              <span className="mt-0.5 font-mono text-[8px] uppercase tracking-widest text-text-sub transition-colors duration-200 group-hover:text-text-dim sm:text-[9px]">
                by CODE404
              </span>
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden items-center space-x-3.5 md:flex lg:space-x-5 xl:space-x-6">
            {!isLoggedIn ? (
              publicLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="font-sans text-xs font-medium text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  {link.label}
                </a>
              ))
            ) : isAdmin ? (
              <>
                <Link
                  href={isSuperAdmin ? "/dashboard" : "/admin"}
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <LayoutDashboard className="h-4 w-4 text-primary" />
                  Dashboard
                </Link>

                {isSuperAdmin && (
                  <Link
                    href="/admin/users"
                    className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                  >
                    <Users className="h-4 w-4 text-emerald-400" />
                    Users
                  </Link>
                )}

                <Link
                  href="/admin/placement"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <Briefcase className="h-4 w-4 text-text-sub" />
                  Placement
                </Link>

                <Link
                  href="/resume"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <FileText className="h-4 w-4 text-text-sub" />
                  Resume Analyzer
                </Link>

                <button
                  onClick={handleOpenAiTutor}
                  className="flex items-center gap-1.5 border-0 bg-transparent font-sans text-xs font-semibold text-primary transition-colors duration-150 hover:text-primary-dim cursor-pointer lg:text-sm focus:outline-none"
                >
                  <Sparkles className="h-4 w-4 animate-pulse text-primary" />
                  AI Tutor
                </button>

                <Link
                  href="/admin/analytics"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-amber-400 transition-colors duration-150 hover:text-amber-300 lg:text-sm"
                >
                  <Activity className="h-4 w-4 text-amber-400" />
                  Analytics
                </Link>

                <Link
                  href="/admin/support"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-emerald-400 transition-colors duration-150 hover:text-emerald-300 lg:text-sm"
                >
                  <LifeBuoy className="h-4 w-4 text-emerald-400" />
                  Admin Support
                </Link>

                <Link
                  href="/profile"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <User className="h-4 w-4 text-text-sub" />
                  Profile
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <LayoutDashboard className="h-4 w-4 text-primary" />
                  Dashboard
                </Link>

                <Link
                  href="/roadmap"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <Map className="h-4 w-4 text-text-sub" />
                  Roadmap
                </Link>

                <Link
                  href="/dsa"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <Code className="h-4 w-4 text-text-sub" />
                  DSA Sandbox
                </Link>

                <Link
                  href="/placement"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <Briefcase className="h-4 w-4 text-text-sub" />
                  Placement
                </Link>

                <Link
                  href="/resume"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <FileText className="h-4 w-4 text-text-sub" />
                  Resume
                </Link>

                <Link
                  href="/interview"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <Video className="h-4 w-4 text-primary" />
                  AI Interview
                </Link>

                <Link
                  href="/certificates"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <Award className="h-4 w-4 text-primary" />
                  Certificates
                </Link>

                <button
                  onClick={handleOpenAiTutor}
                  className="flex items-center gap-1.5 border-0 bg-transparent font-sans text-xs font-semibold text-primary transition-colors duration-150 hover:text-primary-dim cursor-pointer lg:text-sm focus:outline-none"
                >
                  <Sparkles className="h-4 w-4 animate-pulse text-primary" />
                  AI Tutor
                </button>

                <Link
                  href="/profile"
                  className="flex items-center gap-1.5 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main lg:text-sm"
                >
                  <User className="h-4 w-4 text-text-sub" />
                  Profile
                </Link>
              </>
            )}
          </nav>

          {/* Action CTAs */}
          <div className="hidden shrink-0 items-center space-x-3 md:flex lg:space-x-4">
            {isLoggedIn ? (
              <button
                onClick={() => signOut({ callbackUrl: "/" })}
                className="flex cursor-pointer items-center gap-1.5 border border-border-sharp px-3 py-1.5 rounded-sm font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:border-red-950/60 hover:text-red-400 focus:outline-none"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3 py-2 font-sans text-xs font-semibold text-text-dim transition-colors duration-150 hover:text-text-main"
                >
                  Sign In
                </Link>

                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-1.5 rounded-sm bg-primary px-5 py-2.5 font-sans text-xs font-semibold uppercase tracking-wide text-bg-base transition-colors duration-150 hover:bg-primary-dim focus:outline-none"
                >
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex items-center justify-center rounded-sm p-2 text-text-dim hover:bg-bg-surface hover:text-text-main focus:outline-none cursor-pointer"
              aria-label="Toggle menu"
            >
              {isOpen ? (
                <X className="h-6 w-6" />
              ) : (
                <Menu className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isOpen && (
        <div className="animate-fade-in border-b border-border-sharp bg-bg-surface/95 backdrop-blur-lg md:hidden">
          <div className="space-y-1 px-4 pb-6 pt-3 sm:px-6">
            {!isLoggedIn ? (
              <>
                {publicLinks.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    onClick={() => setIsOpen(false)}
                    className="block border-b border-border-sharp/40 py-3 font-sans text-base font-medium text-text-dim hover:text-text-main last:border-0"
                  >
                    {link.label}
                  </a>
                ))}

                <div className="flex flex-col gap-3 pt-6">
                  <a
                    href="/login"
                    onClick={() => setIsOpen(false)}
                    className="w-full rounded-sm bg-bg-base/50 py-3 text-center font-sans text-sm font-medium text-text-dim hover:text-text-main"
                  >
                    Sign In
                  </a>

                  <a
                    href="/register"
                    onClick={() => setIsOpen(false)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-sm bg-primary py-3 font-sans text-sm font-semibold uppercase tracking-wide text-bg-base hover:bg-primary-dim"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </>
            ) : isAdmin ? (
              <div className="flex flex-col gap-2 pt-2">
                <Link
                  href={isSuperAdmin ? "/dashboard" : "/admin"}
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <LayoutDashboard className="h-4 w-4 text-primary" />
                  Dashboard
                </Link>

                {isSuperAdmin && (
                  <Link
                    href="/admin/users"
                    onClick={() => setIsOpen(false)}
                    className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                  >
                    <Users className="h-4 w-4 text-emerald-400" />
                    Users &amp; Roles
                  </Link>
                )}

                <Link
                  href="/admin/placement"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <Briefcase className="h-4 w-4 text-text-sub" />
                  Placement
                </Link>

                <Link
                  href="/resume"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <FileText className="h-4 w-4 text-text-sub" />
                  Resume Analyzer
                </Link>

                <button
                  onClick={() => {
                    setIsOpen(false);
                    handleOpenAiTutor();
                  }}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-primary/10 border border-primary/30 px-4 py-3 font-sans text-sm font-semibold text-primary hover:bg-primary/20 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-primary animate-pulse" />
                  AI Tutor
                </button>

                <Link
                  href="/admin/analytics"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-amber-950/20 border border-amber-800/40 px-4 py-3 font-sans text-sm font-semibold text-amber-400 hover:bg-amber-950/40"
                >
                  <Activity className="h-4 w-4 text-amber-400" />
                  Analytics
                </Link>

                <Link
                  href="/admin/support"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-emerald-950/20 border border-emerald-800/40 px-4 py-3 font-sans text-sm font-semibold text-emerald-400 hover:bg-emerald-950/40"
                >
                  <LifeBuoy className="h-4 w-4 text-emerald-400" />
                  Admin Support
                </Link>

                <Link
                  href="/profile"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <User className="h-4 w-4 text-text-sub" />
                  Profile
                </Link>

                <button
                  onClick={() => {
                    setIsOpen(false);
                    signOut({ callbackUrl: "/" });
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-sm border border-red-950/40 bg-red-950/20 py-3 font-sans text-sm font-semibold text-red-400 hover:bg-red-950/40 cursor-pointer mt-2"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 pt-2">
                <Link
                  href="/dashboard"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <LayoutDashboard className="h-4 w-4 text-primary" />
                  Dashboard
                </Link>

                <Link
                  href="/roadmap"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <Map className="h-4 w-4 text-text-sub" />
                  Roadmap
                </Link>

                <Link
                  href="/dsa"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <Code className="h-4 w-4 text-text-sub" />
                  DSA Sandbox
                </Link>

                <Link
                  href="/placement"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <Briefcase className="h-4 w-4 text-text-sub" />
                  Placement Preparation
                </Link>

                <Link
                  href="/resume"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <FileText className="h-4 w-4 text-text-sub" />
                  Placement Resume
                </Link>

                <Link
                  href="/interview"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <Video className="h-4 w-4 text-primary" />
                  AI Interview
                </Link>

                <Link
                  href="/certificates"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <Award className="h-4 w-4 text-primary" />
                  Certificates
                </Link>

                <button
                  onClick={() => {
                    setIsOpen(false);
                    handleOpenAiTutor();
                  }}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-primary/10 border border-primary/30 px-4 py-3 font-sans text-sm font-semibold text-primary hover:bg-primary/20 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-primary animate-pulse" />
                  AI Tutor
                </button>

                <Link
                  href="/profile"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center gap-3 rounded-sm bg-bg-base/50 px-4 py-3 font-sans text-sm font-semibold text-text-main hover:bg-bg-elevated"
                >
                  <User className="h-4 w-4 text-text-sub" />
                  Profile
                </Link>

                <button
                  onClick={() => {
                    setIsOpen(false);
                    signOut({ callbackUrl: "/" });
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-sm border border-red-950/40 bg-red-950/20 py-3 font-sans text-sm font-semibold text-red-400 hover:bg-red-950/40 cursor-pointer mt-2"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}