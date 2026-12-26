import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

export type SortDir = "asc" | "desc";

interface SortableThProps<K extends string> {
  label: string;
  sortKey: K;
  activeKey: K;
  direction: SortDir;
  align?: "left" | "right";
  onSort: (key: K) => void;
}

export function SortableTh<K extends string>({
  label,
  sortKey,
  activeKey,
  direction,
  align = "left",
  onSort,
}: SortableThProps<K>) {
  const isActive = activeKey === sortKey;
  return (
    <th
      className={`py-2.5 px-4 font-medium select-none ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 cursor-pointer hover:text-[var(--app-ink-primary)] transition-colors ${
          align === "right" ? "flex-row-reverse" : ""
        } ${isActive ? "text-[var(--app-ink-primary)] font-semibold" : ""}`}
      >
        <span>{label}</span>
        {isActive ? (
          direction === "asc" ? (
            <ArrowUp className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <ArrowDown className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown
            className="w-3 h-3 shrink-0 opacity-45"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        )}
      </button>
    </th>
  );
}
