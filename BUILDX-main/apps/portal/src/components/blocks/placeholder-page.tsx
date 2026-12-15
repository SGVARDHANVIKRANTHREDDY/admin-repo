import { Construction } from "lucide-react";
import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type Crumb, PageHeader } from "./page-header";
import { EmptyState } from "./states";

/**
 * Placeholder for modules that are routed but not built yet.
 * Every placeholder names its owning team and tracking issue so nothing gets lost.
 */
export function PlaceholderPage({
  title,
  description,
  team,
  issue,
  breadcrumbs,
  capabilities = [],
  actions,
}: {
  title: string;
  description: string;
  team: "web" | "portal" | "admin" | "platform";
  issue?: string;
  breadcrumbs?: Crumb[];
  capabilities?: string[];
  actions?: React.ReactNode;
}) {
  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={breadcrumbs}
        actions={actions}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <EmptyState
          className="lg:col-span-2"
          icon={Construction}
          title={`TODO(${team}): build this module`}
          description={
            <>
              This route, its navigation entry and permissions are wired. Replace this placeholder
              with the real feature
              {issue ? (
                <>
                  {" "}
                  (tracked in <span className="font-mono">{issue}</span>)
                </>
              ) : null}
              .
            </>
          }
        />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Scope <Badge variant="outline">{team}</Badge>
            </CardTitle>
            <CardDescription>Capabilities from the platform spec</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="text-muted-foreground list-disc space-y-1.5 pl-4 text-sm">
              {capabilities.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
