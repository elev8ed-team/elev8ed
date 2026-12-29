// ==============================================================================
// ELEV8ED DOMAIN & DATA TYPES
// Aligned with active workspace model: workspaces -> tenures -> departments -> members
// ==============================================================================

export type WorkspaceRole = "super_core" | "department_head" | "member"

export type MemberStatus = "active" | "invited" | "inactive"
export type TaskStatus = "backlog" | "in_progress" | "review" | "done"
export type TaskPriority = "urgent" | "medium" | "low"
export type ApplicantStage = "applied" | "interview" | "accepted" | "rejected"
export type CertificateStatus = "active" | "revoked"

export interface Workspace {
  id: string
  name: string
  slug: string
  ownerId?: string | null
  createdAt?: string
}

export interface Tenure {
  id: string
  workspaceId: string
  yearLabel: string
  isActive: boolean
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
  email: string
  role: WorkspaceRole
  status: MemberStatus
  createdAt?: string
}

export interface WorkspaceTask {
  id: string
  workspaceId?: string
  departmentId?: string | null
  department: string
  title: string
  description?: string
  status: TaskStatus
  priority: TaskPriority
  assigneeId?: string | null
  assignee: string
  dueDate?: string
  createdBy?: string | null
  createdAt?: string
}

export interface RecruitmentApplicant {
  id: string
  workspaceId?: string
  departmentId?: string | null
  departmentApplied: string
  name: string
  email: string
  portfolioUrl?: string
  stage: ApplicantStage
  notes?: string
  appliedDate: string
}

export interface CertificateRecord {
  id: string
  workspaceId?: string
  title: string
  issuer: string
  recipientName: string
  recipientEmail?: string
  certificateCode: string
  status: CertificateStatus
  issuedAt: string
}

export interface WorkspaceSessionContext {
  workspace: Workspace
  departments: Department[]
  activeTenureLabel: string
  currentUserId: string | null
  currentUserName: string
  currentUserEmail: string | null
  currentRole: WorkspaceRole
  currentDepartmentId: string | null
  currentDepartmentName: string | null
  dataSource: "supabase" | "demo"
  tableWarning: string | null
}
