import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../../../../lib/auth";
import { prisma } from "../../../../../lib/prisma";

/**
 * GET /api/experiments/:id/runs/:runId — full run detail with all scores.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; runId: string }> },
) {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, runId } = await params;

  const experiment = await prisma.experiment.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!experiment) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const run = await prisma.experimentRun.findFirst({
    where: { id: runId, experimentId: id },
    include: {
      scores: {
        include: { testCase: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });

  return NextResponse.json(run);
}
