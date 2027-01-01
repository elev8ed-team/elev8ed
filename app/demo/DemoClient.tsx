"use client"

import React, { useState } from "react"
import Link from "next/link"
import { Logo } from "../../components/Logo"

type DemoTab =
  | "overview"
  | "tasks"
  | "recruitment"
  | "events"
  | "finances"
  | "certiswift"

const DEPARTMENT_PALETTES = [
  { name: "Red", bg: "#201314", side: "#FF9592", heading: "#611623", text: "#FFD1D9" },
  { name: "Cyan", bg: "#101B20", side: "#4CCCE6", heading: "#004558", text: "#B6ECF7" },
  { name: "Jade", bg: "#121C18", side: "#1FD8A4", heading: "#114837", text: "#ADF0D4" },
  { name: "Plum", bg: "#201320", side: "#E796F3", heading: "#512454", text: "#F4D4F4" },
  { name: "Amber", bg: "#1D180F", side: "#FFCA16", heading: "#4D3000", text: "#FFE7B3" },
  { name: "Lime", bg: "#151A10", side: "#BDE56C", heading: "#334423", text: "#E3F7BA" },
]

const SHOWCASE_DEPARTMENTS = [
  { id: "d1", name: "Creative & Design", tasks: 5 },
  { id: "d2", name: "Technical & Web", tasks: 7 },
  { id: "d3", name: "PR & Sponsorships", tasks: 4 },
  { id: "d4", name: "Logistics & Ops", tasks: 6 },
  { id: "d5", name: "Finance & Treasury", tasks: 3 },
  { id: "d6", name: "Media & Editorial", tasks: 4 },
]

interface DemoTask {
  id: string
  title: string
  dept: string
  status: "todo" | "in_progress" | "done"
  priority: "urgent" | "high" | "medium" | "low"
  assignee: string
  deadline: string
}

const INITIAL_TASKS: DemoTask[] = [
  {
    id: "t1",
    title: "Finalize auditorium sound & stage layout for Annual Summit",
    dept: "Logistics & Ops",
    status: "in_progress",
    priority: "urgent",
    assignee: "Arjun K.",
    deadline: "Oct 12",
  },
  {
    id: "t2",
    title: "Send revised sponsorship deliverables deck to Title Partner",
    dept: "PR & Sponsorships",
    status: "in_progress",
    priority: "high",
    assignee: "Priya M.",
    deadline: "Oct 14",
  },
  {
    id: "t3",
    title: "Upload participant CSV & QR layout inside CertiSwift",
    dept: "Technical & Web",
    status: "todo",
    priority: "medium",
    assignee: "Dev S.",
    deadline: "Oct 16",
  },
  {
    id: "t4",
    title: "Design Instagram countdown reels & speaker cards",
    dept: "Creative & Design",
    status: "todo",
    priority: "medium",
    assignee: "Sneha R.",
    deadline: "Oct 18",
  },
  {
    id: "t5",
    title: "Reconcile workshop registration receipts with treasurer",
    dept: "Finance & Treasury",
    status: "done",
    priority: "low",
    assignee: "Ananya V.",
    deadline: "Oct 05",
  },
]

const SHOWCASE_MEMBERS = [
  { name: "Rohan Desai", dept: "Super Core", role: "Super Core", status: "active" },
  { name: "Aditya Sharma", dept: "Technical & Web", role: "Dept Head", status: "active" },
  { name: "Simran Kaur", dept: "Creative & Design", role: "Dept Head", status: "active" },
  { name: "Kabir Mehta", dept: "PR & Sponsorships", role: "Subhead", status: "active" },
  { name: "Tanvi Joshi", dept: "Logistics & Ops", role: "Executive", status: "active" },
]

const SHOWCASE_CANDIDATES = [
  { name: "Aarav Patel", dept: "Technical & Web", stage: "Interview & Review", score: "8.7 / 10" },
  { name: "Meera Rao", dept: "Creative & Design", stage: "Applied", score: "Pending" },
  { name: "Ishan Kulkarni", dept: "PR & Sponsorships", stage: "Selected", score: "9.1 / 10" },
]

const SHOWCASE_EVENTS = [
  { title: "All-Hands Core Sync", venue: "Seminar Hall B", time: "Oct 10 · 05:00 PM", status: "Upcoming", attended: "24 / 28" },
  { title: "Design Systems Workshop", venue: "Lab 204", time: "Oct 18 · 02:30 PM", status: "Upcoming", attended: "—" },
  { title: "Freshers Orientation Night", venue: "Main Auditorium", time: "Sep 28 · 06:00 PM", status: "Completed", attended: "26 / 28" },
]

const SHOWCASE_FINANCES = [
  { company: "Acme Cloud Systems", amount: "₹1,20,000", status: "Received", deliverables: "Title sponsor banner, keynote slot" },
  { company: "Nova DevTools", amount: "₹60,000", status: "Confirmed", deliverables: "Workshop track & hiring booth" },
  { company: "Campus Brew Co.", amount: "₹25,000", status: "Negotiating", deliverables: "Refreshment stalls & shoutouts" },
]

const NAV_ITEMS: { id: DemoTab; label: string; icon: string }[] = [
  { id: "overview", label: "Dashboard", icon: "✦" },
  { id: "tasks", label: "Tasks", icon: "❖" },
  { id: "recruitment", label: "Recruitment", icon: "◈" },
  { id: "events", label: "Events & Attendance", icon: "◷" },
  { id: "finances", label: "Finances & Sponsors", icon: "◇" },
  { id: "certiswift", label: "CertiSwift", icon: "▣" },
]

export function DemoClient() {
  const [activeTab, setActiveTab] = useState<DemoTab>("overview")
  const [tasks, setTasks] = useState(INITIAL_TASKS)

  const moveTask = (id: string, direction: "prev" | "next") => {
    const order: Array<"todo" | "in_progress" | "done"> = [
      "todo",
      "in_progress",
      "done",
    ]
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== id) return task
        const idx = order.indexOf(task.status)
        const nextIdx = direction === "next" ? idx + 1 : idx - 1
        if (nextIdx < 0 || nextIdx >= order.length) return task
        return { ...task, status: order[nextIdx] }
      })
    )
  }

  const doneCount = tasks.filter((t) => t.status === "done").length
  const activeCount = tasks.filter((t) => t.status === "in_progress").length
  const completionPct = Math.round((doneCount / tasks.length) * 100)
  const endY = Math.max(12, Math.min(78, 80 - Math.round(completionPct * 0.68)))
  const wavePath = `M 0 82 Q 55 ${Math.max(28, 72 - activeCount * 6)}, 110 58 T 210 ${Math.max(
    22,
    54 - Math.round(completionPct * 0.25)
  )} T 300 ${endY}`

  return (
    <div className="flex min-h-screen w-full bg-zinc-950 text-white font-sans">
      {/* Exact Left Icon Rail */}
      <aside className="w-16 border-r border-zinc-800/80 bg-zinc-950 flex flex-col justify-between items-center py-6 shrink-0 sticky top-0 h-screen">
        <div className="flex flex-col items-center space-y-6">
          <Link
            href="/"
            title="Back to Home"
            className="flex items-center justify-center text-white hover:text-zinc-300 transition-colors"
          >
            <Logo className="w-10 h-10" />
          </Link>

          <div className="h-px w-6 bg-zinc-800" />

          <nav className="flex flex-col space-y-3" aria-label="Demo module switcher">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={item.label}
                aria-label={item.label}
                className={`h-10 w-10 rounded-xl flex items-center justify-center text-lg font-bold transition-all cursor-pointer ${
                  activeTab === item.id
                    ? "bg-white text-zinc-950 shadow-md scale-105"
                    : "text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200"
                }`}
              >
                {item.icon}
              </button>
            ))}
          </nav>
        </div>

        <Link
          href="/signup"
          title="Create your workspace"
          className="h-9 w-9 rounded-lg border border-zinc-700 bg-zinc-900 flex items-center justify-center text-[10px] font-mono text-zinc-200 hover:bg-white hover:text-zinc-950 transition-colors"
        >
          GO
        </Link>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 overflow-y-auto p-6 sm:p-10">
        <div className="max-w-7xl mx-auto space-y-8 pb-12">
          {/* Read-Only Showcase Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs font-mono">
            <div className="flex items-center gap-2 text-zinc-300">
              <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-950">
                Read-Only Demo
              </span>
              <span>
                Exploring sample workspace data — no login required, zero real student data shown.
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/login" className="text-zinc-400 hover:text-white">
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-zinc-950 hover:bg-zinc-200"
              >
                Create Your Workspace →
              </Link>
            </div>
          </div>

          {/* Mobile/Quick Tab Bar */}
          <div className="flex flex-wrap gap-2 border-b border-zinc-800/80 pb-4">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? "bg-zinc-800 text-white border border-zinc-600"
                    : "text-zinc-500 border border-transparent hover:text-zinc-200 hover:bg-zinc-900"
                }`}
              >
                {item.icon} {item.label}
              </button>
            ))}
          </div>

          {/* 1. OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-6 gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded">
                      2026-2027 Cycle
                    </span>
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white text-zinc-950">
                      Super Core
                    </span>
                  </div>
                  <h1 className="text-3xl font-black tracking-tight text-white mt-2">
                    Apex Campus — Tech & Cultural Council
                  </h1>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("recruitment")}
                    className="rounded-lg bg-zinc-900 border border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                  >
                    + Invite Member
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("tasks")}
                    className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 cursor-pointer"
                  >
                    Open Tasks
                  </button>
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    Active Members
                  </span>
                  <p className="text-2xl font-black font-mono text-white mt-1">28</p>
                </div>
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    Open Candidates
                  </span>
                  <p className="text-2xl font-black font-mono text-white mt-1">14</p>
                </div>
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    Upcoming Events
                  </span>
                  <p className="text-2xl font-black font-mono text-white mt-1">3</p>
                </div>
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    Confirmed Funding
                  </span>
                  <p className="text-2xl font-black font-mono text-white mt-1">₹1,80,000</p>
                </div>
              </div>

              {/* Feed + Wave Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 flex flex-col justify-between space-y-6">
                  <div className="flex items-center justify-between border-b border-zinc-800/60 pb-4">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300 font-mono">
                      Priority Action Feed
                    </h2>
                    <span className="text-[11px] font-mono text-zinc-500">
                      {tasks.filter((t) => t.status !== "done").length} active
                    </span>
                  </div>
                  <div className="space-y-3">
                    {tasks
                      .filter((t) => t.status !== "done")
                      .map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800/60"
                        >
                          <div className="flex items-center space-x-3 pr-4 min-w-0">
                            <div
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                item.priority === "urgent" || item.priority === "high"
                                  ? "bg-white"
                                  : "bg-zinc-500"
                              }`}
                            />
                            <span className="text-sm font-medium text-zinc-200 truncate">
                              {item.title}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono uppercase px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-zinc-400 shrink-0">
                            {item.dept}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300 font-mono">
                      Operational Pulse
                    </h2>
                    <span className="text-xs font-mono text-zinc-400">
                      {completionPct}% done ({doneCount}/{tasks.length})
                    </span>
                  </div>
                  <div className="my-8 relative h-36 w-full flex items-end justify-center">
                    <svg className="w-full h-full overflow-visible" viewBox="0 0 300 100" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="demoWaveGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.15" />
                          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>
                      <path d={`${wavePath} L 300 100 L 0 100 Z`} fill="url(#demoWaveGrad)" />
                      <path d={wavePath} fill="none" stroke="#71717a" strokeWidth="2.5" />
                      <path d={wavePath} fill="none" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="4 4" />
                    </svg>
                  </div>
                  <div className="flex items-center justify-between border-t border-zinc-800/60 pt-4 text-xs text-zinc-500 font-mono">
                    <span>{tasks.length} TOTAL</span>
                    <span>{activeCount} ACTIVE</span>
                    <span>{doneCount} DONE</span>
                    <span className="text-zinc-300 font-bold">CURRENT</span>
                  </div>
                </div>
              </div>

              {/* Department Matrices */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400 font-mono">
                    Department Matrices
                  </h2>
                  <span className="text-xs font-mono text-zinc-500">
                    {SHOWCASE_DEPARTMENTS.length} Active Teams
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {SHOWCASE_DEPARTMENTS.map((dept, idx) => {
                    const theme = DEPARTMENT_PALETTES[idx % DEPARTMENT_PALETTES.length]
                    return (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => setActiveTab("tasks")}
                        style={{
                          backgroundColor: theme.bg,
                          borderLeftColor: theme.side,
                        }}
                        className="text-left group rounded-xl border border-zinc-800/50 border-l-[5px] p-5 transition-all hover:scale-[1.02] cursor-pointer flex flex-col justify-between min-h-[160px]"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <span style={{ backgroundColor: theme.side }} className="h-2 w-2 rounded-full" />
                            <span
                              style={{
                                backgroundColor: theme.heading,
                                color: theme.side,
                                borderColor: theme.side + "40",
                              }}
                              className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border"
                            >
                              {dept.tasks} Tasks
                            </span>
                          </div>
                          <h3 style={{ color: theme.text }} className="text-lg font-black tracking-tight">
                            {dept.name}
                          </h3>
                          <p className="text-xs text-zinc-400 mt-1.5">
                            Kanban boards, recruitment pipelines, and event logistics.
                          </p>
                        </div>
                        <span style={{ color: theme.side }} className="mt-5 text-xs font-bold uppercase tracking-wider font-mono text-right block">
                          Enter Matrix →
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 2. TASKS TAB */}
          {activeTab === "tasks" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-white">Real-Time Kanban Tasks</h2>
                <p className="text-xs font-mono text-zinc-400 mt-1">
                  Try advancing or moving cards across To Do, In Progress, and Done (backed by Supabase real-time sync in the live app).
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {(
                  [
                    { id: "todo", label: "To Do" },
                    { id: "in_progress", label: "In Progress" },
                    { id: "done", label: "Done" },
                  ] as const
                ).map((col) => {
                  const colTasks = tasks.filter((t) => t.status === col.id)
                  return (
                    <div
                      key={col.id}
                      className="rounded-2xl border border-zinc-800/80 bg-zinc-900/30 p-4 space-y-3 min-h-[360px]"
                    >
                      <div className="flex items-center justify-between border-b border-zinc-800/60 pb-3">
                        <span className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-300">
                          {col.label}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                          {colTasks.length}
                        </span>
                      </div>
                      {colTasks.map((task) => (
                        <div
                          key={task.id}
                          className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-2.5"
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono">
                            <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-400 uppercase">
                              {task.dept}
                            </span>
                            <span className="uppercase text-zinc-300 font-bold">
                              {task.priority}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-zinc-100">{task.title}</p>
                          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 border-t border-zinc-800/50 pt-2">
                            <span>{task.assignee}</span>
                            <span>Due {task.deadline}</span>
                          </div>
                          <div className="flex items-center justify-between pt-1 text-[10px] font-mono">
                            <button
                              type="button"
                              disabled={col.id === "todo"}
                              onClick={() => moveTask(task.id, "prev")}
                              className="text-zinc-500 hover:text-white disabled:opacity-20 cursor-pointer"
                            >
                              ← Back
                            </button>
                            <button
                              type="button"
                              disabled={col.id === "done"}
                              onClick={() => moveTask(task.id, "next")}
                              className="text-zinc-300 hover:text-white font-bold disabled:opacity-20 cursor-pointer"
                            >
                              Advance →
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* 3. RECRUITMENT TAB */}
          {activeTab === "recruitment" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-white">Team Roster & Recruitment Pipeline</h2>
                <p className="text-xs font-mono text-zinc-400 mt-1">
                  Role-based hierarchy (Super Core, Dept Head, Subhead, Executive), candidate scoring reviews, and secure invite links.
                </p>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/30 p-5 space-y-3">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-300 border-b border-zinc-800 pb-3">
                    Active Members ({SHOWCASE_MEMBERS.length})
                  </h3>
                  {SHOWCASE_MEMBERS.map((m) => (
                    <div
                      key={m.name}
                      className="flex items-center justify-between rounded-xl border border-zinc-800/60 bg-zinc-950/60 px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-zinc-100">{m.name}</p>
                        <p className="text-[10px] font-mono text-zinc-500">{m.dept}</p>
                      </div>
                      <span className="rounded px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-zinc-900 border border-zinc-700 text-zinc-200">
                        {m.role}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/30 p-5 space-y-3">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-300 border-b border-zinc-800 pb-3">
                    Candidate Pipeline & Panel Scores
                  </h3>
                  {SHOWCASE_CANDIDATES.map((c) => (
                    <div
                      key={c.name}
                      className="flex items-center justify-between rounded-xl border border-zinc-800/60 bg-zinc-950/60 px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-zinc-100">{c.name}</p>
                        <p className="text-[10px] font-mono text-zinc-500">
                          {c.dept} · {c.stage}
                        </p>
                      </div>
                      <span className="rounded px-2 py-0.5 text-[10px] font-mono bg-zinc-900 border border-zinc-800 text-zinc-300">
                        {c.score}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4. EVENTS TAB */}
          {activeTab === "events" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-white">Events & Live Attendance Tracking</h2>
                <p className="text-xs font-mono text-zinc-400 mt-1">
                  Schedule meetings and flagship events, then record member attendance (Present / Absent / Excused) with live completion percentages.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {SHOWCASE_EVENTS.map((ev) => (
                  <div
                    key={ev.title}
                    className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5 space-y-3"
                  >
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-400">
                      {ev.status}
                    </span>
                    <h3 className="text-base font-bold text-white">{ev.title}</h3>
                    <p className="text-xs font-mono text-zinc-400">{ev.venue}</p>
                    <p className="text-xs font-mono text-zinc-500">{ev.time}</p>
                    <div className="border-t border-zinc-800/60 pt-3 flex items-center justify-between text-xs font-mono">
                      <span className="text-zinc-500">Attendance</span>
                      <span className="text-zinc-200 font-bold">{ev.attended}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. FINANCES TAB */}
          {activeTab === "finances" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-white">Finances & Sponsorship Ledger</h2>
                <p className="text-xs font-mono text-zinc-400 mt-1">
                  Restricted to Super Core and Department Heads via RBAC and Supabase Row Level Security.
                </p>
              </div>
              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/30 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 bg-zinc-950/60 text-zinc-400 font-mono uppercase text-[11px]">
                    <tr>
                      <th className="px-6 py-3.5">Sponsor</th>
                      <th className="px-6 py-3.5">Amount</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5">Deliverables</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {SHOWCASE_FINANCES.map((f) => (
                      <tr key={f.company}>
                        <td className="px-6 py-4 font-bold text-zinc-100">{f.company}</td>
                        <td className="px-6 py-4 font-mono font-bold text-white">{f.amount}</td>
                        <td className="px-6 py-4">
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-300">
                            {f.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-zinc-400">{f.deliverables}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. CERTISWIFT TAB */}
          {activeTab === "certiswift" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-white">CertiSwift Mass Certificate Studio</h2>
                <p className="text-xs font-mono text-zinc-400 mt-1">
                  Drag-and-drop canvas designer with Excel/CSV import, unique QR authenticity codes, PDF/ZIP batch export, cloud storage upload, and public QR verification.
                </p>
              </div>
              <div className="rounded-2xl border-2 border-zinc-800 bg-zinc-950 p-10 text-center space-y-4">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                  Official Credential Preview
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white uppercase">
                  Annual Tech Summit — Certificate of Excellence
                </h3>
                <p className="text-xs font-mono text-zinc-400">Presented to</p>
                <p className="text-2xl font-bold text-white border-b border-zinc-800 pb-2 inline-block px-8">
                  Sample Recipient
                </p>
                <p className="text-[11px] font-mono text-zinc-500 pt-2">
                  QR Verified · Stored in Supabase Storage · Batch exportable as ZIP of PDFs
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
