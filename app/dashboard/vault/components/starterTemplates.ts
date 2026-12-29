import { TemplateAsset } from './types'

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const CLASSIC_DARK_GOLD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 850" width="1200" height="850">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#09090b"/>
      <stop offset="100%" stop-color="#18181b"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f6e27a"/>
      <stop offset="50%" stop-color="#d4af37"/>
      <stop offset="100%" stop-color="#aa8220"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="850" fill="url(#bg)"/>
  <rect x="28" y="28" width="1144" height="794" fill="none" stroke="url(#gold)" stroke-width="4" rx="8"/>
  <rect x="44" y="44" width="1112" height="762" fill="none" stroke="#d4af37" stroke-width="1.2" opacity="0.55" rx="4"/>
  <g stroke="url(#gold)" stroke-width="3" fill="none">
    <path d="M56 110 L56 56 L110 56"/>
    <path d="M1144 110 L1144 56 L1090 56"/>
    <path d="M56 740 L56 794 L110 794"/>
    <path d="M1144 740 L1144 794 L1090 794"/>
  </g>
  <text x="600" y="128" text-anchor="middle" fill="#d4af37" font-family="Georgia, serif" font-size="18" letter-spacing="8">ELEV8ED OFFICIAL CREDENTIAL</text>
  <text x="600" y="205" text-anchor="middle" fill="#fafafa" font-family="Georgia, serif" font-size="56" font-weight="bold" letter-spacing="4">CERTIFICATE</text>
  <text x="600" y="245" text-anchor="middle" fill="#a1a1aa" font-family="Helvetica, Arial, sans-serif" font-size="20" letter-spacing="6">OF ACHIEVEMENT</text>
  <line x1="360" y1="274" x2="840" y2="274" stroke="url(#gold)" stroke-width="1.5" opacity="0.7"/>
  <text x="600" y="330" text-anchor="middle" fill="#a1a1aa" font-family="Georgia, serif" font-size="19" font-style="italic">This certificate is proudly presented to</text>
  <line x1="250" y1="455" x2="950" y2="455" stroke="#52525b" stroke-width="1.5"/>
  <text x="600" y="510" text-anchor="middle" fill="#d4d4d8" font-family="Helvetica, Arial, sans-serif" font-size="17">for demonstrating outstanding dedication and excellence in the event.</text>
  <line x1="160" y1="700" x2="390" y2="700" stroke="#71717a" stroke-width="1.2"/>
  <text x="275" y="726" text-anchor="middle" fill="#a1a1aa" font-family="Helvetica, Arial, sans-serif" font-size="13" letter-spacing="2">AUTHORIZED SIGNATORY</text>
  <text x="600" y="726" text-anchor="middle" fill="#71717a" font-family="Helvetica, Arial, sans-serif" font-size="12" letter-spacing="2">OFFICIAL SEAL</text>
  <text x="975" y="772" text-anchor="middle" fill="#71717a" font-family="monospace" font-size="11" letter-spacing="1">SCAN TO VERIFY</text>
</svg>`

const CLASSIC_IVORY_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 850" width="1200" height="850">
  <rect width="1200" height="850" fill="#fcfaf5"/>
  <rect x="26" y="26" width="1148" height="798" fill="none" stroke="#1f2937" stroke-width="6"/>
  <rect x="42" y="42" width="1116" height="766" fill="none" stroke="#b45309" stroke-width="2"/>
  <rect x="52" y="52" width="1096" height="746" fill="none" stroke="#d97706" stroke-width="0.8" opacity="0.5"/>
  <polygon points="0,0 190,0 0,190" fill="#18181b"/>
  <polygon points="1200,850 1010,850 1200,660" fill="#18181b"/>
  <polygon points="0,0 130,0 0,130" fill="#b45309" opacity="0.85"/>
  <polygon points="1200,850 1070,850 1200,720" fill="#b45309" opacity="0.85"/>
  <text x="600" y="132" text-anchor="middle" fill="#92400e" font-family="Helvetica, Arial, sans-serif" font-size="16" font-weight="bold" letter-spacing="6">CERTIFICATE OF EXCELLENCE</text>
  <text x="600" y="206" text-anchor="middle" fill="#18181b" font-family="Georgia, serif" font-size="56" font-weight="bold" letter-spacing="3">CERTIFICATE</text>
  <text x="600" y="246" text-anchor="middle" fill="#52525b" font-family="Helvetica, Arial, sans-serif" font-size="18" letter-spacing="6">OF PARTICIPATION &amp; MERIT</text>
  <line x1="390" y1="274" x2="810" y2="274" stroke="#b45309" stroke-width="2"/>
  <text x="600" y="330" text-anchor="middle" fill="#52525b" font-family="Georgia, serif" font-size="20" font-style="italic">This is to certify that</text>
  <line x1="250" y1="455" x2="950" y2="455" stroke="#a1a1aa" stroke-width="1.5"/>
  <text x="600" y="510" text-anchor="middle" fill="#3f3f46" font-family="Helvetica, Arial, sans-serif" font-size="17">has successfully participated and contributed with distinction.</text>
  <line x1="160" y1="700" x2="390" y2="700" stroke="#52525b" stroke-width="1.4"/>
  <text x="275" y="726" text-anchor="middle" fill="#3f3f46" font-family="Helvetica, Arial, sans-serif" font-size="13" font-weight="bold" letter-spacing="2">CHAIRPERSON / HEAD</text>
  <text x="600" y="726" text-anchor="middle" fill="#71717a" font-family="Helvetica, Arial, sans-serif" font-size="12" letter-spacing="2">OFFICIAL STAMP</text>
  <text x="975" y="772" text-anchor="middle" fill="#52525b" font-family="monospace" font-size="11" letter-spacing="1">VERIFY AUTHENTICITY</text>
</svg>`

const MODERN_SLATE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 850" width="1200" height="850">
  <defs>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0ea5e9"/>
      <stop offset="100%" stop-color="#6366f1"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="850" fill="#ffffff"/>
  <rect x="0" y="0" width="44" height="850" fill="url(#accent)"/>
  <rect x="44" y="0" width="10" height="850" fill="#0f172a"/>
  <rect x="86" y="42" width="1072" height="766" fill="none" stroke="#e2e8f0" stroke-width="2" rx="10"/>
  <circle cx="1110" cy="110" r="140" fill="#0ea5e9" opacity="0.06"/>
  <circle cx="1070" cy="760" r="120" fill="#6366f1" opacity="0.06"/>
  <text x="620" y="135" text-anchor="middle" fill="#0284c7" font-family="Helvetica, Arial, sans-serif" font-size="15" font-weight="bold" letter-spacing="6">OFFICIAL CREDENTIAL</text>
  <text x="620" y="210" text-anchor="middle" fill="#0f172a" font-family="Helvetica, Arial, sans-serif" font-size="52" font-weight="bold" letter-spacing="2">Certificate of Honor</text>
  <line x1="420" y1="244" x2="820" y2="244" stroke="url(#accent)" stroke-width="3"/>
  <text x="620" y="315" text-anchor="middle" fill="#64748b" font-family="Helvetica, Arial, sans-serif" font-size="18">Proudly awarded to</text>
  <line x1="270" y1="450" x2="970" y2="450" stroke="#cbd5e1" stroke-width="2"/>
  <text x="620" y="510" text-anchor="middle" fill="#475569" font-family="Helvetica, Arial, sans-serif" font-size="17">in recognition of remarkable performance and active participation.</text>
  <line x1="180" y1="700" x2="410" y2="700" stroke="#64748b" stroke-width="1.4"/>
  <text x="295" y="726" text-anchor="middle" fill="#475569" font-family="Helvetica, Arial, sans-serif" font-size="12" font-weight="bold" letter-spacing="2">AUTHORIZED SIGNATURE</text>
  <text x="620" y="726" text-anchor="middle" fill="#94a3b8" font-family="Helvetica, Arial, sans-serif" font-size="12" letter-spacing="2">COMMITTEE SEAL</text>
  <text x="985" y="772" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="11">SCAN QR TO VERIFY</text>
</svg>`

export const STARTER_TEMPLATES: TemplateAsset[] = [
  {
    id: 'starter-obsidian-gold',
    name: 'Obsidian Gold',
    dataUrl: svgToDataUrl(CLASSIC_DARK_GOLD_SVG),
    aspectRatio: 1200 / 850,
    width: 1200,
    height: 850,
  },
  {
    id: 'starter-ivory-classic',
    name: 'Ivory Classic',
    dataUrl: svgToDataUrl(CLASSIC_IVORY_SVG),
    aspectRatio: 1200 / 850,
    width: 1200,
    height: 850,
  },
  {
    id: 'starter-modern-slate',
    name: 'Modern Slate',
    dataUrl: svgToDataUrl(MODERN_SLATE_SVG),
    aspectRatio: 1200 / 850,
    width: 1200,
    height: 850,
  },
]

export function getDefaultTextColorForTemplate(templateId: string): string {
  if (templateId === 'starter-obsidian-gold') return '#fafafa'
  return '#111827'
}
