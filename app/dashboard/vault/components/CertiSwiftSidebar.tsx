"use client"

import React, { useRef, useState } from 'react'
import {
  Upload,
  FileSpreadsheet,
  TableProperties,
  Type,
  Stamp,
  PenTool,
  QrCode,
  ImageIcon,
  Trash2,
  Plus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Layers,
  Sliders,
  Info,
  FolderOpen,
  Check,
  X,
} from 'lucide-react'
import {
  CanvasElement,
  CertificateMetadata,
  CertificateType,
  DataRow,
  TemplateAsset,
} from './types'
import { STARTER_TEMPLATES } from './starterTemplates'

type SidebarTab = 'fields' | 'assets' | 'event' | 'style'

interface CertiSwiftSidebarProps {
  template: TemplateAsset | null
  onUploadTemplate: (file: File) => void
  onSelectStarterTemplate: (tpl: TemplateAsset) => void
  columns: string[]
  rows: DataRow[]
  spreadsheetName: string | null
  onUploadSpreadsheet: (file: File) => void
  onAddManualColumn: (columnName: string) => void
  onClearSpreadsheet: () => void
  elements: CanvasElement[]
  selectedElement: CanvasElement | null
  onSelectElement: (id: string | null) => void
  onToggleColumnElement: (column: string) => void
  onAddTextElement: () => void
  onAddQrElement: () => void
  onAddImageElement: (type: 'signature' | 'stamp' | 'image', file?: File) => void
  onUploadImageForElement: (elementId: string, file: File) => void
  onUpdateElement: (id: string, patch: Partial<CanvasElement>) => void
  onDeleteElement: (id: string) => void
  metadata: CertificateMetadata
  onUpdateMetadata: (patch: Partial<CertificateMetadata>) => void
  templateInputRef: React.RefObject<HTMLInputElement | null>
}

const CERTIFICATE_TYPES: CertificateType[] = [
  'Participation',
  'Winner',
  'Merit',
  'Appreciation',
  'Completion',
]

export function CertiSwiftSidebar({
  template,
  onUploadTemplate,
  onSelectStarterTemplate,
  columns,
  rows,
  spreadsheetName,
  onUploadSpreadsheet,
  onAddManualColumn,
  onClearSpreadsheet,
  elements,
  selectedElement,
  onSelectElement,
  onToggleColumnElement,
  onAddTextElement,
  onAddQrElement,
  onAddImageElement,
  onUploadImageForElement,
  onUpdateElement,
  onDeleteElement,
  metadata,
  onUpdateMetadata,
  templateInputRef,
}: CertiSwiftSidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>('fields')
  const [newColName, setNewColName] = useState('')

  const excelInputRef = useRef<HTMLInputElement>(null)
  const signatureInputRef = useRef<HTMLInputElement>(null)
  const stampInputRef = useRef<HTMLInputElement>(null)
  const extraImageInputRef = useRef<HTMLInputElement>(null)
  const replaceElementImageRef = useRef<HTMLInputElement>(null)

  const handleAddColumnSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newColName.trim()
    if (!trimmed) return
    onAddManualColumn(trimmed)
    setNewColName('')
  }

  const tabs: { id: SidebarTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'fields', label: 'Fields', icon: Layers },
    { id: 'assets', label: 'Assets', icon: FolderOpen },
    { id: 'event', label: 'Event', icon: Info },
    { id: 'style', label: 'Style', icon: Sliders },
  ]

  const activeColumnKeys = new Set(
    elements.filter((el) => el.type === 'column' && el.columnKey).map((el) => el.columnKey!)
  )

  return (
    <aside className="flex flex-col rounded-2xl border border-zinc-800/80 bg-zinc-900/40 overflow-hidden h-full max-h-[calc(100vh-140px)]">
      {/* Hidden File Inputs */}
      <input
        ref={templateInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onUploadTemplate(f)
          e.target.value = ''
        }}
      />
      <input
        ref={excelInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onUploadSpreadsheet(f)
          e.target.value = ''
        }}
      />
      <input
        ref={signatureInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onAddImageElement('signature', f)
          e.target.value = ''
        }}
      />
      <input
        ref={stampInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onAddImageElement('stamp', f)
          e.target.value = ''
        }}
      />
      <input
        ref={extraImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onAddImageElement('image', f)
          e.target.value = ''
        }}
      />
      <input
        ref={replaceElementImageRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f && selectedElement) onUploadImageForElement(selectedElement.id, f)
          e.target.value = ''
        }}
      />

      {/* Sidebar Tab Navigation */}
      <div className="grid grid-cols-4 border-b border-zinc-800/80 bg-zinc-950/60 p-1 gap-1 shrink-0">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg py-2 text-[10px] font-mono uppercase tracking-wider transition-all cursor-pointer ${
                isActive
                  ? 'bg-white text-zinc-950 font-bold shadow-sm'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Scrollable Tab Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* ================= TAB 1: FIELDS & SHAPES ================= */}
        {activeTab === 'fields' && (
          <>
            {/* Quick Add Elements */}
            <div className="space-y-2">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                Add Shapes & Elements
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onAddTextElement}
                  className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-2 text-[11px] font-mono text-zinc-200 hover:border-zinc-600 hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  <Type className="h-3.5 w-3.5 text-violet-400" />
                  <span>Text Box</span>
                </button>
                <button
                  type="button"
                  onClick={onAddQrElement}
                  className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-2 text-[11px] font-mono text-zinc-200 hover:border-zinc-600 hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  <QrCode className="h-3.5 w-3.5 text-indigo-400" />
                  <span>QR Verify</span>
                </button>
                <button
                  type="button"
                  onClick={() => signatureInputRef.current?.click()}
                  className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-2 text-[11px] font-mono text-zinc-200 hover:border-zinc-600 hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  <PenTool className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Signature</span>
                </button>
                <button
                  type="button"
                  onClick={() => stampInputRef.current?.click()}
                  className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-2 text-[11px] font-mono text-zinc-200 hover:border-zinc-600 hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  <Stamp className="h-3.5 w-3.5 text-amber-400" />
                  <span>Stamp / Seal</span>
                </button>
                <button
                  type="button"
                  onClick={() => extraImageInputRef.current?.click()}
                  className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-950/50 px-3 py-2 text-[11px] font-mono text-zinc-300 hover:border-zinc-500 hover:text-white transition-colors cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-pink-400" />
                  <span>Import Custom Logo / Image</span>
                </button>
              </div>
            </div>

            {/* Auto-Detected Spreadsheet Columns */}
            <div className="space-y-2.5 border-t border-zinc-800/80 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                  Detected Data Columns
                </span>
                <button
                  type="button"
                  onClick={() => excelInputRef.current?.click()}
                  className="flex items-center gap-1 text-[10px] font-mono text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  <Upload className="h-3 w-3" /> Import
                </button>
              </div>

              {columns.length === 0 ? (
                <button
                  type="button"
                  onClick={() => excelInputRef.current?.click()}
                  className="w-full flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-700 bg-zinc-950/50 p-4 text-center hover:border-sky-500/60 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="h-5 w-5 text-emerald-400" />
                  <span className="text-xs font-semibold text-zinc-200">
                    Import Excel / CSV
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">
                    Auto-detects columns like Name, Division, Grade, Prize
                  </span>
                </button>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-mono text-zinc-500">
                    Click a column to toggle its draggable shape on the canvas:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {columns.map((col) => {
                      const isOnCanvas = activeColumnKeys.has(col)
                      return (
                        <button
                          key={col}
                          type="button"
                          onClick={() => onToggleColumnElement(col)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono transition-all cursor-pointer ${
                            isOnCanvas
                              ? 'border-sky-500/60 bg-sky-500/15 text-sky-200 font-semibold'
                              : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                          }`}
                        >
                          {isOnCanvas ? (
                            <Check className="h-3 w-3 text-sky-400" />
                          ) : (
                            <Plus className="h-3 w-3 text-zinc-500" />
                          )}
                          <span>{col}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Add Custom Detail Field Manually */}
              <form onSubmit={handleAddColumnSubmit} className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="Add custom field (e.g. Roll No)"
                  className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-[11px] font-mono text-white hover:bg-zinc-700 cursor-pointer"
                >
                  + Add
                </button>
              </form>
            </div>

            {/* Active Layers List */}
            <div className="space-y-2 border-t border-zinc-800/80 pt-4">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                Canvas Layers ({elements.length})
              </div>
              {elements.length === 0 ? (
                <p className="text-[11px] font-mono text-zinc-500">
                  No shapes on canvas yet. Add one above.
                </p>
              ) : (
                <div className="space-y-1">
                  {elements.map((el) => {
                    const isSelected = selectedElement?.id === el.id
                    return (
                      <div
                        key={el.id}
                        onClick={() => {
                          onSelectElement(el.id)
                          setActiveTab('style')
                        }}
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-mono cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-sky-500/70 bg-sky-500/10 text-white'
                            : 'border-zinc-800/80 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <TableProperties className="h-3 w-3 shrink-0 text-zinc-500" />
                          <span className="truncate">{el.label}</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onDeleteElement(el.id)
                          }}
                          className="text-zinc-500 hover:text-red-400 p-0.5 cursor-pointer"
                          title="Delete layer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* ================= TAB 2: ASSETS & IMPORTS ================= */}
        {activeTab === 'assets' && (
          <>
            {/* Template Upload */}
            <div className="space-y-2.5">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                Certificate Template
              </div>
              <button
                type="button"
                onClick={() => templateInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{template ? 'Replace Template Image' : 'Upload Template Image'}</span>
              </button>

              <div className="text-[10px] font-mono text-zinc-500 pt-1">
                Or choose a starter template:
              </div>
              <div className="grid grid-cols-3 gap-2">
                {STARTER_TEMPLATES.map((tpl) => {
                  const active = template?.id === tpl.id
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onSelectStarterTemplate(tpl)}
                      className={`group rounded-lg border overflow-hidden text-left transition-all cursor-pointer ${
                        active ? 'border-white ring-1 ring-white' : 'border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tpl.dataUrl}
                        alt={tpl.name}
                        className="w-full aspect-[1200/850] object-cover"
                      />
                      <div className="bg-zinc-950 px-1.5 py-1 text-[9px] font-mono text-zinc-300 truncate">
                        {tpl.name}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Excel / CSV Data Source */}
            <div className="space-y-2.5 border-t border-zinc-800/80 pt-4">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                Recipient List (Excel / CSV)
              </div>
              <button
                type="button"
                onClick={() => excelInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/40 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{spreadsheetName ? 'Replace Spreadsheet' : 'Import Excel / CSV File'}</span>
              </button>

              {spreadsheetName && (
                <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-2 text-[11px] font-mono">
                  <div className="truncate">
                    <div className="text-zinc-200 truncate">{spreadsheetName}</div>
                    <div className="text-[10px] text-zinc-500">
                      {rows.length} rows · {columns.length} columns
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClearSpreadsheet}
                    className="text-zinc-500 hover:text-red-400 p-1 cursor-pointer"
                    title="Clear spreadsheet"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Stamp & Signature Uploaders */}
            <div className="space-y-2.5 border-t border-zinc-800/80 pt-4">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                Signatures, Stamps & Logos
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => signatureInputRef.current?.click()}
                  className="w-full flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2.5 text-xs font-mono text-zinc-200 hover:border-emerald-500/50 transition-colors cursor-pointer"
                >
                  <PenTool className="h-4 w-4 text-emerald-400" />
                  <div className="text-left">
                    <div className="font-semibold">Import Signature Image</div>
                    <div className="text-[9px] text-zinc-500">PNG with transparent background works best</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => stampInputRef.current?.click()}
                  className="w-full flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2.5 text-xs font-mono text-zinc-200 hover:border-amber-500/50 transition-colors cursor-pointer"
                >
                  <Stamp className="h-4 w-4 text-amber-400" />
                  <div className="text-left">
                    <div className="font-semibold">Import Stamp / Seal Image</div>
                    <div className="text-[9px] text-zinc-500">Official college or committee stamp</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => extraImageInputRef.current?.click()}
                  className="w-full flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2.5 text-xs font-mono text-zinc-200 hover:border-pink-500/50 transition-colors cursor-pointer"
                >
                  <ImageIcon className="h-4 w-4 text-pink-400" />
                  <div className="text-left">
                    <div className="font-semibold">Import Sponsor / Club Logo</div>
                    <div className="text-[9px] text-zinc-500">PNG, JPG, WebP, or SVG</div>
                  </div>
                </button>
              </div>
            </div>
          </>
        )}

        {/* ================= TAB 3: EVENT & VERIFICATION METADATA ================= */}
        {activeTab === 'event' && (
          <div className="space-y-3.5">
            <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-3 text-[11px] font-mono text-indigo-200">
              These details are embedded in every certificate&apos;s unique QR verification page inside Elev8Ed.
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                Competition / Event Name *
              </label>
              <input
                type="text"
                value={metadata.competitionName}
                onChange={(e) => onUpdateMetadata({ competitionName: e.target.value })}
                placeholder="e.g. National CodeSprint 2026"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                Committee / Organization *
              </label>
              <input
                type="text"
                value={metadata.committeeName}
                onChange={(e) => onUpdateMetadata({ committeeName: e.target.value })}
                placeholder="e.g. ACM Student Chapter"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                College / Institution
              </label>
              <input
                type="text"
                value={metadata.institutionName}
                onChange={(e) => onUpdateMetadata({ institutionName: e.target.value })}
                placeholder="e.g. IIT Bombay"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  Certificate Type
                </label>
                <select
                  value={metadata.certificateType}
                  onChange={(e) =>
                    onUpdateMetadata({ certificateType: e.target.value as CertificateType })
                  }
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
                >
                  {CERTIFICATE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  Issue Date
                </label>
                <input
                  type="date"
                  value={metadata.issueDate}
                  onChange={(e) => onUpdateMetadata({ issueDate: e.target.value })}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-zinc-600 [color-scheme:dark]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                Default Prize / Award Label
              </label>
              <input
                type="text"
                value={metadata.defaultPrize}
                onChange={(e) => onUpdateMetadata({ defaultPrize: e.target.value })}
                placeholder="e.g. 1st Place / Certificate of Participation"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                Description / Citation
              </label>
              <textarea
                rows={2}
                value={metadata.description}
                onChange={(e) => onUpdateMetadata({ description: e.target.value })}
                placeholder="Displayed on the authenticity verification page..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-zinc-600 resize-none"
              />
            </div>

            {columns.length > 0 && (
              <div className="space-y-2.5 border-t border-zinc-800/80 pt-3">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                  Column Mapping (for QR Verification)
                </div>
                <div className="space-y-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-zinc-500">Student Name Column</label>
                    <select
                      value={metadata.nameColumn}
                      onChange={(e) => onUpdateMetadata({ nameColumn: e.target.value })}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">Auto-detect</option>
                      {columns.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-zinc-500">Email Column (Optional)</label>
                    <select
                      value={metadata.emailColumn}
                      onChange={(e) => onUpdateMetadata({ emailColumn: e.target.value })}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">None</option>
                      {columns.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-zinc-500">Prize / Rank Column (Optional)</label>
                    <select
                      value={metadata.prizeColumn}
                      onChange={(e) => onUpdateMetadata({ prizeColumn: e.target.value })}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">Use default label</option>
                      {columns.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 4: SELECTED ELEMENT STYLE ================= */}
        {activeTab === 'style' && (
          <>
            {!selectedElement ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 p-6 text-center space-y-2">
                <Sliders className="h-5 w-5 text-zinc-600" />
                <p className="text-xs font-mono text-zinc-400">
                  Click any shape on the canvas to customize its font, color, size, alignment, or position.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-sky-400">
                      {selectedElement.type} element
                    </div>
                    <div className="text-sm font-bold text-white truncate max-w-[190px]">
                      {selectedElement.label}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteElement(selectedElement.id)}
                    className="rounded-lg border border-red-900/50 bg-red-950/30 p-1.5 text-red-400 hover:bg-red-900/50 cursor-pointer"
                    title="Delete element"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Editable Static Text */}
                {selectedElement.type === 'text' && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-zinc-400">
                      Text Content
                    </label>
                    <textarea
                      rows={2}
                      value={selectedElement.text || ''}
                      onChange={(e) =>
                        onUpdateElement(selectedElement.id, { text: e.target.value })
                      }
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-zinc-600 resize-none"
                    />
                  </div>
                )}

                {/* Upload/Replace Image for Image/Signature/Stamp */}
                {(selectedElement.type === 'image' ||
                  selectedElement.type === 'signature' ||
                  selectedElement.type === 'stamp') && (
                  <button
                    type="button"
                    onClick={() => replaceElementImageRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-mono text-zinc-200 hover:border-zinc-500 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{selectedElement.imageUrl ? 'Replace Image' : 'Upload Image'}</span>
                  </button>
                )}

                {/* Typography Controls */}
                {(selectedElement.type === 'column' || selectedElement.type === 'text') && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono uppercase text-zinc-400">Font</label>
                        <select
                          value={selectedElement.fontFamily}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, {
                              fontFamily: e.target.value as CanvasElement['fontFamily'],
                            })
                          }
                          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-xs text-white"
                        >
                          <option value="helvetica">Sans-Serif</option>
                          <option value="times">Serif (Classic)</option>
                          <option value="courier">Monospace</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono uppercase text-zinc-400">
                          Size ({selectedElement.fontSize}px)
                        </label>
                        <input
                          type="number"
                          min={8}
                          max={96}
                          value={selectedElement.fontSize}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, {
                              fontSize: Math.max(8, Math.min(96, Number(e.target.value) || 16)),
                            })
                          }
                          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>

                    {/* Bold, Italic, Align */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateElement(selectedElement.id, {
                              fontWeight: selectedElement.fontWeight === 'bold' ? 'normal' : 'bold',
                            })
                          }
                          className={`rounded-lg border p-2 cursor-pointer ${
                            selectedElement.fontWeight === 'bold'
                              ? 'border-white bg-white text-zinc-950'
                              : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Bold className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateElement(selectedElement.id, {
                              fontStyle: selectedElement.fontStyle === 'italic' ? 'normal' : 'italic',
                            })
                          }
                          className={`rounded-lg border p-2 cursor-pointer ${
                            selectedElement.fontStyle === 'italic'
                              ? 'border-white bg-white text-zinc-950'
                              : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Italic className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex gap-1">
                        {(['left', 'center', 'right'] as const).map((a) => {
                          const Icon =
                            a === 'left' ? AlignLeft : a === 'center' ? AlignCenter : AlignRight
                          return (
                            <button
                              key={a}
                              type="button"
                              onClick={() => onUpdateElement(selectedElement.id, { align: a })}
                              className={`rounded-lg border p-2 cursor-pointer ${
                                selectedElement.align === a
                                  ? 'border-white bg-white text-zinc-950'
                                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Text Color */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono uppercase text-zinc-400">
                        Text Color
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={selectedElement.color}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, { color: e.target.value })
                          }
                          className="h-8 w-10 rounded border border-zinc-700 bg-zinc-950 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={selectedElement.color}
                          onChange={(e) =>
                            onUpdateElement(selectedElement.id, { color: e.target.value })
                          }
                          className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-mono text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Opacity & Rotation */}
                <div className="space-y-3 border-t border-zinc-800/80 pt-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                      <span>OPACITY</span>
                      <span>{Math.round(selectedElement.opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={selectedElement.opacity}
                      onChange={(e) =>
                        onUpdateElement(selectedElement.id, { opacity: Number(e.target.value) })
                      }
                      className="w-full accent-sky-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                      <span>ROTATION</span>
                      <span>{selectedElement.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      step={1}
                      value={selectedElement.rotation}
                      onChange={(e) =>
                        onUpdateElement(selectedElement.id, { rotation: Number(e.target.value) })
                      }
                      className="w-full accent-sky-400"
                    />
                  </div>
                </div>

                {/* Quick Center Horizontally */}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateElement(selectedElement.id, {
                      x: Number(((100 - selectedElement.width) / 2).toFixed(2)),
                    })
                  }
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 text-[11px] font-mono text-zinc-300 hover:border-zinc-600 hover:text-white cursor-pointer"
                >
                  Center Horizontally on Template
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  )
}
