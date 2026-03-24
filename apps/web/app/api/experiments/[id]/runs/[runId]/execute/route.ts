import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../../../../../lib/auth";
import { prisma } from "../../../../../../lib/prisma";
import { callLLM, judgeOutput } from "../../../../../../lib/llm";
import { estimateCost } from "@llmpeek/sdk";

/**
 * POST /api/experiments/:id/runs/:runId/execute
 *
 * Executes the run: iterates all test cases, calls the LLM, scores with
 * the AI judge, and persists results. Runs synchronously (streaming
 * progress via polling on GET /runs/:runId).
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; runId: string }> },
) {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, runId } = await params;

  // Verify ownership
  const experiment = await prisma.experiment.findFirst({
    where: { id, userId: user.id },
    include: { testCases: { orderBy: { createdAt: "asc" } } },
  });
  if (!experiment) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const run = await prisma.experimentRun.findFirst({
    where: { id: runId, experimentId: id },
  });
  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });

  if (run.status === "RUNNING") {
    return NextResponse.json({ error: "Run already in progress" }, { status: 409 });
  }
  if (run.status === "COMPLETED") {
    return NextResponse.json({ error: "Run already completed" }, { status: 409 });
  }

  if (experiment.testCases.length === 0) {
    return NextResponse.json({ error: "No test cases to run" }, { status: 400 });
  }

  // Mark as running
  await prisma.experimentRun.update({
    where: { id: runId },
    data: { status: "RUNNING", startedAt: new Date() },
  });

  await prisma.experiment.update({
    where: { id },
    data: { status: "RUNNING" },
  });

  // Execute each test case
  const provider = run.provider as "openai" | "anthropic" | "deepseek" | "gemini";

  for (const tc of experiment.testCases) {
    const messages: { role: "system" | "user"; content: string }[] = [];
    if (run.systemPrompt) {
      messages.push({ role: "system", content: run.systemPrompt });
    }
    messages.push({ role: "user", content: tc.input });

    let output: string | null = null;
    let latencyMs: number | null = null;
    let inputTokens: number | null = null;
    let outputTokens: number | null = null;
    let costUsd: number | null = null;
    let error: string | null = null;
    let score: number | null = null;
    let judgeModel: string | null = null;
    let judgeReason: string | null = null;

    try {
      const result = await callLLM(provider, run.model, messages, run.temperature);
      output = result.output;
      latencyMs = result.latencyMs;
      inputTokens = result.inputTokens;
      outputTokens = result.outputTokens;
      costUsd = estimateCost(provider, run.model, inputTokens, outputTokens);

      // AI Judge scoring
      try {
        const judgment = await judgeOutput(tc.input, output, tc.expected);
        score = judgment.score;
        judgeModel = judgment.judgeModel;
        judgeReason = judgment.reason;
      } catch {
        // Judge failure is non-fatal — score stays null
      }
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }

    await prisma.experimentScore.create({
      data: {
        runId,
        testCaseId: tc.id,
        output,
        latencyMs,
        inputTokens,
        outputTokens,
        costUsd,
        error,
        score,
        judgeModel,
        judgeReason,
      },
    });
  }

  // Mark as completed
  await prisma.experimentRun.update({
    where: { id: runId },
    data: { status: "COMPLETED", completedAt: new Date() },
  });

  // Check if all runs are completed → mark experiment as completed
  const pendingRuns = await prisma.experimentRun.count({
    where: { experimentId: id, status: { not: "COMPLETED" } },
  });
  if (pendingRuns === 0) {
    await prisma.experiment.update({
      where: { id },
      data: { status: "COMPLETED" },
    });
  }

  return NextResponse.json({ ok: true, scoresCount: experiment.testCases.length });
}
