"use client"

import React, { useState, useEffect, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import {
  createCandidateReview,
  createWorkspaceCandidate,
  createWorkspaceInvitation,
  fetchCandidateReviews,
  fetchWorkspaceCandidates,
  fetchWorkspaceInvitations,
  fetchWorkspaceMembers,
  loadWorkspaceContext,
  removeWorkspaceMember,
  updateWorkspaceCandidateStage,
  updateWorkspaceMemberRole,
} from "../../../lib/workspace-data"
import {
  canManageCandidate,
  getRoleBadgeClass,
  getRoleLabel,
  hasPermission,
} from "../../../lib/permissions"
import type {
  CandidateRecord,
  CandidateReviewRecord,
  CandidateStage,
  WorkspaceInvitationRecord,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceSessionContext,
} from "../../../lib/types"

const PIPELINE_COLUMNS: {
  label: string
  stages: CandidateStage[]
  nextStage?: CandidateStage
  nextLabel?: string
}[] = [
  {
    label: "Applied",
    stages: ["applied", "written_round"],
    nextStage: "interview_scheduled",
    nextLabel: "Schedule Interview →",
  },
  {
    label: "Interview & Review",
    stages: ["interview_scheduled", "evaluation"],
    nextStage: "selected",
    nextLabel: "Select & Invite ✓",
  },
  {
    label: "Selected",
    stages: ["selected"],
  },
]

function RecruitmentContent() {
  const searchParams = useSearchParams()
  const slug = searchParams.get("ws")

  const [ctx, setCtx] = useState<WorkspaceSessionContext | null>(null)
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [candidates, setCandidates] = useState<CandidateRecord[]>([])
  const [invitations, setInvitations] = useState<WorkspaceInvitationRecord[]>([])
  const [isMembersLive, setIsMembersLive] = useState(false)
  const [isCandidatesLive, setIsCandidatesLive] = useState(false)
  const [warning, setWarning] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [activeTab, setActiveTab] = useState<"members" | "pipeline">("members")
  const [copiedInvite, setCopiedInvite] = useState(false)

  // Candidate Reviews Modal State
  const [reviewCandidate, setReviewCandidate] = useState<CandidateRecord | null>(null)
  const [reviews, setReviews] = useState<CandidateReviewRecord[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [scoreTech, setScoreTech] = useState(7)
  const [scoreComm, setScoreComm] = useState(7)
  const [scoreCult, setScoreCult] = useState(7)
  const [reviewComments, setReviewComments] = useState("")
  const [savingReview, setSavingReview] = useState(false)

  // Invite Modal (creates real row in workspace_invitations)
  const [isInviteOpen, setIsInviteOpen] = useState(false)
  const [inviteEmail, setInviteEmail] = useState("")
  const [inviteDept, setInviteDept] = useState("")
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>("executive")

  // Add Candidate Modal
  const [isCandidateOpen, setIsCandidateOpen] = useState(false)
  const [candName, setCandName] = useState("")
  const [candEmail, setCandEmail] = useState("")
  const [candDept, setCandDept] = useState("")
  const [candResume, setCandResume] = useState("")

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      const sessionCtx = await loadWorkspaceContext(slug)
      const [membersRes, candidatesRes, invitesRes] = await Promise.all([
        fetchWorkspaceMembers(
          sessionCtx.workspace.id,
          sessionCtx.departments,
          sessionCtx.dataSource === "supabase"
        ),
        fetchWorkspaceCandidates(
          sessionCtx.workspace.id,
          sessionCtx.departments,
          sessionCtx.dataSource === "supabase"
        ),
        hasPermission(sessionCtx.currentRole, "member:invite")
          ? fetchWorkspaceInvitations(
              sessionCtx.workspace.id,
              sessionCtx.departments,
              sessionCtx.dataSource === "supabase"
            )
          : Promise.resolve({ invitations: [], warning: null }),
      ])
      if (!active) return
      setCtx(sessionCtx)
      setMembers(membersRes.members)
      setCandidates(candidatesRes.candidates)
      setInvitations(invitesRes.invitations)
      setIsMembersLive(membersRes.live)
      setIsCandidatesLive(candidatesRes.live)
      setWarning(
        sessionCtx.tableWarning ||
          membersRes.warning ||
          candidatesRes.warning ||
          invitesRes.warning
      )
      const defaultDept =
        sessionCtx.currentDepartmentName ||
        sessionCtx.departments[0]?.name ||
        "General"
      setInviteDept(defaultDept)
      setCandDept(defaultDept)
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
        Loading personnel directory...
      </div>
    )
  }

  const canInvite = hasPermission(ctx.currentRole, "member:invite")
  const canChangeRole = hasPermission(ctx.currentRole, "member:change_role")
  const canRemoveMember = hasPermission(ctx.currentRole, "member:remove")
  const canReview = hasPermission(ctx.currentRole, "candidate:review")
  const canAddCandidate =
    hasPermission(ctx.currentRole, "candidate:manage_all") ||
    hasPermission(ctx.currentRole, "candidate:manage_department")

  const openReviewsModal = async (cand: CandidateRecord) => {
    setReviewCandidate(cand)
    setReviews([])
    setReviewComments("")
    setScoreTech(7)
    setScoreComm(7)
    setScoreCult(7)
    setReviewsLoading(true)
    const { reviews: fetched, error } = await fetchCandidateReviews(
      cand.id,
      members,
      isCandidatesLive
    )
    if (error) setActionError(error)
    setReviews(fetched)
    setReviewsLoading(false)
  }

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewCandidate || !canReview) return
    setSavingReview(true)
    setActionError(null)
    const { review, error } = await createCandidateReview(
      {
        candidateId: reviewCandidate.id,
        reviewerId: ctx.currentMemberId,
        reviewerName: ctx.currentUserName,
        scoreTechnical: scoreTech,
        scoreCommunication: scoreComm,
        scoreCultural: scoreCult,
        comments: reviewComments,
      },
      isCandidatesLive
    )
    if (error || !review) {
      setActionError(error || "Could not save review.")
      setSavingReview(false)
      return
    }
    setReviews((prev) => [review, ...prev])
    setReviewComments("")
    setSavingReview(false)
  }

  const selectableDepartments =
    (ctx.currentRole === "department_head" ||
      ctx.currentRole === "subhead") &&
    ctx.currentDepartmentName
      ? [ctx.currentDepartmentName]
      : ctx.departments.map((d) => d.name)

  const copyInviteLink = () => {
    const inviteUrl = `${window.location.origin}/signup?ws=${encodeURIComponent(
      ctx.workspace.slug
    )}`
    navigator.clipboard.writeText(inviteUrl)
    setCopiedInvite(true)
    setTimeout(() => setCopiedInvite(false), 2000)
  }

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteEmail.trim() || !canInvite) return
    setActionError(null)
    setStatusMessage(null)

    const matchedDept = ctx.departments.find((d) => d.name === inviteDept)
    const effectiveRole: WorkspaceRole =
      ctx.currentRole === "department_head" &&
      (inviteRole === "super_core" || inviteRole === "department_head")
        ? "executive"
        : inviteRole

    const { token, error } = await createWorkspaceInvitation(
      {
        workspaceId: ctx.workspace.id,
        tenureId: ctx.activeTenureId,
        departmentId: matchedDept?.id ?? null,
        email: inviteEmail.trim(),
        role: effectiveRole,
        invitedByMemberId: ctx.currentMemberId,
      },
      isMembersLive
    )

    if (error || !token) {
      setActionError(error || "Could not create invitation.")
      return
    }

    const inviteUrl = `${window.location.origin}/signup?token=${encodeURIComponent(
      token
    )}`
    navigator.clipboard?.writeText(inviteUrl).catch(() => {})
    setStatusMessage(
      `Invitation created for ${inviteEmail.trim()}. Link copied to clipboard.`
    )
    setInviteEmail("")
    setIsInviteOpen(false)
  }

  const handleRoleChange = async (
    member: WorkspaceMember,
    newRole: WorkspaceRole
  ) => {
    if (!canChangeRole) return
    setActionError(null)
    const prevRole = member.role
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, role: newRole } : m))
    )
    const { error } = await updateWorkspaceMemberRole(
      member.id,
      newRole,
      isMembersLive
    )
    if (error) {
      setActionError(`Could not update role: ${error}`)
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, role: prevRole } : m))
      )
    }
  }

  const handleRemoveMember = async (member: WorkspaceMember) => {
    if (!canRemoveMember) return
    setActionError(null)
    const snapshot = members
    setMembers((prev) => prev.filter((m) => m.id !== member.id))
    const { error } = await removeWorkspaceMember(member.id, isMembersLive)
    if (error) {
      setActionError(`Could not remove member: ${error}`)
      setMembers(snapshot)
    }
  }

  const handleAddCandidate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!candName.trim() || !candEmail.trim() || !canAddCandidate) return
    setActionError(null)

    const matchedDept = ctx.departments.find((d) => d.name === candDept)
    const { candidate, error } = await createWorkspaceCandidate(
      {
        workspaceId: ctx.workspace.id,
        tenureId: ctx.activeTenureId,
        preferredDeptId: matchedDept?.id ?? null,
        departmentName: candDept || "General",
        fullName: candName.trim(),
        email: candEmail.trim(),
        resumeUrl: candResume.trim() || undefined,
      },
      isCandidatesLive
    )

    if (error || !candidate) {
      setActionError(error || "Could not add candidate.")
      return
    }

    setCandidates((prev) => [candidate, ...prev])
    setCandName("")
    setCandEmail("")
    setCandResume("")
    setIsCandidateOpen(false)
  }

  const advanceCandidate = async (
    cand: CandidateRecord,
    newStage: CandidateStage
  ) => {
    setActionError(null)
    setStatusMessage(null)
    const prevStage = cand.stage
    setCandidates((prev) =>
      prev.map((item) =>
        item.id === cand.id ? { ...item, stage: newStage } : item
      )
    )
    const { error } = await updateWorkspaceCandidateStage(
      cand.id,
      newStage,
      isCandidatesLive
    )
    if (error) {
      setActionError(`Failed to update candidate: ${error}`)
      setCandidates((prev) =>
        prev.map((item) =>
          item.id === cand.id ? { ...item, stage: prevStage } : item
        )
      )
      return
    }

    if (newStage === "selected" && canInvite) {
      const { token } = await createWorkspaceInvitation(
        {
          workspaceId: ctx.workspace.id,
          tenureId: ctx.activeTenureId,
          departmentId: cand.preferredDeptId ?? null,
          candidateId: cand.id,
          email: cand.email,
          role: "executive",
          invitedByMemberId: ctx.currentMemberId,
        },
        isMembersLive
      )
      if (token) {
        setStatusMessage(
          `${cand.fullName} selected — onboarding invitation generated.`
        )
      }
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-6 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded">
              Personnel & Recruitment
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
          <button
            onClick={copyInviteLink}
            className="rounded-lg bg-zinc-900 border border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
          >
            {copiedInvite ? "Copied Link ✓" : "Copy Signup Link"}
          </button>
          {activeTab === "members" && canInvite && (
            <button
              onClick={() => setIsInviteOpen(true)}
              className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors shadow cursor-pointer"
            >
              + Invite Member
            </button>
          )}
          {activeTab === "pipeline" && canAddCandidate && (
            <button
              onClick={() => setIsCandidateOpen(true)}
              className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors shadow cursor-pointer"
            >
              + Add Candidate
            </button>
          )}
        </div>
      </div>

      {warning && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs font-mono text-zinc-400">
          {warning}
        </div>
      )}

      {statusMessage && (
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-xs font-mono text-zinc-200">
          {statusMessage}
        </div>
      )}

      {actionError && (
        <div className="rounded-xl border border-red-900/50 bg-red-950/30 px-4 py-3 text-xs font-mono text-red-400">
          {actionError}
        </div>
      )}

      {/* Segment Switcher */}
      <div className="flex items-center justify-between border-b border-zinc-800/60 pb-3">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab("members")}
            className={`px-4 py-1.5 text-xs font-mono font-bold uppercase tracking-wider rounded-lg transition-colors cursor-pointer ${
              activeTab === "members"
                ? "bg-zinc-800 text-white border border-zinc-700"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            Active Team ({members.length})
          </button>
          <button
            onClick={() => setActiveTab("pipeline")}
            className={`px-4 py-1.5 text-xs font-mono font-bold uppercase tracking-wider rounded-lg transition-colors cursor-pointer ${
              activeTab === "pipeline"
                ? "bg-zinc-800 text-white border border-zinc-700"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            Candidate Pipeline ({candidates.length})
          </button>
        </div>

        {ctx.currentRole === "executive" && (
          <span className="hidden sm:inline text-[11px] font-mono text-zinc-500">
            Directory read-only for executives
          </span>
        )}
      </div>

      {/* VIEW A: Active Members Table */}
      {activeTab === "members" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/30 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800/80 bg-zinc-950/60 text-zinc-400 font-mono uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-6 py-3.5">Member</th>
                    <th className="px-6 py-3.5">Department</th>
                    <th className="px-6 py-3.5">Role</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">
                      {canRemoveMember ? "Actions" : "Cycle"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/50">
                  {members.map((member) => (
                    <tr
                      key={member.id}
                      className="hover:bg-zinc-900/40 transition-colors"
                    >
                      <td className="px-6 py-4 flex items-center space-x-3">
                        <div className="h-8 w-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center font-bold text-xs text-white shrink-0">
                          {member.fullName.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-zinc-200 truncate">
                            {member.fullName}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-zinc-300">
                        {member.departmentName}
                      </td>
                      <td className="px-6 py-4">
                        {canChangeRole ? (
                          <select
                            value={member.role}
                            onChange={(e) =>
                              handleRoleChange(
                                member,
                                e.target.value as WorkspaceRole
                              )
                            }
                            className="rounded px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider bg-zinc-900 border border-zinc-700 text-zinc-200 focus:outline-none focus:border-zinc-500"
                          >
                            <option value="super_core">Super Core</option>
                            <option value="department_head">Dept Head</option>
                            <option value="subhead">Subhead</option>
                            <option value="executive">Executive</option>
                          </select>
                        ) : (
                          <span
                            className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider ${getRoleBadgeClass(
                              member.role
                            )}`}
                          >
                            {getRoleLabel(member.role)}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-mono ${
                            member.status === "active"
                              ? "bg-emerald-950/40 text-emerald-400 border border-emerald-800/40"
                              : "bg-amber-950/40 text-amber-400 border border-amber-800/40"
                          }`}
                        >
                          {member.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-mono text-zinc-500 text-[11px]">
                        {canRemoveMember &&
                        member.userId !== ctx.currentUserId ? (
                          <button
                            onClick={() => handleRemoveMember(member)}
                            className="text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                          >
                            Remove
                          </button>
                        ) : (
                          ctx.activeTenureLabel
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {canInvite && invitations.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400">
                Pending Invitations ({invitations.length})
              </h3>
              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/20 divide-y divide-zinc-800/50">
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-zinc-200 truncate">
                        {inv.email}
                      </p>
                      <p className="text-[10px] font-mono text-zinc-500">
                        {inv.departmentName} · {getRoleLabel(inv.role)} · Expires{" "}
                        {inv.expiresAt}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        const url = `${window.location.origin}/signup?token=${encodeURIComponent(
                          inv.token
                        )}`
                        navigator.clipboard?.writeText(url).catch(() => {})
                        setStatusMessage(`Copied invite link for ${inv.email}`)
                      }}
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-[10px] font-mono font-bold text-zinc-300 hover:text-white cursor-pointer"
                    >
                      Copy Link
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW B: Candidate Pipeline */}
      {activeTab === "pipeline" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PIPELINE_COLUMNS.map((col) => {
            const colCandidates = candidates.filter((c) =>
              col.stages.includes(c.stage)
            )

            return (
              <div
                key={col.label}
                className="rounded-2xl border border-zinc-800/80 bg-zinc-900/30 p-5 space-y-4 min-h-[400px]"
              >
                <div className="flex items-center justify-between border-b border-zinc-800/60 pb-3">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-300">
                    {col.label}
                  </h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                    {colCandidates.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colCandidates.map((cand) => {
                    const allowedManage = canManageCandidate(ctx.currentRole, {
                      userDeptId: ctx.currentDepartmentId,
                      userDeptName: ctx.currentDepartmentName,
                      candidateDeptId: cand.preferredDeptId,
                      candidateDeptName: cand.departmentName,
                    })

                    return (
                      <div
                        key={cand.id}
                        className="rounded-xl border border-zinc-800/80 bg-zinc-900/80 p-4 space-y-3 shadow-sm hover:border-zinc-700 transition-all"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-400 truncate">
                            {cand.departmentName}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                            {cand.appliedDate}
                          </span>
                        </div>

                        <div>
                          <p className="text-sm font-bold text-zinc-100">
                            {cand.fullName}
                          </p>
                          <p className="text-xs font-mono text-zinc-500">
                            {cand.email}
                          </p>
                        </div>

                        {cand.resumeUrl && (
                          <div className="text-[11px] font-mono text-zinc-400 truncate">
                            Resume:{" "}
                            <span className="text-zinc-200 underline">
                              {cand.resumeUrl}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/40">
                          {col.nextStage && allowedManage && (
                            <button
                              onClick={() =>
                                advanceCandidate(cand, col.nextStage!)
                              }
                              className="text-[11px] font-mono font-bold text-zinc-300 hover:text-white cursor-pointer"
                            >
                              {col.nextLabel}
                            </button>
                          )}
                          {col.nextStage && !allowedManage && (
                            <span className="text-[10px] font-mono text-zinc-600">
                              View only
                            </span>
                          )}
                          {!col.nextStage && (
                            <span className="text-[10px] font-mono text-emerald-400 font-bold">
                              Selected for Onboarding
                            </span>
                          )}
                          {canReview && (
                            <button
                              onClick={() => openReviewsModal(cand)}
                              className="text-[10px] font-mono text-zinc-400 hover:text-white underline underline-offset-2 cursor-pointer shrink-0"
                            >
                              Reviews
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}

                  {colCandidates.length === 0 && (
                    <div className="h-28 flex items-center justify-center border border-dashed border-zinc-800/60 rounded-xl text-[11px] font-mono text-zinc-600">
                      No candidates in this stage
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Candidate Reviews & Scoring Modal */}
      {reviewCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-200 font-mono">
                  Candidate Review & Scoring
                </h3>
                <p className="text-xs font-mono text-zinc-500 mt-0.5">
                  {reviewCandidate.fullName} · {reviewCandidate.departmentName}
                </p>
              </div>
              <button
                onClick={() => setReviewCandidate(null)}
                className="text-zinc-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveReview} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Technical", value: scoreTech, setter: setScoreTech },
                  {
                    label: "Communication",
                    value: scoreComm,
                    setter: setScoreComm,
                  },
                  { label: "Cultural", value: scoreCult, setter: setScoreCult },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 space-y-1"
                  >
                    <label className="text-[10px] font-mono uppercase text-zinc-400 block">
                      {metric.label} (1–10)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={metric.value}
                      onChange={(e) =>
                        metric.setter(
                          Math.min(10, Math.max(1, Number(e.target.value) || 1))
                        )
                      }
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-sm font-mono font-bold text-white"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Reviewer Comments
                </label>
                <textarea
                  rows={2}
                  value={reviewComments}
                  onChange={(e) => setReviewComments(e.target.value)}
                  placeholder="Strengths, interview feedback, or recommendation..."
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingReview}
                  className="rounded-lg bg-white px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
                >
                  {savingReview ? "Saving..." : "Submit Score"}
                </button>
              </div>
            </form>

            <div className="border-t border-zinc-800 pt-4 space-y-3">
              <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                Submitted Reviews ({reviews.length})
              </h4>

              {reviewsLoading ? (
                <p className="text-xs font-mono text-zinc-500">
                  Loading reviews...
                </p>
              ) : reviews.length === 0 ? (
                <p className="text-xs font-mono text-zinc-500">
                  No panel reviews yet for this candidate.
                </p>
              ) : (
                reviews.map((rev) => {
                  const avg = (
                    (rev.scoreTechnical +
                      rev.scoreCommunication +
                      rev.scoreCultural) /
                    3
                  ).toFixed(1)
                  return (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-zinc-200">
                          {rev.reviewerName}
                        </span>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-zinc-950 border border-zinc-700 text-white">
                          AVG {avg}/10
                        </span>
                      </div>
                      <div className="flex gap-3 text-[10px] font-mono text-zinc-400">
                        <span>Tech {rev.scoreTechnical}</span>
                        <span>Comm {rev.scoreCommunication}</span>
                        <span>Culture {rev.scoreCultural}</span>
                        <span className="ml-auto text-zinc-500">
                          {rev.createdAt}
                        </span>
                      </div>
                      {rev.comments && (
                        <p className="text-zinc-300">{rev.comments}</p>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Invite Member Modal */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-200 font-mono">
                Create Workspace Invitation
              </h3>
              <button
                onClick={() => setIsInviteOpen(false)}
                className="text-zinc-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateInvite} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Member Email
                </label>
                <input
                  type="email"
                  placeholder="student@campus.edu"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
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
                    value={inviteDept}
                    onChange={(e) => setInviteDept(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                  >
                    {selectableDepartments.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Role
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) =>
                      setInviteRole(e.target.value as WorkspaceRole)
                    }
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                  >
                    <option value="executive">Executive</option>
                    <option value="subhead">Subhead</option>
                    {ctx.currentRole === "super_core" && (
                      <>
                        <option value="department_head">Dept Head</option>
                        <option value="super_core">Super Core</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsInviteOpen(false)}
                  className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-white px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 cursor-pointer"
                >
                  Create & Copy Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Candidate Modal */}
      {isCandidateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-200 font-mono">
                Add Candidate
              </h3>
              <button
                onClick={() => setIsCandidateOpen(false)}
                className="text-zinc-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddCandidate} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Candidate Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ananya Iyer"
                  value={candName}
                  onChange={(e) => setCandName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Email
                </label>
                <input
                  type="email"
                  placeholder="candidate@campus.edu"
                  value={candEmail}
                  onChange={(e) => setCandEmail(e.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Preferred Department
                  </label>
                  <select
                    value={candDept}
                    onChange={(e) => setCandDept(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                  >
                    {selectableDepartments.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Resume / Portfolio
                  </label>
                  <input
                    type="text"
                    placeholder="github.com/..."
                    value={candResume}
                    onChange={(e) => setCandResume(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsCandidateOpen(false)}
                  className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-white px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 cursor-pointer"
                >
                  Add Candidate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function RecruitmentPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm font-mono text-zinc-500">
          Loading personnel directory...
        </div>
      }
    >
      <RecruitmentContent />
    </Suspense>
  )
}
