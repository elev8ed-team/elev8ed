export type ElementType = 'column' | 'text' | 'image' | 'signature' | 'stamp' | 'qr'

export type TextAlign = 'left' | 'center' | 'right'

export interface CanvasElement {
  id: string
  type: ElementType
  label: string
  /** For type === 'column', the exact Excel/CSV column header name */
  columnKey?: string
  /** For type === 'text', static text content */
  text?: string
  /** For image / signature / stamp, data URL (base64) */
  imageUrl?: string
  /** Position and size as percentages (0..100) relative to template canvas */
  x: number
  y: number
  width: number
  height: number
  /** Typography styling (for column / text elements) */
  fontSize: number
  fontFamily: 'helvetica' | 'times' | 'courier'
  fontWeight: 'normal' | 'bold'
  fontStyle: 'normal' | 'italic'
  color: string
  align: TextAlign
  /** Visual styling */
  opacity: number
  rotation: number
  /** Show subtle guide outline in editor mode (never shown in preview/PDF) */
  showBorderInEditor?: boolean
}

export type CertificateType = 'Participation' | 'Winner' | 'Merit' | 'Appreciation' | 'Completion'

export interface CertificateMetadata {
  competitionName: string
  committeeName: string
  institutionName: string
  certificateType: CertificateType
  defaultPrize: string
  issueDate: string
  description: string
  /** Optional mapped column keys for verification page */
  nameColumn: string
  emailColumn: string
  prizeColumn: string
}

export interface DataRow {
  __rowId: string
  __selected: boolean
  __verificationCode: string
  [column: string]: string | boolean
}

export interface TemplateAsset {
  id: string
  name: string
  dataUrl: string
  aspectRatio: number // width / height
  width: number
  height: number
}

export interface VerificationPayload {
  code: string
  competitionName: string
  committeeName: string
  institutionName: string
  certificateType: string
  recipientName: string
  recipientEmail?: string
  prize?: string
  issueDate: string
  description?: string
  details: Record<string, string>
  issuedAt: string
  workspaceSlug?: string | null
}

export interface ExportProgress {
  status: 'idle' | 'generating' | 'zipping' | 'saving' | 'done' | 'error'
  current: number
  total: number
  currentLabel: string
  message: string
}
