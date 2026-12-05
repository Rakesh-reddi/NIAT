"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Cpu,
  ExternalLink,
  FlaskConical,
  FolderKanban,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  Link2,
  LogOut,
  MailCheck,
  Megaphone,
  Menu,
  Moon,
  Plug,
  Settings,
  Share2,
  Sun,
  UserCheck,
  Users,
  Workflow,
  X,
} from "lucide-react";
import type { AuthenticatedActor } from "@/lib/auth/session";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const STAFF_NAV_GROUPS: NavGroup[] = [
  {
    title: "WORKSPACE",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { label: "Campaigns", href: "/campaigns", icon: FolderKanban },
      { label: "Growth Planner", href: "/growth-planner", icon: Calculator },
    ],
  },
  {
    title: "CUSTOMER RELATIONSHIP MANAGEMENT",
    items: [
      { label: "Student CRM", href: "/students", icon: Users },
      { label: "Colleges", href: "/colleges", icon: Building2 },
      { label: "Campus Partners", href: "/partners", icon: Handshake },
      { label: "Registrations", href: "/registrations", icon: UserCheck },
    ],
  },
  {
    title: "ACQUISITION",
    items: [
      { label: "Outreach", href: "/outreach", icon: MailCheck },
      { label: "Marketing Assets", href: "/marketing-assets", icon: Megaphone },
      { label: "Referrals", href: "/referrals", icon: Share2 },
      { label: "Experiments", href: "/experiments", icon: FlaskConical },
    ],
  },
  {
    title: "AUTOMATION",
    items: [
      { label: "Automation Center", href: "/automation", icon: Workflow },
      { label: "Execution Logs", href: "/execution-logs", icon: Activity },
      { label: "Integrations", href: "/integrations", icon: Plug },
    ],
  },
  {
    title: "INTELLIGENCE",
    items: [
      { label: "Analytics", href: "/analytics", icon: BarChart3 },
      { label: "AI Growth Analyst", href: "/ai-analyst", icon: Cpu },
    ],
  },
  {
    title: "SYSTEM",
    items: [
      { label: "Settings", href: "/settings", icon: Settings },
      { label: "Help & Documentation", href: "/help", icon: BookOpen },
    ],
  },
];

const AMBASSADOR_NAV_GROUPS: NavGroup[] = [
  {
    title: "AMBASSADOR PORTAL",
    items: [
      { label: "My Campaign & Kit", href: "/ambassador", icon: Award },
      { label: "Help & Documentation", href: "/help", icon: BookOpen },
    ],
  },
];

export function DashboardShell({
  actor,
  activeCampaignName,
  activeCampaignCode,
  activeCampaignSlug,
  activeCampaignMode,
  isLocalSandbox,
  children,
}: {
  actor: AuthenticatedActor;
  activeCampaignName: string;
  activeCampaignCode: string;
  activeCampaignSlug: string;
  activeCampaignMode: "demo" | "live";
  isLocalSandbox: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);

  const navGroups =
    actor.role === "campus_ambassador"
      ? AMBASSADOR_NAV_GROUPS
      : STAFF_NAV_GROUPS;

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", next);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-3 dark:border-slate-800">
        <Link
          href={actor.role === "campus_ambassador" ? "/ambassador" : "/dashboard"}
          className="flex items-center gap-2.5 overflow-hidden"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
            <GraduationCap className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Campus Growth
              </div>
              <div className="truncate text-[10px] font-medium text-slate-500">
                Acquire. Engage. Convert.
              </div>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="hidden rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:inline-flex dark:hover:bg-slate-800"
          aria-label="Toggle sidebar"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4" aria-label="Primary sidebar">
        {navGroups.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-wider text-slate-400">
                {group.title}
              </div>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        {!collapsed ? (
          <div className="space-y-2">
            <Link
              href={`/workshops/${activeCampaignSlug}`}
              target="_blank"
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Link2 className="h-3.5 w-3.5 text-blue-600" />
                Public Workshop Page
              </span>
              <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
            </Link>
            <div className="flex items-center justify-between px-1">
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                  {actor.fullName}
                </div>
                <div className="truncate text-[11px] capitalize text-slate-500">
                  {actor.role.replace("_", " ")}
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            title="Sign out"
            className="w-full"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--background)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-slate-200 bg-white transition-all duration-150 lg:block dark:border-slate-800 dark:bg-slate-900",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-md p-1 text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm lg:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <Badge variant="blue" className="shrink-0 font-mono">
                {activeCampaignCode}
              </Badge>
              <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                {activeCampaignName}
              </span>
              {activeCampaignMode === "demo" && (
                <Badge variant="amber" className="hidden sm:inline-flex">
                  Simulated Demo Data
                </Badge>
              )}
              {isLocalSandbox && (
                <Badge variant="neutral" className="hidden md:inline-flex">
                  Local Sandbox Store
                </Badge>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden text-[11px] text-slate-500 xl:inline">
              Assessment Prototype · Not an official NxtWave product
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
