import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../../../../lib/auth";
import { prisma } from "../../../../../lib/prisma";

/**
 * DELETE /api/experiments/:id/test-cases/:caseId — remove a test case.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; caseId: string }> },
) {
  const user = await getOrCreateUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, caseId } = await params;

  const experiment = await prisma.experiment.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!experiment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const testCase = await prisma.testCase.findFirst({
    where: { id: caseId, experimentId: id },
  });
  if (!testCase) {
    return NextResponse.json({ error: "Test case not found" }, { status: 404 });
  }

  await prisma.testCase.delete({ where: { id: caseId } });

  return NextResponse.json({ ok: true });
}
