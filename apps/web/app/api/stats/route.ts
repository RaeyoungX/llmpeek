import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../lib/auth";
import { prisma } from "../../lib/prisma";

/**
 * GET /api/stats?days=7
 *
 * Returns aggregated stats for the authenticated user's traces.
 */
export async function GET(request: NextRequest) {
  const user = await getOrCreateUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const days = Math.min(Number(request.nextUrl.searchParams.get("days")) || 7, 90);
  const since = new Date(Date.now() - days * 86_400_000);

  const traces = await prisma.trace.findMany({
    where: { userId: user.id, createdAt: { gte: since } },
    select: {
      provider: true,
      model: true,
      latencyMs: true,
      inputTokens: true,
      outputTokens: true,
      costUsd: true,
      error: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const totalCalls = traces.length;
  const totalCost = traces.reduce((s, t) => s + (t.costUsd ?? 0), 0);
  const totalInputTokens = traces.reduce((s, t) => s + (t.inputTokens ?? 0), 0);
  const totalOutputTokens = traces.reduce((s, t) => s + (t.outputTokens ?? 0), 0);
  const avgLatency = totalCalls > 0
    ? Math.round(traces.reduce((s, t) => s + t.latencyMs, 0) / totalCalls)
    : 0;
  const errorCount = traces.filter((t) => t.error != null).length;
  const errorRate = totalCalls > 0 ? errorCount / totalCalls : 0;

  // Group by provider
  const byProvider: Record<string, number> = {};
  for (const t of traces) {
    byProvider[t.provider] = (byProvider[t.provider] ?? 0) + 1;
  }

  // Group by model
  const byModel: Record<string, number> = {};
  for (const t of traces) {
    byModel[t.model] = (byModel[t.model] ?? 0) + 1;
  }

  // Daily volume for chart
  const dailyMap: Record<string, { calls: number; cost: number }> = {};
  for (const t of traces) {
    const day = t.createdAt.toISOString().slice(0, 10);
    const entry = dailyMap[day] ?? (dailyMap[day] = { calls: 0, cost: 0 });
    entry.calls++;
    entry.cost += t.costUsd ?? 0;
  }
  const daily = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, ...v }));

  return NextResponse.json({
    totalCalls,
    totalCost: Math.round(totalCost * 1_000_000) / 1_000_000,
    totalInputTokens,
    totalOutputTokens,
    avgLatency,
    errorRate: Math.round(errorRate * 10000) / 10000,
    byProvider,
    byModel,
    daily,
  });
}
