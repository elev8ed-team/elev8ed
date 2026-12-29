// ==============================================================================
// ELEV8ED ROLE-BASED ACCESS CONTROL (RBAC) ENGINE
// Hierarchy: super_core > department_head > member
// Mirrored in supabase/schema.sql Row Level Security (RLS) policies
// ==============================================================================

import { WorkspaceRole } from "./types"

export type AppPermission =
  | "workspace:manage"
  | "department:manage"
  | "member:invite"
  | "member:change_role"
  | "member:remove"
  | "task:create"
  | "task:manage_all"
  | "task:manage_department"
  | "applicant:manage_all"
  | "applicant:manage_department"
  | "certificate:issue"
  | "certificate:delete"

const ROLE_PERMISSIONS: Record<WorkspaceRole, AppPermission[]> = {
  super_core: [
    "workspace:manage",
    "department:manage",
    "member:invite",
    "member:change_role",
    "member:remove",
    "task:create",
    "task:manage_all",
    "task:manage_department",
    "applicant:manage_all",
    "applicant:manage_department",
    "certificate:issue",
    "certificate:delete",
  ],
  department_head: [
    "member:invite",
    "task:create",
    "task:manage_department",
    "applicant:manage_department",
  ],
  member: ["task:create"],
}

export function hasPermission(
  role: WorkspaceRole | undefined | null,
  permission: AppPermission
): boolean {
  if (!role) return false
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false
}

export function canManageTask(
  role: WorkspaceRole,
  opts: {
    userId: string | null
    userDeptId: string | null
    userDeptName: string | null
    taskDeptId?: string | null
    taskDeptName?: string
    taskAssigneeId?: string | null
    taskCreatedBy?: string | null
  }
): boolean {
  if (role === "super_core") return true

  if (role === "department_head") {
    if (opts.userDeptId && opts.taskDeptId) {
      return opts.userDeptId === opts.taskDeptId
    }
    if (opts.userDeptName && opts.taskDeptName) {
      return opts.userDeptName.toLowerCase() === opts.taskDeptName.toLowerCase()
    }
    // If no department is bound yet in demo mode, allow department head actions
    return !opts.userDeptId
  }

  // Regular member can update tasks assigned to or created by them
  if (opts.userId) {
    return opts.taskAssigneeId === opts.userId || opts.taskCreatedBy === opts.userId
  }
  return false
}

export function canDeleteTask(
  role: WorkspaceRole,
  opts: {
    userDeptId: string | null
    userDeptName: string | null
    taskDeptId?: string | null
    taskDeptName?: string
  }
): boolean {
  if (role === "super_core") return true
  if (role === "department_head") {
    if (opts.userDeptId && opts.taskDeptId) {
      return opts.userDeptId === opts.taskDeptId
    }
    if (opts.userDeptName && opts.taskDeptName) {
      return opts.userDeptName.toLowerCase() === opts.taskDeptName.toLowerCase()
    }
    return !opts.userDeptId
  }
  return false
}

export function canManageApplicant(
  role: WorkspaceRole,
  opts: {
    userDeptId: string | null
    userDeptName: string | null
    applicantDeptId?: string | null
    applicantDeptName?: string
  }
): boolean {
  if (role === "super_core") return true
  if (role === "department_head") {
    if (opts.userDeptId && opts.applicantDeptId) {
      return opts.userDeptId === opts.applicantDeptId
    }
    if (opts.userDeptName && opts.applicantDeptName) {
      return (
        opts.userDeptName.toLowerCase() === opts.applicantDeptName.toLowerCase()
      )
    }
    return !opts.userDeptId
  }
  return false
}

export function getRoleLabel(role: WorkspaceRole): string {
  switch (role) {
    case "super_core":
      return "Super Core"
    case "department_head":
      return "Dept Head"
    case "member":
      return "Member"
  }
}

export function getRoleDescription(role: WorkspaceRole): string {
  switch (role) {
    case "super_core":
      return "Full committee control across departments, roles, tasks, and certificates."
    case "department_head":
      return "Manages tasks, invites members, and screens applicants inside their department."
    case "member":
      return "Creates tasks, updates their own assigned work, and views workspace resources."
  }
}

/**
 * Monochrome zinc badge styles aligned with the Figma dashboard UI.
 */
export function getRoleBadgeClass(role: WorkspaceRole): string {
  switch (role) {
    case "super_core":
      return "bg-white text-zinc-950 border border-white"
    case "department_head":
      return "bg-zinc-800 text-zinc-100 border border-zinc-600"
    case "member":
      return "bg-zinc-900 text-zinc-400 border border-zinc-800"
  }
}
