import type { Provider } from '../types.js';

// ---------------------------------------------------------------------------
// Per-token pricing (USD) — input / output per 1 M tokens.
// Source: provider pricing pages as of 2025-05.
// ---------------------------------------------------------------------------

interface ModelPricing {
  inputPerM: number;
  outputPerM: number;
}

const PRICING: Record<string, ModelPricing> = {
  // OpenAI
  'gpt-4o': { inputPerM: 2.5, outputPerM: 10 },
  'gpt-4o-mini': { inputPerM: 0.15, outputPerM: 0.6 },
  'gpt-4-turbo': { inputPerM: 10, outputPerM: 30 },
  'gpt-4': { inputPerM: 30, outputPerM: 60 },
  'gpt-3.5-turbo': { inputPerM: 0.5, outputPerM: 1.5 },
  'o1': { inputPerM: 15, outputPerM: 60 },
  'o1-mini': { inputPerM: 3, outputPerM: 12 },
  'o3': { inputPerM: 10, outputPerM: 40 },
  'o3-mini': { inputPerM: 1.1, outputPerM: 4.4 },
  'o4-mini': { inputPerM: 1.1, outputPerM: 4.4 },

  // Anthropic
  'claude-opus-4-0': { inputPerM: 15, outputPerM: 75 },
  'claude-sonnet-4-0': { inputPerM: 3, outputPerM: 15 },
  'claude-3-5-sonnet-20241022': { inputPerM: 3, outputPerM: 15 },
  'claude-3-5-haiku-20241022': { inputPerM: 0.8, outputPerM: 4 },
  'claude-3-opus-20240229': { inputPerM: 15, outputPerM: 75 },

  // DeepSeek
  'deepseek-chat': { inputPerM: 0.27, outputPerM: 1.1 },
  'deepseek-reasoner': { inputPerM: 0.55, outputPerM: 2.19 },

  // Gemini
  'gemini-2.5-pro': { inputPerM: 1.25, outputPerM: 10 },
  'gemini-2.5-flash': { inputPerM: 0.15, outputPerM: 0.6 },
  'gemini-2.0-flash': { inputPerM: 0.1, outputPerM: 0.4 },
  'gemini-1.5-pro': { inputPerM: 1.25, outputPerM: 5 },
  'gemini-1.5-flash': { inputPerM: 0.075, outputPerM: 0.3 },
};

/**
 * Estimates the cost in USD for a given model call.
 *
 * Returns `null` when the model is not in the pricing table or when token
 * counts are unavailable — callers should treat `null` as "unknown cost".
 */
export function estimateCost(
  _provider: Provider,
  model: string,
  inputTokens: number | null,
  outputTokens: number | null,
): number | null {
  if (inputTokens == null && outputTokens == null) return null;

  // Try exact match first, then strip date suffixes for fuzzy match.
  const pricing = PRICING[model] ?? PRICING[model.replace(/-\d{8}$/, '')];
  if (!pricing) return null;

  const inputCost = (inputTokens ?? 0) * (pricing.inputPerM / 1_000_000);
  const outputCost = (outputTokens ?? 0) * (pricing.outputPerM / 1_000_000);
  return inputCost + outputCost;
}
