"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Play, Trash2, ArrowLeft, GitCompareArrows } from "lucide-react";

interface TestCase {
  id: string;
  input: string;
  expected: string | null;
  createdAt: string;
}

interface Run {
  id: string;
  label: string;
  provider: string;
  model: string;
  systemPrompt: string | null;
  temperature: number;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  _count: { scores: number };
}

interface Experiment {
  id: string;
  name: string;
  description: string | null;
  status: string;
  testCases: TestCase[];
  runs: Run[];
}

export default function ExperimentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [experiment, setExperiment] = useState<Experiment | null>(null);
  const [loading, setLoading] = useState(true);

  // Test case form
  const [newInput, setNewInput] = useState("");
  const [newExpected, setNewExpected] = useState("");

  // Run form
  const [showRunForm, setShowRunForm] = useState(false);
  const [runLabel, setRunLabel] = useState("");
  const [runProvider, setRunProvider] = useState("openai");
  const [runModel, setRunModel] = useState("gpt-4o");
  const [runSystemPrompt, setRunSystemPrompt] = useState("");
  const [runTemp, setRunTemp] = useState(0);

  const fetchExperiment = useCallback(() => {
    fetch(`/api/experiments/${id}`)
      .then((r) => r.json())
      .then(setExperiment)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(fetchExperiment, [fetchExperiment]);

  const addTestCase = async () => {
    if (!newInput.trim()) return;
    await fetch(`/api/experiments/${id}/test-cases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: newInput, expected: newExpected || undefined }),
    });
    setNewInput("");
    setNewExpected("");
    fetchExperiment();
  };

  const deleteTestCase = async (caseId: string) => {
    await fetch(`/api/experiments/${id}/test-cases/${caseId}`, { method: "DELETE" });
    fetchExperiment();
  };

  const createRun = async () => {
    if (!runLabel.trim()) return;
    await fetch(`/api/experiments/${id}/runs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: runLabel,
        provider: runProvider,
        model: runModel,
        systemPrompt: runSystemPrompt || undefined,
        temperature: runTemp,
      }),
    });
    setShowRunForm(false);
    setRunLabel("");
    setRunSystemPrompt("");
    fetchExperiment();
  };

  const executeRun = async (runId: string) => {
    await fetch(`/api/experiments/${id}/runs/${runId}/execute`, { method: "POST" });
    // Poll until completed
    const poll = setInterval(async () => {
      const res = await fetch(`/api/experiments/${id}`);
      const data = await res.json();
      setExperiment(data);
      const run = data.runs.find((r: Run) => r.id === runId);
      if (run?.status === "COMPLETED") clearInterval(poll);
    }, 2000);
  };

  const deleteExperiment = async () => {
    if (!confirm("Delete this experiment? This cannot be undone.")) return;
    await fetch(`/api/experiments/${id}`, { method: "DELETE" });
    router.push("/dashboard/experiments");
  };

  const statusColor: Record<string, string> = {
    DRAFT: "bg-gray-100 text-gray-700",
    RUNNING: "bg-blue-100 text-blue-700",
    COMPLETED: "bg-green-100 text-green-700",
  };

  if (loading) return <p className="text-muted-foreground">Loading...</p>;
  if (!experiment) return <p className="text-muted-foreground">Not found.</p>;

  const completedRuns = experiment.runs.filter((r) => r.status === "COMPLETED");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <Link
            href="/dashboard/experiments"
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2"
          >
            <ArrowLeft className="h-3 w-3" /> Experiments
          </Link>
          <h1 className="text-2xl font-semibold">{experiment.name}</h1>
          {experiment.description && (
            <p className="text-sm text-muted-foreground">{experiment.description}</p>
          )}
        </div>
        <div className="flex gap-2">
          {completedRuns.length >= 2 && (
            <Link
              href={`/dashboard/experiments/${id}/compare`}
              className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              <GitCompareArrows className="h-4 w-4" /> Compare
            </Link>
          )}
          <button
            onClick={deleteExperiment}
            className="rounded-md p-1.5 text-destructive hover:bg-red-50"
            title="Delete experiment"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Test Cases */}
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">
          Test Cases ({experiment.testCases.length})
        </h2>

        {experiment.testCases.length > 0 && (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="pb-2 font-medium">#</th>
                <th className="pb-2 font-medium">Input</th>
                <th className="pb-2 font-medium">Expected</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {experiment.testCases.map((tc, i) => (
                <tr key={tc.id} className="border-b border-border last:border-0">
                  <td className="py-2 text-muted-foreground">{i + 1}</td>
                  <td className="py-2 max-w-md truncate">{tc.input}</td>
                  <td className="py-2 max-w-sm truncate text-muted-foreground">
                    {tc.expected || "—"}
                  </td>
                  <td className="py-2 text-right">
                    <button
                      onClick={() => deleteTestCase(tc.id)}
                      className="rounded p-1 text-destructive hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Add test case */}
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Test input prompt..."
            value={newInput}
            onChange={(e) => setNewInput(e.target.value)}
            className="flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <input
            type="text"
            placeholder="Expected output (optional)"
            value={newExpected}
            onChange={(e) => setNewExpected(e.target.value)}
            className="flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            onClick={addTestCase}
            className="flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
      </div>

      {/* Runs */}
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-muted-foreground">
            Runs ({experiment.runs.length})
          </h2>
          <button
            onClick={() => setShowRunForm(!showRunForm)}
            className="flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
          >
            <Plus className="h-4 w-4" /> New Run
          </button>
        </div>

        {/* New run form */}
        {showRunForm && (
          <div className="space-y-2 rounded-md border border-border bg-muted/30 p-3">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Label (e.g. v1-gpt4o)"
                value={runLabel}
                onChange={(e) => setRunLabel(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <select
                value={runProvider}
                onChange={(e) => setRunProvider(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
              >
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="deepseek">DeepSeek</option>
                <option value="gemini">Gemini</option>
              </select>
              <input
                type="text"
                placeholder="Model (e.g. gpt-4o)"
                value={runModel}
                onChange={(e) => setRunModel(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <input
                type="number"
                placeholder="Temperature"
                value={runTemp}
                onChange={(e) => setRunTemp(Number(e.target.value))}
                min={0}
                max={2}
                step={0.1}
                className="rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <textarea
              placeholder="System prompt (optional)"
              value={runSystemPrompt}
              onChange={(e) => setRunSystemPrompt(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="flex gap-2">
              <button
                onClick={createRun}
                className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Create Run
              </button>
              <button
                onClick={() => setShowRunForm(false)}
                className="rounded-md border border-border px-4 py-1.5 text-sm hover:bg-muted"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Run list */}
        {experiment.runs.length > 0 && (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="pb-2 font-medium">Label</th>
                <th className="pb-2 font-medium">Provider / Model</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 text-right font-medium">Scores</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {experiment.runs.map((run) => (
                <tr key={run.id} className="border-b border-border last:border-0">
                  <td className="py-2 font-medium">{run.label}</td>
                  <td className="py-2 font-mono text-xs">
                    {run.provider}/{run.model}
                  </td>
                  <td className="py-2">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${statusColor[run.status] ?? ""}`}
                    >
                      {run.status}
                    </span>
                  </td>
                  <td className="py-2 text-right">{run._count.scores}</td>
                  <td className="py-2 text-right">
                    {run.status === "DRAFT" && (
                      <button
                        onClick={() => executeRun(run.id)}
                        className="flex items-center gap-1 rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
                      >
                        <Play className="h-3 w-3" /> Execute
                      </button>
                    )}
                    {run.status === "COMPLETED" && (
                      <Link
                        href={`/dashboard/experiments/${id}/runs/${run.id}`}
                        className="text-primary text-xs hover:underline"
                      >
                        View Results
                      </Link>
                    )}
                    {run.status === "RUNNING" && (
                      <span className="text-xs text-blue-600 animate-pulse">
                        Running...
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
