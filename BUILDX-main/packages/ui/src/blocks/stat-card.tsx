import { TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import * as React from "react";
import { Card, CardContent, CardHeader } from "../components/card";
import { cn } from "../lib/utils";

/** KPI tile with optional trend (percentage vs. previous period). */
export function StatCard({
  label,
  value,
  icon: Icon,
  trend,
  hint,
  className,
}: {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  trend?: number;
  hint?: string;
  className?: string;
}) {
  const up = (trend ?? 0) >= 0;
  return (
    <Card className={cn("gap-2", className)}>
      <CardHeader className="flex-row items-center justify-between">
        <span className="text-muted-foreground text-sm font-medium">{label}</span>
        {Icon ? <Icon className="text-muted-foreground size-4" aria-hidden /> : null}
      </CardHeader>
      <CardContent className="space-y-1">
        <div className="text-2xl font-semibold tabular-nums">{value}</div>
        {trend !== undefined || hint ? (
          <p className="text-muted-foreground flex items-center gap-1 text-xs">
            {trend !== undefined ? (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 font-medium",
                  up ? "text-success" : "text-danger",
                )}
              >
                {up ? (
                  <TrendingUp className="size-3" aria-hidden />
                ) : (
                  <TrendingDown className="size-3" aria-hidden />
                )}
                {up ? "+" : ""}
                {trend.toFixed(1)}%
              </span>
            ) : null}
            {hint}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
