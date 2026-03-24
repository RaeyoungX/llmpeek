import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../lib/prisma";
import { hashApiKey } from "../../lib/api-key";

/**
 * POST /api/ingest
 *
 * Receives an array of trace events from the SDK.
 * Authenticated via `X-API-Key` header (hashed lookup against ApiKey table).
 */

interface TraceEvent {
  provider: string;
  model: string;
  startTime: string;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  messages: unknown;
  response?: unknown;
  error?: string;
  metadata?: {
    feature?: string;
    promptVersion?: string;
    userId?: string;
    externalUserId?: string;
    expectedSchema?: unknown;
  };
  parsedSuccess?: boolean;
  parsedOutput?: unknown;
  parseError?: string;
}

export async function POST(request: NextRequest) {
  // --- Auth via API key ---
  const rawKey = request.headers.get("x-api-key");
  if (!rawKey) {
    return NextResponse.json({ error: "Missing X-API-Key header" }, { status: 401 });
  }

  const keyHash = hashApiKey(rawKey);
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash },
    select: { id: true, userId: true, revokedAt: true },
  });

  if (!apiKey || apiKey.revokedAt) {
    return NextResponse.json({ error: "Invalid or revoked API key" }, { status: 401 });
  }

  // --- Parse body ---
  let events: TraceEvent[];
  try {
    const body = await request.json();
    events = Array.isArray(body) ? body : [body];
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (events.length === 0) {
    return NextResponse.json({ error: "Empty event array" }, { status: 400 });
  }

  // --- Insert traces ---
  const traces = events.map((e) => ({
    userId: apiKey.userId,
    apiKeyId: apiKey.id,
    provider: e.provider,
    model: e.model,
    startTime: new Date(e.startTime),
    latencyMs: e.latencyMs,
    inputTokens: e.inputTokens,
    outputTokens: e.outputTokens,
    costUsd: e.costUsd,
    messages: e.messages as object,
    response: (e.response as object) ?? undefined,
    error: e.error,
    parsedSuccess: e.parsedSuccess,
    parsedOutput: (e.parsedOutput as object) ?? undefined,
    parseError: e.parseError,
    feature: e.metadata?.feature,
    promptVersion: e.metadata?.promptVersion,
    externalUserId: e.metadata?.externalUserId ?? e.metadata?.userId,
  }));

  await prisma.trace.createMany({ data: traces });

  // Touch lastUsed on the API key (fire-and-forget)
  prisma.apiKey.update({ where: { id: apiKey.id }, data: { lastUsed: new Date() } }).catch(() => {});

  return NextResponse.json({ ok: true, count: traces.length });
}
