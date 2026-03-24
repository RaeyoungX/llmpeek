"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface Score {
  id: string;
  output: string | null;
  latencyMs: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  error: string | null;
  score: number | null;
  judgeModel: string | null;
  judgeReason: string | null;
  testCase: {
    id: string;
    input: string;
    expected: string | null;
  };
}

interface RunDetail {
  id: string;
  label: string;
  provider: string;
  model: string;
  systemPrompt: string | null;
  temperature: number;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  scores: Score[];
}

function ScoreBar({ score }: { score: number | null }) {
  if (score == null) return <span className="text-muted-foreground">—</span>;
  const pct = Math.round(score * 100);
  const color =
    pct >= 80 ? "bg-green-500" : pct >= 50 ? "bg-yellow-500" : "bg-red-500";
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-16 rounded-full bg-muted">
        <div
          className={`h-2 rounded-full ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs font-medium">{pct}%</span>
    </div>
  );
}

export default function RunDetailPage() {
  const { id, runId } = useParams<{ id: string; runId: string }>();
  const [run, setRun] = useState<RunDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/experiments/${id}/runs/${runId}`)
      .then((r) => r.json())
      .then(setRun)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id, runId]);

  if (loading) return <p className="text-muted-foreground">Loading...</p>;
  if (!run) return <p className="text-muted-foreground">Not found.</p>;

  const scoredItems = run.scores.filter((s) => s.score != null);
  const avgScore =
    scoredItems.length > 0
      ? scoredItems.reduce((sum, s) => sum + (s.score ?? 0), 0) / scoredItems.length
      : null;
  const avgLatency =
    run.scores.length > 0
      ? Math.round(
          run.scores.reduce((sum, s) => sum + (s.latencyMs ?? 0), 0) /
            run.scores.length,
        )
      : null;
  const totalCost = run.scores.reduce((sum, s) => sum + (s.costUsd ?? 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          href={`/dashboard/experiments/${id}`}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2"
        >
          <ArrowLeft className="h-3 w-3" /> Back to Experiment
        </Link>
        <h1 className="text-2xl font-semibold">Run: {run.label}</h1>
        <p className="text-sm text-muted-foreground">
          {run.provider}/{run.model} &middot; temp {run.temperature}
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Avg Score</p>
          <p className="text-2xl font-semibold">
            {avgScore != null ? `${(avgScore * 100).toFixed(1)}%` : "—"}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Avg Latency</p>
          <p className="text-2xl font-semibold">
            {avgLatency != null ? `${avgLatency} ms` : "—"}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Total Cost</p>
          <p className="text-2xl font-semibold">${totalCost.toFixed(4)}</p>
        </div>
      </div>

      {/* System prompt */}
      {run.systemPrompt && (
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">
            System Prompt
          </h2>
          <pre className="whitespace-pre-wrap rounded-md bg-muted p-3 font-mono text-xs">
            {run.systemPrompt}
          </pre>
        </div>
      )}

      {/* Score details */}
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground bg-muted/30">
              <th className="px-4 py-2 font-medium">#</th>
              <th className="px-4 py-2 font-medium">Input</th>
              <th className="px-4 py-2 font-medium">Output</th>
              <th className="px-4 py-2 font-medium">Score</th>
              <th className="px-4 py-2 font-medium">Judge Reason</th>
              <th className="px-4 py-2 text-right font-medium">Latency</th>
            </tr>
          </thead>
          <tbody>
            {run.scores.map((s, i) => (
              <tr
                key={s.id}
                className="border-b border-border last:border-0 align-top"
              >
                <td className="px-4 py-3 text-muted-foreground">{i + 1}</td>
                <td className="px-4 py-3 max-w-xs">
                  <p className="line-clamp-3">{s.testCase.input}</p>
                  {s.testCase.expected && (
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                      Expected: {s.testCase.expected}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 max-w-sm">
                  {s.error ? (
                    <span className="text-red-600 text-xs">{s.error}</span>
                  ) : (
                    <p className="line-clamp-3 font-mono text-xs">
                      {s.output ?? "—"}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <ScoreBar score={s.score} />
                </td>
                <td className="px-4 py-3 max-w-xs text-xs text-muted-foreground">
                  {s.judgeReason || "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  {s.latencyMs != null ? `${s.latencyMs} ms` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
