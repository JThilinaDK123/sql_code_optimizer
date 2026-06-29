"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import Workspace from "@/components/Workspace";

export default function HomePage() {
  const [projectId, setProjectId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getDefaultProject()
      .then((p) => setProjectId(p.id))
      .catch((e) => setError((e as Error).message));
  }, []);

  if (error) {
    return (
      <main className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="mb-2 text-lg font-600">Can't reach the API</h1>
        <p className="text-sm text-muted">{error}</p>
        <p className="mt-4 text-sm text-faint">
          Make sure the backend is running on{" "}
          <code className="text-brand">http://localhost:8000</code>.
        </p>
      </main>
    );
  }

  if (!projectId) {
    return (
      <main className="flex min-h-screen items-center justify-center text-muted">
        Loading workspace…
      </main>
    );
  }

  return <Workspace projectId={projectId} />;
}
