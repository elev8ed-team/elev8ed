"use client"

import React, { useEffect, useState } from 'react'
import { X, ChevronLeft, ChevronRight, Download, ExternalLink, Loader2, ShieldCheck } from 'lucide-react'
import {
  CanvasElement,
  CertificateMetadata,
  DataRow,
  TemplateAsset,
} from './types'
import {
  buildVerificationPayload,
  buildVerificationUrl,
  generateCertificatePdfBlob,
  generateQrDataUrl,
  renderCertificateToCanvasDataUrl,
  sanitizeFilename,
  saveVerificationRecordsLocally,
  triggerBlobDownload,
} from './CertiSwiftUtils'

interface PreviewModalProps {
  isOpen: boolean
  onClose: () => void
  template: TemplateAsset | null
  elements: CanvasElement[]
  columns: string[]
  rows: DataRow[]
  metadata: CertificateMetadata
  workspaceSlug?: string | null
}

export function PreviewModal({
  isOpen,
  onClose,
  template,
  elements,
  columns,
  rows,
  metadata,
  workspaceSlug,
}: PreviewModalProps) {
  const [rowIndex, setRowIndex] = useState(0)
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null)
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null)
  const [rendering, setRendering] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)

  const safeIndex = rows.length > 0 ? Math.min(rowIndex, rows.length - 1) : 0
  const currentRow = rows.length > 0 ? rows[safeIndex] : null

  useEffect(() => {
    if (!isOpen || !template) return
    let cancelled = false

    async function renderPreview() {
      if (!template) return
      setRendering(true)
      try {
        let qrDataUrl: string | null = null
        let url: string | null = null

        if (currentRow) {
          const payload = buildVerificationPayload(currentRow, columns, metadata, workspaceSlug)
          url = buildVerificationUrl(payload)
          qrDataUrl = await generateQrDataUrl(url, 320)
          saveVerificationRecordsLocally([payload])
        } else {
          // Placeholder demo QR when no spreadsheet is imported yet
          const demoUrl = `${window.location.origin}/verify/DEMO-PREVIEW`
          url = demoUrl
          qrDataUrl = await generateQrDataUrl(demoUrl, 320)
        }

        const rendered = await renderCertificateToCanvasDataUrl(
          template,
          elements,
          currentRow,
          qrDataUrl,
          1400
        )

        if (!cancelled) {
          setPreviewDataUrl(rendered.dataUrl)
          setVerifyUrl(url)
        }
      } catch (err) {
        console.error('Preview render failed:', err)
      } finally {
        if (!cancelled) setRendering(false)
      }
    }

    renderPreview()
    return () => {
      cancelled = true
    }
  }, [isOpen, template, elements, columns, currentRow, metadata, workspaceSlug])

  if (!isOpen || !template) return null

  const recipientLabel = currentRow
    ? (metadata.nameColumn && currentRow[metadata.nameColumn]
        ? String(currentRow[metadata.nameColumn])
        : String(currentRow[columns.find((c) => /name|student/i.test(c)) || columns[0]] || `Row ${safeIndex + 1}`))
    : 'Template Preview (No Data Imported)'

  const handleDownloadSinglePdf = async () => {
    if (!currentRow) return
    setDownloadingPdf(true)
    try {
      const payload = buildVerificationPayload(currentRow, columns, metadata, workspaceSlug)
      const url = buildVerificationUrl(payload)
      const qrDataUrl = await generateQrDataUrl(url, 320)
      saveVerificationRecordsLocally([payload])
      const blob = await generateCertificatePdfBlob(template, elements, currentRow, qrDataUrl)
      triggerBlobDownload(blob, `${sanitizeFilename(recipientLabel)}_certificate.pdf`)
    } finally {
      setDownloadingPdf(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-5xl rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-6 py-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="rounded bg-emerald-950 border border-emerald-800/60 px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-300">
                Final Certificate Preview
              </span>
              {currentRow && (
                <span className="text-[11px] font-mono text-zinc-500">
                  ID: {currentRow.__verificationCode}
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-white">{recipientLabel}</h2>
          </div>

          <div className="flex items-center gap-2">
            {verifyUrl && (
              <a
                href={verifyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-950/40 px-3 py-1.5 text-xs font-mono text-indigo-300 hover:bg-indigo-900/50 transition-colors"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Test QR Verify Page</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {currentRow && (
              <button
                type="button"
                onClick={handleDownloadSinglePdf}
                disabled={downloadingPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
              >
                {downloadingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>Download PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Rendered Preview Canvas */}
        <div className="flex-1 overflow-auto bg-zinc-900/60 p-6 flex items-center justify-center min-h-[380px]">
          {rendering ? (
            <div className="flex flex-col items-center gap-2 text-zinc-400 font-mono text-xs">
              <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
              <span>Rendering high-resolution certificate preview...</span>
            </div>
          ) : previewDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewDataUrl}
              alt={`Preview for ${recipientLabel}`}
              className="max-h-[65vh] w-auto rounded-lg border border-zinc-800 shadow-2xl"
            />
          ) : (
            <p className="text-xs font-mono text-zinc-500">Unable to render preview.</p>
          )}
        </div>

        {/* Footer Row Navigator */}
        {rows.length > 0 && (
          <div className="flex items-center justify-between border-t border-zinc-800 px-6 py-3 bg-zinc-950">
            <button
              type="button"
              onClick={() => setRowIndex((i) => Math.max(0, i - 1))}
              disabled={safeIndex === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-3 py-1.5 text-xs font-mono text-zinc-300 hover:bg-zinc-900 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>

            <span className="text-xs font-mono text-zinc-400">
              Recipient <strong className="text-white">{safeIndex + 1}</strong> of {rows.length}
            </span>

            <button
              type="button"
              onClick={() => setRowIndex((i) => Math.min(rows.length - 1, i + 1))}
              disabled={safeIndex >= rows.length - 1}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-3 py-1.5 text-xs font-mono text-zinc-300 hover:bg-zinc-900 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
