import { requireAccess } from "@buildx/auth/server";
import { linkedInAddToProfileUrl } from "@buildx/certificates";
import { createClient } from "@buildx/db/server";
import { PageHeader } from "@buildx/ui/blocks/page-header";
import { EmptyState } from "@buildx/ui/blocks/states";
import { Badge } from "@buildx/ui/components/badge";
import { Button } from "@buildx/ui/components/button";
import { formatDate } from "@buildx/utils";
import { Award, ExternalLink, Share2 } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Certificates" };

function safeExternalUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export default async function CertificatesPage() {
  const access = await requireAccess();
  const { data: certs, error } = await (
    await createClient()
  )
    .from("buildx_certificates")
    .select(
      "id, certificate_number, certificate_title, issuing_organization, issued_at, status, certificate_url",
    )
    .eq("student_id", access.userId)
    .order("issued_at", { ascending: false });
  if (error) throw error;

  return (
    <div className="max-w-4xl">
      <PageHeader title="Certificates" description="Certificates issued to your student profile." />
      {certs.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No certificates yet"
          description="Ship a project or attend an event to earn one."
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {certs.map((c) => {
            const url = safeExternalUrl(c.certificate_url);
            return (
              <li
                key={c.id}
                className="bg-card shadow-card flex flex-col gap-3 rounded-xl border p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{c.certificate_title}</p>
                  {c.status === "revoked" ? (
                    <Badge variant="danger">Revoked</Badge>
                  ) : (
                    <Badge variant="success">{c.status}</Badge>
                  )}
                </div>
                <p className="text-muted-foreground text-sm">
                  Issued {formatDate(c.issued_at)} ·{" "}
                  <span className="font-mono">{c.certificate_number}</span>
                </p>
                {c.issuing_organization ? (
                  <p className="text-muted-foreground text-sm">{c.issuing_organization}</p>
                ) : null}
                <div className="mt-auto flex flex-wrap gap-2">
                  {url ? (
                    <Button asChild size="sm" variant="outline">
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="size-4" aria-hidden /> Open certificate
                      </a>
                    </Button>
                  ) : null}
                  {url && c.status !== "revoked" ? (
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={linkedInAddToProfileUrl({
                          name: c.certificate_title,
                          code: c.certificate_number,
                          issuedAt: c.issued_at,
                          url,
                          organizationName: c.issuing_organization ?? undefined,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Share2 className="size-4" aria-hidden /> Add to LinkedIn
                      </a>
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
