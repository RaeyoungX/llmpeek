import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../../lib/auth";
import { prisma } from "../../../lib/prisma";

/**
 * GET /api/logs/:id
 *
 * Returns the full detail of a single trace (including messages & response).
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getOrCreateUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const trace = await prisma.trace.findFirst({
    where: { id, userId: user.id },
  });

  if (!trace) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(trace);
}
