"use client"

import React, { Suspense } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { Logo } from "../../components/Logo"

function IconRailContent() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const ws = searchParams.get("ws")
  const queryStr = ws ? `?ws=${encodeURIComponent(ws)}` : ""

  const navItems = [
    {
      id: "overview",
      label: "Dashboard",
      icon: "✦",
      href: `/dashboard${queryStr}`,
      isActive: pathname === "/dashboard",
    },
    {
      id: "tasks",
      label: "Tasks",
      icon: "❖",
      href: `/dashboard/tasks${queryStr}`,
      isActive: pathname.startsWith("/dashboard/tasks"),
    },
    {
      id: "recruitment",
      label: "Recruitment",
      icon: "◈",
      href: `/dashboard/recruitment${queryStr}`,
      isActive: pathname.startsWith("/dashboard/recruitment"),
    },
    {
      id: "events",
      label: "Events & Attendance",
      icon: "◷",
      href: `/dashboard/events${queryStr}`,
      isActive: pathname.startsWith("/dashboard/events"),
    },
    {
      id: "finances",
      label: "Finances & Sponsors",
      icon: "◇",
      href: `/dashboard/finances${queryStr}`,
      isActive: pathname.startsWith("/dashboard/finances"),
    },
    {
      id: "vault",
      label: "CertiSwift",
      icon: "▣",
      href: `/dashboard/vault${queryStr}`,
      isActive: pathname.startsWith("/dashboard/vault"),
    },
  ]

  return (
    <aside className="print:hidden w-16 border-r border-zinc-800/80 bg-zinc-950 flex flex-col justify-between items-center py-6 shrink-0 z-10">
      {/* Top Navigation Icons */}
      <div className="flex flex-col items-center space-y-6">
        <Link
          href="/workspace"
          title="Elev8Ed Workspaces"
          className="flex items-center justify-center text-white hover:text-zinc-300 transition-colors"
        >
          <Logo className="w-10 h-10" />
        </Link>

        <div className="h-px w-6 bg-zinc-800" />

        {/* Navigation Rail (Figma Style: Active tab gets solid white highlight) */}
        <nav className="flex flex-col space-y-3">
          {navItems.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              title={item.label}
              className={`h-10 w-10 rounded-xl flex items-center justify-center text-lg font-bold transition-all ${
                item.isActive
                  ? "bg-white text-zinc-950 shadow-md scale-105"
                  : "text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200"
              }`}
            >
              {item.icon}
            </Link>
          ))}
        </nav>
      </div>

      {/* Bottom Utility Icons */}
      <div className="flex flex-col items-center space-y-3">
        <Link
          href={`/profile${queryStr}`}
          title="Account & Role"
          className="h-9 w-9 rounded-lg border border-zinc-800 bg-zinc-900/50 flex items-center justify-center text-[10px] font-mono text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors"
        >
          ID
        </Link>
        <Link
          href="/workspace"
          title="Switch Workspace"
          className="h-9 w-9 rounded-lg border border-zinc-800 bg-zinc-900/50 flex items-center justify-center text-xs font-mono text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors"
        >
          WS
        </Link>
        <form action="/auth/signout" method="POST">
          <button
            type="submit"
            title="Sign Out"
            className="h-9 w-9 rounded-lg border border-red-900/30 bg-red-950/20 flex items-center justify-center text-xs font-bold text-red-400 hover:bg-red-900/40 hover:text-red-300 transition-colors cursor-pointer"
          >
            ✕
          </button>
        </form>
      </div>
    </aside>
  )
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-950 text-white font-sans print:h-auto print:w-auto print:overflow-visible">
      <Suspense
        fallback={
          <aside className="print:hidden w-16 border-r border-zinc-800 bg-zinc-950 animate-pulse" />
        }
      >
        <IconRailContent />
      </Suspense>

      <main className="flex-1 overflow-y-auto bg-zinc-950/50 p-6 sm:p-10 print:overflow-visible print:p-0">
        {children}
      </main>
    </div>
  )
}
