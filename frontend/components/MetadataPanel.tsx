"use client";

import { useEffect, useState } from "react";
import { api, type MetadataItem } from "@/lib/api";

const KINDS = ["table", "index", "statistic", "note"] as const;

export default function MetadataPanel({ projectId }: { projectId: string }) {
  const [items, setItems] = useState<MetadataItem[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    kind: "table" as (typeof KINDS)[number],
    name: "",
    content: "",
  });
  const [saving, setSaving] = useState(false);

  async function load() {
    setItems(await api.listMetadata(projectId));
  }

  useEffect(() => {
    load();
  }, [projectId]);

  async function add() {
    if (!form.content.trim()) return;
    setSaving(true);
    try {
      await api.addMetadata(projectId, form);
      setForm({ kind: form.kind, name: "", content: "" });
      setOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    await api.deleteMetadata(projectId, id);
    await load();
  }

  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="label">Database metadata</h3>
        <button
          className="text-xs text-brand hover:underline"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Cancel" : "+ Add"}
        </button>
      </div>

      <p className="mb-3 text-xs text-faint">
        Paste DDL, index definitions, and table statistics. This is stored as
        text — no live database is ever read.
      </p>

      {open && (
        <div className="mb-4 space-y-2 rounded-lg border border-line-soft bg-surface-2 p-3">
          <div className="flex gap-2">
            <select
              className="input w-32"
              value={form.kind}
              onChange={(e) =>
                setForm({ ...form, kind: e.target.value as (typeof KINDS)[number] })
              }
            >
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <input
              className="input"
              placeholder="name (e.g. orders)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <textarea
            className="input min-h-[110px] resize-y font-mono text-xs"
            placeholder={
              "CREATE TABLE orders (\n  id bigint PRIMARY KEY,\n  customer_id bigint,\n  created_at timestamptz\n);\n-- ~120M rows, indexed on (customer_id)"
            }
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
          />
          <button className="btn-primary w-full" onClick={add} disabled={saving}>
            {saving ? "Saving…" : "Save metadata"}
          </button>
        </div>
      )}

      <ul className="space-y-2">
        {items.length === 0 && (
          <li className="text-xs text-faint">No metadata stored yet.</li>
        )}
        {items.map((item) => (
          <li
            key={item.id}
            className="group rounded-lg border border-line-soft bg-surface-2 p-3"
          >
            <div className="mb-1 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="badge impact-medium">{item.kind}</span>
                <span className="text-sm font-500">{item.name || "—"}</span>
              </div>
              <button
                className="text-xs text-faint opacity-0 transition-opacity group-hover:opacity-100 hover:text-remove"
                onClick={() => remove(item.id)}
              >
                remove
              </button>
            </div>
            <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words font-mono text-[11px] text-muted">
              {item.content}
            </pre>
          </li>
        ))}
      </ul>
    </div>
  );
}
