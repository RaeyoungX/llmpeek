"use client";

import { useEffect, useState, useCallback } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface TraceRow {
  id: string;
  provider: string;
  model: string;
  startTime: string;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  error: string | null;
  feature: string | null;
  promptVersion: string | null;
  createdAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface TraceDetail extends TraceRow {
  messages: unknown;
  response: unknown;
  parsedSuccess: boolean | null;
  parsedOutput: unknown;
  parseError: string | null;
  externalUserId: string | null;
}

export default function LogsPage() {
  const [logs, setLogs] = useState<TraceRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<TraceDetail | null>(null);
  const [filter, setFilter] = useState({ provider: "", model: "" });

  const fetchLogs = useCallback(
    (page: number) => {
      setLoading(true);
      const sp = new URLSearchParams({ page: String(page), limit: "50" });
      if (filter.provider) sp.set("provider", filter.provider);
      if (filter.model) sp.set("model", filter.model);

      fetch(`/api/logs?${sp}`)
        .then((r) => r.json())
        .then((data) => {
          setLogs(data.data);
          setPagination(data.pagination);
        })
        .catch(console.error)
        .finally(() => setLoading(false));
    },
    [filter],
  );

  useEffect(() => {
    fetchLogs(1);
  }, [fetchLogs]);

  const openDetail = (id: string) => {
    fetch(`/api/logs/${id}`)
      .then((r) => r.json())
      .then(setDetail)
      .catch(console.error);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Logs</h1>

      {/* Filters */}
      <div className="flex gap-3">
        <input
          type="text"
          placeholder="Filter provider..."
          value={filter.provider}
          onChange={(e) =>
            setFilter((f) => ({ ...f, provider: e.target.value }))
          }
          className="rounded-md border border-border bg-card px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <input
          type="text"
          placeholder="Filter model..."
          value={filter.model}
          onChange={(e) =>
            setFilter((f) => ({ ...f, model: e.target.value }))
          }
          className="rounded-md border border-border bg-card px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          onClick={() => fetchLogs(1)}
          className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Apply
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : logs.length === 0 ? (
        <p className="text-muted-foreground">No traces found.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="px-4 py-2 font-medium">Time</th>
                <th className="px-4 py-2 font-medium">Provider</th>
                <th className="px-4 py-2 font-medium">Model</th>
                <th className="px-4 py-2 font-medium">Feature</th>
                <th className="px-4 py-2 text-right font-medium">Latency</th>
                <th className="px-4 py-2 text-right font-medium">Tokens</th>
                <th className="px-4 py-2 text-right font-medium">Cost</th>
                <th className="px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => openDetail(row.id)}
                  className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-muted/50"
                >
                  <td className="px-4 py-2 font-mono text-xs">
                    {new Date(row.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2">{row.provider}</td>
                  <td className="px-4 py-2 font-mono">{row.model}</td>
                  <td className="px-4 py-2">{row.feature ?? "—"}</td>
                  <td className="px-4 py-2 text-right">{row.latencyMs} ms</td>
                  <td className="px-4 py-2 text-right">
                    {(row.inputTokens ?? 0) + (row.outputTokens ?? 0)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {row.costUsd != null ? `$${row.costUsd.toFixed(4)}` : "—"}
                  </td>
                  <td className="px-4 py-2">
                    {row.error ? (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-700">
                        Error
                      </span>
                    ) : (
                      <span className="rounded bg-green-100 px-1.5 py-0.5 text-xs text-green-700">
                        OK
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total}{" "}
            total)
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => fetchLogs(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => fetchLogs(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Detail panel */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="relative max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-border bg-card p-6 shadow-xl">
            <button
              onClick={() => setDetail(null)}
              className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
            >
              &times;
            </button>
            <h2 className="mb-4 text-lg font-semibold">Trace Detail</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">ID</dt>
              <dd className="font-mono">{detail.id}</dd>
              <dt className="text-muted-foreground">Provider</dt>
              <dd>{detail.provider}</dd>
              <dt className="text-muted-foreground">Model</dt>
              <dd className="font-mono">{detail.model}</dd>
              <dt className="text-muted-foreground">Latency</dt>
              <dd>{detail.latencyMs} ms</dd>
              <dt className="text-muted-foreground">Input Tokens</dt>
              <dd>{detail.inputTokens ?? "—"}</dd>
              <dt className="text-muted-foreground">Output Tokens</dt>
              <dd>{detail.outputTokens ?? "—"}</dd>
              <dt className="text-muted-foreground">Cost</dt>
              <dd>
                {detail.costUsd != null ? `$${detail.costUsd.toFixed(6)}` : "—"}
              </dd>
              {detail.error && (
                <>
                  <dt className="text-muted-foreground">Error</dt>
                  <dd className="text-red-600">{detail.error}</dd>
                </>
              )}
              {detail.feature && (
                <>
                  <dt className="text-muted-foreground">Feature</dt>
                  <dd>{detail.feature}</dd>
                </>
              )}
              {detail.promptVersion && (
                <>
                  <dt className="text-muted-foreground">Prompt Version</dt>
                  <dd>{detail.promptVersion}</dd>
                </>
              )}
            </dl>

            <h3 className="mt-6 mb-2 text-sm font-medium text-muted-foreground">
              Messages
            </h3>
            <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 font-mono text-xs">
              {JSON.stringify(detail.messages, null, 2)}
            </pre>

            {detail.response != null && (
              <>
                <h3 className="mt-4 mb-2 text-sm font-medium text-muted-foreground">
                  Response
                </h3>
                <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 font-mono text-xs">
                  {JSON.stringify(detail.response, null, 2)}
                </pre>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
