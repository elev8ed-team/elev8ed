// ==============================================================================
// ELEV8ED WORKSPACE DATA ACCESS LAYER
// Strictly aligned with database_schema.txt (Supabase / PostgreSQL)
// ==============================================================================

import { supabase } from "./supabase"
import type {
  CandidateRecord,
  CandidateStage,
  CertificateRecord,
  Department,
  MemberStatus,
  TaskPriority,
  TaskStatus,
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
