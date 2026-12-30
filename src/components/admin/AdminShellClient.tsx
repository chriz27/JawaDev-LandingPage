"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { AdminNavKey } from "@/components/admin/AdminPanelShell";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { SpinnerIcon } from "@/components/ui/SpinnerIcon";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { UserAvatar } from "@/components/ui/UserAvatar";

export interface AdminShellNavItem {
  key: AdminNavKey;
  href: string;
  label: string;
  count?: number;
}

interface AdminShellClientProps {
  admin: {
    name: string;
    username: string;
    email: string;
    roleName: string;
    avatarUrl: string | null;
  };
  navItems: AdminShellNavItem[];
  activeNav: AdminNavKey;
  siteName: string;
  logoUrl: string;
  maintenanceActive: boolean;
  title: string;
  badge?: string;
  headerAction?: ReactNode;
  children: ReactNode;
}

function NavIcon({ navKey }: { navKey: AdminNavKey | "public" }) {
  switch (navKey) {
    case "dashboard":
      return (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "projects":
      return (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5" />
          <path d="M12 22V12" />
        </svg>
      );
    case "articles":
      return (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
          <path d="M14 2v6h6" />
          <path d="M16 13H8" />
          <path d="M16 17H8" />
          <path d="M10 9H8" />
        </svg>
      );
    case "pages":
      return (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18" />
          <path d="M9 20v-10" />
        </svg>
      );
    case "settings":
      return (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
    case "users":
      return (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "logs":
      return (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      );
    case "maintenance":
      return (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z" />
        </svg>
      );
    case "profile":
      return (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M20 21a8 8 0 0 0-16 0" />
        </svg>
      );
    case "public":
      return (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          <polyline points="15 3 21 3 21 9" />
          <line x1="10" y1="14" x2="21" y2="3" />
        </svg>
      );
  }
}

export function AdminShellClient({
  admin,
  navItems,
  activeNav,
  siteName,
  logoUrl,
  maintenanceActive,
  title,
  badge,
  headerAction,
  children,
}: AdminShellClientProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        "jawadev-admin-sidebar-collapsed"
      );
      if (saved === "1") setCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "jawadev-admin-sidebar-collapsed",
          next ? "1" : "0"
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const sidebarContent = (isMobile: boolean) => {
    const compact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col justify-between">
        <div className="flex flex-col gap-5 p-3.5">
          {/* Brand + Collapse / Close button */}
          <div
            className={`flex items-center ${compact ? "flex-col gap-2.5" : "justify-between gap-2"} px-1 pt-0.5`}
          >
            <Link
              href="/"
              prefetch={false}
              title={`${siteName} — Lihat Situs Publik`}
              className="flex min-w-0 items-center gap-2.5 rounded-[10px] py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card p-1">
                <Image
                  src={logoUrl || "/images/brand/jawadev-logo.png"}
                  alt={`Logo ${siteName}`}
                  width={26}
                  height={26}
                  className="h-6 w-6 object-contain"
                />
              </span>
              {!compact ? (
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate font-heading text-base font-bold text-primary">
                    {siteName}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      maintenanceActive
                        ? "text-[var(--status-progress)]"
                        : "text-[var(--status-release)]"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        maintenanceActive
                          ? "bg-[var(--status-progress)]"
                          : "bg-[var(--status-release)]"
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      {maintenanceActive ? "Maintenance" : "Publish Aktif"}
                    </span>
                  </span>
                </span>
              ) : null}
            </Link>

            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu navigasi"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card text-on-surface-variant hover:border-secondary hover:text-primary"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleCollapse}
                aria-label={compact ? "Perluas sidebar" : "Kecilkan sidebar"}
                aria-expanded={!compact}
                title={compact ? "Perluas Sidebar" : "Kecilkan Sidebar"}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card text-on-surface-variant transition-colors hover:border-secondary hover:text-primary"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M9 3v18" />
                  {compact ? (
                    <path d="m14 9 3 3-3 3" />
                  ) : (
                    <path d="m16 15-3-3 3-3" />
                  )}
                </svg>
              </button>
            )}
          </div>

          {/* Navigation Links */}
          <nav aria-label="Navigasi Admin CMS" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = activeNav === item.key;
              const isPending = pendingHref === item.href;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  prefetch={false}
                  data-self-loading="true"
                  aria-busy={isPending || undefined}
                  title={compact ? item.label : undefined}
                  onClick={() => {
                    if (pathname !== item.href) {
                      setPendingHref(item.href);
                    }
                    if (isMobile) setMobileOpen(false);
                  }}
                  className={`flex items-center ${compact ? "justify-center px-2" : "justify-between px-3"} rounded-[12px] py-2.5 text-[13.5px] font-semibold transition-colors ${
                    isPending
                      ? "bg-secondary/15 text-secondary"
                      : isActive
                        ? "bg-primary-container text-on-primary-container"
                        : "text-on-surface-variant hover:bg-surface-card hover:text-on-surface"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {isPending ? (
                      <SpinnerIcon className="h-[18px] w-[18px]" />
                    ) : (
                      <NavIcon navKey={item.key} />
                    )}
                    {!compact ? (
                      <span className="truncate">
                        {isPending ? "Memproses..." : item.label}
                      </span>
                    ) : null}
                  </span>
                  {!compact && !isPending && typeof item.count === "number" ? (
                    <span
                      className={`ml-2 shrink-0 rounded-full px-2 py-0.5 font-code text-[11px] font-semibold ${
                        isActive
                          ? "bg-surface-card/90 text-primary"
                          : "bg-outline-variant/45 text-on-surface-variant"
                      }`}
                    >
                      {item.count}
                    </span>
                  ) : null}
                </Link>
              );
            })}

            <div className="my-1.5 border-t border-outline-variant/60" />

            <Link
              href="/"
              prefetch={false}
              data-self-loading="true"
              aria-busy={pendingHref === "/" || undefined}
              title={compact ? "Lihat Website Publik" : undefined}
              onClick={() => {
                setPendingHref("/");
                if (isMobile) setMobileOpen(false);
              }}
              className={`flex items-center ${compact ? "justify-center px-2" : "gap-2.5 px-3"} rounded-[12px] py-2.5 text-[13px] font-medium text-on-surface-variant transition-colors hover:bg-surface-card hover:text-on-surface`}
            >
              {pendingHref === "/" ? (
                <SpinnerIcon className="h-[18px] w-[18px]" />
              ) : (
                <NavIcon navKey="public" />
              )}
              {!compact ? (
                <span className="truncate">
                  {pendingHref === "/" ? "Memproses..." : "Lihat Website Publik"}
                </span>
              ) : null}
            </Link>
          </nav>
        </div>

        {/* Bottom Admin Profile (klik untuk masuk ke Profil Admin Saya) + Logout */}
        <div className="border-t border-outline-variant/70 p-3.5">
          <Link
            href="/admin/profile"
            prefetch={false}
            onClick={() => isMobile && setMobileOpen(false)}
            title={
              compact
                ? `Profil Admin Saya — ${admin.name} (@${admin.username})`
                : "Buka Profil Admin Saya"
            }
            className={`mb-3 flex items-center ${compact ? "justify-center p-1.5" : "gap-2.5 p-2"} rounded-[12px] border transition-colors ${
              activeNav === "profile"
                ? "border-secondary/60 bg-primary-container/70"
                : "border-transparent hover:border-outline-variant hover:bg-surface-card"
            }`}
          >
            <UserAvatar
              src={admin.avatarUrl}
              alt={`Avatar ${admin.name}`}
              size="sm"
            />
            {!compact ? (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-on-surface">
                    {admin.name}
                  </p>
                  <p className="truncate font-code text-[11px] text-on-surface-variant">
                    {admin.username}@jawadev
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="shrink-0 font-code text-xs text-on-surface-variant"
                >
                  ›
                </span>
              </>
            ) : null}
          </Link>
          {!compact ? (
            <LogoutButton />
          ) : (
            <div className="flex justify-center">
              <LogoutButton compact />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-background text-on-background">
      {/* Desktop Persistent Collapsible Sidebar */}
      <aside
        aria-label="Sidebar Admin CMS"
        className={`hidden shrink-0 border-r border-outline-variant/80 bg-surface-low transition-all duration-150 md:sticky md:top-0 md:block md:h-screen md:overflow-y-auto ${
          collapsed ? "w-[78px]" : "w-64"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigasi CMS Mobile"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[84vw] overflow-y-auto border-r border-outline-variant bg-surface-low shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-outline-variant/80 bg-surface-card/95 px-4 backdrop-blur-sm sm:px-6">
          {/* Mobile Header Left: Logo + Status + Page Subtitle */}
          <Link
            href="/admin"
            prefetch={false}
            className="flex min-w-0 items-center gap-2.5 md:hidden"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card p-1">
              <Image
                src={logoUrl || "/images/brand/jawadev-logo.png"}
                alt={`Logo ${siteName}`}
                width={24}
                height={24}
                className="h-6 w-6 object-contain"
              />
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-heading text-sm font-bold text-primary">
                {siteName} - {maintenanceActive ? "Maintenance" : "Aktif"}
              </span>
              <span className="truncate font-code text-[11px] text-on-surface-variant">
                {title.replace(" CMS", "")}
              </span>
            </span>
          </Link>

          {/* Desktop Header Left: Title + Online Badge */}
          <div className="hidden min-w-0 items-center gap-2.5 md:flex">
            <h1 className="truncate font-heading text-lg font-bold text-primary">
              {title}
            </h1>
            {badge ? (
              <span className="shrink-0 rounded-full bg-[var(--status-release-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300">
                {badge}
              </span>
            ) : null}
          </div>

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <div className="hidden md:block">{headerAction}</div>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi CMS"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-outline-variant bg-surface-card text-on-surface hover:border-secondary hover:text-primary md:hidden"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            </button>
          </div>
        </header>

        {/* Mobile Action Bar: tampilkan tombol aksi halaman (mis. + Tambah Proyek / + Tambah Artikel) di layar HP */}
        {headerAction ? (
          <div className="border-b border-outline-variant/60 bg-surface-low/70 px-4 py-3 md:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <h1 className="truncate font-heading text-base font-bold text-primary">
                  {title}
                </h1>
                {badge ? (
                  <span className="shrink-0 rounded-full bg-[var(--status-release-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300">
                    {badge}
                  </span>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {headerAction}
              </div>
            </div>
          </div>
        ) : null}

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6">{children}</main>

        {/* Admin Footer (Stitch style) */}
        <footer className="border-t border-outline-variant/70 bg-surface-card px-4 py-3.5 sm:px-6">
          <div className="mx-auto flex max-w-6xl items-center justify-center text-xs text-on-surface-variant md:justify-between">
            <span className="hidden items-center gap-2 font-heading font-bold text-primary md:inline-flex">
              <Image
                src={logoUrl || "/images/brand/jawadev-logo.png"}
                alt={siteName}
                width={18}
                height={18}
                className="h-4 w-4 object-contain"
              />
              <span>{siteName}</span>
            </span>
            <span className="font-code">
              © {new Date().getFullYear()} {siteName}
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
