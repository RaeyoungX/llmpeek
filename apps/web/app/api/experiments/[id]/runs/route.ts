import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../../../lib/auth";
import { prisma } from "../../../../lib/prisma";

/**
 * GET /api/experiments/:id/runs — list all runs for an experiment.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const experiment = await prisma.experiment.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!experiment) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const runs = await prisma.experimentRun.findMany({
    where: { experimentId: id },
    include: { _count: { select: { scores: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(runs);
}

/**
 * POST /api/experiments/:id/runs — create and start an experiment run.
 *
 * Body: {
 *   label: string,
 *   provider: string,
 *   model: string,
 *   systemPrompt?: string,
 *   temperature?: number,
 * }
 *
 * The run is created in DRAFT status. The client should then call
 * POST /api/experiments/:id/runs/:runId/execute to actually start it.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();

  const experiment = await prisma.experiment.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!experiment) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!body.label || !body.provider || !body.model) {
    return NextResponse.json(
      { error: "label, provider, and model are required" },
      { status: 400 },
    );
  }

  const run = await prisma.experimentRun.create({
    data: {
      experimentId: id,
      label: body.label,
      provider: body.provider,
      model: body.model,
      systemPrompt: body.systemPrompt || null,
      temperature: body.temperature ?? 0,
    },
  });

  return NextResponse.json(run, { status: 201 });
}
