"use client"

import React, { useEffect, useState, Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { supabase } from "../../lib/supabase"
import { loadWorkspaceContext } from "../../lib/workspace-data"
import {
  getRoleBadgeClass,
  getRoleDescription,
  getRoleLabel,
} from "../../lib/permissions"
import type { WorkspaceSessionContext } from "../../lib/types"

function ProfileContent() {
  const searchParams = useSearchParams()
  const slug = searchParams.get("ws")
  const wsQuery = slug ? `?ws=${encodeURIComponent(slug)}` : ""

  const [ctx, setCtx] = useState<WorkspaceSessionContext | null>(null)
  const [fullName, setFullName] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function load() {
      const sessionCtx = await loadWorkspaceContext(slug)
      if (!active) return
      if (!sessionCtx.currentUserId) {
        window.location.href = `/login?next=${encodeURIComponent(`/profile${wsQuery}`)}`
        return
      }
      setCtx(sessionCtx)
      setFullName(sessionCtx.currentUserName)
      setLoading(false)
    }
    load()
    return () => {
      active = false
    }
  }, [slug, wsQuery])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ctx || !fullName.trim()) return
    setSaving(true)
    setStatusMessage(null)
    setErrorMessage(null)

    if (!ctx.currentUserId) {
      setErrorMessage("Your session has expired. Please sign in again.")
      setSaving(false)
      window.location.href = `/login?next=${encodeURIComponent(`/profile${wsQuery}`)}`
      return
    }

    const { error } = await supabase.auth.updateUser({
      data: { full_name: fullName.trim() },
    })

    if (error) {
      setErrorMessage(error.message)
    } else {
      setStatusMessage("Profile updated.")
      setCtx({ ...ctx, currentUserName: fullName.trim() })
    }
    setSaving(false)
  }

  if (loading || !ctx) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-500 p-10 text-sm font-mono">
        Loading profile...
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-6 gap-4">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded">
              Account & Access
            </span>
            <h1 className="text-3xl font-black tracking-tight text-white mt-2">
              {ctx.currentUserName}
            </h1>
            <p className="text-xs font-mono text-zinc-500 mt-1">
              {ctx.currentUserEmail}
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              href={`/dashboard${wsQuery}`}
              className="rounded-lg bg-zinc-900 border border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              ← Dashboard
            </Link>
            <Link
              href="/workspace"
              className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors"
            >
              Workspaces
            </Link>
          </div>
        </div>

        {/* Role & Hierarchy Card */}
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800/60 pb-3">
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-300">
              Active Workspace Role
            </h2>
            <span
              className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded ${getRoleBadgeClass(
                ctx.currentRole
              )}`}
            >
              {getRoleLabel(ctx.currentRole)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl border border-zinc-800/60 bg-zinc-950/60 p-4 space-y-1">
              <span className="text-[10px] font-mono uppercase text-zinc-500">
                Workspace
              </span>
              <p className="font-bold text-zinc-100">{ctx.workspace.name}</p>
            </div>
            <div className="rounded-xl border border-zinc-800/60 bg-zinc-950/60 p-4 space-y-1">
              <span className="text-[10px] font-mono uppercase text-zinc-500">
                Tenure Cycle
              </span>
              <p className="font-mono font-bold text-zinc-100">
                {ctx.activeTenureLabel}
              </p>
            </div>
          </div>

          <p className="text-xs text-zinc-400">
            {getRoleDescription(ctx.currentRole)}
          </p>
        </div>

        {/* Profile Form */}
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 space-y-5"
        >
          <div className="border-b border-zinc-800/60 pb-3">
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-300">
              Profile Details
            </h2>
          </div>

          {statusMessage && (
            <div className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-mono text-zinc-200">
              {statusMessage}
            </div>
          )}

          {errorMessage && (
            <div className="rounded-lg border border-red-900/50 bg-red-950/30 px-3 py-2 text-xs font-mono text-red-400">
              {errorMessage}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase text-zinc-400">
              Display Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:outline-none focus:border-zinc-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase text-zinc-400">
              Email Address
            </label>
            <input
              type="text"
              value={ctx.currentUserEmail || ""}
              disabled
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950/50 px-3 py-2 text-sm text-zinc-500 font-mono"
            />
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-white px-5 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 text-zinc-500 p-10 text-sm font-mono">
          Loading profile...
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  )
}
