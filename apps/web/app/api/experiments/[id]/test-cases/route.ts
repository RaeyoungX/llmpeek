import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../../../lib/auth";
import { prisma } from "../../../../lib/prisma";

/**
 * GET /api/experiments/:id/test-cases — list test cases for an experiment.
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
  if (!experiment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const testCases = await prisma.testCase.findMany({
    where: { experimentId: id },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(testCases);
}

/**
 * POST /api/experiments/:id/test-cases — add test case(s).
 *
 * Body: { input: string, expected?: string }
 *   or: [{ input: string, expected?: string }, ...]
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const experiment = await prisma.experiment.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!experiment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const items: { input: string; expected?: string }[] = Array.isArray(body) ? body : [body];

  if (items.length === 0 || !items.every((i) => i.input && typeof i.input === "string")) {
    return NextResponse.json({ error: "Each test case requires an 'input' string" }, { status: 400 });
  }

  const created = await prisma.testCase.createMany({
    data: items.map((i) => ({
      experimentId: id,
      input: i.input,
      expected: i.expected || null,
    })),
  });

  return NextResponse.json({ ok: true, count: created.count }, { status: 201 });
}
