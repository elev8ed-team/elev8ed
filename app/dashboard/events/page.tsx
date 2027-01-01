"use client"

import React, { useEffect, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import {
  createWorkspaceEvent,
  deleteWorkspaceEvent,
  fetchEventAttendance,
  fetchWorkspaceEvents,
  fetchWorkspaceMembers,
  loadWorkspaceContext,
  updateWorkspaceEventStatus,
  upsertEventAttendance,
} from "../../../lib/workspace-data"
import {
  getRoleBadgeClass,
  getRoleLabel,
  hasPermission,
} from "../../../lib/permissions"
import type {
  AttendanceRecord,
  AttendanceStatus,
  EventRecord,
  EventStatus,
  WorkspaceMember,
  WorkspaceSessionContext,
} from "../../../lib/types"

const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  upcoming: "Upcoming",
  ongoing: "Ongoing",
  completed: "Completed",
  cancelled: "Cancelled",
}

function formatEventTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function EventsContent() {
  const searchParams = useSearchParams()
  const slug = searchParams.get("ws")

  const [ctx, setCtx] = useState<WorkspaceSessionContext | null>(null)
  const [events, setEvents] = useState<EventRecord[]>([])
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [selectedEvent, setSelectedEvent] = useState<EventRecord | null>(null)
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([])
  const [isLive, setIsLive] = useState(false)
  const [warning, setWarning] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // Add Event Modal
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [venue, setVenue] = useState("")
  const [startTime, setStartTime] = useState("")
  const [deptId, setDeptId] = useState("")
  const [description, setDescription] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      const sessionCtx = await loadWorkspaceContext(slug)
      const [eventsRes, membersRes] = await Promise.all([
        fetchWorkspaceEvents(
          sessionCtx.workspace.id,
          sessionCtx.departments,
          sessionCtx.dataSource === "supabase"
        ),
        fetchWorkspaceMembers(
          sessionCtx.workspace.id,
          sessionCtx.departments,
          sessionCtx.dataSource === "supabase"
        ),
      ])
      if (!active) return
      setCtx(sessionCtx)
      setEvents(eventsRes.events)
      setMembers(membersRes.members.filter((m) => m.status === "active"))
      setIsLive(eventsRes.live)
      setWarning(sessionCtx.tableWarning || eventsRes.warning || membersRes.warning)
      const first = eventsRes.events[0] ?? null
      setSelectedEvent(first)
      if (first) {
        const attRes = await fetchEventAttendance(first.id, eventsRes.live)
        if (!active) return
        setAttendance(attRes.records)
        if (attRes.error) setActionError(attRes.error)
      }
      setLoading(false)
    }
    load()
    return () => {
      active = false
    }
  }, [slug])

  const handleSelectEvent = async (event: EventRecord) => {
    setSelectedEvent(event)
    setActionError(null)
    const res = await fetchEventAttendance(event.id, isLive)
    setAttendance(res.records)
    if (res.error) setActionError(res.error)
  }

  if (loading || !ctx) {
    return (
      <div className="p-8 text-sm font-mono text-zinc-500">
        Loading events & attendance...
      </div>
    )
  }

  const canCreate = hasPermission(ctx.currentRole, "event:create")
  const canManage = hasPermission(ctx.currentRole, "event:manage")
  const canMarkAttendance = hasPermission(ctx.currentRole, "attendance:manage")

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canCreate || !title.trim() || !startTime) return
    setIsSubmitting(true)
    setActionError(null)

    const matchedDept = ctx.departments.find((d) => d.id === deptId)
    const { event, error } = await createWorkspaceEvent(
      {
        workspaceId: ctx.workspace.id,
        tenureId: ctx.activeTenureId,
        departmentId: matchedDept?.id ?? null,
        departmentName: matchedDept?.name ?? "All Teams",
        title,
        description,
        venue,
        startTime: new Date(startTime).toISOString(),
        createdByMemberId: ctx.currentMemberId,
      },
      isLive
    )

    if (error || !event) {
      setActionError(error || "Could not create event.")
      setIsSubmitting(false)
      return
    }

    setEvents((prev) => [...prev, event])
    setSelectedEvent(event)
    setAttendance([])
    setTitle("")
    setVenue("")
    setStartTime("")
    setDeptId("")
    setDescription("")
    setIsSubmitting(false)
    setIsAddOpen(false)
  }

  const handleStatusChange = async (event: EventRecord, status: EventStatus) => {
    if (!canManage) return
    setActionError(null)
    const prevStatus = event.status
    setEvents((prev) =>
      prev.map((e) => (e.id === event.id ? { ...e, status } : e))
    )
    if (selectedEvent?.id === event.id) {
      setSelectedEvent({ ...event, status })
    }
    const { error } = await updateWorkspaceEventStatus(event.id, status, isLive)
    if (error) {
      setActionError(`Could not update event: ${error}`)
      setEvents((prev) =>
        prev.map((e) => (e.id === event.id ? { ...e, status: prevStatus } : e))
      )
    }
  }

  const handleDeleteEvent = async (event: EventRecord) => {
    if (!canManage) return
    setActionError(null)
    const snapshot = events
    const nextEvents = events.filter((e) => e.id !== event.id)
    setEvents(nextEvents)
    if (selectedEvent?.id === event.id) {
      const nextSel = nextEvents[0] ?? null
      setSelectedEvent(nextSel)
      setAttendance([])
    }
    const { error } = await deleteWorkspaceEvent(event.id, isLive)
    if (error) {
      setActionError(`Could not delete event: ${error}`)
      setEvents(snapshot)
    }
  }

  const handleMarkAttendance = async (
    memberId: string,
    status: AttendanceStatus
  ) => {
    if (!selectedEvent || !canMarkAttendance) return
    setActionError(null)
    const prev = attendance
    const exists = attendance.some((a) => a.memberId === memberId)
    setAttendance(
      exists
        ? attendance.map((a) => (a.memberId === memberId ? { ...a, status } : a))
        : [
            ...attendance,
            {
              id: `temp-${memberId}`,
              eventId: selectedEvent.id,
              memberId,
              status,
              markedAt: new Date().toISOString(),
            },
          ]
    )

    const { error } = await upsertEventAttendance(
      {
        eventId: selectedEvent.id,
        memberId,
        status,
        markedByMemberId: ctx.currentMemberId,
      },
      isLive
    )

    if (error) {
      setActionError(`Could not save attendance: ${error}`)
      setAttendance(prev)
    }
  }

  const presentCount = attendance.filter((a) => a.status === "present").length
  const attendancePct =
    members.length > 0 ? Math.round((presentCount / members.length) * 100) : 0

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-6 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded">
              Events & Attendance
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

        {canCreate && (
          <button
            onClick={() => setIsAddOpen(true)}
            className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors shadow cursor-pointer"
          >
            + New Event
          </button>
        )}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Events List */}
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400">
            Scheduled Events ({events.length})
          </h2>

          {events.map((ev) => (
            <div
              key={ev.id}
              onClick={() => handleSelectEvent(ev)}
              className={`rounded-xl border p-4 space-y-2 cursor-pointer transition-all ${
                selectedEvent?.id === ev.id
                  ? "border-white bg-zinc-900/80 shadow-md"
                  : "border-zinc-800/80 bg-zinc-900/40 hover:border-zinc-700"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-400 truncate">
                  {ev.departmentName}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-mono uppercase text-zinc-300">
                    {EVENT_STATUS_LABELS[ev.status]}
                  </span>
                  {canManage && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeleteEvent(ev)
                      }}
                      title="Delete event"
                      className="text-[10px] text-zinc-600 hover:text-red-400 cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
              <h3 className="text-sm font-bold text-zinc-100">{ev.title}</h3>
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                <span>{ev.venue}</span>
                <span>{formatEventTime(ev.startTime)}</span>
              </div>
            </div>
          ))}

          {events.length === 0 && (
            <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-xs font-mono text-zinc-500">
              No events scheduled yet.
            </div>
          )}
        </div>

        {/* Right: Event Details & Live Attendance Sheet */}
        <div className="lg:col-span-7 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 space-y-6">
          {selectedEvent ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between border-b border-zinc-800/60 pb-4 gap-3">
                <div className="space-y-1">
                  <h2 className="text-xl font-black text-white">
                    {selectedEvent.title}
                  </h2>
                  <p className="text-xs font-mono text-zinc-400">
                    {formatEventTime(selectedEvent.startTime)} ·{" "}
                    {selectedEvent.venue}
                  </p>
                  {selectedEvent.description && (
                    <p className="text-xs text-zinc-400 pt-1">
                      {selectedEvent.description}
                    </p>
                  )}
                </div>

                {canManage && (
                  <select
                    value={selectedEvent.status}
                    onChange={(e) =>
                      handleStatusChange(
                        selectedEvent,
                        e.target.value as EventStatus
                      )
                    }
                    className="rounded-lg px-2.5 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-zinc-950 border border-zinc-700 text-zinc-200 focus:outline-none focus:border-zinc-500 shrink-0"
                  >
                    {(Object.keys(EVENT_STATUS_LABELS) as EventStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {EVENT_STATUS_LABELS[st]}
                        </option>
                      )
                    )}
                  </select>
                )}
              </div>

              {/* Attendance Progress */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-zinc-300 font-bold uppercase tracking-wider">
                    Member Attendance
                  </span>
                  <span className="text-zinc-400">
                    {presentCount}/{members.length} present ({attendancePct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-white transition-all duration-300"
                    style={{ width: `${attendancePct}%` }}
                  />
                </div>
              </div>

              {/* Member Attendance Checklist */}
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {members.map((member) => {
                  const rec = attendance.find((a) => a.memberId === member.id)
                  const currentStatus = rec?.status
                  return (
                    <div
                      key={member.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/60 bg-zinc-950/60 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-200 truncate">
                          {member.fullName}
                        </p>
                        <p className="text-[10px] font-mono text-zinc-500">
                          {member.departmentName}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {(["present", "absent", "excused"] as const).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={!canMarkAttendance}
                              onClick={() => handleMarkAttendance(member.id, st)}
                              className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold uppercase tracking-wider border transition-colors cursor-pointer disabled:cursor-default ${
                                currentStatus === st
                                  ? st === "present"
                                    ? "bg-white text-zinc-950 border-white"
                                    : st === "absent"
                                    ? "bg-red-950/80 text-red-300 border-red-800/60"
                                    : "bg-zinc-700 text-zinc-100 border-zinc-500"
                                  : "bg-zinc-900 text-zinc-500 border-zinc-800 hover:text-zinc-200"
                              }`}
                            >
                              {st}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  )
                })}

                {members.length === 0 && (
                  <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs font-mono text-zinc-500">
                    No active members found in this workspace yet.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center min-h-[280px] text-xs font-mono text-zinc-500">
              Select or create an event to manage attendance.
            </div>
          )}
        </div>
      </div>

      {/* Create Event Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-200 font-mono">
                Create Event / Meeting
              </h3>
              <button
                onClick={() => setIsAddOpen(false)}
                className="text-zinc-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddEvent} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Core Sync Meeting"
                  required
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Venue
                  </label>
                  <input
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="e.g. Seminar Hall B"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Department (optional)
                </label>
                <select
                  value={deptId}
                  onChange={(e) => setDeptId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                >
                  <option value="">All Teams</option>
                  {ctx.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Agenda or preparation notes"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-white px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Creating..." : "Create Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function EventsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm font-mono text-zinc-500">
          Loading events & attendance...
        </div>
      }
    >
      <EventsContent />
    </Suspense>
  )
}
