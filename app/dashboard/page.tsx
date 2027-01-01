"use client"

import React, { useEffect, useState, Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  DEPARTMENT_PALETTES,
  fetchWorkspaceCandidates,
  fetchWorkspaceEvents,
  fetchWorkspaceFinances,
  fetchWorkspaceMembers,
  fetchWorkspaceTasks,
  loadWorkspaceContext,
} from "../../lib/workspace-data"
import { getRoleBadgeClass, getRoleLabel, hasPermission } from "../../lib/permissions"
import type { WorkspaceSessionContext, WorkspaceTask } from "../../lib/types"

function FigmaDashboardContent() {
  const searchParams = useSearchParams()
  const slug = searchParams.get("ws")

  const [ctx, setCtx] = useState<WorkspaceSessionContext | null>(null)
  const [tasks, setTasks] = useState<WorkspaceTask[]>([])
  const [memberCount, setMemberCount] = useState(0)
  const [candidateCount, setCandidateCount] = useState(0)
  const [upcomingEventCount, setUpcomingEventCount] = useState(0)
  const [fundingConfirmed, setFundingConfirmed] = useState(0)
  const [warning, setWarning] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      const sessionCtx = await loadWorkspaceContext(slug)
      const isLive = sessionCtx.dataSource === "supabase"
      const canSeeFinance = hasPermission(sessionCtx.currentRole, "finance:view")

      const [tasksResult, membersRes, candidatesRes, eventsRes, financesRes] =
        await Promise.all([
          fetchWorkspaceTasks(
            sessionCtx.workspace.id,
            sessionCtx.departments,
            isLive
          ),
          fetchWorkspaceMembers(
            sessionCtx.workspace.id,
            sessionCtx.departments,
            isLive
          ),
          fetchWorkspaceCandidates(
            sessionCtx.workspace.id,
            sessionCtx.departments,
            isLive
          ),
          fetchWorkspaceEvents(
            sessionCtx.workspace.id,
            sessionCtx.departments,
            isLive
          ),
          canSeeFinance
            ? fetchWorkspaceFinances(sessionCtx.workspace.id, isLive)
            : Promise.resolve({ finances: [], live: false, warning: null }),
        ])

      if (!active) return
      setCtx(sessionCtx)
      setTasks(tasksResult.tasks)
      setMemberCount(
        membersRes.members.filter((m) => m.status === "active").length
      )
      setCandidateCount(
        candidatesRes.candidates.filter(
          (c) => c.stage !== "selected" && c.stage !== "rejected"
        ).length
      )
      setUpcomingEventCount(
        eventsRes.events.filter(
          (e) => e.status === "upcoming" || e.status === "ongoing"
        ).length
      )
      setFundingConfirmed(
        financesRes.finances
          .filter(
            (f) => f.dealStatus === "confirmed" || f.dealStatus === "received"
          )
          .reduce((sum, f) => sum + f.amountSecured, 0)
      )
      setWarning(sessionCtx.tableWarning || tasksResult.warning)
      setLoading(false)
    }
    load()
    return () => {
      active = false
    }
  }, [slug])

  if (loading || !ctx) {
    return (
      <div className="p-10 text-sm font-mono text-zinc-500">
        Loading operational command center...
      </div>
    )
  }

  const wsQuery = slug ? `?ws=${encodeURIComponent(slug)}` : ""
  const canInvite = hasPermission(ctx.currentRole, "member:invite")

  // Compute real Priority Action Feed from loaded tasks (matches DB task_status/task_priority)
  const priorityOrder: Record<WorkspaceTask["priority"], number> = {
    urgent: 0,
    high: 1,
    medium: 2,
    low: 3,
  }
  const activeFeed = [...tasks]
    .filter((t) => t.status !== "done")
    .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])
    .slice(0, 4)

  // Compute real Operational Pulse metrics
  const totalTasks = tasks.length
  const doneTasks = tasks.filter((t) => t.status === "done").length
  const inProgressTasks = tasks.filter((t) => t.status === "in_progress").length
  const completionPct =
    totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

  const endY = Math.max(12, Math.min(78, 80 - Math.round(completionPct * 0.68)))
  const wavePath = `M 0 82 Q 55 ${Math.max(
    28,
    72 - inProgressTasks * 6
  )}, 110 58 T 210 ${Math.max(
    22,
    54 - Math.round(completionPct * 0.25)
  )} T 300 ${endY}`

  const statusLabel: Record<WorkspaceTask["status"], string> = {
    todo: "To Do",
    in_progress: "Active",
    done: "Done",
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-6 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded">
              {ctx.activeTenureLabel} Cycle
            </span>
            <span
              className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded ${getRoleBadgeClass(
                ctx.currentRole
              )}`}
            >
              {getRoleLabel(ctx.currentRole)}
            </span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white mt-2">
            {ctx.workspace.name}
          </h1>
        </div>
        <div className="flex items-center space-x-3">
          {canInvite && (
            <Link
              href={`/dashboard/recruitment${wsQuery}`}
              className="rounded-lg bg-zinc-900 border border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              + Invite Member
            </Link>
          )}
          <Link
            href={`/dashboard/tasks${wsQuery}`}
            className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors shadow"
          >
            New Task
          </Link>
        </div>
      </div>

      {warning && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs font-mono text-zinc-400">
          {warning}
        </div>
      )}

      {/* Live Analytics KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href={`/dashboard/recruitment${wsQuery}`}
          className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 hover:border-zinc-700 transition-colors"
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            Active Members
          </span>
          <p className="text-2xl font-black font-mono text-white mt-1">
            {memberCount}
          </p>
        </Link>
        <Link
          href={`/dashboard/recruitment${wsQuery}`}
          className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 hover:border-zinc-700 transition-colors"
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            Open Candidates
          </span>
          <p className="text-2xl font-black font-mono text-white mt-1">
            {candidateCount}
          </p>
        </Link>
        <Link
          href={`/dashboard/events${wsQuery}`}
          className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 hover:border-zinc-700 transition-colors"
        >
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            Upcoming Events
          </span>
          <p className="text-2xl font-black font-mono text-white mt-1">
            {upcomingEventCount}
          </p>
        </Link>
        {hasPermission(ctx.currentRole, "finance:view") ? (
          <Link
            href={`/dashboard/finances${wsQuery}`}
            className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 hover:border-zinc-700 transition-colors"
          >
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              Confirmed Funding
            </span>
            <p className="text-2xl font-black font-mono text-white mt-1">
              {new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: "INR",
                maximumFractionDigits: 0,
              }).format(fundingConfirmed)}
            </p>
          </Link>
        ) : (
          <Link
            href={`/dashboard/tasks${wsQuery}`}
            className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 hover:border-zinc-700 transition-colors"
          >
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              Task Completion
            </span>
            <p className="text-2xl font-black font-mono text-white mt-1">
              {completionPct}%
            </p>
          </Link>
        )}
      </div>

      {/* TOP ROW: Figma Mockup 2-Column Grid (Action List + Wave Chart) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Card: Priority Action Feed (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 flex flex-col justify-between space-y-6">
          <div className="flex items-center justify-between border-b border-zinc-800/60 pb-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300 font-mono">
              Priority Action Feed
            </h2>
            <span className="text-[11px] font-mono text-zinc-500">
              {activeFeed.length} active
            </span>
          </div>

          <div className="space-y-3.5">
            {activeFeed.length > 0 ? (
              activeFeed.map((item) => (
                <Link
                  key={item.id}
                  href={`/dashboard/tasks${wsQuery}`}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800/60 hover:border-zinc-700 transition-colors"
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
                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="hidden sm:inline text-[10px] font-mono text-zinc-500">
                      {statusLabel[item.status]}
                    </span>
                    <span className="text-[10px] font-mono uppercase px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-zinc-400">
                      {item.department}
                    </span>
                  </div>
                </Link>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-zinc-800/70 p-6 text-center text-xs font-mono text-zinc-500">
                All tasks are complete. Add a new task to populate your feed.
              </div>
            )}
          </div>

          <div className="pt-2">
            <Link
              href={`/dashboard/tasks${wsQuery}`}
              className="text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
            >
              View All Tasks →
            </Link>
          </div>
        </div>

        {/* Right Card: Operational Pulse Wave Chart (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between z-10">
            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300 font-mono">
              Operational Pulse
            </h2>
            <span className="text-xs font-mono text-zinc-400">
              {completionPct}% done ({doneTasks}/{totalTasks})
            </span>
          </div>

          <div className="my-8 relative h-36 w-full flex items-end justify-center">
            <svg
              className="w-full h-full overflow-visible"
              viewBox="0 0 300 100"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="waveGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path
                d={`${wavePath} L 300 100 L 0 100 Z`}
                fill="url(#waveGrad)"
              />
              <path
                d={wavePath}
                fill="none"
                stroke="#71717a"
                strokeWidth="2.5"
              />
              <path
                d={wavePath}
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                className="animate-pulse"
              />
            </svg>
          </div>

          <div className="flex items-center justify-between border-t border-zinc-800/60 pt-4 z-10 text-xs text-zinc-500 font-mono">
            <span>{totalTasks} TOTAL</span>
            <span>{inProgressTasks} ACTIVE</span>
            <span>{doneTasks} DONE</span>
            <span className="text-zinc-300 font-bold">CURRENT</span>
          </div>
        </div>
      </div>

      {/* BOTTOM ROW: Department Matrices Grid (Exact Hexes + Modulo + Left Border Accent) */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400 font-mono">
            Department Matrices
          </h2>
          <span className="text-xs font-mono text-zinc-500">
            {ctx.departments.length} Active Teams
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {ctx.departments.map((dept, idx) => {
            const theme = DEPARTMENT_PALETTES[idx % DEPARTMENT_PALETTES.length]
            const deptTaskCount = tasks.filter(
              (t) =>
                t.departmentId === dept.id ||
                t.department.toLowerCase() === dept.name.toLowerCase()
            ).length

            return (
              <Link
                key={dept.id || idx}
                href={`/dashboard/tasks${wsQuery}`}
                style={{
                  backgroundColor: theme.bg,
                  borderLeftColor: theme.side,
                }}
                className="group relative rounded-xl border border-zinc-800/50 border-l-[5px] p-5 transition-all duration-200 hover:scale-[1.02] hover:shadow-lg cursor-pointer flex flex-col justify-between min-h-[170px]"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span
                      style={{ backgroundColor: theme.side }}
                      className="h-2 w-2 rounded-full shadow-sm"
                    />
                    <span
                      style={{
                        backgroundColor: theme.heading,
                        color: theme.side,
                        borderColor: theme.side + "40",
                      }}
                      className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border"
                    >
                      {deptTaskCount} {deptTaskCount === 1 ? "Task" : "Tasks"}
                    </span>
                  </div>

                  <h3
                    style={{ color: theme.text }}
                    className="text-lg font-black tracking-tight group-hover:underline decoration-2 underline-offset-4"
                  >
                    {dept.name}
                  </h3>

                  <p className="text-xs text-zinc-400 mt-1.5 line-clamp-2">
                    Manage kanban boards, recruitment streams, and operational
                    logistics.
                  </p>
                </div>

                <div
                  style={{ color: theme.side }}
                  className="mt-6 flex items-center justify-end text-xs font-bold uppercase tracking-wider opacity-70 group-hover:opacity-100 transition-opacity font-mono"
                >
                  Enter Matrix{" "}
                  <span className="ml-1 transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function DashboardOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm font-mono text-zinc-500">
          Loading operational command center...
        </div>
      }
    >
      <FigmaDashboardContent />
    </Suspense>
  )
}
