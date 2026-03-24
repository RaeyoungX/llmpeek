import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../lib/auth";
import { prisma } from "../../lib/prisma";
import type { Prisma } from "../../generated/prisma/client";

/**
 * GET /api/logs?page=1&limit=50&provider=openai&model=gpt-4o&feature=chat
 *
 * Paginated, filterable trace log list.
 */
export async function GET(request: NextRequest) {
  const user = await getOrCreateUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const page = Math.max(Number(sp.get("page")) || 1, 1);
  const limit = Math.min(Math.max(Number(sp.get("limit")) || 50, 1), 100);
  const skip = (page - 1) * limit;

  const where: Prisma.TraceWhereInput = { userId: user.id };
  if (sp.get("provider")) where.provider = sp.get("provider")!;
  if (sp.get("model")) where.model = sp.get("model")!;
  if (sp.get("feature")) where.feature = sp.get("feature")!;
  if (sp.get("promptVersion")) where.promptVersion = sp.get("promptVersion")!;

  const [traces, total] = await Promise.all([
    prisma.trace.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        provider: true,
        model: true,
        startTime: true,
        latencyMs: true,
        inputTokens: true,
        outputTokens: true,
        costUsd: true,
        error: true,
        feature: true,
        promptVersion: true,
        createdAt: true,
      },
    }),
    prisma.trace.count({ where }),
  ]);

  return NextResponse.json({
    data: traces,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}
