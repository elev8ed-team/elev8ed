import * as XLSX from 'xlsx'
import QRCode from 'qrcode'
import { jsPDF } from 'jspdf'
import JSZip from 'jszip'
import {
  CanvasElement,
  CertificateMetadata,
  DataRow,
  TemplateAsset,
  VerificationPayload,
} from './types'

const STORAGE_KEY = 'elev8ed_certiswift_registry_v1'

export function generateId(prefix = 'el'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function generateVerificationCode(): string {
  const part1 = Math.random().toString(36).slice(2, 6).toUpperCase()
  const part2 = Math.random().toString(36).slice(2, 6).toUpperCase()
  const year = new Date().getFullYear()
  return `E8-${year}-${part1}-${part2}`
}

/**
 * Base64URL encode/decode UTF-8 JSON so QR verification URLs work
 * reliably even when opened without a backend or RLS policy.
 */
export function encodeVerificationPayload(payload: VerificationPayload): string {
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  bytes.forEach((b) => {
    binary += String.fromCharCode(b)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeVerificationPayload(encoded: string): VerificationPayload | null {
  try {
    let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    while (base64.length % 4) {
      base64 += '='
    }
    const binary = atob(base64)
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    const json = new TextDecoder().decode(bytes)
    return JSON.parse(json) as VerificationPayload
  } catch {
    return null
  }
}

export function buildVerificationPayload(
  row: DataRow,
  columns: string[],
  meta: CertificateMetadata,
  workspaceSlug?: string | null
): VerificationPayload {
  const details: Record<string, string> = {}
  for (const col of columns) {
    const val = row[col]
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      details[col] = String(val)
    }
  }

  const recipientName =
    (meta.nameColumn && row[meta.nameColumn] ? String(row[meta.nameColumn]) : '') ||
    (details[columns.find((c) => /name|student|participant/i.test(c)) || ''] ?? 'Recipient')

  const recipientEmail =
    (meta.emailColumn && row[meta.emailColumn] ? String(row[meta.emailColumn]) : '') ||
    details[columns.find((c) => /email|mail/i.test(c)) || ''] ||
    undefined

  const prize =
    (meta.prizeColumn && row[meta.prizeColumn] ? String(row[meta.prizeColumn]) : '') ||
    meta.defaultPrize ||
    undefined

  return {
    code: row.__verificationCode,
    competitionName: meta.competitionName || 'Official Event',
    committeeName: meta.committeeName || 'Elev8Ed Committee',
    institutionName: meta.institutionName || '',
    certificateType: meta.certificateType || 'Participation',
    recipientName,
    recipientEmail,
    prize,
    issueDate: meta.issueDate || new Date().toISOString().slice(0, 10),
    description: meta.description || '',
    details,
    issuedAt: new Date().toISOString(),
    workspaceSlug: workspaceSlug || null,
  }
}

export function buildVerificationUrl(payload: VerificationPayload): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://elev8ed.app'
  const compact = encodeVerificationPayload(payload)
  return `${origin}/verify/${encodeURIComponent(payload.code)}?p=${encodeURIComponent(compact)}`
}

export async function generateQrDataUrl(url: string, size = 320): Promise<string> {
  return QRCode.toDataURL(url, {
    width: size,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#111827',
      light: '#ffffff',
    },
  })
}

export function saveVerificationRecordsLocally(records: VerificationPayload[]): void {
  if (typeof window === 'undefined') return
  try {
    const existingRaw = localStorage.getItem(STORAGE_KEY)
    const map: Record<string, VerificationPayload> = existingRaw ? JSON.parse(existingRaw) : {}
    for (const rec of records) {
      map[rec.code] = rec
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function getVerificationRecordLocally(code: string): VerificationPayload | null {
  if (typeof window === 'undefined') return null
  try {
    const existingRaw = localStorage.getItem(STORAGE_KEY)
    if (!existingRaw) return null
    const map: Record<string, VerificationPayload> = JSON.parse(existingRaw)
    return map[code] || null
  } catch {
    return null
  }
}

/**
 * Parse an uploaded Excel (.xlsx, .xls) or CSV (.csv) file and auto-detect column headers.
 */
export async function parseSpreadsheetFile(file: File): Promise<{
  columns: string[]
  rows: DataRow[]
}> {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array' })
  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) {
    throw new Error('No sheets found in the uploaded file.')
  }
  const worksheet = workbook.Sheets[firstSheetName]
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: '',
    raw: false,
  })

  if (rawObjects.length === 0) {
    throw new Error('The uploaded spreadsheet appears to be empty.')
  }

  const columnSet = new Set<string>()
  rawObjects.forEach((obj) => {
    Object.keys(obj).forEach((key) => {
      const cleaned = key.trim()
      if (cleaned && !cleaned.startsWith('__EMPTY')) {
        columnSet.add(cleaned)
      }
    })
  })

  const columns = Array.from(columnSet)
  if (columns.length === 0) {
    throw new Error('Could not detect any valid column headers in the spreadsheet.')
  }

  const rows: DataRow[] = rawObjects
    .map((obj, idx) => {
      const row: DataRow = {
        __rowId: `row-${idx}-${Date.now().toString(36)}`,
        __selected: true,
        __verificationCode: generateVerificationCode(),
      }
      columns.forEach((col) => {
        const rawVal = obj[col]
        row[col] = rawVal !== undefined && rawVal !== null ? String(rawVal).trim() : ''
      })
      return row
    })
    .filter((row) => columns.some((col) => String(row[col] || '').trim() !== ''))

  return { columns, rows }
}

/**
 * Read an image file into a TemplateAsset with exact natural dimensions.
 */
export function loadImageFile(file: File): Promise<TemplateAsset> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read image file.'))
    reader.onload = () => {
      const dataUrl = String(reader.result)
      const img = new Image()
      img.onload = () => {
        resolve({
          id: generateId('img'),
          name: file.name,
          dataUrl,
          width: img.naturalWidth || 1200,
          height: img.naturalHeight || 850,
          aspectRatio: (img.naturalWidth || 1200) / (img.naturalHeight || 850),
        })
      }
      img.onerror = () => reject(new Error('Invalid image format.'))
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  })
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image for rendering'))
    img.src = src
  })
}

/**
 * Rasterize a single certificate to a high-resolution PNG Data URL via HTML5 Canvas,
 * ensuring SVG templates, transparent stamps/signatures, custom fonts, and QR codes
 * render identically to the preview.
 */
export async function renderCertificateToCanvasDataUrl(
  template: TemplateAsset,
  elements: CanvasElement[],
  row: DataRow | null,
  qrDataUrl: string | null,
  targetWidth = 1600
): Promise<{ dataUrl: string; width: number; height: number }> {
  const aspect = template.aspectRatio || 1200 / 850
  const width = targetWidth
  const height = Math.round(targetWidth / aspect)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not initialize canvas rendering context')

  // Fill white base just in case template has transparency
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)

  // Draw background template
  const bgImg = await loadHtmlImage(template.dataUrl)
  ctx.drawImage(bgImg, 0, 0, width, height)

  // Scale factor from an 800px reference editor canvas width
  const fontScale = width / 800

  for (const el of elements) {
    const xPx = (el.x / 100) * width
    const yPx = (el.y / 100) * height
    const wPx = (el.width / 100) * width
    const hPx = (el.height / 100) * height

    ctx.save()
    ctx.globalAlpha = el.opacity ?? 1

    if (el.rotation) {
      const cx = xPx + wPx / 2
      const cy = yPx + hPx / 2
      ctx.translate(cx, cy)
      ctx.rotate((el.rotation * Math.PI) / 180)
      ctx.translate(-cx, -cy)
    }

    if (el.type === 'column' || el.type === 'text') {
      const rawText =
        el.type === 'column'
          ? row && el.columnKey
            ? String(row[el.columnKey] ?? '')
            : `[${el.columnKey || el.label}]`
          : el.text || ''

      if (rawText.trim()) {
        const fontFamilyMap = {
          helvetica: 'Inter, Helvetica, Arial, sans-serif',
          times: 'Georgia, "Times New Roman", serif',
          courier: '"Courier New", monospace',
        }
        const scaledFontSize = Math.max(10, Math.round(el.fontSize * fontScale))
        ctx.font = `${el.fontStyle} ${el.fontWeight} ${scaledFontSize}px ${fontFamilyMap[el.fontFamily]}`
        ctx.fillStyle = el.color || '#111827'
        ctx.textBaseline = 'middle'

        let textX = xPx + wPx / 2
        if (el.align === 'left') {
          ctx.textAlign = 'left'
          textX = xPx + 4 * fontScale
        } else if (el.align === 'right') {
          ctx.textAlign = 'right'
          textX = xPx + wPx - 4 * fontScale
        } else {
          ctx.textAlign = 'center'
        }

        // Word-wrap lines cleanly inside the element box
        const maxLineWidth = Math.max(20, wPx - 8 * fontScale)
        const words = rawText.split(/\s+/)
        const lines: string[] = []
        let currentLine = ''

        for (const word of words) {
          const testLine = currentLine ? `${currentLine} ${word}` : word
          if (ctx.measureText(testLine).width > maxLineWidth && currentLine) {
            lines.push(currentLine)
            currentLine = word
          } else {
            currentLine = testLine
          }
        }
        if (currentLine) lines.push(currentLine)

        const lineHeight = scaledFontSize * 1.25
        const totalTextHeight = lines.length * lineHeight
        let startY = yPx + (hPx - totalTextHeight) / 2 + lineHeight / 2

        for (const line of lines) {
          ctx.fillText(line, textX, startY, maxLineWidth)
          startY += lineHeight
        }
      }
    } else if (el.type === 'qr') {
      if (qrDataUrl) {
        const qrImg = await loadHtmlImage(qrDataUrl)
        // White backing pad for clean scannability on dark templates
        const pad = 4 * fontScale
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(xPx, yPx, wPx, hPx)
        ctx.drawImage(qrImg, xPx + pad, yPx + pad, Math.max(10, wPx - pad * 2), Math.max(10, hPx - pad * 2))
      }
    } else if (el.imageUrl) {
      const img = await loadHtmlImage(el.imageUrl)
      // Preserve natural aspect ratio (object-contain) inside the dragged box
      const imgRatio = (img.naturalWidth || 1) / (img.naturalHeight || 1)
      const boxRatio = wPx / hPx
      let drawW = wPx
      let drawH = hPx
      let drawX = xPx
      let drawY = yPx
      if (imgRatio > boxRatio) {
        drawH = wPx / imgRatio
        drawY = yPx + (hPx - drawH) / 2
      } else {
        drawW = hPx * imgRatio
        drawX = xPx + (wPx - drawW) / 2
      }
      ctx.drawImage(img, drawX, drawY, drawW, drawH)
    }

    ctx.restore()
  }

  return {
    dataUrl: canvas.toDataURL('image/png', 0.95),
    width,
    height,
  }
}

export async function generateCertificatePdfBlob(
  template: TemplateAsset,
  elements: CanvasElement[],
  row: DataRow,
  qrDataUrl: string | null
): Promise<Blob> {
  const { dataUrl, width, height } = await renderCertificateToCanvasDataUrl(
    template,
    elements,
    row,
    qrDataUrl,
    1600
  )

  const orientation = width >= height ? 'landscape' : 'portrait'
  const pdf = new jsPDF({
    orientation,
    unit: 'px',
    format: [width, height],
    hotfixes: ['px_scaling'],
  })

  pdf.addImage(dataUrl, 'PNG', 0, 0, width, height, undefined, 'FAST')
  return pdf.output('blob')
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9_\-\s]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60) || 'certificate'
}

export async function generateZipFromBlobs(
  files: { filename: string; blob: Blob }[],
  onProgress?: (percent: number) => void
): Promise<Blob> {
  const zip = new JSZip()
  const usedNames = new Map<string, number>()

  for (const item of files) {
    let finalName = item.filename
    if (usedNames.has(finalName)) {
      const count = (usedNames.get(finalName) || 0) + 1
      usedNames.set(finalName, count)
      finalName = finalName.replace(/\.pdf$/i, `_${count}.pdf`)
    } else {
      usedNames.set(finalName, 1)
    }
    zip.file(finalName, item.blob)
  }

  return zip.generateAsync(
    { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 5 } },
    (metadata) => {
      if (onProgress) onProgress(Math.round(metadata.percent))
    }
  )
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
