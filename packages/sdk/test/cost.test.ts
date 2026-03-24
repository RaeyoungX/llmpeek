import { describe, expect, it } from 'vitest';
import { estimateCost } from '../src/utils/cost.js';

describe('estimateCost', () => {
  it('calculates cost for a known OpenAI model', () => {
    // gpt-4o: $2.5 input / $10 output per 1M tokens
    const cost = estimateCost('openai', 'gpt-4o', 1000, 500);
    expect(cost).toBeCloseTo(0.0025 + 0.005, 6); // 0.0075
  });

  it('calculates cost for a known Anthropic model', () => {
    // claude-sonnet-4-0: $3 input / $15 output per 1M tokens
    const cost = estimateCost('anthropic', 'claude-sonnet-4-0', 2000, 1000);
    expect(cost).toBeCloseTo(0.006 + 0.015, 6); // 0.021
  });

  it('calculates cost for a DeepSeek model', () => {
    // deepseek-chat: $0.27 input / $1.1 output per 1M tokens
    const cost = estimateCost('deepseek', 'deepseek-chat', 10000, 5000);
    expect(cost).toBeCloseTo(0.0027 + 0.0055, 6);
  });

  it('calculates cost for a Gemini model', () => {
    // gemini-2.5-flash: $0.15 input / $0.6 output per 1M tokens
    const cost = estimateCost('gemini', 'gemini-2.5-flash', 10000, 5000);
    expect(cost).toBeCloseTo(0.0015 + 0.003, 6);
  });

  it('returns null for unknown models', () => {
    expect(estimateCost('openai', 'unknown-model', 100, 100)).toBeNull();
  });

  it('returns null when both token counts are null', () => {
    expect(estimateCost('openai', 'gpt-4o', null, null)).toBeNull();
  });

  it('handles partial token counts (input only)', () => {
    const cost = estimateCost('openai', 'gpt-4o', 1000, null);
    expect(cost).toBeCloseTo(0.0025, 6);
  });

  it('strips date suffixes for fuzzy matching', () => {
    const cost = estimateCost('anthropic', 'claude-3-5-sonnet-20241022', 1000, 1000);
    expect(cost).toBeCloseTo(0.003 + 0.015, 6);
  });
});
