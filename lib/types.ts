// ==============================================================================
// ELEV8ED DOMAIN & DATA TYPES
// Aligned 1:1 with database_schema.txt (Supabase / PostgreSQL enums & tables)
// ==============================================================================

export type WorkspaceRole =
  | "super_core"
  | "department_head"
  | "subhead"
  | "executive"

export type MemberStatus = "invited" | "active" | "left"
export type TaskStatus = "todo" | "in_progress" | "done"
export type TaskPriority = "low" | "medium" | "high" | "urgent"
export type CandidateStage =
  | "applied"
  | "written_round"
  | "interview_scheduled"
  | "evaluation"
  | "selected"
  | "rejected"

export interface Workspace {
  id: string
  name: string
  slug: string
  ownerId?: string | null
  createdAt?: string
}

export interface Department {
  id: string
  workspaceId?: string
  name: string
}

export interface WorkspaceMember {
  id: string
  userId?: string | null
  workspaceId?: string
  tenureId?: string | null
  departmentId?: string | null
  departmentName: string
  fullName: string
  role: WorkspaceRole
  status: MemberStatus
  joinedAt?: string
}

export interface WorkspaceTask {
  id: string
  workspaceId?: string
  tenureId?: string | null
  departmentId?: string | null
  department: string
  title: string
  description?: string
  status: TaskStatus
  priority: TaskPriority
  assignedTo?: string | null
  createdBy?: string | null
  deadline?: string | null
  createdAt?: string
}

export interface CandidateRecord {
  id: string
  workspaceId?: string
  tenureId?: string | null
  preferredDeptId?: string | null
  departmentName: string
  fullName: string
  email: string
  phone?: string
  resumeUrl?: string
  stage: CandidateStage
  createdAt?: string
  appliedDate: string
}

export interface CertificateRecord {
  id: string
  workspaceId?: string
  templateId?: string | null
  recipientName: string
  recipientEmail: string
  eventTitle: string
  verificationHash: string
  pdfStorageUrl: string
  issuedAt: string
}

export interface WorkspaceSessionContext {
  workspace: Workspace
  departments: Department[]
  activeTenureId: string | null
  activeTenureLabel: string
  currentUserId: string | null
  currentMemberId: string | null
  currentUserName: string
  currentUserEmail: string | null
  currentRole: WorkspaceRole
  currentDepartmentId: string | null
  currentDepartmentName: string | null
  dataSource: "supabase" | "unavailable"
  tableWarning: string | null
}
