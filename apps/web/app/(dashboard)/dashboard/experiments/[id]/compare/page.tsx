"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface RunSummary {
  runId: string;
  label: string;
  provider: string;
  model: string;
  avgScore: number | null;
  avgLatency: number | null;
  totalCost: number;
  errorCount: number;
  totalCases: number;
}

interface TestCaseResult {
  testCaseId: string;
  input: string;
  expected: string | null;
  runs: {
    runId: string;
    label: string;
    output: string | null;
    score: number | null;
    judgeReason: string | null;
    latencyMs: number | null;
    error: string | null;
  }[];
}

interface CompareData {
  runSummaries: RunSummary[];
  testCaseResults: TestCaseResult[];
}

function scoreCell(score: number | null) {
  if (score == null) return "—";
  const pct = Math.round(score * 100);
  const color = pct >= 80 ? "text-green-600" : pct >= 50 ? "text-yellow-600" : "text-red-600";
  return <span className={`font-semibold ${color}`}>{pct}%</span>;
}

export default function ComparePage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<CompareData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/experiments/${id}/compare`)
      .then((r) => r.json())
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="text-muted-foreground">Loading...</p>;
  if (!data || data.runSummaries.length === 0) {
    return <p className="text-muted-foreground">No completed runs to compare.</p>;
  }

  const { runSummaries, testCaseResults } = data;

  // Find best scores for highlighting
  const bestAvgScore = Math.max(
    ...runSummaries.map((r) => r.avgScore ?? 0),
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/experiments/${id}`}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2"
        >
          <ArrowLeft className="h-3 w-3" /> Back to Experiment
        </Link>
        <h1 className="text-2xl font-semibold">Compare Runs</h1>
      </div>

      {/* Summary comparison table */}
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground bg-muted/30">
              <th className="px-4 py-2 font-medium">Metric</th>
              {runSummaries.map((r) => (
                <th key={r.runId} className="px-4 py-2 font-medium text-center">
                  <div>{r.label}</div>
                  <div className="text-xs font-normal">
                    {r.provider}/{r.model}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border">
              <td className="px-4 py-2 text-muted-foreground">Avg Score</td>
              {runSummaries.map((r) => (
                <td
                  key={r.runId}
                  className={`px-4 py-2 text-center font-semibold ${
                    r.avgScore === bestAvgScore ? "text-green-600" : ""
                  }`}
                >
                  {r.avgScore != null ? `${(r.avgScore * 100).toFixed(1)}%` : "—"}
                </td>
              ))}
            </tr>
            <tr className="border-b border-border">
              <td className="px-4 py-2 text-muted-foreground">Avg Latency</td>
              {runSummaries.map((r) => (
                <td key={r.runId} className="px-4 py-2 text-center">
                  {r.avgLatency != null ? `${r.avgLatency} ms` : "—"}
                </td>
              ))}
            </tr>
            <tr className="border-b border-border">
              <td className="px-4 py-2 text-muted-foreground">Total Cost</td>
              {runSummaries.map((r) => (
                <td key={r.runId} className="px-4 py-2 text-center">
                  ${r.totalCost.toFixed(4)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="px-4 py-2 text-muted-foreground">Errors</td>
              {runSummaries.map((r) => (
                <td key={r.runId} className="px-4 py-2 text-center">
                  {r.errorCount > 0 ? (
                    <span className="text-red-600">{r.errorCount}/{r.totalCases}</span>
                  ) : (
                    <span className="text-green-600">0</span>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Per-test-case comparison */}
      <div className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground">
          Per Test Case Comparison
        </h2>
        {testCaseResults.map((tc, i) => (
          <div
            key={tc.testCaseId}
            className="rounded-lg border border-border bg-card p-4 space-y-3"
          >
            <div>
              <span className="text-xs text-muted-foreground">#{i + 1}</span>
              <p className="text-sm font-medium">{tc.input}</p>
              {tc.expected && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  Expected: {tc.expected}
                </p>
              )}
            </div>

            <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${tc.runs.length}, 1fr)` }}>
              {tc.runs.map((run) => (
                <div
                  key={run.runId}
                  className="rounded-md border border-border bg-muted/20 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">{run.label}</span>
                    {scoreCell(run.score)}
                  </div>
                  {run.error ? (
                    <p className="text-xs text-red-600">{run.error}</p>
                  ) : (
                    <p className="text-xs font-mono line-clamp-4">
                      {run.output ?? "—"}
                    </p>
                  )}
                  {run.judgeReason && (
                    <p className="text-xs text-muted-foreground italic">
                      {run.judgeReason}
                    </p>
                  )}
                  {run.latencyMs != null && (
                    <p className="text-xs text-muted-foreground">
                      {run.latencyMs} ms
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
