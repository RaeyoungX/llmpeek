"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, FlaskConical } from "lucide-react";

interface ExperimentRow {
  id: string;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
  _count: { testCases: number; runs: number };
}

export default function ExperimentsPage() {
  const [experiments, setExperiments] = useState<ExperimentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const fetchExperiments = () => {
    fetch("/api/experiments")
      .then((r) => r.json())
      .then(setExperiments)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(fetchExperiments, []);

  const createExperiment = async () => {
    if (!newName.trim()) return;
    await fetch("/api/experiments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName, description: newDesc || undefined }),
    });
    setNewName("");
    setNewDesc("");
    setShowCreate(false);
    fetchExperiments();
  };

  const statusColor: Record<string, string> = {
    DRAFT: "bg-gray-100 text-gray-700",
    RUNNING: "bg-blue-100 text-blue-700",
    COMPLETED: "bg-green-100 text-green-700",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Experiments</h1>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          New Experiment
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="rounded-lg border border-border bg-card p-4 space-y-3">
          <input
            type="text"
            placeholder="Experiment name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <input
            type="text"
            placeholder="Description (optional)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <div className="flex gap-2">
            <button
              onClick={createExperiment}
              className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Create
            </button>
            <button
              onClick={() => setShowCreate(false)}
              className="rounded-md border border-border px-4 py-1.5 text-sm hover:bg-muted"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : experiments.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
          <FlaskConical className="h-10 w-10" />
          <p>No experiments yet. Create one to start A/B testing prompts.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {experiments.map((exp) => (
            <Link
              key={exp.id}
              href={`/dashboard/experiments/${exp.id}`}
              className="block rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/50"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium">{exp.name}</h3>
                  {exp.description && (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {exp.description}
                    </p>
                  )}
                </div>
                <span
                  className={`rounded px-2 py-0.5 text-xs font-medium ${statusColor[exp.status] ?? ""}`}
                >
                  {exp.status}
                </span>
              </div>
              <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
                <span>{exp._count.testCases} test cases</span>
                <span>{exp._count.runs} runs</span>
                <span>{new Date(exp.createdAt).toLocaleDateString()}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
