"use client"

import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  Eye,
  Download,
  FileSpreadsheet,
  Upload,
  Grid,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react'
import { supabase } from '../../../lib/supabase'
import {
  CanvasElement,
  CertificateMetadata,
  DataRow,
  TemplateAsset,
} from './components/types'
import { STARTER_TEMPLATES, getDefaultTextColorForTemplate } from './components/starterTemplates'
import {
  buildVerificationPayload,
  buildVerificationUrl,
  generateId,
  generateQrDataUrl,
  loadImageFile,
  parseSpreadsheetFile,
} from './components/CertiSwiftUtils'
import { CertiSwiftCanvas } from './components/CertiSwiftCanvas'
import { CertiSwiftSidebar } from './components/CertiSwiftSidebar'
import { PreviewModal } from './components/PreviewModal'
import { ExportModal } from './components/ExportModal'

function createInitialElements(templateId: string): CanvasElement[] {
  const textColor = getDefaultTextColorForTemplate(templateId)
  return [
    {
      id: generateId('qr'),
      type: 'qr',
      label: 'QR Verify Code',
      x: 76,
      y: 72,
      width: 11,
      height: 15.5,
      fontSize: 12,
      fontFamily: 'courier',
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: '#111827',
      align: 'center',
      opacity: 1,
      rotation: 0,
    },
    {
      id: generateId('txt'),
      type: 'text',
      label: 'Award Subtitle',
      text: 'Event / Competition Name',
      x: 20,
      y: 57,
      width: 60,
      height: 7,
      fontSize: 20,
      fontFamily: 'helvetica',
      fontWeight: 'bold',
      fontStyle: 'normal',
      color: templateId === 'starter-obsidian-gold' ? '#f6e27a' : '#b45309',
      align: 'center',
      opacity: 1,
      rotation: 0,
    },
    {
      id: generateId('col-name'),
      type: 'column',
      label: 'Student Name',
      columnKey: 'Name',
      x: 18,
      y: 42,
      width: 64,
      height: 10,
      fontSize: 38,
      fontFamily: 'times',
      fontWeight: 'bold',
      fontStyle: 'normal',
      color: textColor,
      align: 'center',
      opacity: 1,
      rotation: 0,
    },
  ]
}

function CertiSwiftContent() {
  const searchParams = useSearchParams()
  const slug = searchParams.get('ws')

  const [workspaceId, setWorkspaceId] = useState<string | null>(null)
  const [template, setTemplate] = useState<TemplateAsset | null>(STARTER_TEMPLATES[0])
  const [elements, setElements] = useState<CanvasElement[]>(() =>
    createInitialElements(STARTER_TEMPLATES[0].id)
  )
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [columns, setColumns] = useState<string[]>([])
  const [rows, setRows] = useState<DataRow[]>([])
  const [spreadsheetName, setSpreadsheetName] = useState<string | null>(null)

  const [showLiveValues, setShowLiveValues] = useState(true)
  const [showGuides, setShowGuides] = useState(true)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [isExportOpen, setIsExportOpen] = useState(false)
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null)
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [metadata, setMetadata] = useState<CertificateMetadata>({
    competitionName: '',
    committeeName: '',
    institutionName: '',
    certificateType: 'Participation',
    defaultPrize: '',
    issueDate: new Date().toISOString().slice(0, 10),
    description: '',
    nameColumn: '',
    emailColumn: '',
    prizeColumn: '',
  })

  const templateInputRef = useRef<HTMLInputElement>(null)

  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ type, text })
    setTimeout(() => setToast(null), 3500)
  }

  // Load current workspace details from Supabase
  useEffect(() => {
    async function loadWorkspace() {
      if (!slug) {
        setMetadata((prev) => ({
          ...prev,
          committeeName: prev.committeeName || 'Elev8Ed Organizing Committee',
        }))
        return
      }
      const { data } = await supabase
        .from('workspaces')
        .select('id, name')
        .eq('slug', slug)
        .maybeSingle()

      if (data) {
        setWorkspaceId(data.id)
        const parts = data.name.split('—').map((s: string) => s.trim())
        setMetadata((prev) => ({
          ...prev,
          institutionName: prev.institutionName || (parts.length > 1 ? parts[0] : ''),
          committeeName: prev.committeeName || (parts.length > 1 ? parts[1] : data.name),
        }))
      }
    }
    loadWorkspace()
  }, [slug])

  // Keep a crisp QR preview image ready for the canvas
  useEffect(() => {
    let cancelled = false
    async function updateQr() {
      try {
        const sampleRow = rows[0] || null
        const url = sampleRow
          ? buildVerificationUrl(buildVerificationPayload(sampleRow, columns, metadata, slug))
          : `${window.location.origin}/verify/SAMPLE-CERT`
        const dataUrl = await generateQrDataUrl(url, 220)
        if (!cancelled) setQrPreviewUrl(dataUrl)
      } catch {
        // Ignore transient QR errors
      }
    }
    updateQr()
    return () => {
      cancelled = true
    }
  }, [rows, columns, metadata, slug])

  const selectedElement = useMemo(
    () => elements.find((el) => el.id === selectedId) || null,
    [elements, selectedId]
  )

  const handleUploadTemplate = async (file: File) => {
    try {
      const asset = await loadImageFile(file)
      setTemplate(asset)
      notify('success', `Loaded template: ${file.name}`)
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load template image.')
    }
  }

  const handleSelectStarterTemplate = (tpl: TemplateAsset) => {
    setTemplate(tpl)
    const nextColor = getDefaultTextColorForTemplate(tpl.id)
    setElements((prev) =>
      prev.map((el) =>
        el.type === 'column'
          ? { ...el, color: nextColor }
          : el.type === 'text' && el.label === 'Award Subtitle'
          ? {
              ...el,
              color: tpl.id === 'starter-obsidian-gold' ? '#f6e27a' : '#b45309',
            }
          : el
      )
    )
    notify('success', `Switched to ${tpl.name} template`)
  }

  const handleUploadSpreadsheet = async (file: File) => {
    try {
      const parsed = await parseSpreadsheetFile(file)
      setColumns(parsed.columns)
      setRows(parsed.rows)
      setSpreadsheetName(file.name)

      // Auto-map common column names for verification
      const nameCol =
        parsed.columns.find((c) => /name|student|participant|recipient/i.test(c)) ||
        parsed.columns[0] ||
        ''
      const emailCol = parsed.columns.find((c) => /email|mail/i.test(c)) || ''
      const prizeCol =
        parsed.columns.find((c) => /prize|rank|position|award|place/i.test(c)) || ''

      setMetadata((prev) => ({
        ...prev,
        nameColumn: prev.nameColumn || nameCol,
        emailColumn: prev.emailColumn || emailCol,
        prizeColumn: prev.prizeColumn || prizeCol,
      }))

      // Auto-create draggable shapes for every detected column so user can remove unwanted ones (e.g. Sr.No.)
      const textColor = template ? getDefaultTextColorForTemplate(template.id) : '#fafafa'
      const newColumnShapes: CanvasElement[] = parsed.columns.map((col, idx) => {
        const isNameCol = /name|student|participant/i.test(col)
        return {
          id: generateId(`col-${idx}`),
          type: 'column',
          label: col,
          columnKey: col,
          x: isNameCol ? 18 : 10 + (idx % 3) * 28,
          y: isNameCol ? 41 : 58 + Math.floor(idx / 3) * 10,
          width: isNameCol ? 64 : 24,
          height: isNameCol ? 10 : 7,
          fontSize: isNameCol ? 38 : 18,
          fontFamily: isNameCol ? 'times' : 'helvetica',
          fontWeight: isNameCol ? 'bold' : 'normal',
          fontStyle: 'normal',
          color: textColor,
          align: 'center',
          opacity: 1,
          rotation: 0,
        }
      })

      setElements((prev) => {
        const nonColumnElements = prev.filter((el) => el.type !== 'column')
        return [...nonColumnElements, ...newColumnShapes]
      })

      notify(
        'success',
        `Imported ${parsed.rows.length} rows & auto-detected ${parsed.columns.length} columns!`
      )
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to parse spreadsheet.')
    }
  }

  const handleAddManualColumn = (columnName: string) => {
    if (!columns.includes(columnName)) {
      setColumns((prev) => [...prev, columnName])
      setRows((prev) => prev.map((r) => ({ ...r, [columnName]: r[columnName] ?? '' })))
    }
    const exists = elements.some((el) => el.type === 'column' && el.columnKey === columnName)
    if (!exists) {
      const textColor = template ? getDefaultTextColorForTemplate(template.id) : '#fafafa'
      const newEl: CanvasElement = {
        id: generateId('col'),
        type: 'column',
        label: columnName,
        columnKey: columnName,
        x: 34,
        y: 55,
        width: 32,
        height: 8,
        fontSize: 20,
        fontFamily: 'helvetica',
        fontWeight: 'normal',
        fontStyle: 'normal',
        color: textColor,
        align: 'center',
        opacity: 1,
        rotation: 0,
      }
      setElements((prev) => [...prev, newEl])
      setSelectedId(newEl.id)
    }
    notify('success', `Added field: ${columnName}`)
  }

  const handleToggleColumnElement = (column: string) => {
    const existing = elements.find((el) => el.type === 'column' && el.columnKey === column)
    if (existing) {
      setElements((prev) => prev.filter((el) => el.id !== existing.id))
      if (selectedId === existing.id) setSelectedId(null)
    } else {
      const textColor = template ? getDefaultTextColorForTemplate(template.id) : '#fafafa'
      const isName = /name|student|participant/i.test(column)
      const newEl: CanvasElement = {
        id: generateId('col'),
        type: 'column',
        label: column,
        columnKey: column,
        x: isName ? 18 : 35,
        y: isName ? 41 : 58,
        width: isName ? 64 : 30,
        height: isName ? 10 : 7,
        fontSize: isName ? 38 : 18,
        fontFamily: isName ? 'times' : 'helvetica',
        fontWeight: isName ? 'bold' : 'normal',
        fontStyle: 'normal',
        color: textColor,
        align: 'center',
        opacity: 1,
        rotation: 0,
      }
      setElements((prev) => [...prev, newEl])
      setSelectedId(newEl.id)
    }
  }

  const handleAddTextElement = () => {
    const textColor = template ? getDefaultTextColorForTemplate(template.id) : '#fafafa'
    const newEl: CanvasElement = {
      id: generateId('txt'),
      type: 'text',
      label: 'Custom Text',
      text: metadata.competitionName || 'Edit text in Style tab',
      x: 28,
      y: 62,
      width: 44,
      height: 7,
      fontSize: 18,
      fontFamily: 'helvetica',
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: textColor,
      align: 'center',
      opacity: 1,
      rotation: 0,
    }
    setElements((prev) => [...prev, newEl])
    setSelectedId(newEl.id)
  }

  const handleAddQrElement = () => {
    const existingQr = elements.find((el) => el.type === 'qr')
    if (existingQr) {
      setSelectedId(existingQr.id)
      notify('success', 'QR Verify Code is already on canvas — selected it for you.')
      return
    }
    const newEl: CanvasElement = {
      id: generateId('qr'),
      type: 'qr',
      label: 'QR Verify Code',
      x: 76,
      y: 72,
      width: 11,
      height: 15.5,
      fontSize: 12,
      fontFamily: 'courier',
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: '#111827',
      align: 'center',
      opacity: 1,
      rotation: 0,
    }
    setElements((prev) => [...prev, newEl])
    setSelectedId(newEl.id)
  }

  const handleAddImageElement = async (type: 'signature' | 'stamp' | 'image', file?: File) => {
    let imageUrl: string | undefined
    let label = type === 'signature' ? 'Signature' : type === 'stamp' ? 'Official Stamp' : 'Image'

    if (file) {
      try {
        const asset = await loadImageFile(file)
        imageUrl = asset.dataUrl
        label = file.name.replace(/\.[^.]+$/, '')
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Failed to load image.')
        return
      }
    }

    const positionMap = {
      signature: { x: 14, y: 71, width: 18, height: 11 },
      stamp: { x: 43, y: 69, width: 14, height: 17 },
      image: { x: 10, y: 8, width: 12, height: 12 },
    }

    const newEl: CanvasElement = {
      id: generateId(type),
      type,
      label,
      imageUrl,
      ...positionMap[type],
      fontSize: 12,
      fontFamily: 'helvetica',
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: '#ffffff',
      align: 'center',
      opacity: type === 'stamp' ? 0.9 : 1,
      rotation: 0,
    }
    setElements((prev) => [...prev, newEl])
    setSelectedId(newEl.id)
    if (file) notify('success', `Imported ${type}: ${file.name}`)
  }

  const handleUploadImageForElement = async (elementId: string, file: File) => {
    try {
      const asset = await loadImageFile(file)
      setElements((prev) =>
        prev.map((el) =>
          el.id === elementId
            ? { ...el, imageUrl: asset.dataUrl, label: file.name.replace(/\.[^.]+$/, '') }
            : el
        )
      )
      notify('success', `Updated image: ${file.name}`)
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load image.')
    }
  }

  const handleUpdateElement = (id: string, patch: Partial<CanvasElement>) => {
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...patch } : el)))
  }

  const handleDeleteElement = (id: string) => {
    setElements((prev) => prev.filter((el) => el.id !== id))
    if (selectedId === id) setSelectedId(null)
  }

  const handleClearSpreadsheet = () => {
    setColumns([])
    setRows([])
    setSpreadsheetName(null)
    setElements((prev) => prev.filter((el) => el.type !== 'column'))
    notify('success', 'Spreadsheet data cleared')
  }

  const handleToggleRow = (rowId: string) => {
    setRows((prev) =>
      prev.map((r) => (r.__rowId === rowId ? { ...r, __selected: !r.__selected } : r))
    )
  }

  const handleSelectAllRows = (selected: boolean) => {
    setRows((prev) => prev.map((r) => ({ ...r, __selected: selected })))
  }

  const selectedCount = rows.filter((r) => r.__selected).length

  return (
    <div className="max-w-[1600px] mx-auto space-y-5 pb-10">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-mono shadow-2xl animate-in fade-in-0 slide-in-from-bottom-4 duration-200 ${
            toast.type === 'success'
              ? 'border-emerald-500/50 bg-emerald-950/95 text-emerald-200'
              : 'border-red-500/50 bg-red-950/95 text-red-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 text-red-400" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Studio Header */}
      <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between border-b border-zinc-800/80 pb-4 gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-mono font-black uppercase tracking-widest text-zinc-950">
              <Sparkles className="h-3 w-3" /> CertiSwift
            </span>
            <span className="text-[11px] font-mono text-zinc-500">
              Mass Certificate Studio · QR Authenticity Engine
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            {metadata.committeeName || 'CertiSwift Studio'}
          </h1>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => templateInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-mono text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Template</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGuides((g) => !g)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-mono transition-colors cursor-pointer ${
              showGuides
                ? 'border-sky-500/50 bg-sky-500/10 text-sky-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
            title="Toggle center alignment guides"
          >
            <Grid className="h-3.5 w-3.5" />
            <span>Guides</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLiveValues((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-mono transition-colors cursor-pointer ${
              showLiveValues
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
            title="Toggle between sample row values and column placeholders"
          >
            {showLiveValues ? (
              <ToggleRight className="h-4 w-4" />
            ) : (
              <ToggleLeft className="h-4 w-4" />
            )}
            <span>Sample Data</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPreviewOpen(true)}
            disabled={!template}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExportOpen(true)}
            disabled={!template}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-40 transition-colors shadow-lg cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              Export{rows.length > 0 ? ` (${selectedCount})` : ''}
            </span>
          </button>
        </div>
      </header>

      {/* Main Workspace Grid: Interactive Canvas + Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Interactive Canvas Workplace (8 cols) */}
        <div className="xl:col-span-8 space-y-4">
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/30 p-4 sm:p-6">
            <CertiSwiftCanvas
              template={template}
              elements={elements}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onUpdateElement={handleUpdateElement}
              onDeleteElement={handleDeleteElement}
              sampleRow={rows[0] || null}
              qrPreviewUrl={qrPreviewUrl}
              showLiveValues={showLiveValues}
              showGuides={showGuides}
              onUploadTemplateClick={() => templateInputRef.current?.click()}
            />
          </div>

          {/* Quick Status Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/30 p-3">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Template</div>
              <div className="text-xs font-bold text-white truncate mt-0.5">
                {template?.name || 'None'}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/30 p-3">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Excel / CSV</div>
              <div className="text-xs font-bold text-emerald-300 truncate mt-0.5 flex items-center gap-1">
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                <span>{rows.length > 0 ? `${rows.length} Students` : 'Not imported'}</span>
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/30 p-3">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Detected Columns</div>
              <div className="text-xs font-bold text-sky-300 mt-0.5">
                {columns.length} fields
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/30 p-3">
              <div className="text-[10px] font-mono uppercase text-zinc-500">QR Security</div>
              <div className="text-xs font-bold text-indigo-300 mt-0.5">
                {elements.some((e) => e.type === 'qr') ? 'Active on canvas' : 'Not added'}
              </div>
            </div>
          </div>
        </div>

        {/* Right Studio Sidebar (4 cols) */}
        <div className="xl:col-span-4 xl:sticky xl:top-0">
          <CertiSwiftSidebar
            template={template}
            onUploadTemplate={handleUploadTemplate}
            onSelectStarterTemplate={handleSelectStarterTemplate}
            columns={columns}
            rows={rows}
            spreadsheetName={spreadsheetName}
            onUploadSpreadsheet={handleUploadSpreadsheet}
            onAddManualColumn={handleAddManualColumn}
            onClearSpreadsheet={handleClearSpreadsheet}
            elements={elements}
            selectedElement={selectedElement}
            onSelectElement={setSelectedId}
            onToggleColumnElement={handleToggleColumnElement}
            onAddTextElement={handleAddTextElement}
            onAddQrElement={handleAddQrElement}
            onAddImageElement={handleAddImageElement}
            onUploadImageForElement={handleUploadImageForElement}
            onUpdateElement={handleUpdateElement}
            onDeleteElement={handleDeleteElement}
            metadata={metadata}
            onUpdateMetadata={(patch) => setMetadata((prev) => ({ ...prev, ...patch }))}
            templateInputRef={templateInputRef}
          />
        </div>
      </div>

      {/* Final Certificate Preview Modal */}
      <PreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        template={template}
        elements={elements}
        columns={columns}
        rows={rows}
        metadata={metadata}
        workspaceSlug={slug}
      />

      {/* Interactive Batch Export Modal (Checkboxes + ZIP of PDFs) */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        template={template}
        elements={elements}
        columns={columns}
        rows={rows}
        onToggleRow={handleToggleRow}
        onSelectAllRows={handleSelectAllRows}
        metadata={metadata}
        workspaceId={workspaceId}
        workspaceSlug={slug}
      />
    </div>
  )
}

export default function CertiSwiftPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm font-mono text-zinc-500">Loading CertiSwift Studio...</div>
      }
    >
      <CertiSwiftContent />
    </Suspense>
  )
}
