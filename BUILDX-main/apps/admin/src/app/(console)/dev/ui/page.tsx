import { PageHeader } from "@buildx/ui/blocks/page-header";
import { StatCard } from "@buildx/ui/blocks/stat-card";
import { EmptyState, ErrorState, PageSkeleton } from "@buildx/ui/blocks/states";
import { StatusBadge } from "@buildx/ui/blocks/status-badge";
import { Timeline } from "@buildx/ui/blocks/timeline";
import { Badge } from "@buildx/ui/components/badge";
import { Button } from "@buildx/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@buildx/ui/components/card";
import { FormField } from "@buildx/ui/components/form-field";
import { Input } from "@buildx/ui/components/input";
import { PROJECT_STATUSES } from "@buildx/validators";
import { Rocket } from "lucide-react";
import { notFound } from "next/navigation";

/** Living style guide for @buildx/ui (development only). */
export default function UiGallery() {
  if (process.env.NODE_ENV === "production") notFound();
  const section = (title: string, children: React.ReactNode) => (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-start gap-3">{children}</CardContent>
    </Card>
  );
  return (
    <div className="grid gap-6">
      <PageHeader
        title="UI gallery"
        description="Every shared primitive and block, in light and dark. Toggle the theme in the top bar."
      />
      {section(
        "Buttons",
        (["default", "secondary", "outline", "ghost", "destructive", "link"] as const).map((v) => (
          <Button key={v} variant={v}>
            {v}
          </Button>
        )),
      )}
      {section(
        "Badges",
        (
          [
            "default",
            "secondary",
            "outline",
            "success",
            "warning",
            "danger",
            "info",
            "muted",
          ] as const
        ).map((v) => (
          <Badge key={v} variant={v}>
            {v}
          </Badge>
        )),
      )}
      {section(
        "Project statuses",
        PROJECT_STATUSES.map((s) => <StatusBadge key={s} status={s} />),
      )}
      {section(
        "Stat cards",
        <div className="grid w-full gap-4 sm:grid-cols-3">
          <StatCard label="Published" value={128} icon={Rocket} trend={12} />
          <StatCard label="Awaiting review" value={9} hint="2 past SLA" />
          <StatCard label="Certificates" value="1.2k" trend={-3} />
        </div>,
      )}
      {section(
        "Form field",
        <div className="w-80">
          <FormField
            id="demo"
            label="College email"
            description="We'll send a one-time code."
            error="Use your @svce.ac.in address"
          >
            <Input placeholder="you@svce.ac.in" />
          </FormField>
        </div>,
      )}
      {section(
        "Timeline",
        <Timeline
          items={[
            { id: "1", title: "Submitted", at: "2026-11-02T10:00:00Z", tone: "info" },
            {
              id: "2",
              title: "Changes requested",
              description: "Add a demo video",
              at: "2026-11-03T12:00:00Z",
              tone: "warning",
            },
            { id: "3", title: "Published", at: "2026-11-06T09:30:00Z", tone: "success" },
          ]}
        />,
      )}
      {section(
        "States",
        <div className="grid w-full gap-4 md:grid-cols-3">
          <EmptyState title="Nothing here yet" description="Empty state" />
          <ErrorState digest="abc123" />
          <PageSkeleton rows={2} />
        </div>,
      )}
    </div>
  );
}
