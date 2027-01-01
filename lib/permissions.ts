// ==============================================================================
// ELEV8ED ROLE-BASED ACCESS CONTROL (RBAC) ENGINE
// Matches database_schema.txt user_role enum:
// super_core > department_head > subhead > executive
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
  | "candidate:manage_all"
  | "candidate:manage_department"
  | "candidate:review"
  | "certificate:issue"
  | "certificate:delete"
  | "finance:view"
  | "finance:manage"
  | "event:create"
  | "event:manage"
  | "attendance:manage"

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
    "candidate:manage_all",
    "candidate:manage_department",
    "candidate:review",
    "certificate:issue",
    "certificate:delete",
    "finance:view",
    "finance:manage",
    "event:create",
    "event:manage",
    "attendance:manage",
  ],
  department_head: [
    "member:invite",
    "task:create",
    "task:manage_department",
    "candidate:manage_department",
    "candidate:review",
    "finance:view",
    "event:create",
    "event:manage",
    "attendance:manage",
  ],
  subhead: [
    "task:create",
    "task:manage_department",
    "candidate:manage_department",
    "candidate:review",
    "event:create",
    "attendance:manage",
  ],
  executive: ["task:create"],
}

export function hasPermission(
  role: WorkspaceRole | undefined | null,
  permission: AppPermission
): boolean {
  if (!role) return false
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false
}

export function canManageCandidate(
  role: WorkspaceRole,
  opts: {
    userDeptId: string | null
    userDeptName: string | null
    candidateDeptId?: string | null
    candidateDeptName?: string
  }
): boolean {
  if (role === "super_core") return true
  if (role === "department_head" || role === "subhead") {
    if (opts.userDeptId && opts.candidateDeptId) {
      return opts.userDeptId === opts.candidateDeptId
    }
    if (opts.userDeptName && opts.candidateDeptName) {
      return (
        opts.userDeptName.toLowerCase() === opts.candidateDeptName.toLowerCase()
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
    case "subhead":
      return "Subhead"
    case "executive":
      return "Executive"
  }
}

export function getRoleDescription(role: WorkspaceRole): string {
  switch (role) {
    case "super_core":
      return "Full committee control across departments, roles, tasks, recruitment, finances, events, and certificates."
    case "department_head":
      return "Manages tasks, invites executives, reviews candidates, runs department events/attendance, and views finances."
    case "subhead":
      return "Coordinates department tasks, reviews candidates, creates events, and records attendance."
    case "executive":
      return "Creates tasks, updates assigned work, and views workspace resources."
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
    case "subhead":
      return "bg-zinc-900 text-zinc-200 border border-zinc-700"
    case "executive":
      return "bg-zinc-900 text-zinc-400 border border-zinc-800"
  }
}
