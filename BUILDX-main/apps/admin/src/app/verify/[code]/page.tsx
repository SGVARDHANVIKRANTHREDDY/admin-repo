import React from 'react';
import Link from 'next/link';
import { Award, Building2, Calendar, CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { getPublicCertificateVerification } from '@/lib/certificates';

export const dynamic = 'force-dynamic';

export default async function PublicVerifyCertificatePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const decodedCode = decodeURIComponent(code);
  const record = await getPublicCertificateVerification(decodedCode);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f4f7fc] px-4 py-12">
      <div className="w-full max-w-xl rounded-2xl border border-blue-200/80 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-blue-100 bg-gradient-to-r from-[#eef5ff] via-[#f6f9ff] to-[#e4efff] px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1a73e8] text-white font-bold shadow-xs">
              BX
            </span>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                BuildX Certificate Verification
              </h1>
              <p className="text-xs text-slate-500">
                Official Institutional Credential Registry
              </p>
            </div>
          </div>
          {record ? (
            record.validityStatus === 'Valid' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Verified Valid
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                <ShieldAlert className="h-4 w-4" />
                Revoked
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
              <XCircle className="h-4 w-4" />
              Not Found
            </span>
          )}
        </div>

        <div className="p-6">
          {!record ? (
            <div className="space-y-3 text-center py-6">
              <p className="text-sm font-semibold text-slate-900">
                No credential matches Certificate ID &ldquo;{decodedCode}&rdquo;.
              </p>
              <p className="text-xs text-slate-500">
                Verify the Certificate ID printed at the bottom of the PDF or scan the QR code again.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {record.validityStatus === 'Revoked' && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                  <p className="font-semibold">This certificate has been revoked.</p>
                  <p className="mt-0.5">
                    Revoked on {record.revokedAt}: {record.revocationReason || 'Administrative revocation'}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Certificate ID
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                    {record.certificateCode}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Validity Status
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-bold ${
                      record.validityStatus === 'Valid'
                        ? 'text-emerald-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {record.validityStatus}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Recipient Name
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {record.recipientName}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Certificate Category
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#1d4ed8]">
                    <Award className="h-3.5 w-3.5" />
                    {record.customCategoryLabel || record.category}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Event Name
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {record.eventName}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Issuing Organization
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-slate-700">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    {record.issuingOrganization}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Issue Date
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-slate-700">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {record.issueDate}
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 text-center">
                Personal contact details are intentionally omitted on public verification pages for student privacy.
              </p>
            </div>
          )}

          <div className="mt-5 flex justify-center border-t border-slate-100 pt-4">
            <Link
              href="/events"
              className="text-xs font-medium text-[#1a73e8] hover:underline"
            >
              Return to BuildX Console →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
