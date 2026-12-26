import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  rightControl?: ReactNode;
}

export function PageHeader({ title, subtitle, rightControl }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-4 border-b border-[var(--app-border)]">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-[var(--app-ink-primary)]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-0.5 text-xs text-[var(--app-ink-muted)] tabular-nums max-w-2xl">
            {subtitle}
          </p>
        )}
      </div>
      {rightControl && <div className="shrink-0">{rightControl}</div>}
    </div>
  );
}
