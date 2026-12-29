// ==============================================================================
// ELEV8ED WORKSPACE DATA ACCESS LAYER
// Reads/writes real Supabase tables when authenticated and schema exists,
// with graceful fallback to sample preview data so the app never breaks.
// ==============================================================================

import { supabase } from "./supabase"
import type {
  ApplicantStage,
  CertificateRecord,
  Department,
  RecruitmentApplicant,
  TaskPriority,
  TaskStatus,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceSessionContext,
  WorkspaceTask,
} from "./types"

// Exact 6 Figma department palettes (shared across dashboard & subpages)
export const DEPARTMENT_PALETTES = [
  { name: "Red", bg: "#201314", side: "#FF9592", heading: "#611623", text: "#FFD1D9" },
  { name: "Cyan", bg: "#101B20", side: "#4CCCE6", heading: "#004558", text: "#B6ECF7" },
  { name: "Jade", bg: "#121C18", side: "#1FD8A4", heading: "#114837", text: "#ADF0D4" },
  { name: "Plum", bg: "#201320", side: "#E796F3", heading: "#512454", text: "#F4D4F4" },
  { name: "Amber", bg: "#1D180F", side: "#FFCA16", heading: "#4D3000", text: "#FFE7B3" },
  { name: "Lime", bg: "#151A10", side: "#BDE56C", heading: "#334423", text: "#E3F7BA" },
]

export const DEFAULT_DEPARTMENTS: Department[] = [
  { id: "dept-creative", name: "Creative & Design" },
  { id: "dept-tech", name: "Technical & Web" },
  { id: "dept-pr", name: "PR & Sponsorships" },
  { id: "dept-logistics", name: "Logistics & Ops" },
  { id: "dept-finance", name: "Finance & Treasury" },
  { id: "dept-media", name: "Media & Research" },
]

export const DEFAULT_TASKS: WorkspaceTask[] = [
  {
    id: "t-1",
    department: "Logistics & Ops",
    title: "Finalize auditorium bookings & sound engineer for annual fest",
    status: "in_progress",
    priority: "urgent",
    assignee: "Arjun K.",
    dueDate: "Sep 24",
  },
  {
    id: "t-2",
    department: "PR & Sponsorships",
    title: "Review sponsorship deck & tier deliverables with Dean of Affairs",
    status: "review",
    priority: "urgent",
    assignee: "Priya M.",
    dueDate: "Sep 26",
  },
  {
    id: "t-3",
    department: "Technical & Web",
    title: "Deploy CertiSwift automated badge generator for workshop",
    status: "in_progress",
    priority: "medium",
    assignee: "Dev S.",
    dueDate: "Sep 28",
  },
  {
    id: "t-4",
    department: "Creative & Design",
    title: "Draft social media campaign teaser video & carousel graphics",
    status: "backlog",
    priority: "medium",
    assignee: "Sneha R.",
    dueDate: "Oct 02",
  },
  {
    id: "t-5",
    department: "Logistics & Ops",
    title: "Procure stage badges, wristbands, and registration scanner units",
    status: "backlog",
    priority: "low",
    assignee: "Rohan T.",
    dueDate: "Oct 05",
  },
  {
    id: "t-6",
    department: "Finance & Treasury",
    title: "Submit quarterly budget expense sheet & receipts to treasurer",
    status: "done",
    priority: "medium",
    assignee: "Ananya V.",
    dueDate: "Sep 18",
  },
]

export const DEFAULT_MEMBERS: WorkspaceMember[] = [
  {
    id: "m-1",
    fullName: "Nevedhya Nair",
    email: "president@organization.edu",
    role: "super_core",
    departmentName: "Leadership & Strategy",
    status: "active",
  },
  {
    id: "m-2",
    fullName: "Aditya Sharma",
    email: "tech.head@organization.edu",
    role: "department_head",
    departmentName: "Technical & Web",
    status: "active",
  },
  {
    id: "m-3",
    fullName: "Simran Kaur",
    email: "creative.head@organization.edu",
    role: "department_head",
    departmentName: "Creative & Design",
    status: "active",
  },
  {
    id: "m-4",
    fullName: "Kabir Mehta",
    email: "pr.head@organization.edu",
    role: "department_head",
    departmentName: "PR & Sponsorships",
    status: "active",
  },
  {
    id: "m-5",
    fullName: "Tanvi Joshi",
    email: "logistics.core@organization.edu",
    role: "member",
    departmentName: "Logistics & Ops",
    status: "active",
  },
]

export const DEFAULT_APPLICANTS: RecruitmentApplicant[] = [
  {
    id: "a-1",
    name: "Aarav Patel",
    email: "aarav.p@campus.edu",
    departmentApplied: "Technical & Web",
    stage: "interview",
    appliedDate: "Sep 19",
    portfolioUrl: "github.com/aaravp",
  },
  {
    id: "a-2",
    name: "Meera Rao",
    email: "meera.r@campus.edu",
    departmentApplied: "Creative & Design",
    stage: "applied",
    appliedDate: "Sep 18",
    portfolioUrl: "behance.net/meera",
  },
  {
    id: "a-3",
    name: "Dhruv Singhania",
    email: "dhruv.s@campus.edu",
    departmentApplied: "PR & Sponsorships",
    stage: "accepted",
    appliedDate: "Sep 16",
  },
]

export const DEFAULT_CERTIFICATES: CertificateRecord[] = [
  {
    id: "cert-1",
    title: "CertiSwift Workshop Completion Credential",
    issuer: "Technical & Web",
    recipientName: "Devendra Sharma",
    recipientEmail: "devendra@campus.edu",
    certificateCode: "E8-CERT-WS26-001",
    status: "active",
    issuedAt: "Sep 18, 2026",
  },
  {
    id: "cert-2",
    title: "Annual Hackathon Finalist Honor",
    issuer: "Executive Council",
    recipientName: "Aarav Patel",
    recipientEmail: "aarav.p@campus.edu",
    certificateCode: "E8-CERT-HK26-014",
    status: "active",
    issuedAt: "Aug 29, 2026",
  },
  {
    id: "cert-3",
    title: "Tenure Merit Certificate (2025-2026 Cycle)",
    issuer: "Executive Council",
    recipientName: "Simran Kaur",
    recipientEmail: "creative.head@organization.edu",
    certificateCode: "E8-CERT-TN26-004",
    status: "active",
    issuedAt: "May 12, 2026",
  },
]

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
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

function prettifySlug(slug: string): string {
  return slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export function generateCertificateCode(): string {
  const random = Math.random().toString(36).slice(2, 6).toUpperCase()
  const timePart = Date.now().toString(36).slice(-4).toUpperCase()
  return `E8-CERT-${timePart}-${random}`
}

export async function loadWorkspaceContext(
  slug: string | null
): Promise<WorkspaceSessionContext> {
  const currentYear = new Date().getFullYear()
  const fallbackTenure = `${currentYear}-${currentYear + 1}`

  const fallbackWorkspace = {
    id: "demo-workspace",
    name: slug ? prettifySlug(slug) : "ACM Student Chapter",
    slug: slug || "acm-student-chapter",
  }

  let currentUserId: string | null = null
  let currentUserEmail: string | null = null
  let currentUserName = "Preview Admin"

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
    // Continue in preview mode if auth check fails
  }

  if (!slug || !currentUserId) {
    return {
      workspace: fallbackWorkspace,
      departments: DEFAULT_DEPARTMENTS,
      activeTenureLabel: fallbackTenure,
      currentUserId,
      currentUserName,
      currentUserEmail,
      currentRole: "super_core",
      currentDepartmentId: null,
      currentDepartmentName: null,
      dataSource: "demo",
      tableWarning: null,
    }
  }

  try {
    const { data: wsData, error: wsError } = await supabase
      .from("workspaces")
      .select("id, name, slug, owner_id")
      .eq("slug", slug)
      .maybeSingle()

    if (wsError || !wsData) {
      return {
        workspace: fallbackWorkspace,
        departments: DEFAULT_DEPARTMENTS,
        activeTenureLabel: fallbackTenure,
        currentUserId,
        currentUserName,
        currentUserEmail,
        currentRole: "super_core",
        currentDepartmentId: null,
        currentDepartmentName: null,
        dataSource: "demo",
        tableWarning: wsError
          ? "Running in preview mode (workspace could not be loaded from Supabase)."
          : null,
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
        .select("year_label")
        .eq("workspace_id", wsData.id)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("members")
        .select("role, full_name, department_id")
        .eq("workspace_id", wsData.id)
        .eq("user_id", currentUserId)
        .eq("status", "active")
        .maybeSingle(),
    ])

    // Fallback query without department_id if older DB table doesn't have it yet
    let memberRole: WorkspaceRole =
      wsData.owner_id === currentUserId ? "super_core" : "member"
    let memberDeptId: string | null = null

    if (!memberRes.error && memberRes.data) {
      memberRole = (memberRes.data.role as WorkspaceRole) || memberRole
      memberDeptId = (memberRes.data.department_id as string | null) ?? null
      if (memberRes.data.full_name) {
        currentUserName = memberRes.data.full_name as string
      }
    } else if (memberRes.error?.message?.toLowerCase().includes("department_id")) {
      const legacyMember = await supabase
        .from("members")
        .select("role, full_name")
        .eq("workspace_id", wsData.id)
        .eq("user_id", currentUserId)
        .eq("status", "active")
        .maybeSingle()

      if (legacyMember.data) {
        memberRole = (legacyMember.data.role as WorkspaceRole) || memberRole
        if (legacyMember.data.full_name) {
          currentUserName = legacyMember.data.full_name as string
        }
      }
    }

    const departments: Department[] =
      deptsRes.data && deptsRes.data.length > 0
        ? deptsRes.data.map((d) => ({
            id: d.id as string,
            name: d.name as string,
            workspaceId: d.workspace_id as string,
          }))
        : DEFAULT_DEPARTMENTS

    const memberDeptName = memberDeptId
      ? departments.find((d) => d.id === memberDeptId)?.name ?? null
      : null

    return {
      workspace: {
        id: wsData.id as string,
        name: wsData.name as string,
        slug: wsData.slug as string,
        ownerId: wsData.owner_id as string | null,
      },
      departments,
      activeTenureLabel: (tenureRes.data?.year_label as string) || fallbackTenure,
      currentUserId,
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
      workspace: fallbackWorkspace,
      departments: DEFAULT_DEPARTMENTS,
      activeTenureLabel: fallbackTenure,
      currentUserId,
      currentUserName,
      currentUserEmail,
      currentRole: "super_core",
      currentDepartmentId: null,
      currentDepartmentName: null,
      dataSource: "demo",
      tableWarning: "Supabase unreachable — showing preview data.",
    }
  }
}

// ==============================================================================
// TASKS CRUD
// ==============================================================================

export async function fetchWorkspaceTasks(
  workspaceId: string,
  departments: Department[],
  isLive: boolean
): Promise<{ tasks: WorkspaceTask[]; live: boolean; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { tasks: DEFAULT_TASKS, live: false, warning: null }
  }

  const { data, error } = await supabase
    .from("tasks")
    .select(
      "id, workspace_id, department_id, department_name, title, description, status, priority, assignee_id, assignee_name, due_date, created_by, created_at"
    )
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })

  if (error) {
    if (isMissingTableError(error)) {
      return {
        tasks: DEFAULT_TASKS,
        live: false,
        warning:
          "Tasks table not found in Supabase yet. Run supabase/schema.sql in your SQL Editor to persist tasks.",
      }
    }
    return {
      tasks: DEFAULT_TASKS,
      live: false,
      warning: `Could not load tasks: ${error.message}`,
    }
  }

  const mapped: WorkspaceTask[] = (data || []).map((row) => {
    const deptName =
      (row.department_name as string) ||
      departments.find((d) => d.id === row.department_id)?.name ||
      "General"
    return {
      id: row.id as string,
      workspaceId: row.workspace_id as string,
      departmentId: (row.department_id as string | null) ?? null,
      department: deptName,
      title: row.title as string,
      description: (row.description as string | undefined) ?? undefined,
      status: row.status as TaskStatus,
      priority: row.priority as TaskPriority,
      assigneeId: (row.assignee_id as string | null) ?? null,
      assignee: (row.assignee_name as string) || "Core Team",
      dueDate: (row.due_date as string) || "Soon",
      createdBy: (row.created_by as string | null) ?? null,
      createdAt: row.created_at as string,
    }
  })

  return { tasks: mapped, live: true, warning: null }
}

export async function createWorkspaceTask(
  input: {
    workspaceId: string
    departmentId: string | null
    department: string
    title: string
    priority: TaskPriority
    assignee: string
    dueDate: string
    createdBy: string | null
  },
  isLive: boolean
): Promise<{ task: WorkspaceTask | null; error: string | null }> {
  if (!isLive || !isValidUuid(input.workspaceId)) {
    return {
      task: {
        id: `t-${Date.now()}`,
        departmentId: input.departmentId,
        department: input.department,
        title: input.title,
        status: "backlog",
        priority: input.priority,
        assignee: input.assignee || "Core Team",
        dueDate: input.dueDate || "Soon",
        createdBy: input.createdBy,
      },
      error: null,
    }
  }

  const { data, error } = await supabase
    .from("tasks")
    .insert([
      {
        workspace_id: input.workspaceId,
        department_id: input.departmentId && isValidUuid(input.departmentId) ? input.departmentId : null,
        department_name: input.department,
        title: input.title,
        status: "backlog",
        priority: input.priority,
        assignee_name: input.assignee || "Core Team",
        due_date: input.dueDate || "Soon",
        created_by: input.createdBy,
      },
    ])
    .select(
      "id, workspace_id, department_id, department_name, title, status, priority, assignee_id, assignee_name, due_date, created_by, created_at"
    )
    .single()

  if (error || !data) {
    return { task: null, error: error?.message || "Failed to save task." }
  }

  return {
    task: {
      id: data.id as string,
      workspaceId: data.workspace_id as string,
      departmentId: (data.department_id as string | null) ?? null,
      department: (data.department_name as string) || input.department,
      title: data.title as string,
      status: data.status as TaskStatus,
      priority: data.priority as TaskPriority,
      assigneeId: (data.assignee_id as string | null) ?? null,
      assignee: (data.assignee_name as string) || "Core Team",
      dueDate: (data.due_date as string) || "Soon",
      createdBy: (data.created_by as string | null) ?? null,
      createdAt: data.created_at as string,
    },
    error: null,
  }
}

export async function updateWorkspaceTaskStatus(
  taskId: string,
  status: TaskStatus,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(taskId)) {
    return { error: null }
  }

  const { error } = await supabase
    .from("tasks")
    .update({ status })
    .eq("id", taskId)

  return { error: error?.message ?? null }
}

export async function deleteWorkspaceTask(
  taskId: string,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(taskId)) {
    return { error: null }
  }

  const { error } = await supabase.from("tasks").delete().eq("id", taskId)
  return { error: error?.message ?? null }
}

// ==============================================================================
// MEMBERS & RECRUITMENT CRUD
// ==============================================================================

export async function fetchWorkspaceMembers(
  workspaceId: string,
  departments: Department[],
  isLive: boolean
): Promise<{ members: WorkspaceMember[]; live: boolean; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { members: DEFAULT_MEMBERS, live: false, warning: null }
  }

  const { data, error } = await supabase
    .from("members")
    .select("id, user_id, workspace_id, department_id, full_name, email, role, status, created_at")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true })

  // Graceful fallback for existing friend's members table without email/department_id
  if (
    error &&
    (error.message?.toLowerCase().includes("email") ||
      error.message?.toLowerCase().includes("department_id"))
  ) {
    const legacy = await supabase
      .from("members")
      .select("id, user_id, workspace_id, full_name, role, status")
      .eq("workspace_id", workspaceId)

    if (legacy.error) {
      return {
        members: DEFAULT_MEMBERS,
        live: false,
        warning: `Could not load members: ${legacy.error.message}`,
      }
    }

    return {
      members: (legacy.data || []).map((m) => ({
        id: m.id as string,
        userId: (m.user_id as string | null) ?? null,
        workspaceId: m.workspace_id as string,
        fullName: (m.full_name as string) || "Member",
        email: "—",
        departmentName: "Core Team",
        role: (m.role as WorkspaceRole) || "member",
        status: (m.status as "active" | "invited" | "inactive") || "active",
      })),
      live: true,
      warning:
        "Run supabase/schema.sql to add department_id & email columns to members for full department scoping.",
    }
  }

  if (error) {
    return {
      members: DEFAULT_MEMBERS,
      live: false,
      warning: `Could not load members: ${error.message}`,
    }
  }

  return {
    members: (data || []).map((m) => ({
      id: m.id as string,
      userId: (m.user_id as string | null) ?? null,
      workspaceId: m.workspace_id as string,
      departmentId: (m.department_id as string | null) ?? null,
      departmentName:
        departments.find((d) => d.id === m.department_id)?.name || "General",
      fullName: (m.full_name as string) || "Member",
      email: (m.email as string) || "—",
      role: (m.role as WorkspaceRole) || "member",
      status: (m.status as "active" | "invited" | "inactive") || "active",
      createdAt: m.created_at as string,
    })),
    live: true,
    warning: null,
  }
}

export async function inviteWorkspaceMember(
  input: {
    workspaceId: string
    email: string
    fullName: string
    departmentId: string | null
    departmentName: string
    role: WorkspaceRole
  },
  isLive: boolean
): Promise<{ member: WorkspaceMember | null; error: string | null }> {
  if (!isLive || !isValidUuid(input.workspaceId)) {
    return {
      member: {
        id: `m-${Date.now()}`,
        fullName: input.fullName,
        email: input.email,
        departmentId: input.departmentId,
        departmentName: input.departmentName,
        role: input.role,
        status: "invited",
      },
      error: null,
    }
  }

  const payload = {
    workspace_id: input.workspaceId,
    full_name: input.fullName,
    email: input.email,
    department_id: input.departmentId && isValidUuid(input.departmentId) ? input.departmentId : null,
    role: input.role,
    status: "invited",
  }

  const { data, error } = await supabase
    .from("members")
    .insert([payload])
    .select("id, full_name, email, department_id, role, status")
    .single()

  if (error || !data) {
    return { member: null, error: error?.message || "Failed to add member." }
  }

  return {
    member: {
      id: data.id as string,
      fullName: data.full_name as string,
      email: (data.email as string) || input.email,
      departmentId: (data.department_id as string | null) ?? null,
      departmentName: input.departmentName,
      role: data.role as WorkspaceRole,
      status: data.status as "active" | "invited" | "inactive",
    },
    error: null,
  }
}

export async function updateWorkspaceMemberRole(
  memberId: string,
  role: WorkspaceRole,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(memberId)) {
    return { error: null }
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
    return { error: null }
  }
  const { error } = await supabase.from("members").delete().eq("id", memberId)
  return { error: error?.message ?? null }
}

export async function fetchWorkspaceApplicants(
  workspaceId: string,
  departments: Department[],
  isLive: boolean
): Promise<{ applicants: RecruitmentApplicant[]; live: boolean; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { applicants: DEFAULT_APPLICANTS, live: false, warning: null }
  }

  const { data, error } = await supabase
    .from("recruitment_applicants")
    .select(
      "id, workspace_id, department_id, department_name, full_name, email, portfolio_url, stage, notes, applied_at"
    )
    .eq("workspace_id", workspaceId)
    .order("applied_at", { ascending: false })

  if (error) {
    if (isMissingTableError(error)) {
      return {
        applicants: DEFAULT_APPLICANTS,
        live: false,
        warning:
          "Recruitment table not found in Supabase yet. Run supabase/schema.sql to persist applicants.",
      }
    }
    return {
      applicants: DEFAULT_APPLICANTS,
      live: false,
      warning: `Could not load applicants: ${error.message}`,
    }
  }

  return {
    applicants: (data || []).map((row) => ({
      id: row.id as string,
      workspaceId: row.workspace_id as string,
      departmentId: (row.department_id as string | null) ?? null,
      departmentApplied:
        (row.department_name as string) ||
        departments.find((d) => d.id === row.department_id)?.name ||
        "General",
      name: row.full_name as string,
      email: row.email as string,
      portfolioUrl: (row.portfolio_url as string | undefined) ?? undefined,
      stage: row.stage as ApplicantStage,
      notes: (row.notes as string | undefined) ?? undefined,
      appliedDate: formatMonthDay(row.applied_at as string),
    })),
    live: true,
    warning: null,
  }
}

export async function createWorkspaceApplicant(
  input: {
    workspaceId: string
    departmentId: string | null
    departmentApplied: string
    name: string
    email: string
    portfolioUrl?: string
  },
  isLive: boolean
): Promise<{ applicant: RecruitmentApplicant | null; error: string | null }> {
  if (!isLive || !isValidUuid(input.workspaceId)) {
    return {
      applicant: {
        id: `a-${Date.now()}`,
        departmentId: input.departmentId,
        departmentApplied: input.departmentApplied,
        name: input.name,
        email: input.email,
        portfolioUrl: input.portfolioUrl,
        stage: "applied",
        appliedDate: formatMonthDay(new Date().toISOString()),
      },
      error: null,
    }
  }

  const { data, error } = await supabase
    .from("recruitment_applicants")
    .insert([
      {
        workspace_id: input.workspaceId,
        department_id: input.departmentId && isValidUuid(input.departmentId) ? input.departmentId : null,
        department_name: input.departmentApplied,
        full_name: input.name,
        email: input.email,
        portfolio_url: input.portfolioUrl || null,
        stage: "applied",
      },
    ])
    .select(
      "id, workspace_id, department_id, department_name, full_name, email, portfolio_url, stage, applied_at"
    )
    .single()

  if (error || !data) {
    return { applicant: null, error: error?.message || "Failed to add applicant." }
  }

  return {
    applicant: {
      id: data.id as string,
      workspaceId: data.workspace_id as string,
      departmentId: (data.department_id as string | null) ?? null,
      departmentApplied: (data.department_name as string) || input.departmentApplied,
      name: data.full_name as string,
      email: data.email as string,
      portfolioUrl: (data.portfolio_url as string | undefined) ?? undefined,
      stage: data.stage as ApplicantStage,
      appliedDate: formatMonthDay(data.applied_at as string),
    },
    error: null,
  }
}

export async function updateWorkspaceApplicantStage(
  applicantId: string,
  stage: ApplicantStage,
  isLive: boolean
): Promise<{ error: string | null }> {
  if (!isLive || !isValidUuid(applicantId)) {
    return { error: null }
  }

  const { error } = await supabase
    .from("recruitment_applicants")
    .update({ stage })
    .eq("id", applicantId)

  return { error: error?.message ?? null }
}

// ==============================================================================
// CERTIFICATES CRUD (CertiSwift Vault)
// ==============================================================================

export async function fetchWorkspaceCertificates(
  workspaceId: string,
  isLive: boolean
): Promise<{ certificates: CertificateRecord[]; live: boolean; warning: string | null }> {
  if (!isLive || !isValidUuid(workspaceId)) {
    return { certificates: DEFAULT_CERTIFICATES, live: false, warning: null }
  }

  const { data, error } = await supabase
    .from("certificates")
    .select(
      "id, workspace_id, title, issuer, recipient_name, recipient_email, certificate_code, status, issued_at"
    )
    .eq("workspace_id", workspaceId)
    .order("issued_at", { ascending: false })

  if (error) {
    if (isMissingTableError(error)) {
      return {
        certificates: DEFAULT_CERTIFICATES,
        live: false,
        warning:
          "Certificates table not found in Supabase yet. Run supabase/schema.sql to persist credentials.",
      }
    }
    return {
      certificates: DEFAULT_CERTIFICATES,
      live: false,
      warning: `Could not load certificates: ${error.message}`,
    }
  }

  return {
    certificates: (data || []).map((row) => ({
      id: row.id as string,
      workspaceId: row.workspace_id as string,
      title: row.title as string,
      issuer: row.issuer as string,
      recipientName: row.recipient_name as string,
      recipientEmail: (row.recipient_email as string | undefined) ?? undefined,
      certificateCode: row.certificate_code as string,
      status: (row.status as "active" | "revoked") || "active",
      issuedAt: formatDateShort(row.issued_at as string),
    })),
    live: true,
    warning: null,
  }
}

export async function issueWorkspaceCertificate(
  input: {
    workspaceId: string
    title: string
    issuer: string
    recipientName: string
    recipientEmail?: string
    issuedBy: string | null
  },
  isLive: boolean
): Promise<{ certificate: CertificateRecord | null; error: string | null }> {
  const code = generateCertificateCode()

  if (!isLive || !isValidUuid(input.workspaceId)) {
    return {
      certificate: {
        id: `cert-${Date.now()}`,
        title: input.title,
        issuer: input.issuer,
        recipientName: input.recipientName,
        recipientEmail: input.recipientEmail,
        certificateCode: code,
        status: "active",
        issuedAt: formatDateShort(new Date().toISOString()),
      },
      error: null,
    }
  }

  const { data, error } = await supabase
    .from("certificates")
    .insert([
      {
        workspace_id: input.workspaceId,
        title: input.title,
        issuer: input.issuer,
        recipient_name: input.recipientName,
        recipient_email: input.recipientEmail || null,
        certificate_code: code,
        status: "active",
        issued_by: input.issuedBy,
      },
    ])
    .select(
      "id, workspace_id, title, issuer, recipient_name, recipient_email, certificate_code, status, issued_at"
    )
    .single()

  if (error || !data) {
    return { certificate: null, error: error?.message || "Failed to issue certificate." }
  }

  return {
    certificate: {
      id: data.id as string,
      workspaceId: data.workspace_id as string,
      title: data.title as string,
      issuer: data.issuer as string,
      recipientName: data.recipient_name as string,
      recipientEmail: (data.recipient_email as string | undefined) ?? undefined,
      certificateCode: data.certificate_code as string,
      status: (data.status as "active" | "revoked") || "active",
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
    return { error: null }
  }
  const { error } = await supabase.from("certificates").delete().eq("id", certId)
  return { error: error?.message ?? null }
}
