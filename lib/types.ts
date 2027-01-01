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

export type FinanceDealStatus = "prospect" | "negotiating" | "confirmed" | "received"
export type EventStatus = "upcoming" | "ongoing" | "completed" | "cancelled"
export type AttendanceStatus = "present" | "absent" | "excused"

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

export interface CandidateReviewRecord {
  id: string
  candidateId: string
  reviewerId: string | null
  reviewerName: string
  scoreTechnical: number
  scoreCommunication: number
  scoreCultural: number
  comments: string
  createdAt: string
}

export interface WorkspaceInvitationRecord {
  id: string
  workspaceId: string
  departmentId?: string | null
  departmentName: string
  email: string
  role: WorkspaceRole
  token: string
  expiresAt: string
  acceptedAt?: string | null
  createdAt: string
}

export interface FinanceRecord {
  id: string
  workspaceId: string
  tenureId?: string | null
  companyName: string
  amountSecured: number
  dealStatus: FinanceDealStatus
  contactPerson: string
  contactEmail: string
  deliverablesPromised: string
  notes: string
  createdAt: string
}

export interface EventRecord {
  id: string
  workspaceId: string
  tenureId?: string | null
  departmentId?: string | null
  departmentName: string
  title: string
  description: string
  venue: string
  startTime: string
  endTime?: string | null
  status: EventStatus
  createdAt: string
}

export interface AttendanceRecord {
  id: string
  eventId: string
  memberId: string
  status: AttendanceStatus
  markedAt: string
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
