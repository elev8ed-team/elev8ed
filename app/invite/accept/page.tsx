"use client"

import React, { useEffect, useState, Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { supabase } from "../../../lib/supabase"
import { getRoleBadgeClass, getRoleLabel } from "../../../lib/permissions"
import type { WorkspaceRole } from "../../../lib/types"

interface InvitePreview {
  invitation_id: string
  workspace_id: string
  workspace_name: string
  workspace_slug: string
  department_id: string | null
  department_name: string | null
  email: string
  role: WorkspaceRole
  expires_at: string
  accepted_at: string | null
}

function AcceptInviteContent() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token")

  const [invite, setInvite] = useState<InvitePreview | null>(null)
  const [userName, setUserName] = useState("")
  const [loading, setLoading] = useState(true)
  const [accepting, setAccepting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError(null)

      if (!token) {
        setError("Missing invitation token.")
        setLoading(false)
        return
      }

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user && active) {
        setUserName(
          (user.user_metadata?.full_name as string | undefined) ||
            (user.user_metadata?.name as string | undefined) ||
            user.email?.split("@")[0] ||
            ""
        )
      }

      const { data, error: rpcError } = await supabase.rpc(
        "preview_workspace_invitation",
        { invite_token: token }
      )

      if (!active) return

      if (rpcError) {
        setError(
          `Could not verify invitation: ${rpcError.message}. Make sure supabase/schema.sql has been executed in Supabase SQL Editor.`
        )
        setLoading(false)
        return
      }

      const row = Array.isArray(data) ? (data[0] as InvitePreview | undefined) : (data as InvitePreview | null)
      if (!row) {
        setError("Invitation not found or invalid link.")
        setLoading(false)
        return
      }

      setInvite(row)
      setLoading(false)
    }
    load()
    return () => {
      active = false
    }
  }, [token])

  const handleAccept = async () => {
    if (!token || !invite) return
    setAccepting(true)
    setError(null)

    const { data, error: rpcError } = await supabase.rpc(
      "accept_workspace_invitation",
      {
        invite_token: token,
        member_full_name: userName.trim(),
      }
    )

    if (rpcError) {
      setError(rpcError.message)
      setAccepting(false)
      return
    }

    const row = Array.isArray(data) ? data[0] : data
    const slug = (row?.workspace_slug as string | undefined) || invite.workspace_slug
    setSuccess(`Joined ${invite.workspace_name}! Redirecting to dashboard...`)
    setTimeout(() => {
      window.location.href = `/dashboard?ws=${encodeURIComponent(slug)}`
    }, 800)
  }

  const isExpired = invite ? new Date(invite.expires_at) < new Date() : false
  const isAccepted = Boolean(invite?.accepted_at)

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 space-y-6 shadow-2xl">
        <div className="space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded">
            Workspace Invitation
          </span>
          <h1 className="text-2xl font-black tracking-tight text-white pt-2">
            {loading ? "Checking invite..." : invite?.workspace_name || "Invalid Invite"}
          </h1>
        </div>

        {error && (
          <div className="rounded-xl border border-red-900/50 bg-red-950/30 p-3 text-xs font-mono text-red-400">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/30 p-3 text-xs font-mono text-emerald-300">
            {success}
          </div>
        )}

        {!loading && invite && (
          <div className="space-y-4">
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-mono">Invited Email</span>
                <span className="text-zinc-200 font-mono">{invite.email}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-mono">Role</span>
                <span
                  className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded ${getRoleBadgeClass(
                    invite.role
                  )}`}
                >
                  {getRoleLabel(invite.role)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 font-mono">Department</span>
                <span className="text-zinc-200">
                  {invite.department_name || "Super Core"}
                </span>
              </div>
            </div>

            {isAccepted ? (
              <div className="space-y-3">
                <p className="text-xs font-mono text-zinc-400">
                  This invitation has already been accepted.
                </p>
                <Link
                  href={`/dashboard?ws=${encodeURIComponent(invite.workspace_slug)}`}
                  className="w-full inline-flex items-center justify-center rounded-lg bg-white px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200"
                >
                  Go to Dashboard →
                </Link>
              </div>
            ) : isExpired ? (
              <p className="text-xs font-mono text-red-400">
                This invitation has expired. Ask a workspace admin for a new link.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Your Display Name
                  </label>
                  <input
                    type="text"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <button
                  onClick={handleAccept}
                  disabled={accepting}
                  className="w-full rounded-lg bg-white px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
                >
                  {accepting ? "Joining workspace..." : "Accept & Join Workspace"}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-zinc-800/60 text-center">
          <Link
            href="/workspace"
            className="text-xs font-mono text-zinc-400 hover:text-white"
          >
            ← Back to Workspaces
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function AcceptInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 text-zinc-500 flex items-center justify-center text-xs font-mono">
          Loading invitation...
        </div>
      }
    >
      <AcceptInviteContent />
    </Suspense>
  )
}
