"use client"

import React, { useEffect, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import {
  createWorkspaceFinance,
  deleteWorkspaceFinance,
  fetchWorkspaceFinances,
  loadWorkspaceContext,
  updateWorkspaceFinanceStatus,
} from "../../../lib/workspace-data"
import {
  getRoleBadgeClass,
  getRoleLabel,
  hasPermission,
} from "../../../lib/permissions"
import type {
  FinanceDealStatus,
  FinanceRecord,
  WorkspaceSessionContext,
} from "../../../lib/types"

const STATUS_OPTIONS: FinanceDealStatus[] = [
  "prospect",
  "negotiating",
  "confirmed",
  "received",
]

const STATUS_LABELS: Record<FinanceDealStatus, string> = {
  prospect: "Prospect",
  negotiating: "Negotiating",
  confirmed: "Confirmed",
  received: "Received",
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount)
}

function FinancesContent() {
  const searchParams = useSearchParams()
  const slug = searchParams.get("ws")

  const [ctx, setCtx] = useState<WorkspaceSessionContext | null>(null)
  const [records, setRecords] = useState<FinanceRecord[]>([])
  const [isLive, setIsLive] = useState(false)
  const [warning, setWarning] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [isAddOpen, setIsAddOpen] = useState(false)
  const [companyName, setCompanyName] = useState("")
  const [amountSecured, setAmountSecured] = useState("")
  const [dealStatus, setDealStatus] = useState<FinanceDealStatus>("prospect")
  const [contactPerson, setContactPerson] = useState("")
  const [contactEmail, setContactEmail] = useState("")
  const [deliverables, setDeliverables] = useState("")
  const [notes, setNotes] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      const sessionCtx = await loadWorkspaceContext(slug)
      const canView = hasPermission(sessionCtx.currentRole, "finance:view")
      if (!active) return
      setCtx(sessionCtx)

      if (canView) {
        const res = await fetchWorkspaceFinances(
          sessionCtx.workspace.id,
          sessionCtx.dataSource === "supabase"
        )
        if (!active) return
        setRecords(res.finances)
        setIsLive(res.live)
        setWarning(sessionCtx.tableWarning || res.warning)
      } else {
        setWarning(sessionCtx.tableWarning)
      }
      setLoading(false)
    }
    load()
    return () => {
      active = false
    }
  }, [slug])

  if (loading || !ctx) {
    return (
      <div className="p-8 text-sm font-mono text-zinc-500">
        Loading finances & sponsorships...
      </div>
    )
  }

  const canView = hasPermission(ctx.currentRole, "finance:view")
  const canManage = hasPermission(ctx.currentRole, "finance:manage")

  if (!canView) {
    return (
      <div className="max-w-3xl mx-auto py-16">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-10 text-center space-y-3">
          <span className="inline-block text-[10px] font-mono uppercase tracking-widest px-2.5 py-0.5 rounded border border-zinc-700 bg-zinc-950 text-zinc-400">
            Restricted Module
          </span>
          <h1 className="text-2xl font-black text-white">
            Finances & Sponsorships
          </h1>
          <p className="text-xs font-mono text-zinc-400 max-w-md mx-auto">
            Only Super Core and Department Heads can view sponsorship records.
            Your current role is {getRoleLabel(ctx.currentRole)}.
          </p>
        </div>
      </div>
    )
  }

  const totalReceived = records
    .filter((r) => r.dealStatus === "received")
    .reduce((sum, r) => sum + r.amountSecured, 0)
  const totalConfirmed = records
    .filter(
      (r) => r.dealStatus === "confirmed" || r.dealStatus === "received"
    )
    .reduce((sum, r) => sum + r.amountSecured, 0)
  const totalPipeline = records
    .filter(
      (r) => r.dealStatus === "prospect" || r.dealStatus === "negotiating"
    )
    .reduce((sum, r) => sum + r.amountSecured, 0)

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canManage || !companyName.trim()) return
    setIsSubmitting(true)
    setActionError(null)

    const { record, error } = await createWorkspaceFinance(
      {
        workspaceId: ctx.workspace.id,
        tenureId: ctx.activeTenureId,
        companyName,
        amountSecured: Number(amountSecured) || 0,
        dealStatus,
        contactPerson,
        contactEmail,
        deliverablesPromised: deliverables,
        notes,
        updatedByMemberId: ctx.currentMemberId,
      },
      isLive
    )

    if (error || !record) {
      setActionError(error || "Could not add sponsor deal.")
      setIsSubmitting(false)
      return
    }

    setRecords((prev) => [record, ...prev])
    setCompanyName("")
    setAmountSecured("")
    setDealStatus("prospect")
    setContactPerson("")
    setContactEmail("")
    setDeliverables("")
    setNotes("")
    setIsSubmitting(false)
    setIsAddOpen(false)
  }

  const handleStatusChange = async (
    record: FinanceRecord,
    status: FinanceDealStatus
  ) => {
    if (!canManage) return
    setActionError(null)
    const prevStatus = record.dealStatus
    setRecords((prev) =>
      prev.map((r) => (r.id === record.id ? { ...r, dealStatus: status } : r))
    )
    const { error } = await updateWorkspaceFinanceStatus(
      record.id,
      status,
      isLive
    )
    if (error) {
      setActionError(`Could not update status: ${error}`)
      setRecords((prev) =>
        prev.map((r) =>
          r.id === record.id ? { ...r, dealStatus: prevStatus } : r
        )
      )
    }
  }

  const handleDelete = async (record: FinanceRecord) => {
    if (!canManage) return
    setActionError(null)
    const snapshot = records
    setRecords((prev) => prev.filter((r) => r.id !== record.id))
    const { error } = await deleteWorkspaceFinance(record.id, isLive)
    if (error) {
      setActionError(`Could not remove deal: ${error}`)
      setRecords(snapshot)
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-6 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded">
              Finances & Sponsorships
            </span>
            <span
              className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded ${getRoleBadgeClass(
                ctx.currentRole
              )}`}
            >
              {getRoleLabel(ctx.currentRole)}
            </span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white mt-2">
            {ctx.workspace.name}
          </h1>
        </div>

        {canManage && (
          <button
            onClick={() => setIsAddOpen(true)}
            className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors shadow cursor-pointer"
          >
            + Add Sponsor Deal
          </button>
        )}
      </div>

      {warning && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs font-mono text-zinc-400">
          {warning}
        </div>
      )}

      {actionError && (
        <div className="rounded-xl border border-red-900/50 bg-red-950/30 px-4 py-3 text-xs font-mono text-red-400">
          {actionError}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5 space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            Funds Received
          </span>
          <p className="text-2xl font-black text-white font-mono">
            {formatCurrency(totalReceived)}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5 space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            Total Confirmed
          </span>
          <p className="text-2xl font-black text-zinc-200 font-mono">
            {formatCurrency(totalConfirmed)}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5 space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            Open Pipeline ({records.length} deals)
          </span>
          <p className="text-2xl font-black text-zinc-400 font-mono">
            {formatCurrency(totalPipeline)}
          </p>
        </div>
      </div>

      {/* Sponsorship Ledger Table */}
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800/80 bg-zinc-950/60 text-zinc-400 font-mono uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-6 py-3.5">Sponsor / Partner</th>
                <th className="px-6 py-3.5">Contact</th>
                <th className="px-6 py-3.5">Amount</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Deliverables</th>
                {canManage && (
                  <th className="px-6 py-3.5 text-right">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {records.map((rec) => (
                <tr
                  key={rec.id}
                  className="hover:bg-zinc-900/40 transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="font-bold text-zinc-100">
                      {rec.companyName}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      {rec.createdAt}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-zinc-200">
                      {rec.contactPerson || "—"}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500">
                      {rec.contactEmail || ""}
                    </div>
                  </td>
                  <td className="px-6 py-4 font-mono font-bold text-white">
                    {formatCurrency(rec.amountSecured)}
                  </td>
                  <td className="px-6 py-4">
                    {canManage ? (
                      <select
                        value={rec.dealStatus}
                        onChange={(e) =>
                          handleStatusChange(
                            rec,
                            e.target.value as FinanceDealStatus
                          )
                        }
                        className="rounded px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider bg-zinc-900 border border-zinc-700 text-zinc-200 focus:outline-none focus:border-zinc-500"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-zinc-900 border border-zinc-800 text-zinc-300">
                        {STATUS_LABELS[rec.dealStatus] || rec.dealStatus}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-zinc-400 max-w-xs truncate">
                    {rec.deliverablesPromised || rec.notes || "—"}
                  </td>
                  {canManage && (
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleDelete(rec)}
                        className="text-[11px] font-mono text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {records.length === 0 && (
                <tr>
                  <td
                    colSpan={canManage ? 6 : 5}
                    className="px-6 py-12 text-center text-xs font-mono text-zinc-500"
                  >
                    No sponsorship deals recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Sponsor Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-200 font-mono">
                Add Sponsor / Finance Entry
              </h3>
              <button
                onClick={() => setIsAddOpen(false)}
                className="text-zinc-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAdd} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Company / Sponsor Name
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Acme Tech Corp"
                  required
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Amount (INR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={amountSecured}
                    onChange={(e) => setAmountSecured(e.target.value)}
                    placeholder="50000"
                    required
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Deal Status
                  </label>
                  <select
                    value={dealStatus}
                    onChange={(e) =>
                      setDealStatus(e.target.value as FinanceDealStatus)
                    }
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="e.g. Riya Mehta"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="partners@company.com"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Deliverables Promised
                </label>
                <input
                  type="text"
                  value={deliverables}
                  onChange={(e) => setDeliverables(e.target.value)}
                  placeholder="e.g. Stage banner, booth, social shoutout"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Payment milestones or follow-up details"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-white px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Saving..." : "Save Deal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function FinancesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm font-mono text-zinc-500">
          Loading finances & sponsorships...
        </div>
      }
    >
      <FinancesContent />
    </Suspense>
  )
}
