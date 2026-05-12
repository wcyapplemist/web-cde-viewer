export interface PointCloudEntry {
  id: string;
  fileName: string;
  status: "loading" | "loaded" | "error";
  pointCount?: number;
  error?: string;
}

interface PointCloudItemProps {
  entry: PointCloudEntry;
  onRemove: () => void;
}

export function PointCloudItem({ entry, onRemove }: PointCloudItemProps) {
  const statusColor =
    entry.status === "loaded"
      ? "text-green-400"
      : entry.status === "loading"
        ? "text-yellow-400"
        : "text-red-400";

  const statusText =
    entry.status === "loaded"
      ? `${(entry.pointCount ?? 0).toLocaleString()} points`
      : entry.status === "loading"
        ? "Loading..."
        : "Error";

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-700 bg-neutral-800/50 px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-neutral-200">
          {entry.fileName}
        </p>
        <div className="flex items-center gap-2">
          <span className={`text-xs ${statusColor}`}>{statusText}</span>
          {entry.error && (
            <span className="truncate text-xs text-red-400">{entry.error}</span>
          )}
        </div>
      </div>

      <button
        onClick={onRemove}
        className="shrink-0 rounded border border-neutral-600 px-2 py-1 text-xs text-neutral-400 transition hover:border-red-600 hover:text-red-400"
      >
        Remove
      </button>
    </div>
  );
}
