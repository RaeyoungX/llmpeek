import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../../lib/auth";
import { prisma } from "../../../lib/prisma";

/**
 * GET /api/experiments/:id — full experiment detail with test cases and runs.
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
    include: {
      testCases: { orderBy: { createdAt: "asc" } },
      runs: {
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { scores: true } },
        },
      },
    },
  });

  if (!experiment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(experiment);
}

/**
 * PATCH /api/experiments/:id — update experiment name/description.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();

  const experiment = await prisma.experiment.findFirst({
    where: { id, userId: user.id },
  });
  if (!experiment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updated = await prisma.experiment.update({
    where: { id },
    data: {
      ...(body.name && { name: body.name }),
      ...(body.description !== undefined && { description: body.description }),
    },
  });

  return NextResponse.json(updated);
}

/**
 * DELETE /api/experiments/:id — delete experiment and all related data.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const experiment = await prisma.experiment.findFirst({
    where: { id, userId: user.id },
  });
  if (!experiment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.experiment.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
