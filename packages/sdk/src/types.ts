// ---------------------------------------------------------------------------
// Metadata — user-supplied context attached to every reported event.
// ---------------------------------------------------------------------------

export interface LLMPeekMetadata {
  feature?: string;
  promptVersion?: string;
  userId?: string;
  externalUserId?: string;
  expectedSchema?: unknown;
}

// ---------------------------------------------------------------------------
// Options passed to each `wrap*` function.
// ---------------------------------------------------------------------------

export interface LLMPeekOptions {
  metadata?: LLMPeekMetadata;
}

// ---------------------------------------------------------------------------
// The record shape pushed into the reporting queue.
// ---------------------------------------------------------------------------

export type Provider = 'openai' | 'anthropic' | 'deepseek' | 'gemini';

export interface ReportRecord {
  provider: Provider;
  model: string;
  startTime: string;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  messages: unknown;
  response?: unknown;
  error?: string;
  metadata?: LLMPeekMetadata;
  parsedSuccess?: boolean;
  parsedOutput?: unknown;
  parseError?: string;
}
