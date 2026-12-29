"use client"

import React, { useState, useEffect, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import {
  deleteWorkspaceCertificate,
  fetchWorkspaceCertificates,
  issueWorkspaceCertificate,
  loadWorkspaceContext,
} from "../../../lib/workspace-data"
import {
  getRoleBadgeClass,
  getRoleLabel,
  hasPermission,
} from "../../../lib/permissions"
import type {
  CertificateRecord,
  WorkspaceSessionContext,
} from "../../../lib/types"

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

function VaultContent() {
  const searchParams = useSearchParams()
  const slug = searchParams.get("ws")

  const [ctx, setCtx] = useState<WorkspaceSessionContext | null>(null)
  const [certificates, setCertificates] = useState<CertificateRecord[]>([])
  const [selected, setSelected] = useState<CertificateRecord | null>(null)
  const [isLive, setIsLive] = useState(false)
  const [warning, setWarning] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [copiedLink, setCopiedLink] = useState(false)

  // Issue Modal State
  const [isIssueOpen, setIsIssueOpen] = useState(false)
  const [issueTitle, setIssueTitle] = useState(
    "Certificate of Achievement & Participation"
  )
  const [issueIssuer, setIssueIssuer] = useState("Executive Council")
  const [issueRecipient, setIssueRecipient] = useState("")
  const [issueEmail, setIssueEmail] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      const sessionCtx = await loadWorkspaceContext(slug)
      const result = await fetchWorkspaceCertificates(
        sessionCtx.workspace.id,
        sessionCtx.dataSource === "supabase"
      )
      if (!active) return
      setCtx(sessionCtx)
      setCertificates(result.certificates)
      setSelected(result.certificates[0] ?? null)
      setIsLive(result.live)
      setWarning(sessionCtx.tableWarning || result.warning)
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
        Loading credential vault...
      </div>
    )
  }

  const canIssue = hasPermission(ctx.currentRole, "certificate:issue")
  const canDelete = hasPermission(ctx.currentRole, "certificate:delete")

  const copyVerifyLink = () => {
    if (!selected) return
    const url = `${window.location.origin}/dashboard/vault?ws=${encodeURIComponent(
      ctx.workspace.slug
    )}&code=${encodeURIComponent(selected.certificateCode)}`
    navigator.clipboard.writeText(url)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2000)
  }

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canIssue || !issueRecipient.trim() || !issueTitle.trim()) return
    setIsSubmitting(true)
    setActionError(null)

    const { certificate, error } = await issueWorkspaceCertificate(
      {
        workspaceId: ctx.workspace.id,
        title: issueTitle.trim(),
        issuer: issueIssuer.trim() || ctx.workspace.name,
        recipientName: issueRecipient.trim(),
        recipientEmail: issueEmail.trim() || undefined,
        issuedBy: ctx.currentUserId,
      },
      isLive
    )

    if (error || !certificate) {
      setActionError(error || "Could not issue certificate.")
      setIsSubmitting(false)
      return
    }

    setCertificates((prev) => [certificate, ...prev])
    setSelected(certificate)
    setIssueRecipient("")
    setIssueEmail("")
    setIsSubmitting(false)
    setIsIssueOpen(false)
  }

  const handleDelete = async (cert: CertificateRecord) => {
    if (!canDelete) return
    setActionError(null)
    const snapshot = certificates
    const updated = certificates.filter((c) => c.id !== cert.id)
    setCertificates(updated)
    if (selected?.id === cert.id) {
      setSelected(updated[0] ?? null)
    }

    const { error } = await deleteWorkspaceCertificate(cert.id, isLive)
    if (error) {
      setActionError(`Could not revoke certificate: ${error}`)
      setCertificates(snapshot)
      setSelected(cert)
    }
  }

  const handleDownloadPdf = () => {
    if (!selected) return
    window.print()
  }

  const handleDownloadSvg = () => {
    if (!selected) return
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="720" viewBox="0 0 1120 720">
  <rect width="1120" height="720" fill="#09090b" />
  <rect x="32" y="32" width="1056" height="656" rx="16" fill="#09090b" stroke="#27272a" stroke-width="3" />
  <path d="M56 80 V56 H80 M1064 80 V56 H1040 M56 640 V664 H80 M1064 640 V664 H1040" fill="none" stroke="#71717a" stroke-width="3" />
  <text x="560" y="135" text-anchor="middle" fill="#71717a" font-family="monospace" font-size="14" letter-spacing="4">OFFICIAL CREDENTIAL OF ACHIEVEMENT</text>
  <text x="560" y="195" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="800" font-size="34">${escapeXml(
    selected.title.toUpperCase()
  )}</text>
  <text x="560" y="250" text-anchor="middle" fill="#a1a1aa" font-family="monospace" font-size="16">${escapeXml(
    ctx.workspace.name
  )} — ${escapeXml(selected.issuer)}</text>
  <text x="560" y="325" text-anchor="middle" fill="#71717a" font-family="monospace" font-size="15">This document is proudly presented to</text>
  <text x="560" y="395" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="700" font-size="48">${escapeXml(
    selected.recipientName
  )}</text>
  <line x1="340" y1="420" x2="780" y2="420" stroke="#3f3f46" stroke-width="2" />
  <text x="560" y="480" text-anchor="middle" fill="#a1a1aa" font-family="sans-serif" font-size="16">In recognition of active participation, exemplary performance, and contributions</text>
  <text x="560" y="508" text-anchor="middle" fill="#a1a1aa" font-family="sans-serif" font-size="16">during the ${escapeXml(
    ctx.activeTenureLabel
  )} operational cycle.</text>
  <line x1="96" y1="595" x2="296" y2="595" stroke="#52525b" stroke-width="2" />
  <text x="96" y="622" fill="#71717a" font-family="monospace" font-size="13">AUTHORIZED SIGNATORY</text>
  <text x="1024" y="595" text-anchor="end" fill="#a1a1aa" font-family="monospace" font-weight="700" font-size="13">ISSUED: ${escapeXml(
    selected.issuedAt
  )}</text>
  <text x="1024" y="622" text-anchor="end" fill="#71717a" font-family="monospace" font-size="13">ID: ${escapeXml(
    selected.certificateCode
  )}</text>
</svg>`
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `${selected.certificateCode}.svg`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      {/* Top Header */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-6 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded">
              CertiSwift Vault
            </span>
            <span
              className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded ${getRoleBadgeClass(
                ctx.currentRole
              )}`}
            >
              {getRoleLabel(ctx.currentRole)}
            </span>
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-500">
              {isLive ? "Live DB" : "Preview"}
            </span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white mt-2">
            {ctx.workspace.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selected && (
            <>
              <button
                onClick={copyVerifyLink}
                className="rounded-lg bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                {copiedLink ? "Link Copied ✓" : "Copy Verify URL"}
              </button>
              <button
                onClick={handleDownloadSvg}
                className="rounded-lg bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                Download SVG
              </button>
              <button
                onClick={handleDownloadPdf}
                className="rounded-lg bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                Print / Save PDF
              </button>
            </>
          )}
          {canIssue && (
            <button
              onClick={() => setIsIssueOpen(true)}
              className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors shadow cursor-pointer"
            >
              + Issue Certificate
            </button>
          )}
        </div>
      </div>

      {warning && (
        <div className="print:hidden rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs font-mono text-zinc-400">
          {warning}
        </div>
      )}

      {actionError && (
        <div className="print:hidden rounded-xl border border-red-900/50 bg-red-950/30 px-4 py-3 text-xs font-mono text-red-400">
          {actionError}
        </div>
      )}

      {/* Main Grid: Issued Records List + Live Certificate Canvas Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Issued Certificates (5 cols) */}
        <div className="print:hidden lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400">
              Issued Credentials ({certificates.length})
            </h2>
            {!canIssue && (
              <span className="text-[10px] font-mono text-zinc-500">
                Super Core issues
              </span>
            )}
          </div>

          <div className="space-y-3">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                onClick={() => setSelected(cert)}
                className={`rounded-xl border p-4 space-y-2 cursor-pointer transition-all ${
                  selected?.id === cert.id
                    ? "border-white bg-zinc-900/80 shadow-md"
                    : "border-zinc-800/80 bg-zinc-900/40 hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-400 truncate">
                    {cert.issuer}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-mono text-zinc-500">
                      {cert.issuedAt}
                    </span>
                    {canDelete && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDelete(cert)
                        }}
                        title="Revoke certificate"
                        className="text-[10px] text-zinc-600 hover:text-red-400 cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="text-sm font-bold text-zinc-100">{cert.title}</h3>
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span>{cert.recipientName}</span>
                  <span className="text-zinc-500">{cert.certificateCode}</span>
                </div>
              </div>
            ))}

            {certificates.length === 0 && (
              <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs font-mono text-zinc-500">
                No certificates issued yet.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: High-Fidelity Printable Certificate Canvas (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6 sm:p-8 flex flex-col justify-between space-y-6 relative overflow-hidden">
          {selected ? (
            <>
              <div
                id="cert-print-area"
                className="rounded-xl border-2 border-zinc-800 bg-zinc-950 p-8 sm:p-10 space-y-6 relative shadow-2xl"
              >
                <div className="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-zinc-600" />
                <div className="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-zinc-600" />
                <div className="absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-zinc-600" />
                <div className="absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-zinc-600" />

                <div className="text-center space-y-2">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                    Official Credential of Achievement
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase">
                    {selected.title}
                  </h2>
                  <p className="text-xs font-mono text-zinc-400">
                    {ctx.workspace.name} — {selected.issuer}
                  </p>
                </div>

                <div className="text-center space-y-1 pt-4">
                  <p className="text-xs text-zinc-400 font-mono">
                    This document is proudly presented to
                  </p>
                  <h3 className="text-2xl font-bold text-white tracking-wide border-b border-zinc-800 pb-2 inline-block px-8">
                    {selected.recipientName}
                  </h3>
                </div>

                <p className="text-center text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
                  In recognition of active participation, exemplary performance,
                  and outstanding contributions during the{" "}
                  {ctx.activeTenureLabel} operational cycle.
                </p>

                <div className="flex items-end justify-between pt-8 border-t border-zinc-800/80 text-[10px] font-mono text-zinc-500">
                  <div className="space-y-1">
                    <div className="h-0.5 w-24 bg-zinc-700" />
                    <span>Authorized Signatory</span>
                  </div>

                  <div className="text-right space-y-0.5">
                    <div className="text-zinc-400 font-bold">
                      ISSUED: {selected.issuedAt}
                    </div>
                    <div className="text-zinc-500">
                      ID: {selected.certificateCode}
                    </div>
                  </div>
                </div>
              </div>

              <div className="print:hidden flex items-center justify-between text-xs font-mono text-zinc-500 border-t border-zinc-800/60 pt-4">
                <span>CertiSwift Vault</span>
                <span className="text-zinc-300">Export: PDF Print / SVG</span>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center min-h-[320px] text-xs font-mono text-zinc-500">
              Select or issue a certificate to preview it here.
            </div>
          )}
        </div>
      </div>

      {/* Issue Certificate Modal */}
      {isIssueOpen && (
        <div className="print:hidden fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-200 font-mono">
                Issue New Credential
              </h3>
              <button
                onClick={() => setIsIssueOpen(false)}
                className="text-zinc-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleIssue} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Certificate Title
                </label>
                <input
                  type="text"
                  value={issueTitle}
                  onChange={(e) => setIssueTitle(e.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase text-zinc-400">
                  Issuing Body / Department
                </label>
                <input
                  type="text"
                  value={issueIssuer}
                  onChange={(e) => setIssueIssuer(e.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Aarav Patel"
                    value={issueRecipient}
                    onChange={(e) => setIssueRecipient(e.target.value)}
                    required
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase text-zinc-400">
                    Email (optional)
                  </label>
                  <input
                    type="email"
                    placeholder="student@campus.edu"
                    value={issueEmail}
                    onChange={(e) => setIssueEmail(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsIssueOpen(false)}
                  className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-white px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Issuing..." : "Issue Credential"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function VaultPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm font-mono text-zinc-500">
          Loading credential vault...
        </div>
      }
    >
      <VaultContent />
    </Suspense>
  )
}
