"use client"

import React, { useMemo, useState } from 'react'
import {
  X,
  Search,
  CheckSquare,
  Square,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react'
import { supabase } from '../../../../lib/supabase'
import { uploadCertificatePdfToStorage } from '../../../../lib/workspace-data'
import {
  CanvasElement,
  CertificateMetadata,
  DataRow,
  ExportProgress,
  TemplateAsset,
  VerificationPayload,
} from './types'
import {
  buildVerificationPayload,
  buildVerificationUrl,
  generateCertificatePdfBlob,
  generateQrDataUrl,
  generateZipFromBlobs,
  sanitizeFilename,
  saveVerificationRecordsLocally,
  triggerBlobDownload,
} from './CertiSwiftUtils'

interface ExportModalProps {
  isOpen: boolean
  onClose: () => void
  template: TemplateAsset | null
  elements: CanvasElement[]
  columns: string[]
  rows: DataRow[]
  onToggleRow: (rowId: string) => void
  onSelectAllRows: (selected: boolean) => void
  metadata: CertificateMetadata
  workspaceId?: string | null
  workspaceSlug?: string | null
}

export function ExportModal({
  isOpen,
  onClose,
  template,
  elements,
  columns,
  rows,
  onToggleRow,
  onSelectAllRows,
  metadata,
  workspaceId,
  workspaceSlug,
}: ExportModalProps) {
  const [search, setSearch] = useState('')
  const [progress, setProgress] = useState<ExportProgress>({
    status: 'idle',
    current: 0,
    total: 0,
    currentLabel: '',
    message: '',
  })

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows
    const q = search.toLowerCase()
    return rows.filter((row) =>
      columns.some((col) => String(row[col] ?? '').toLowerCase().includes(q))
    )
  }, [rows, columns, search])

  const selectedRows = useMemo(() => rows.filter((r) => r.__selected), [rows])
  const allChecked = rows.length > 0 && selectedRows.length === rows.length

  if (!isOpen) return null

  const isBusy =
    progress.status === 'generating' ||
    progress.status === 'zipping' ||
    progress.status === 'saving'

  const handleBatchExport = async () => {
    if (!template || selectedRows.length === 0) return

    const generatedFiles: { filename: string; blob: Blob }[] = []
    const verificationRecords: VerificationPayload[] = []

    try {
      setProgress({
        status: 'generating',
        current: 0,
        total: selectedRows.length,
        currentLabel: 'Initializing batch engine...',
        message: '',
      })

      for (let i = 0; i < selectedRows.length; i++) {
        const row = selectedRows[i]
        const payload = buildVerificationPayload(row, columns, metadata, workspaceSlug)
        verificationRecords.push(payload)

        setProgress({
          status: 'generating',
          current: i + 1,
          total: selectedRows.length,
          currentLabel: payload.recipientName,
          message: `Generating PDF ${i + 1} of ${selectedRows.length}...`,
        })

        const verifyUrl = buildVerificationUrl(payload)
        const qrDataUrl = await generateQrDataUrl(verifyUrl, 320)
        const pdfBlob = await generateCertificatePdfBlob(template, elements, row, qrDataUrl)

        const fileBase = sanitizeFilename(
          `${payload.recipientName}_${metadata.competitionName || 'cert'}`
        )
        generatedFiles.push({
          filename: `${fileBase}.pdf`,
          blob: pdfBlob,
        })
      }

      // Persist records locally immediately so QR verification works instantaneously
      saveVerificationRecordsLocally(verificationRecords)

      // Persist records to Supabase certificates table
      if (workspaceId) {
        setProgress({
          status: 'saving',
          current: selectedRows.length,
          total: selectedRows.length,
          currentLabel: 'Registering verification hashes...',
          message: 'Syncing authenticity records to Supabase...',
        })

        try {
          setProgress({
            status: 'saving',
            current: selectedRows.length,
            total: selectedRows.length,
            currentLabel: 'Uploading PDFs & hashes...',
            message: 'Syncing certificates to Supabase Storage & database...',
          })

          const storageUrls = await Promise.all(
            generatedFiles.map((file, idx) =>
              uploadCertificatePdfToStorage(
                workspaceId,
                verificationRecords[idx].code,
                file.blob
              )
            )
          )

          const dbRecords = verificationRecords.map((rec, idx) => ({
            workspace_id: workspaceId,
            recipient_name: rec.recipientName,
            recipient_email: rec.recipientEmail || 'noreply@elev8ed.app',
            event_title: rec.competitionName,
            verification_hash: rec.code,
            pdf_storage_url: storageUrls[idx] || buildVerificationUrl(rec),
            issued_at: rec.issuedAt,
          }))

          await supabase.from('certificates').upsert(dbRecords, {
            onConflict: 'verification_hash',
          })
        } catch (dbErr) {
          console.warn('Supabase certificate registry sync skipped:', dbErr)
        }
      }

      // Zip all PDFs
      setProgress({
        status: 'zipping',
        current: selectedRows.length,
        total: selectedRows.length,
        currentLabel: 'Compressing archive...',
        message: 'Bundling PDFs into ZIP folder...',
      })

      const zipBlob = await generateZipFromBlobs(generatedFiles, (pct) => {
        setProgress((prev) => ({
          ...prev,
          message: `Compressing ZIP archive (${pct}%)...`,
        }))
      })

      const zipName = `${sanitizeFilename(metadata.competitionName || 'CertiSwift')}_Certificates_${selectedRows.length}.zip`
      triggerBlobDownload(zipBlob, zipName)

      setProgress({
        status: 'done',
        current: selectedRows.length,
        total: selectedRows.length,
        currentLabel: zipName,
        message: `Successfully exported ${selectedRows.length} certificate PDFs with unique QR codes!`,
      })
    } catch (err) {
      console.error('Batch export error:', err)
      setProgress({
        status: 'error',
        current: 0,
        total: selectedRows.length,
        currentLabel: '',
        message: err instanceof Error ? err.message : 'An unexpected error occurred during export.',
      })
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-5xl rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="rounded bg-white px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-950">
                Batch Export
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-indigo-300">
                <ShieldCheck className="h-3.5 w-3.5" /> Unique QR embedded per student
              </span>
            </div>
            <h2 className="text-lg font-bold text-white">
              Select Recipients & Export ZIP of PDFs
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isBusy) onClose()
            }}
            disabled={isBusy}
            className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-900 disabled:opacity-30 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Toolbar: Search & Select All */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 bg-zinc-900/40 px-6 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectAllRows(!allChecked)}
              disabled={isBusy || rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-mono text-zinc-200 hover:border-zinc-500 cursor-pointer disabled:opacity-40"
            >
              {allChecked ? (
                <CheckSquare className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Square className="h-3.5 w-3.5 text-zinc-500" />
              )}
              <span>{allChecked ? 'Deselect All' : 'Select All'}</span>
            </button>

            <span className="text-xs font-mono text-zinc-400">
              <strong className="text-white">{selectedRows.length}</strong> of {rows.length} selected
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter rows..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 pl-8 pr-3 py-1.5 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
            />
          </div>
        </div>

        {/* Interactive Excel/CSV Data Table */}
        <div className="flex-1 overflow-auto min-h-[260px]">
          {rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center space-y-2">
              <AlertCircle className="h-6 w-6 text-amber-400" />
              <p className="text-sm font-semibold text-white">No spreadsheet data imported</p>
              <p className="text-xs font-mono text-zinc-400">
                Close this dialog and import an Excel (.xlsx/.xls) or CSV file from the sidebar first.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="sticky top-0 bg-zinc-900 border-b border-zinc-800 z-10">
                <tr>
                  <th className="py-2.5 px-4 w-10 text-center text-zinc-400">✓</th>
                  <th className="py-2.5 px-3 text-zinc-400 whitespace-nowrap">Verification ID</th>
                  {columns.map((col) => (
                    <th key={col} className="py-2.5 px-3 text-zinc-300 font-bold whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {filteredRows.map((row) => {
                  const checked = row.__selected
                  return (
                    <tr
                      key={row.__rowId}
                      onClick={() => !isBusy && onToggleRow(row.__rowId)}
                      className={`cursor-pointer transition-colors ${
                        checked
                          ? 'bg-emerald-950/15 hover:bg-emerald-950/30 text-zinc-100'
                          : 'bg-zinc-950/50 hover:bg-zinc-900/50 text-zinc-500 line-through'
                      }`}
                    >
                      <td className="py-2.5 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {}}
                          disabled={isBusy}
                          className="h-4 w-4 accent-emerald-500 rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-indigo-300/90 whitespace-nowrap no-underline">
                        {row.__verificationCode}
                      </td>
                      {columns.map((col) => (
                        <td key={col} className="py-2.5 px-3 whitespace-nowrap max-w-[220px] truncate">
                          {String(row[col] ?? '')}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Status / Progress Bar */}
        {progress.status !== 'idle' && (
          <div className="border-t border-zinc-800 bg-zinc-900/80 px-6 py-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2">
                {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />}
                {progress.status === 'done' && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                {progress.status === 'error' && <AlertCircle className="h-4 w-4 text-red-400" />}
                <span className={progress.status === 'error' ? 'text-red-300' : 'text-zinc-200'}>
                  {progress.message}
                </span>
              </div>
              {progress.currentLabel && isBusy && (
                <span className="text-zinc-400 truncate max-w-[200px]">{progress.currentLabel}</span>
              )}
            </div>
            {isBusy && progress.total > 0 && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-200"
                  style={{ width: `${Math.round((progress.current / progress.total) * 100)}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 px-6 py-4 bg-zinc-950">
          <p className="text-[11px] font-mono text-zinc-500">
            Event: <span className="text-zinc-300">{metadata.competitionName || 'Untitled Event'}</span> · Type:{' '}
            <span className="text-zinc-300">{metadata.certificateType}</span>
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-mono text-zinc-400 hover:text-white hover:border-zinc-700 disabled:opacity-40 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleBatchExport}
              disabled={isBusy || !template || selectedRows.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-40 cursor-pointer shadow-lg"
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>
                {isBusy
                  ? 'Exporting...'
                  : `Export ${selectedRows.length} Certificate${selectedRows.length === 1 ? '' : 's'} (.ZIP)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
