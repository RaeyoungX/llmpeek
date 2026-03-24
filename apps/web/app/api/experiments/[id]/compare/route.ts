import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../../../lib/auth";
import { prisma } from "../../../../lib/prisma";

/**
 * GET /api/experiments/:id/compare?runs=runId1,runId2
 *
 * Returns a side-by-side comparison matrix: test cases (rows) x runs (columns).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const runIds = request.nextUrl.searchParams.get("runs")?.split(",").filter(Boolean) ?? [];

  const experiment = await prisma.experiment.findFirst({
    where: { id, userId: user.id },
    include: { testCases: { orderBy: { createdAt: "asc" } } },
  });
  if (!experiment) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Fetch runs (if runIds specified, filter; otherwise use all completed)
  const runs = await prisma.experimentRun.findMany({
    where: {
      experimentId: id,
      ...(runIds.length > 0 && { id: { in: runIds } }),
      status: "COMPLETED",
    },
    include: {
      scores: {
        include: { testCase: { select: { id: true, input: true, expected: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  // Build comparison matrix
  const runSummaries = runs.map((run) => {
    const scores = run.scores.filter((s) => s.score != null);
    const avgScore = scores.length > 0
      ? scores.reduce((sum, s) => sum + (s.score ?? 0), 0) / scores.length
      : null;
    const avgLatency = run.scores.length > 0
      ? Math.round(
          run.scores.reduce((sum, s) => sum + (s.latencyMs ?? 0), 0) / run.scores.length,
        )
      : null;
    const totalCost = run.scores.reduce((sum, s) => sum + (s.costUsd ?? 0), 0);
    const errorCount = run.scores.filter((s) => s.error != null).length;

    return {
      runId: run.id,
      label: run.label,
      provider: run.provider,
      model: run.model,
      avgScore: avgScore != null ? Math.round(avgScore * 1000) / 1000 : null,
      avgLatency,
      totalCost: Math.round(totalCost * 1000000) / 1000000,
      errorCount,
      totalCases: run.scores.length,
    };
  });

  // Per-test-case scores across runs
  const testCaseResults = experiment.testCases.map((tc) => ({
    testCaseId: tc.id,
    input: tc.input,
    expected: tc.expected,
    runs: runs.map((run) => {
      const score = run.scores.find((s) => s.testCaseId === tc.id);
      return {
        runId: run.id,
        label: run.label,
        output: score?.output ?? null,
        score: score?.score ?? null,
        judgeReason: score?.judgeReason ?? null,
        latencyMs: score?.latencyMs ?? null,
        error: score?.error ?? null,
      };
    }),
  }));

  return NextResponse.json({ runSummaries, testCaseResults });
}
