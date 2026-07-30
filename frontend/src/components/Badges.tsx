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

const statusColors: Record<IndexingStatus, string> = {
  PENDING: "bg-gray-100 text-gray-600",
  INDEXING: "bg-yellow-100 text-yellow-700",
  READY: "bg-green-100 text-green-700",
  FAILED: "bg-red-100 text-red-700",
};

export function IndexingStatusBadge({ status }: { status: IndexingStatus }) {
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[status]}`}>
      {status}
    </span>
  );
}
