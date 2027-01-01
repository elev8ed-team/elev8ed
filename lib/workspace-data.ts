// ==============================================================================
// ELEV8ED WORKSPACE DATA ACCESS LAYER
// Strictly aligned with database_schema.txt (Supabase / PostgreSQL)
// ==============================================================================

import { supabase } from "./supabase"
import type {
  AttendanceRecord,
  AttendanceStatus,
  CandidateRecord,
  CandidateReviewRecord,
  CandidateStage,
  CertificateRecord,
  Department,
  EventRecord,
  EventStatus,
  FinanceDealStatus,
  FinanceRecord,
  MemberStatus,
  TaskPriority,
  TaskStatus,
  WorkspaceInvitationRecord,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceSessionContext,
  WorkspaceTask,
} from "./types"

// Exact 6 department palettes (shared across dashboard & subpages)
export const DEPARTMENT_PALETTES = [
  { name: "Red", bg: "#201314", side: "#FF9592", heading: "#611623", text: "#FFD1D9" },
  { name: "Cyan", bg: "#101B20", side: "#4CCCE6", heading: "#004558", text: "#B6ECF7" },
  { name: "Jade", bg: "#121C18", side: "#1FD8A4", heading: "#114837", text: "#ADF0D4" },
  { name: "Plum", bg: "#201320", side: "#E796F3", heading: "#512454", text: "#F4D4F4" },
  { name: "Amber", bg: "#1D180F", side: "#FFCA16", heading: "#4D3000", text: "#FFE7B3" },
  { name: "Lime", bg: "#151A10", side: "#BDE56C", heading: "#334423", text: "#E3F7BA" },
]

function isMissingTableOrPolicyError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  const code = error.code || ""
  const msg = (error.message || "").toLowerCase()
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  )
}

function formatDateShort(value: string | null | undefined): string {
  if (!value) return "Recent"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  })
}

function formatMonthDay(value: string | null | undefined): string {
  if (!value) return "Today"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleDateString("en-US", { month: "short", day: "2-digit" })
}

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export function generateVerificationHash(): string {
  const random = Math.random().toString(36).slice(2, 6).toUpperCase()
  const timePart = Date.now().toString(36).slice(-4).toUpperCase()
  return `E8-CERT-${timePart}-${random}`
}

export async function loadWorkspaceContext(
  slug: string | null
): Promise<WorkspaceSessionContext> {
  const currentYear = new Date().getFullYear()
  const defaultTenure = `${currentYear}-${currentYear + 1}`

  const emptyWorkspace = {
    id: "",
    name: "No Workspace Selected",
    slug: slug || "",
  }

  let currentUserId: string | null = null
  let currentUserEmail: string | null = null
  let currentUserName = "Workspace Member"

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      currentUserId = user.id
      currentUserEmail = user.email ?? null
      currentUserName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        user.email?.split("@")[0] ||
        "Workspace Member"
    }
  } catch {
    return {
      workspace: emptyWorkspace,
      departments: [],
      activeTenureId: null,
      activeTenureLabel: defaultTenure,
      currentUserId: null,
      currentMemberId: null,
      currentUserName,
      currentUserEmail: null,
      currentRole: "executive",
      currentDepartmentId: null,
      currentDepartmentName: null,
      dataSource: "unavailable",
      tableWarning: "Unable to reach authentication service. Please try again.",
    }
  }

  if (!currentUserId) {
    return {
      workspace: emptyWorkspace,
      departments: [],
      activeTenureId: null,
      activeTenureLabel: defaultTenure,
      currentUserId: null,
      currentMemberId: null,
      currentUserName,
      currentUserEmail: null,
      currentRole: "executive",
      currentDepartmentId: null,
      currentDepartmentName: null,
      dataSource: "unavailable",
      tableWarning: "Please sign in to access your workspace.",
    }
  }

  try {
    let wsData: { id: string; name: string; slug: string; owner_id: string | null } | null = null
    let wsError: { message: string } | null = null

    if (slug) {
      const res = await supabase
        .from("workspaces")
        .select("id, name, slug, owner_id")
        .eq("slug", slug)
        .maybeSingle()
      wsData = res.data as typeof wsData
      wsError = res.error
    } else {
      // If no slug is provided, pick the user's first active workspace membership
      const memberWs = await supabase
        .from("members")
        .select("workspaces(id, name, slug, owner_id)")
        .eq("user_id", currentUserId)
        .eq("status", "active")
        .limit(1)
        .maybeSingle()

      const joined = memberWs.data?.workspaces as unknown as {
        id: string
        name: string
        slug: string
        owner_id: string | null
      } | null
      if (joined) {
        wsData = joined
      } else {
        wsError = memberWs.error
      }
    }

    if (wsError || !wsData) {
      return {
        workspace: emptyWorkspace,
        departments: [],
        activeTenureId: null,
        activeTenureLabel: defaultTenure,
        currentUserId,
        currentMemberId: null,
        currentUserName,
        currentUserEmail,
        currentRole: "executive",
        currentDepartmentId: null,
        currentDepartmentName: null,
        dataSource: "unavailable",
        tableWarning: wsError
          ? `Could not load workspace: ${wsError.message}`
          : "No workspace found. Please select or create one from Workspaces.",
      }
    }

    const [deptsRes, tenureRes, memberRes] = await Promise.all([
      supabase
        .from("departments")
        .select("id, name, workspace_id")
        .eq("workspace_id", wsData.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("tenures")
        .select("id, year_label")
        .eq("workspace_id", wsData.id)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("members")
        .select("id, role, full_name, department_id")
        .eq("workspace_id", wsData.id)
        .eq("user_id", currentUserId)
        .eq("status", "active")
        .maybeSingle(),
    ])

    let memberId: string | null = null
    let memberRole: WorkspaceRole =
      wsData.owner_id === currentUserId ? "super_core" : "executive"
    let memberDeptId: string | null = null

    if (!memberRes.error && memberRes.data) {
      memberId = memberRes.data.id as string
      memberRole = (memberRes.data.role as WorkspaceRole) || memberRole
      memberDeptId = (memberRes.data.department_id as string | null) ?? null
      if (memberRes.data.full_name) {
        currentUserName = memberRes.data.full_name as string
      }
    }

    const departments: Department[] = (deptsRes.data || []).map((d) => ({
      id: d.id as string,
      name: d.name as string,
      workspaceId: d.workspace_id as string,
    }))

    const memberDeptName = memberDeptId
      ? departments.find((d) => d.id === memberDeptId)?.name ?? null
      : null

    return {
      workspace: {
        id: wsData.id,
        name: wsData.name,
        slug: wsData.slug,
        ownerId: wsData.owner_id,
      },
      departments,
      activeTenureId: (tenureRes.data?.id as string | undefined) ?? null,
      activeTenureLabel:
        (tenureRes.data?.year_label as string | undefined) || defaultTenure,
      currentUserId,
      currentMemberId: memberId,
      currentUserName,
      currentUserEmail,
      currentRole: memberRole,
      currentDepartmentId: memberDeptId,
      currentDepartmentName: memberDeptName,
      dataSource: "supabase",
      tableWarning: null,
    }
  } catch {
    return {
      workspace: emptyWorkspace,
      departments: [],
      activeTenureId: null,
      activeTenureLabel: defaultTenure,
      currentUserId,
      currentMemberId: null,
      currentUserName,
      currentUserEmail,
      currentRole: "executive",
      currentDepartmentId: null,
      currentDepartmentName: null,
      dataSource: "unavailable",
      tableWarning: "Unable to connect to Supabase. Please check your connection and try again.",
    }
  }
}

// ==============================================================================
// TASKS READ (Dashboard feed & pulse — full Kanban editing lives in tasks/page.tsx)
// ==============================================================================

export async function fetchWorkspaceTasks(
  workspaceId: string,
  departments: Department[],
  isLive: boolean
): Promise<{ tasks: WorkspaceTask[]; live: boolean; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { tasks: [], live: false, warning: null }
  }

  const { data, error } = await supabase
    .from("tasks")
    .select(
      "id, workspace_id, tenure_id, department_id, title, description, status, priority, assigned_to, created_by, deadline, created_at"
    )
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })

  if (error) {
    return {
      tasks: [],
      live: false,
      warning: isMissingTableOrPolicyError(error)
        ? "Tasks table is not configured yet in Supabase."
        : `Could not load tasks: ${error.message}`,
    }
  }

  return {
    tasks: (data || []).map((row) => ({
      id: row.id as string,
      workspaceId: row.workspace_id as string,
      tenureId: (row.tenure_id as string | null) ?? null,
      departmentId: (row.department_id as string | null) ?? null,
      department:
        departments.find((d) => d.id === row.department_id)?.name || "General",
      title: row.title as string,
      description: (row.description as string | undefined) ?? undefined,
      status: (row.status as TaskStatus) || "todo",
      priority: (row.priority as TaskPriority) || "medium",
      assignedTo: (row.assigned_to as string | null) ?? null,
      createdBy: (row.created_by as string | null) ?? null,
      deadline: (row.deadline as string | null) ?? null,
      createdAt: row.created_at as string,
    })),
    live: true,
    warning: null,
  }
}

// ==============================================================================
// MEMBERS & INVITATIONS
// ==============================================================================

export async function fetchWorkspaceMembers(
  workspaceId: string,
  departments: Department[],
  isLive: boolean
): Promise<{ members: WorkspaceMember[]; live: boolean; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { members: [], live: false, warning: null }
  }

  const { data, error } = await supabase
    .from("members")
    .select("id, user_id, workspace_id, tenure_id, department_id, full_name, role, status, joined_at")
    .eq("workspace_id", workspaceId)
    .order("joined_at", { ascending: true })

  if (error) {
    return {
      members: [],
      live: false,
      warning: `Could not load members: ${error.message}`,
    }
  }

  return {
    members: (data || []).map((m) => ({
      id: m.id as string,
      userId: (m.user_id as string | null) ?? null,
      workspaceId: m.workspace_id as string,
      tenureId: (m.tenure_id as string | null) ?? null,
      departmentId: (m.department_id as string | null) ?? null,
      departmentName: m.department_id
        ? departments.find((d) => d.id === m.department_id)?.name || "General"
        : "Super Core",
      fullName: (m.full_name as string) || "Member",
      role: (m.role as WorkspaceRole) || "executive",
      status: (m.status as MemberStatus) || "active",
      joinedAt: m.joined_at as string,
    })),
    live: true,
    warning: null,
  }
}

export async function createWorkspaceInvitation(
  input: {
    workspaceId: string
    tenureId: string | null
    departmentId: string | null
    candidateId?: string | null
    email: string
    role: WorkspaceRole
    invitedByMemberId: string | null
  },
  isLive: boolean
): Promise<{ token: string | null; error: string | null }> {
  if (!isLive || !isValidUuid(input.workspaceId)) {
    return { token: null, error: "Workspace is not connected to Supabase." }
  }

  const { data, error } = await supabase
    .from("workspace_invitations")
    .insert([
      {
        workspace_id: input.workspaceId,
        tenure_id: input.tenureId && isValidUuid(input.tenureId) ? input.tenureId : null,
        department_id:
          input.departmentId && isValidUuid(input.departmentId)
            ? input.departmentId
            : null,
        candidate_id:
          input.candidateId && isValidUuid(input.candidateId)
            ? input.candidateId
            : null,
        email: input.email,
        role: input.role,
        invited_by:
          input.invitedByMemberId && isValidUuid(input.invitedByMemberId)
            ? input.invitedByMemberId
            : null,
      },
    ])
    .select("token")
    .single()

  if (error || !data) {
    return { token: null, error: error?.message || "Failed to create invitation." }
  }

  return { token: data.token as string, error: null }
}

export async function updateWorkspaceMemberRole(
  memberId: string,
  role: WorkspaceRole,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(memberId)) {
    return { error: "Workspace is not connected to Supabase." }
  }
  const { error } = await supabase
    .from("members")
    .update({ role })
    .eq("id", memberId)
  return { error: error?.message ?? null }
}

export async function removeWorkspaceMember(
  memberId: string,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(memberId)) {
    return { error: "Workspace is not connected to Supabase." }
  }
  const { error } = await supabase.from("members").delete().eq("id", memberId)
  return { error: error?.message ?? null }
}

// ==============================================================================
// CANDIDATES (Recruitment Pipeline — matches database_schema.txt `candidates`)
// ==============================================================================

export async function fetchWorkspaceCandidates(
  workspaceId: string,
  departments: Department[],
  isLive: boolean
): Promise<{ candidates: CandidateRecord[]; live: boolean; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { candidates: [], live: false, warning: null }
  }

  const { data, error } = await supabase
    .from("candidates")
    .select(
      "id, workspace_id, tenure_id, full_name, email, phone, preferred_dept_id, stage, resume_url, created_at"
    )
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })

  if (error) {
    return {
      candidates: [],
      live: false,
      warning: isMissingTableOrPolicyError(error)
        ? "Candidates table is not configured yet in Supabase. Run supabase/schema.sql in Supabase SQL Editor."
        : `Could not load candidates: ${error.message}`,
    }
  }

  return {
    candidates: (data || []).map((row) => ({
      id: row.id as string,
      workspaceId: row.workspace_id as string,
      tenureId: (row.tenure_id as string | null) ?? null,
      preferredDeptId: (row.preferred_dept_id as string | null) ?? null,
      departmentName:
        departments.find((d) => d.id === row.preferred_dept_id)?.name || "General",
      fullName: row.full_name as string,
      email: row.email as string,
      phone: (row.phone as string | undefined) ?? undefined,
      resumeUrl: (row.resume_url as string | undefined) ?? undefined,
      stage: (row.stage as CandidateStage) || "applied",
      createdAt: row.created_at as string,
      appliedDate: formatMonthDay(row.created_at as string),
    })),
    live: true,
    warning: null,
  }
}

export async function createWorkspaceCandidate(
  input: {
    workspaceId: string
    tenureId: string | null
    preferredDeptId: string | null
    departmentName: string
    fullName: string
    email: string
    resumeUrl?: string
  },
  isLive: boolean
): Promise<{ candidate: CandidateRecord | null; error: string | null }> {
  if (!isLive || !isValidUuid(input.workspaceId)) {
    return { candidate: null, error: "Workspace is not connected to Supabase." }
  }

  const { data, error } = await supabase
    .from("candidates")
    .insert([
      {
        workspace_id: input.workspaceId,
        tenure_id: input.tenureId && isValidUuid(input.tenureId) ? input.tenureId : null,
        preferred_dept_id:
          input.preferredDeptId && isValidUuid(input.preferredDeptId)
            ? input.preferredDeptId
            : null,
        full_name: input.fullName,
        email: input.email,
        resume_url: input.resumeUrl || null,
        stage: "applied",
      },
    ])
    .select(
      "id, workspace_id, tenure_id, full_name, email, preferred_dept_id, stage, resume_url, created_at"
    )
    .single()

  if (error || !data) {
    return { candidate: null, error: error?.message || "Failed to add candidate." }
  }

  return {
    candidate: {
      id: data.id as string,
      workspaceId: data.workspace_id as string,
      tenureId: (data.tenure_id as string | null) ?? null,
      preferredDeptId: (data.preferred_dept_id as string | null) ?? null,
      departmentName: input.departmentName,
      fullName: data.full_name as string,
      email: data.email as string,
      resumeUrl: (data.resume_url as string | undefined) ?? undefined,
      stage: (data.stage as CandidateStage) || "applied",
      createdAt: data.created_at as string,
      appliedDate: formatMonthDay(data.created_at as string),
    },
    error: null,
  }
}

export async function updateWorkspaceCandidateStage(
  candidateId: string,
  stage: CandidateStage,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(candidateId)) {
    return { error: "Workspace is not connected to Supabase." }
  }

  const { error } = await supabase
    .from("candidates")
    .update({ stage })
    .eq("id", candidateId)

  return { error: error?.message ?? null }
}

// ==============================================================================
// CERTIFICATES (CertiSwift — matches database_schema.txt `certificates`)
// ==============================================================================

export async function fetchWorkspaceCertificates(
  workspaceId: string,
  isLive: boolean
): Promise<{ certificates: CertificateRecord[]; live: boolean; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { certificates: [], live: false, warning: null }
  }

  const { data, error } = await supabase
    .from("certificates")
    .select(
      "id, workspace_id, template_id, recipient_name, recipient_email, event_title, verification_hash, pdf_storage_url, issued_at"
    )
    .eq("workspace_id", workspaceId)
    .order("issued_at", { ascending: false })

  if (error) {
    return {
      certificates: [],
      live: false,
      warning: isMissingTableOrPolicyError(error)
        ? "Certificates table is not configured yet in Supabase. Run supabase/schema.sql in Supabase SQL Editor."
        : `Could not load certificates: ${error.message}`,
    }
  }

  return {
    certificates: (data || []).map((row) => ({
      id: row.id as string,
      workspaceId: row.workspace_id as string,
      templateId: (row.template_id as string | null) ?? null,
      recipientName: row.recipient_name as string,
      recipientEmail: row.recipient_email as string,
      eventTitle: row.event_title as string,
      verificationHash: row.verification_hash as string,
      pdfStorageUrl: (row.pdf_storage_url as string) || "",
      issuedAt: formatDateShort(row.issued_at as string),
    })),
    live: true,
    warning: null,
  }
}

export async function issueWorkspaceCertificate(
  input: {
    workspaceId: string
    eventTitle: string
    recipientName: string
    recipientEmail: string
  },
  isLive: boolean
): Promise<{ certificate: CertificateRecord | null; error: string | null }> {
  const hash = generateVerificationHash()

  if (!isLive || !isValidUuid(input.workspaceId)) {
    return { certificate: null, error: "Workspace is not connected to Supabase." }
  }

  const { data, error } = await supabase
    .from("certificates")
    .insert([
      {
        workspace_id: input.workspaceId,
        recipient_name: input.recipientName,
        recipient_email: input.recipientEmail,
        event_title: input.eventTitle,
        verification_hash: hash,
        pdf_storage_url: `print://${hash}`,
      },
    ])
    .select(
      "id, workspace_id, template_id, recipient_name, recipient_email, event_title, verification_hash, pdf_storage_url, issued_at"
    )
    .single()

  if (error || !data) {
    return { certificate: null, error: error?.message || "Failed to issue certificate." }
  }

  return {
    certificate: {
      id: data.id as string,
      workspaceId: data.workspace_id as string,
      templateId: (data.template_id as string | null) ?? null,
      recipientName: data.recipient_name as string,
      recipientEmail: data.recipient_email as string,
      eventTitle: data.event_title as string,
      verificationHash: data.verification_hash as string,
      pdfStorageUrl: (data.pdf_storage_url as string) || "",
      issuedAt: formatDateShort(data.issued_at as string),
    },
    error: null,
  }
}

export async function deleteWorkspaceCertificate(
  certId: string,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(certId)) {
    return { error: "Workspace is not connected to Supabase." }
  }
  const { error } = await supabase.from("certificates").delete().eq("id", certId)
  return { error: error?.message ?? null }
}

// ==============================================================================
// INVITATIONS LIST & CANDIDATE REVIEWS
// ==============================================================================

export async function fetchWorkspaceInvitations(
  workspaceId: string,
  departments: Department[],
  isLive: boolean
): Promise<{ invitations: WorkspaceInvitationRecord[]; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { invitations: [], warning: null }
  }

  const { data, error } = await supabase
    .from("workspace_invitations")
    .select(
      "id, workspace_id, department_id, email, role, token, expires_at, accepted_at, created_at"
    )
    .eq("workspace_id", workspaceId)
    .is("accepted_at", null)
    .order("created_at", { ascending: false })

  if (error) {
    return {
      invitations: [],
      warning: isMissingTableOrPolicyError(error)
        ? "Invitations table is not configured yet in Supabase."
        : null,
    }
  }

  return {
    invitations: (data || []).map((row) => ({
      id: row.id as string,
      workspaceId: row.workspace_id as string,
      departmentId: (row.department_id as string | null) ?? null,
      departmentName: row.department_id
        ? departments.find((d) => d.id === row.department_id)?.name || "General"
        : "Super Core",
      email: row.email as string,
      role: (row.role as WorkspaceRole) || "executive",
      token: row.token as string,
      expiresAt: formatDateShort(row.expires_at as string),
      acceptedAt: (row.accepted_at as string | null) ?? null,
      createdAt: formatDateShort(row.created_at as string),
    })),
    warning: null,
  }
}

export async function fetchCandidateReviews(
  candidateId: string,
  members: WorkspaceMember[],
  isLive: boolean
): Promise<{ reviews: CandidateReviewRecord[]; error: string | null }> {
  if (!isLive || !isValidUuid(candidateId)) {
    return { reviews: [], error: null }
  }

  const { data, error } = await supabase
    .from("candidate_reviews")
    .select(
      "id, candidate_id, reviewer_id, score_technical, score_communication, score_cultural, comments, created_at"
    )
    .eq("candidate_id", candidateId)
    .order("created_at", { ascending: false })

  if (error) {
    return {
      reviews: [],
      error: isMissingTableOrPolicyError(error)
        ? "Candidate reviews table/policies not configured yet."
        : error.message,
    }
  }

  return {
    reviews: (data || []).map((row) => ({
      id: row.id as string,
      candidateId: row.candidate_id as string,
      reviewerId: (row.reviewer_id as string | null) ?? null,
      reviewerName:
        members.find((m) => m.id === row.reviewer_id)?.fullName || "Reviewer",
      scoreTechnical: Number(row.score_technical ?? 0),
      scoreCommunication: Number(row.score_communication ?? 0),
      scoreCultural: Number(row.score_cultural ?? 0),
      comments: (row.comments as string) || "",
      createdAt: formatDateShort(row.created_at as string),
    })),
    error: null,
  }
}

export async function createCandidateReview(
  input: {
    candidateId: string
    reviewerId: string | null
    reviewerName: string
    scoreTechnical: number
    scoreCommunication: number
    scoreCultural: number
    comments: string
  },
  isLive: boolean
): Promise<{ review: CandidateReviewRecord | null; error: string | null }> {
  if (!isLive || !isValidUuid(input.candidateId)) {
    return { review: null, error: "Workspace is not connected to Supabase." }
  }

  const { data, error } = await supabase
    .from("candidate_reviews")
    .insert([
      {
        candidate_id: input.candidateId,
        reviewer_id:
          input.reviewerId && isValidUuid(input.reviewerId)
            ? input.reviewerId
            : null,
        score_technical: input.scoreTechnical,
        score_communication: input.scoreCommunication,
        score_cultural: input.scoreCultural,
        comments: input.comments.trim() || null,
      },
    ])
    .select(
      "id, candidate_id, reviewer_id, score_technical, score_communication, score_cultural, comments, created_at"
    )
    .single()

  if (error || !data) {
    return { review: null, error: error?.message || "Failed to save review." }
  }

  return {
    review: {
      id: data.id as string,
      candidateId: data.candidate_id as string,
      reviewerId: (data.reviewer_id as string | null) ?? null,
      reviewerName: input.reviewerName,
      scoreTechnical: Number(data.score_technical ?? 0),
      scoreCommunication: Number(data.score_communication ?? 0),
      scoreCultural: Number(data.score_cultural ?? 0),
      comments: (data.comments as string) || "",
      createdAt: formatDateShort(data.created_at as string),
    },
    error: null,
  }
}

// ==============================================================================
// FINANCES & SPONSORSHIPS (`finances_and_sponsorships`)
// ==============================================================================

export async function fetchWorkspaceFinances(
  workspaceId: string,
  isLive: boolean
): Promise<{ finances: FinanceRecord[]; live: boolean; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { finances: [], live: false, warning: null }
  }

  const { data, error } = await supabase
    .from("finances_and_sponsorships")
    .select(
      "id, workspace_id, tenure_id, company_name, amount_secured, deal_status, contact_person, contact_email, deliverables_promised, notes, created_at"
    )
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })

  if (error) {
    return {
      finances: [],
      live: false,
      warning: isMissingTableOrPolicyError(error)
        ? "Finances table is not configured yet in Supabase. Run supabase/schema.sql."
        : `Could not load finances: ${error.message}`,
    }
  }

  return {
    finances: (data || []).map((row) => ({
      id: row.id as string,
      workspaceId: row.workspace_id as string,
      tenureId: (row.tenure_id as string | null) ?? null,
      companyName: row.company_name as string,
      amountSecured: Number(row.amount_secured ?? 0),
      dealStatus: (row.deal_status as FinanceDealStatus) || "prospect",
      contactPerson: (row.contact_person as string) || "",
      contactEmail: (row.contact_email as string) || "",
      deliverablesPromised: (row.deliverables_promised as string) || "",
      notes: (row.notes as string) || "",
      createdAt: formatDateShort(row.created_at as string),
    })),
    live: true,
    warning: null,
  }
}

export async function createWorkspaceFinance(
  input: {
    workspaceId: string
    tenureId: string | null
    companyName: string
    amountSecured: number
    dealStatus: FinanceDealStatus
    contactPerson: string
    contactEmail: string
    deliverablesPromised: string
    notes: string
    updatedByMemberId: string | null
  },
  isLive: boolean
): Promise<{ record: FinanceRecord | null; error: string | null }> {
  if (!isLive || !isValidUuid(input.workspaceId)) {
    return { record: null, error: "Workspace is not connected to Supabase." }
  }

  const { data, error } = await supabase
    .from("finances_and_sponsorships")
    .insert([
      {
        workspace_id: input.workspaceId,
        tenure_id:
          input.tenureId && isValidUuid(input.tenureId) ? input.tenureId : null,
        company_name: input.companyName.trim(),
        amount_secured: input.amountSecured,
        deal_status: input.dealStatus,
        contact_person: input.contactPerson.trim() || null,
        contact_email: input.contactEmail.trim() || null,
        deliverables_promised: input.deliverablesPromised.trim() || null,
        notes: input.notes.trim() || null,
        updated_by:
          input.updatedByMemberId && isValidUuid(input.updatedByMemberId)
            ? input.updatedByMemberId
            : null,
      },
    ])
    .select(
      "id, workspace_id, tenure_id, company_name, amount_secured, deal_status, contact_person, contact_email, deliverables_promised, notes, created_at"
    )
    .single()

  if (error || !data) {
    return { record: null, error: error?.message || "Failed to save sponsor record." }
  }

  return {
    record: {
      id: data.id as string,
      workspaceId: data.workspace_id as string,
      tenureId: (data.tenure_id as string | null) ?? null,
      companyName: data.company_name as string,
      amountSecured: Number(data.amount_secured ?? 0),
      dealStatus: (data.deal_status as FinanceDealStatus) || "prospect",
      contactPerson: (data.contact_person as string) || "",
      contactEmail: (data.contact_email as string) || "",
      deliverablesPromised: (data.deliverables_promised as string) || "",
      notes: (data.notes as string) || "",
      createdAt: formatDateShort(data.created_at as string),
    },
    error: null,
  }
}

export async function updateWorkspaceFinanceStatus(
  id: string,
  dealStatus: FinanceDealStatus,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(id)) {
    return { error: "Workspace is not connected to Supabase." }
  }
  const { error } = await supabase
    .from("finances_and_sponsorships")
    .update({ deal_status: dealStatus })
    .eq("id", id)
  return { error: error?.message ?? null }
}

export async function deleteWorkspaceFinance(
  id: string,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(id)) {
    return { error: "Workspace is not connected to Supabase." }
  }
  const { error } = await supabase
    .from("finances_and_sponsorships")
    .delete()
    .eq("id", id)
  return { error: error?.message ?? null }
}

// ==============================================================================
// EVENTS & ATTENDANCE (`events`, `event_attendance`)
// ==============================================================================

export async function fetchWorkspaceEvents(
  workspaceId: string,
  departments: Department[],
  isLive: boolean
): Promise<{ events: EventRecord[]; live: boolean; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { events: [], live: false, warning: null }
  }

  const { data, error } = await supabase
    .from("events")
    .select(
      "id, workspace_id, tenure_id, department_id, title, description, venue, start_time, end_time, status, created_at"
    )
    .eq("workspace_id", workspaceId)
    .order("start_time", { ascending: true })

  if (error) {
    return {
      events: [],
      live: false,
      warning: isMissingTableOrPolicyError(error)
        ? "Events table is not created yet. Run supabase/schema.sql in Supabase SQL Editor."
        : `Could not load events: ${error.message}`,
    }
  }

  return {
    events: (data || []).map((row) => ({
      id: row.id as string,
      workspaceId: row.workspace_id as string,
      tenureId: (row.tenure_id as string | null) ?? null,
      departmentId: (row.department_id as string | null) ?? null,
      departmentName: row.department_id
        ? departments.find((d) => d.id === row.department_id)?.name || "All Teams"
        : "All Teams",
      title: row.title as string,
      description: (row.description as string) || "",
      venue: (row.venue as string) || "TBA",
      startTime: row.start_time as string,
      endTime: (row.end_time as string | null) ?? null,
      status: (row.status as EventStatus) || "upcoming",
      createdAt: formatDateShort(row.created_at as string),
    })),
    live: true,
    warning: null,
  }
}

export async function createWorkspaceEvent(
  input: {
    workspaceId: string
    tenureId: string | null
    departmentId: string | null
    departmentName: string
    title: string
    description: string
    venue: string
    startTime: string
    createdByMemberId: string | null
  },
  isLive: boolean
): Promise<{ event: EventRecord | null; error: string | null }> {
  if (!isLive || !isValidUuid(input.workspaceId)) {
    return { event: null, error: "Workspace is not connected to Supabase." }
  }

  const { data, error } = await supabase
    .from("events")
    .insert([
      {
        workspace_id: input.workspaceId,
        tenure_id:
          input.tenureId && isValidUuid(input.tenureId) ? input.tenureId : null,
        department_id:
          input.departmentId && isValidUuid(input.departmentId)
            ? input.departmentId
            : null,
        title: input.title.trim(),
        description: input.description.trim() || null,
        venue: input.venue.trim() || "TBA",
        start_time: input.startTime,
        status: "upcoming",
        created_by:
          input.createdByMemberId && isValidUuid(input.createdByMemberId)
            ? input.createdByMemberId
            : null,
      },
    ])
    .select(
      "id, workspace_id, tenure_id, department_id, title, description, venue, start_time, end_time, status, created_at"
    )
    .single()

  if (error || !data) {
    return { event: null, error: error?.message || "Failed to create event." }
  }

  return {
    event: {
      id: data.id as string,
      workspaceId: data.workspace_id as string,
      tenureId: (data.tenure_id as string | null) ?? null,
      departmentId: (data.department_id as string | null) ?? null,
      departmentName: input.departmentName || "All Teams",
      title: data.title as string,
      description: (data.description as string) || "",
      venue: (data.venue as string) || "TBA",
      startTime: data.start_time as string,
      endTime: (data.end_time as string | null) ?? null,
      status: (data.status as EventStatus) || "upcoming",
      createdAt: formatDateShort(data.created_at as string),
    },
    error: null,
  }
}

export async function updateWorkspaceEventStatus(
  eventId: string,
  status: EventStatus,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(eventId)) {
    return { error: "Workspace is not connected to Supabase." }
  }
  const { error } = await supabase
    .from("events")
    .update({ status })
    .eq("id", eventId)
  return { error: error?.message ?? null }
}

export async function deleteWorkspaceEvent(
  eventId: string,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(eventId)) {
    return { error: "Workspace is not connected to Supabase." }
  }
  const { error } = await supabase.from("events").delete().eq("id", eventId)
  return { error: error?.message ?? null }
}

export async function fetchEventAttendance(
  eventId: string,
  isLive: boolean
): Promise<{ records: AttendanceRecord[]; error: string | null }> {
  if (!isLive || !isValidUuid(eventId)) {
    return { records: [], error: null }
  }

  const { data, error } = await supabase
    .from("event_attendance")
    .select("id, event_id, member_id, status, marked_at")
    .eq("event_id", eventId)

  if (error) {
    return {
      records: [],
      error: isMissingTableOrPolicyError(error)
        ? "Attendance table is not created yet. Run supabase/schema.sql."
        : error.message,
    }
  }

  return {
    records: (data || []).map((row) => ({
      id: row.id as string,
      eventId: row.event_id as string,
      memberId: row.member_id as string,
      status: (row.status as AttendanceStatus) || "present",
      markedAt: row.marked_at as string,
    })),
    error: null,
  }
}

export async function upsertEventAttendance(
  input: {
    eventId: string
    memberId: string
    status: AttendanceStatus
    markedByMemberId: string | null
  },
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(input.eventId) || !isValidUuid(input.memberId)) {
    return { error: "Workspace is not connected to Supabase." }
  }

  const { error } = await supabase.from("event_attendance").upsert(
    [
      {
        event_id: input.eventId,
        member_id: input.memberId,
        status: input.status,
        marked_by:
          input.markedByMemberId && isValidUuid(input.markedByMemberId)
            ? input.markedByMemberId
            : null,
        marked_at: new Date().toISOString(),
      },
    ],
    { onConflict: "event_id,member_id" }
  )

  return { error: error?.message ?? null }
}

// ==============================================================================
// CERTISWIFT SUPABASE STORAGE UPLOAD HELPER
// Attempts to upload PDF blob to public `certificates` bucket; returns null if
// bucket is not configured so exports still succeed cleanly.
// ==============================================================================

export async function uploadCertificatePdfToStorage(
  workspaceId: string,
  code: string,
  pdfBlob: Blob
): Promise<string | null> {
  try {
    if (!isValidUuid(workspaceId)) return null
    const path = `${workspaceId}/${code}.pdf`
    const { error } = await supabase.storage
      .from("certificates")
      .upload(path, pdfBlob, {
        contentType: "application/pdf",
        upsert: true,
      })

    if (error) return null

    const { data } = supabase.storage.from("certificates").getPublicUrl(path)
    return data?.publicUrl ?? null
  } catch {
    return null
  }
}
