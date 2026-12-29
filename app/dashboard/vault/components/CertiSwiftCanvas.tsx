"use client"

import React, { useRef, useState, useEffect, useCallback } from 'react'
import { QrCode, Stamp, PenTool, ImageIcon, Type, TableProperties, Trash2, Move } from 'lucide-react'
import { CanvasElement, DataRow, TemplateAsset } from './types'

interface CertiSwiftCanvasProps {
  template: TemplateAsset | null
  elements: CanvasElement[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onUpdateElement: (id: string, patch: Partial<CanvasElement>) => void
  onDeleteElement: (id: string) => void
  sampleRow: DataRow | null
  qrPreviewUrl: string | null
  showLiveValues: boolean
  showGuides: boolean
  onUploadTemplateClick: () => void
}

type InteractionMode = 'drag' | 'resize'

interface ActiveInteraction {
  id: string
  mode: InteractionMode
  startClientX: number
  startClientY: number
  startX: number
  startY: number
  startWidth: number
  startHeight: number
  containerWidth: number
  containerHeight: number
}

const FONT_FAMILY_CSS: Record<CanvasElement['fontFamily'], string> = {
  helvetica: 'Inter, Helvetica, Arial, sans-serif',
  times: 'Georgia, "Times New Roman", serif',
  courier: '"Courier New", monospace',
}

export function CertiSwiftCanvas({
  template,
  elements,
  selectedId,
  onSelect,
  onUpdateElement,
  onDeleteElement,
  sampleRow,
  qrPreviewUrl,
  showLiveValues,
  showGuides,
  onUploadTemplateClick,
}: CertiSwiftCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const [interaction, setInteraction] = useState<ActiveInteraction | null>(null)
  const [canvasWidth, setCanvasWidth] = useState(800)

  // Track rendered canvas width so preview font sizes scale proportionally to PDF output
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setCanvasWidth(entry.contentRect.width)
        }
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [template])

  // Keyboard shortcuts: Delete removes selected element, Arrows nudge
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!selectedId) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      const current = elements.find((item) => item.id === selectedId)
      if (!current) return

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        onDeleteElement(selectedId)
        return
      }

      const step = e.shiftKey ? 2 : 0.4
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        onUpdateElement(selectedId, { x: Math.max(0, Number((current.x - step).toFixed(2))) })
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        onUpdateElement(selectedId, {
          x: Math.min(100 - current.width, Number((current.x + step).toFixed(2))),
        })
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        onUpdateElement(selectedId, { y: Math.max(0, Number((current.y - step).toFixed(2))) })
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        onUpdateElement(selectedId, {
          y: Math.min(100 - current.height, Number((current.y + step).toFixed(2))),
        })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedId, elements, onDeleteElement, onUpdateElement])

  const startInteraction = useCallback(
    (e: React.PointerEvent, el: CanvasElement, mode: InteractionMode) => {
      e.stopPropagation()
      onSelect(el.id)

      const container = canvasRef.current
      if (!container) return
      const rect = container.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)

      setInteraction({
        id: el.id,
        mode,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: el.x,
        startY: el.y,
        startWidth: el.width,
        startHeight: el.height,
        containerWidth: rect.width,
        containerHeight: rect.height,
      })
    },
    [onSelect]
  )

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!interaction) return
      const dxPct = ((e.clientX - interaction.startClientX) / interaction.containerWidth) * 100
      const dyPct = ((e.clientY - interaction.startClientY) / interaction.containerHeight) * 100

      if (interaction.mode === 'drag') {
        const nextX = Math.max(0, Math.min(100 - interaction.startWidth, interaction.startX + dxPct))
        const nextY = Math.max(0, Math.min(100 - interaction.startHeight, interaction.startY + dyPct))
        onUpdateElement(interaction.id, {
          x: Number(nextX.toFixed(2)),
          y: Number(nextY.toFixed(2)),
        })
      } else {
        const minW = 5
        const minH = 4
        const nextW = Math.max(minW, Math.min(100 - interaction.startX, interaction.startWidth + dxPct))
        const nextH = Math.max(minH, Math.min(100 - interaction.startY, interaction.startHeight + dyPct))
        onUpdateElement(interaction.id, {
          width: Number(nextW.toFixed(2)),
          height: Number(nextH.toFixed(2)),
        })
      }
    },
    [interaction, onUpdateElement]
  )

  const endInteraction = useCallback(() => {
    setInteraction(null)
  }, [])

  const getBadgeMeta = (type: CanvasElement['type']) => {
    switch (type) {
      case 'column':
        return { icon: TableProperties, color: 'bg-sky-500/90 text-white' }
      case 'text':
        return { icon: Type, color: 'bg-violet-500/90 text-white' }
      case 'signature':
        return { icon: PenTool, color: 'bg-emerald-500/90 text-white' }
      case 'stamp':
        return { icon: Stamp, color: 'bg-amber-500/90 text-zinc-950' }
      case 'qr':
        return { icon: QrCode, color: 'bg-indigo-500/90 text-white' }
      default:
        return { icon: ImageIcon, color: 'bg-pink-500/90 text-white' }
    }
  }

  const fontScale = canvasWidth / 800

  if (!template) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-800 bg-zinc-900/30 min-h-[460px] p-10 text-center space-y-4">
        <div className="h-14 w-14 rounded-2xl border border-zinc-800 bg-zinc-900 flex items-center justify-center text-zinc-400">
          <ImageIcon className="h-7 w-7" />
        </div>
        <div className="space-y-1 max-w-md">
          <h3 className="text-lg font-bold text-white">No Certificate Template Loaded</h3>
          <p className="text-xs font-mono text-zinc-400">
            Upload your PNG/JPG certificate template or pick one of the built-in starter templates in the sidebar to begin designing.
          </p>
        </div>
        <button
          type="button"
          onClick={onUploadTemplateClick}
          className="rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 transition-colors cursor-pointer"
        >
          Upload Template Image
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Canvas Container */}
      <div
        ref={canvasRef}
        onPointerDown={() => onSelect(null)}
        onPointerMove={handlePointerMove}
        onPointerUp={endInteraction}
        onPointerCancel={endInteraction}
        style={{ aspectRatio: `${template.aspectRatio}` }}
        className="relative w-full overflow-hidden rounded-xl border border-zinc-700/80 bg-zinc-950 shadow-2xl select-none touch-none"
      >
        {/* Background Certificate Template */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={template.dataUrl}
          alt={template.name}
          draggable={false}
          className="h-full w-full object-fill pointer-events-none select-none"
        />

        {/* Alignment Center Guides (when toggled) */}
        {showGuides && (
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 border-l border-dashed border-sky-400/40" />
            <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 border-t border-dashed border-sky-400/40" />
          </div>
        )}

        {/* Draggable & Resizable Elements */}
        {elements.map((el) => {
          const isSelected = el.id === selectedId
          const badge = getBadgeMeta(el.type)
          const BadgeIcon = badge.icon

          const displayText =
            el.type === 'column'
              ? showLiveValues && sampleRow && el.columnKey
                ? String(sampleRow[el.columnKey] ?? '')
                : `{${el.columnKey || el.label}}`
              : el.text || ''

          const justifyMap = {
            left: 'justify-start text-left',
            center: 'justify-center text-center',
            right: 'justify-end text-right',
          }

          return (
            <div
              key={el.id}
              onPointerDown={(e) => startInteraction(e, el, 'drag')}
              style={{
                left: `${el.x}%`,
                top: `${el.y}%`,
                width: `${el.width}%`,
                height: `${el.height}%`,
                opacity: el.opacity,
                transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
              }}
              className={`group absolute flex items-center transition-shadow cursor-grab active:cursor-grabbing ${
                isSelected
                  ? 'ring-2 ring-sky-400 bg-sky-500/10 z-30 shadow-lg'
                  : 'border border-dashed border-zinc-400/60 hover:border-sky-300 hover:bg-sky-500/5 z-10'
              } ${justifyMap[el.align]}`}
            >
              {/* Floating Label Pill when Selected or Hovered */}
              <div
                className={`absolute -top-6 left-0 flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono font-bold shadow whitespace-nowrap pointer-events-none transition-opacity ${
                  badge.color
                } ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
              >
                <BadgeIcon className="h-2.5 w-2.5" />
                <span>{el.label}</span>
              </div>

              {/* Quick Delete Button when Selected */}
              {isSelected && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    onDeleteElement(el.id)
                  }}
                  title="Delete element (Delete key)"
                  className="absolute -top-6 right-0 flex items-center justify-center rounded bg-red-600 p-1 text-white hover:bg-red-500 shadow cursor-pointer z-40"
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              )}

              {/* Content Renderer */}
              {(el.type === 'column' || el.type === 'text') && (
                <div
                  style={{
                    fontFamily: FONT_FAMILY_CSS[el.fontFamily],
                    fontSize: `${Math.max(8, el.fontSize * fontScale)}px`,
                    fontWeight: el.fontWeight,
                    fontStyle: el.fontStyle,
                    color: el.color,
                    lineHeight: 1.25,
                    textAlign: el.align,
                  }}
                  className="w-full px-1 overflow-hidden break-words pointer-events-none"
                >
                  {displayText || <span className="opacity-40 italic">Empty</span>}
                </div>
              )}

              {el.type === 'qr' && (
                <div className="h-full w-full bg-white p-1 flex items-center justify-center pointer-events-none shadow-sm">
                  {qrPreviewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrPreviewUrl}
                      alt="Verification QR"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-zinc-800 gap-0.5">
                      <QrCode className="h-6 w-6" />
                      <span className="text-[8px] font-mono font-bold">QR VERIFY</span>
                    </div>
                  )}
                </div>
              )}

              {(el.type === 'image' || el.type === 'signature' || el.type === 'stamp') && (
                <div className="h-full w-full flex items-center justify-center pointer-events-none overflow-hidden">
                  {el.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={el.imageUrl}
                      alt={el.label}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-zinc-400/80 bg-zinc-900/60 px-2 py-1 text-zinc-200 w-full h-full">
                      <BadgeIcon className="h-4 w-4 opacity-80" />
                      <span className="text-[9px] font-mono uppercase tracking-wider text-center leading-tight">
                        {el.type === 'signature'
                          ? 'Upload Sign'
                          : el.type === 'stamp'
                          ? 'Upload Stamp'
                          : 'Image'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Bottom-Right Resize Handle */}
              {isSelected && (
                <div
                  onPointerDown={(e) => startInteraction(e, el, 'resize')}
                  title="Drag to resize"
                  className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 rounded-sm bg-sky-400 border-2 border-zinc-950 shadow cursor-nwse-resize z-40"
                />
              )}
            </div>
          )
        })}
      </div>

      {/* Subtle Helper Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 px-1">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <Move className="h-3 w-3" /> Drag shapes to position
          </span>
          <span>Corner handle to resize</span>
          <span className="hidden sm:inline">Arrow keys nudge · Delete removes</span>
        </div>
        <span>
          {elements.length} {elements.length === 1 ? 'layer' : 'layers'} · {template.width}×{template.height}px
        </span>
      </div>
    </div>
  )
}
