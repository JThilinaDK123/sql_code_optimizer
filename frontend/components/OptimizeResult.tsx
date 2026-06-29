"use client";

import { type OptimizeResponse } from "@/lib/api";
import SqlEditor from "./SqlEditor";
import DiffViewer from "./DiffViewer";
import Markdown from "./Markdown";

export default function OptimizeResult({
  projectId,
  result,
}: {
  projectId: string;
  result: OptimizeResponse;
}) {
  return (
    <div className="space-y-6">
      {/* Header / gain */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <div className="label mb-1">Estimated gain</div>
          <div className="text-lg font-600 text-gain">
            {result.estimated_gain || "See explanation"}
          </div>
        </div>
        <span className="badge bg-surface-2 text-muted">
          version {result.version}
        </span>
      </div>

      {/* Diff */}
      <section>
        <h3 className="label mb-2">Diff</h3>
        <DiffViewer
          projectId={projectId}
          left={result.original_sql}
          right={result.optimized_sql}
        />
      </section>

      {/* Optimized SQL */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="label">Optimized query</h3>
          <button
            className="text-xs text-brand hover:underline"
            onClick={() => navigator.clipboard.writeText(result.optimized_sql)}
          >
            Copy SQL
          </button>
        </div>
        <SqlEditor value={result.optimized_sql} readOnly height="200px" />
      </section>

      {/* Changes */}
      {result.changes.length > 0 && (
        <section>
          <h3 className="label mb-2">Changes made</h3>
          <ul className="space-y-2">
            {result.changes.map((c, i) => (
              <li key={i} className="card p-3">
                <div className="mb-1 flex items-center gap-2">
                  <span className={`badge impact-${c.impact}`}>{c.impact}</span>
                  <span className="text-sm font-600">{c.summary}</span>
                </div>
                <Markdown content={c.rationale} className="text-muted" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Index suggestions */}
      {result.index_suggestions.length > 0 && (
        <section>
          <h3 className="label mb-2">Index suggestions</h3>
          <div className="card space-y-2 p-4">
            {result.index_suggestions.map((s, i) => (
              <pre
                key={i}
                className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs text-brand"
              >
                {s}
              </pre>
            ))}
          </div>
        </section>
      )}

      {/* Explanation */}
      <section>
        <h3 className="label mb-2">Explanation</h3>
        <div className="card p-4 text-text/90">
          <Markdown content={result.explanation} />
        </div>
      </section>
    </div>
  );
}
