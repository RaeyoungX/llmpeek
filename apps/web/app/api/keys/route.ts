import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "../../lib/auth";
import { prisma } from "../../lib/prisma";
import { generateApiKey } from "../../lib/api-key";

/**
 * GET /api/keys — list all API keys for the current user.
 */
export async function GET() {
  const user = await getOrCreateUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const keys = await prisma.apiKey.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      lastUsed: true,
      revokedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(keys);
}

/**
 * POST /api/keys — create a new API key.
 *
 * Body: { name?: string }
 * Returns the raw key ONCE in the response. It is never stored or retrievable.
 */
export async function POST(request: NextRequest) {
  const user = await getOrCreateUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let name = "Default";
  try {
    const body = await request.json();
    if (body.name && typeof body.name === "string") name = body.name.slice(0, 64);
  } catch {
    // Use default name
  }

  const { raw, hash, prefix } = generateApiKey();

  const key = await prisma.apiKey.create({
    data: {
      userId: user.id,
      name,
      keyHash: hash,
      keyPrefix: prefix,
    },
    select: { id: true, name: true, keyPrefix: true, createdAt: true },
  });

  return NextResponse.json({ ...key, raw }, { status: 201 });
}
