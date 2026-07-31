import type { AccessLevel, IndexingStatus } from "../api/documents";

const accessColors: Record<AccessLevel, string> = {
  PRIVATE: "bg-gray-100 text-gray-700",
  TEAM: "bg-purple-100 text-purple-700",
  PUBLIC: "bg-green-100 text-green-700",
};

export function AccessLevelBadge({ level }: { level: AccessLevel }) {
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${accessColors[level]}`}>
      {level}
    </span>
  );
}

export function IndexingStatusBadge({ status }: { status: IndexingStatus }) {
  const labels: Record<IndexingStatus, string> = {
    PENDING: "Waiting to be indexed",
    INDEXING: "Processing document",
    READY: "Done",
    FAILED: "Indexing failed",
  };
  const dotColors: Record<IndexingStatus, string> = {
    PENDING: "bg-slate-300",
    INDEXING: "bg-amber-400",
    READY: "bg-emerald-500",
    FAILED: "bg-red-500",
  };
  return (
    <span className="group relative inline-flex items-center" title={labels[status]} aria-label={labels[status]}>
      <span className={`h-2.5 w-2.5 rounded-full ring-4 ring-white ${dotColors[status]}`} />
      <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#17212b] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition group-hover:opacity-100 group-focus-within:opacity-100">
        {labels[status]}
      </span>
    </span>
  );
}
