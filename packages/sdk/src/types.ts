export interface LLMPeekMetadata {
  feature?: string;
  promptVersion?: string;
}

export interface LLMPeekOptions {
  metadata?: LLMPeekMetadata;
}

export interface ReportRecord {
  startTime: string;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  messages: unknown;
  response?: unknown;
  metadata?: LLMPeekMetadata;
}
