"use client"

import React, { useState, useEffect, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import {
  createWorkspaceTask,
  deleteWorkspaceTask,
  fetchWorkspaceTasks,
  loadWorkspaceContext,
  updateWorkspaceTaskStatus,
} from "../../../lib/workspace-data"
import {
  canDeleteTask,
  canManageTask,
  getRoleBadgeClass,
  getRoleLabel,
  hasPermission,
} from "../../../lib/permissions"
import type {
  TaskPriority,
  TaskStatus,
  WorkspaceSessionContext,
  WorkspaceTask,
} from "../../../lib/types"

const COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: "backlog", label: "Backlog" },
  { id: "in_progress", label: "In Progress" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" },
]

function TasksContent() {
  const searchParams = useSearchParams()
  const slug = searchParams.get("ws")
  const initialDept = searchParams.get("dept") || "all"

  const [ctx, setCtx] = useState<WorkspaceSessionContext | null>(null)
  const [tasks, setTasks] = useState<WorkspaceTask[]>([])
  const [isLive, setIsLive] = useState(false)
  const [warning, setWarning] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [customDept, setCustomDept] = useState<string | null>(null)
  const filterDept = customDept ?? initialDept
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Form State
  const [newTitle, setNewTitle] = useState("")
  const [newDept, setNewDept] = useState("")
  const [newPriority, setNewPriority] = useState<TaskPriority>("medium")
  const [newAssignee, setNewAssignee] = useState("")
  const [newDueDate, setNewDueDate] = useState("")

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      const sessionCtx = await loadWorkspaceContext(slug)
      const result = await fetchWorkspaceTasks(
        sessionCtx.workspace.id,
        sessionCtx.departments,
        sessionCtx.dataSource === "supabase"
      )
      if (!active) return
      setCtx(sessionCtx)
      setTasks(result.tasks)
      setIsLive(result.live)
      setWarning(sessionCtx.tableWarning || result.warning)
      const defaultDept =
        sessionCtx.currentDepartmentName ||
        sessionCtx.departments[0]?.name ||
        "General"
      setNewDept(defaultDept)
      setLoading(false)
    }
    load()
    return () => {
      active = false
    }
  }, [slug])

  if (loading || !ctx) {
    return (
      <div className="p-8 text-sm font-mono text-zinc-500">
        Loading Kanban pipeline...
      </div>
    )
  }

  const canCreate = hasPermission(ctx.currentRole, "task:create")

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim() || !canCreate) return
    setIsSubmitting(true)
    setActionError(null)

    const matchedDept = ctx.departments.find((d) => d.name === newDept)
    const { task, error } = await createWorkspaceTask(
      {
        workspaceId: ctx.workspace.id,
        departmentId: matchedDept?.id ?? null,
        department: newDept || "General",
        title: newTitle.trim(),
        priority: newPriority,
        assignee: newAssignee.trim() || ctx.currentUserName,
        dueDate: newDueDate.trim() || "Soon",
        createdBy: ctx.currentUserId,
      },
      isLive
    )

    if (error || !task) {
      setActionError(error || "Could not create task.")
      setIsSubmitting(false)
      return
    }

    setTasks((prev) => [task, ...prev])
    setNewTitle("")
    setNewAssignee("")
    setNewDueDate("")
    setIsSubmitting(false)
    setIsModalOpen(false)
  }

  const moveTask = async (task: WorkspaceTask, direction: "next" | "prev") => {
    setActionError(null)
    const order: TaskStatus[] = ["backlog", "in_progress", "review", "done"]
    const currentIndex = order.indexOf(task.status)
    const nextIndex = direction === "next" ? currentIndex + 1 : currentIndex - 1
    if (nextIndex < 0 || nextIndex >= order.length) return
    const nextStatus = order[nextIndex]

    setTasks((prev) =>
      prev.map((item) =>
        item.id === task.id ? { ...item, status: nextStatus } : item
      )
    )

    const { error } = await updateWorkspaceTaskStatus(
      task.id,
      nextStatus,
      isLive
    )
    if (error) {
      setActionError(`Failed to update task: ${error}`)
      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id ? { ...item, status: task.status } : item
        )
      )
    }
  }

  const handleDeleteTask = async (task: WorkspaceTask) => {
    setActionError(null)
    const snapshot = tasks
    setTasks((prev) => prev.filter((item) => item.id !== task.id))
    const { error } = await deleteWorkspaceTask(task.id, isLive)
    if (error) {
      setActionError(`Failed to delete task: ${error}`)
      setTasks(snapshot)
    }
  }

  const departmentOptions = [
    "all",
    ...Array.from(
      new Set([
        ...ctx.departments.map((d) => d.name),
        ...tasks.map((t) => t.department),
      ])
    ),
  ]

  const selectableDepartments =
    ctx.currentRole === "department_head" && ctx.currentDepartmentName
      ? [ctx.currentDepartmentName]
      : ctx.departments.map((d) => d.name)

  const filteredTasks =
    filterDept === "all"
      ? tasks
      : tasks.filter(
          (t) => t.department.toLowerCase() === filterDept.toLowerCase()
        )

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-6 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded">
              Kanban Pipeline
            </span>
            <span
              className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded ${getRoleBadgeClass(
                ctx.currentRole
              )}`}
            >
              {getRoleLabel(ctx.currentRole)}
            </span>
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-500">
              {isLive ? "Live DB" : "Preview"}
            </span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white mt-2">
            {ctx.workspace.name}
          </h1>
        </div>

        <div className="flex items-center space-x-3">
          <select
            value={filterDept}
            onChange={(e) => setCustomDept(e.target.value)}
            className="rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-300 focus:outline-none focus:border-zinc-600"
          >
            {departmentOptions.map((dept) => (
              <option
                key={dept}
                value={dept}
                className="bg-zinc-900 text-white"
              >
                {dept === "all" ? "All Departments" : dept}
              </option>
            ))}
          </select>

          {canCreate && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors shadow cursor-pointer"
            >
              + New Task
            </button>
          )}
        </div>
      </div>

      {warning && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs font-mono text-zinc-400">
          {warning}
        </div>
      )}

      {actionError && (
        <div className="rounded-xl border border-red-900/50 bg-red-950/30 px-4 py-3 text-xs font-mono text-red-400">
          {actionError}
        </div>
      )}

      {/* Kanban 4-Column Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {COLUMNS.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.id)

          return (
            <div
              key={col.id}
              className="flex flex-col rounded-2xl border border-zinc-800/80 bg-zinc-900/30 p-4 space-y-4 min-h-[500px]"
            >
              <div className="flex items-center justify-between border-b border-zinc-800/60 pb-3">
                <div className="flex items-center space-x-2">
                  <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-300">
                    {col.label}
                  </h2>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                    {colTasks.length}
                  </span>
                </div>
              </div>

              <div className="space-y-3 flex-1 overflow-y-auto">
                {colTasks.map((task) => {
                  const allowedMove = canManageTask(ctx.currentRole, {
                    userId: ctx.currentUserId,
                    userDeptId: ctx.currentDepartmentId,
                    userDeptName: ctx.currentDepartmentName,
                    taskDeptId: task.departmentId,
                    taskDeptName: task.department,
                    taskAssigneeId: task.assigneeId,
                    taskCreatedBy: task.createdBy,
                  })
                  const allowedDelete = canDeleteTask(ctx.currentRole, {
                    userDeptId: ctx.currentDepartmentId,
                    userDeptName: ctx.currentDepartmentName,
                    taskDeptId: task.departmentId,
                    taskDeptName: task.department,
                  })

                  return (
                    <div
                      key={task.id}
                      className="group rounded-xl border border-zinc-800/80 bg-zinc-900/80 p-4 space-y-3 hover:border-zinc-700 transition-all shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-400 truncate">
                          {task.department}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded font-bold ${
                              task.priority === "urgent"
                                ? "bg-red-950/60 text-red-400 border border-red-800/40"
                                : task.priority === "medium"
                                ? "bg-amber-950/60 text-amber-400 border border-amber-800/40"
                                : "bg-zinc-800 text-zinc-400 border border-zinc-700"
                            }`}
                          >
                            {task.priority}
                          </span>
                          {allowedDelete && (
                            <button
                              onClick={() => handleDeleteTask(task)}
                              title="Delete task"
                              className="text-[10px] text-zinc-600 hover:text-red-400 cursor-pointer"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-xs font-semibold text-zinc-200 line-clamp-2">
                        {task.title}
                      </p>

                      <div className="flex items-center justify-between pt-1 text-[11px] font-mono text-zinc-500 border-t border-zinc-800/40">
                        <span className="truncate pr-2">{task.assignee}</span>
                        {task.dueDate && (
                          <span className="shrink-0">{task.dueDate}</span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        {allowedMove ? (
                          <>
                            <button
                              onClick={() => moveTask(task, "prev")}
                              disabled={col.id === "backlog"}
                              className="text-[10px] font-mono text-zinc-500 hover:text-zinc-300 disabled:opacity-20 cursor-pointer"
                            >
                              ← Back
                            </button>
                            <button
                              onClick={() => moveTask(task, "next")}
                              disabled={col.id === "done"}
                              className="text-[10px] font-mono font-bold text-zinc-400 hover:text-white disabled:opacity-20 cursor-pointer"
                            >
                              Advance →
                            </button>
                          </>
                        ) : (
                          <span className="text-[10px] font-mono text-zinc-600">
                            Read-only ({getRoleLabel(ctx.currentRole)})
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}

                {colTasks.length === 0 && (
                  <div className="h-32 flex items-center justify-center border border-dashed border-zinc-800/60 rounded-xl text-[11px] font-mono text-zinc-600">
                    No tasks in {col.label.toLowerCase()}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* New Task Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-200 font-mono">
                Create Operational Task
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-zinc-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddTask} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Task Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Confirm sponsorship contract"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Department
                  </label>
                  <select
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                  >
                    {selectableDepartments.map((deptName) => (
                      <option key={deptName} value={deptName}>
                        {deptName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Priority
                  </label>
                  <select
                    value={newPriority}
                    onChange={(e) =>
                      setNewPriority(e.target.value as TaskPriority)
                    }
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                  >
                    <option value="urgent">Urgent</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Assignee
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Arjun K."
                    value={newAssignee}
                    onChange={(e) => setNewAssignee(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Due Date
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Oct 05"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-white px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Saving..." : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm font-mono text-zinc-500">
          Loading Kanban pipeline...
        </div>
      }
    >
      <TasksContent />
    </Suspense>
  )
}
