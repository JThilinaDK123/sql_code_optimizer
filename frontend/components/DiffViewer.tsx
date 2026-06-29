"use client";

import { useEffect, useState } from "react";
import { api, type DiffResponse } from "@/lib/api";

export default function DiffViewer({
  projectId,
  left,
  right,
}: {
  projectId: string;
  left: string;
  right: string;
}) {
  const [diff, setDiff] = useState<DiffResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showFormatting, setShowFormatting] = useState(false);

  useEffect(() => {
    setShowFormatting(false);
    if (!left || !right) {
      setDiff(null);
      return;
    }
    let cancelled = false;
    api
      .diff(projectId, { left_sql: left, right_sql: right })
      .then((d) => !cancelled && setDiff(d))
      .catch((e) => !cancelled && setError((e as Error).message));
    return () => {
      cancelled = true;
    };
  }, [projectId, left, right]);

  if (error) return <p className="text-sm text-remove">{error}</p>;
  if (!diff) return <p className="text-sm text-muted">No changes to compare.</p>;

  const noRealChanges =
    diff.equivalent || (diff.added === 0 && diff.removed === 0);

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface-2">
      {noRealChanges ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-add-bg px-4 py-3">
          <p className="text-sm text-add">
            <span className="font-600">No functional changes.</span>{" "}
            <span className="text-text/80">
              Version A and Version B are the same query — only the formatting
              differs.
            </span>
          </p>
          <button
            className="text-xs text-brand hover:underline"
            onClick={() => setShowFormatting((s) => !s)}
          >
            {showFormatting ? "Hide" : "Show"} formatting differences
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-4 border-b border-line px-4 py-2 text-xs">
          <span className="text-add">+{diff.added} added</span>
          <span className="text-remove">−{diff.removed} removed</span>
        </div>
      )}

      {(!noRealChanges || showFormatting) && (
        <div className="overflow-x-auto py-1">
          {diff.lines.map((l, i) => (
            <div key={i} className={`diff-row diff-${l.type}`}>
              <span className="diff-gutter">{l.left_no ?? ""}</span>
              <span className="diff-gutter">{l.right_no ?? ""}</span>
              <span className="diff-text">{l.text || " "}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
