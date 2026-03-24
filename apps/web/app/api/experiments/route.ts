import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../lib/auth";
import { prisma } from "../../lib/prisma";

/**
 * GET /api/experiments — list all experiments for the current user.
 */
export async function GET() {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const experiments = await prisma.experiment.findMany({
    where: { userId: user.id },
    include: {
      _count: { select: { testCases: true, runs: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(experiments);
}

/**
 * POST /api/experiments — create a new experiment.
 *
 * Body: { name: string, description?: string }
 */
export async function POST(request: NextRequest) {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  if (!body.name || typeof body.name !== "string") {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const experiment = await prisma.experiment.create({
    data: {
      userId: user.id,
      name: body.name,
      description: body.description || null,
    },
  });

  return NextResponse.json(experiment, { status: 201 });
}
