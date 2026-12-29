"use client"

import React, { use, useEffect, useState, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  ShieldCheck,
  ShieldAlert,
  Award,
  Building2,
  Calendar,
  User,
  Trophy,
  Hash,
  ArrowLeft,
  Loader2,
  CheckCircle2,
} from 'lucide-react'
import { Logo } from '../../../components/Logo'
import { supabase } from '../../../lib/supabase'
import {
  decodeVerificationPayload,
  getVerificationRecordLocally,
} from '../../dashboard/vault/components/CertiSwiftUtils'
import { VerificationPayload } from '../../dashboard/vault/components/types'

function VerifyContent({ code }: { code: string }) {
  const searchParams = useSearchParams()
  const encodedPayload = searchParams.get('p')

  const [record, setRecord] = useState<VerificationPayload | null>(null)
  const [source, setSource] = useState<'supabase' | 'registry' | 'qr' | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function verifyCertificate() {
      setLoading(true)
      const decodedCode = decodeURIComponent(code)

      // 1. Check embedded QR payload first for instant rich details
      const fromQr = encodedPayload ? decodeVerificationPayload(encodedPayload) : null

      // 2. Check local browser registry
      const fromLocal = getVerificationRecordLocally(decodedCode)

      // 3. Query Supabase certificates table if available
      let fromDb: VerificationPayload | null = null
      try {
        const { data } = await supabase
          .from('certificates')
          .select('recipient_name, recipient_email, event_title, verification_hash, issued_at')
          .eq('verification_hash', decodedCode)
          .maybeSingle()

        if (data) {
          fromDb = {
            code: data.verification_hash,
            competitionName: data.event_title,
            committeeName: fromQr?.committeeName || fromLocal?.committeeName || 'Elev8Ed Verified Committee',
            institutionName: fromQr?.institutionName || fromLocal?.institutionName || '',
            certificateType: fromQr?.certificateType || fromLocal?.certificateType || 'Official Credential',
            recipientName: data.recipient_name,
            recipientEmail: data.recipient_email,
            prize: fromQr?.prize || fromLocal?.prize,
            issueDate:
              fromQr?.issueDate ||
              fromLocal?.issueDate ||
              (data.issued_at ? data.issued_at.slice(0, 10) : ''),
            description: fromQr?.description || fromLocal?.description || '',
            details: fromQr?.details || fromLocal?.details || {},
            issuedAt: data.issued_at,
          }
        }
      } catch {
        // Gracefully fall back if Supabase table or RLS is not yet configured
      }

      if (!active) return

      if (fromDb) {
        setRecord(fromDb)
        setSource('supabase')
      } else if (fromLocal) {
        setRecord(fromLocal)
        setSource('registry')
      } else if (fromQr && fromQr.code === decodedCode) {
        setRecord(fromQr)
        setSource('qr')
      } else {
        setRecord(null)
        setSource(null)
      }
      setLoading(false)
    }

    verifyCertificate()
    return () => {
      active = false
    }
  }, [code, encodedPayload])

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
        <p className="text-xs font-mono text-zinc-400 uppercase tracking-widest">
          Verifying Certificate Authenticity...
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
            <Logo className="w-8 h-8 text-white" />
            <div>
              <div className="text-sm font-black tracking-tight">Elev8Ed</div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                CertiSwift Verification
              </div>
            </div>
          </Link>

          <Link
            href="/dashboard/vault"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-mono text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Open CertiSwift</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-12">
        {!record ? (
          <div className="rounded-2xl border border-red-900/60 bg-red-950/20 p-10 text-center space-y-4 shadow-2xl">
            <div className="mx-auto h-14 w-14 rounded-2xl border border-red-800/60 bg-red-950/60 flex items-center justify-center">
              <ShieldAlert className="h-8 w-8 text-red-400" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-black text-white">Certificate Not Found</h1>
              <p className="text-sm text-zinc-400 max-w-md mx-auto">
                No authentic certificate record matches ID{' '}
                <code className="rounded bg-zinc-900 px-2 py-0.5 text-xs font-mono text-red-300">
                  {decodeURIComponent(code)}
                </code>
                . Please verify the QR code or contact the issuing committee.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Authenticity Verified Hero Banner */}
            <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-emerald-950/50 via-zinc-950 to-zinc-950 p-6 sm:p-8 shadow-2xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/50 bg-emerald-500/15 px-3.5 py-1 text-xs font-mono font-bold uppercase tracking-wider text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Authentic & Legitimate</span>
                </div>
                <span className="text-[11px] font-mono text-zinc-400">
                  Source:{' '}
                  <span className="text-emerald-300">
                    {source === 'supabase'
                      ? 'Elev8Ed Cloud Registry'
                      : source === 'registry'
                      ? 'CertiSwift Registry'
                      : 'Cryptographic QR Payload'}
                  </span>
                </span>
              </div>

              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  {record.recipientName}
                </h1>
                <p className="text-sm text-zinc-300 mt-1">
                  This certificate is officially verified as authentic and legitimately issued for{' '}
                  <strong className="text-white">{record.competitionName}</strong>.
                </p>
              </div>
            </div>

            {/* Credential Details Card */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-sky-400">
                    <Award className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                      Competition / Event
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {record.competitionName}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-amber-400">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                      Issuing Committee
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {record.committeeName}
                      {record.institutionName ? (
                        <span className="block text-xs font-normal text-zinc-400">
                          {record.institutionName}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-emerald-400">
                    <Trophy className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                      Credential Type & Prize
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {record.certificateType}
                      {record.prize ? (
                        <span className="ml-2 rounded bg-amber-950 border border-amber-800/60 px-2 py-0.5 text-[10px] font-mono text-amber-300">
                          {record.prize}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-violet-400">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                      Date Issued
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {record.issueDate || new Date(record.issuedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-pink-400">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                      Recipient
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {record.recipientName}
                      {record.recipientEmail ? (
                        <span className="block text-xs font-mono font-normal text-zinc-400">
                          {record.recipientEmail}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-indigo-400">
                    <Hash className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                      Verification ID
                    </div>
                    <div className="text-sm font-mono font-bold text-indigo-300 mt-0.5">
                      {record.code}
                    </div>
                  </div>
                </div>
              </div>

              {record.description && (
                <div className="border-t border-zinc-800/80 pt-4">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-1">
                    Citation
                  </div>
                  <p className="text-sm text-zinc-300 leading-relaxed">{record.description}</p>
                </div>
              )}

              {/* Additional Spreadsheet Details */}
              {Object.keys(record.details || {}).length > 0 && (
                <div className="border-t border-zinc-800/80 pt-4 space-y-3">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    Verified Student Record Details
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {Object.entries(record.details).map(([key, value]) => (
                      <div
                        key={key}
                        className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3.5 py-2.5"
                      >
                        <div className="text-[10px] font-mono uppercase text-zinc-500">{key}</div>
                        <div className="text-xs font-mono font-semibold text-zinc-100 mt-0.5 break-words">
                          {value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-4 text-[11px] font-mono text-zinc-500">
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified by Elev8Ed CertiSwift Engine
                </span>
                <span>Issued {new Date(record.issuedAt).toLocaleString()}</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = use(params)
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 text-zinc-400 font-mono text-xs flex items-center justify-center">
          Loading verification portal...
        </div>
      }
    >
      <VerifyContent code={code} />
    </Suspense>
  )
}
