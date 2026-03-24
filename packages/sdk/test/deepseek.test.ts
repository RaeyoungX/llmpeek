/**
 * Integration tests for wrapDeepSeek.
 *
 * Since DeepSeek uses the OpenAI SDK, this mainly verifies that the
 * provider tag is set to 'deepseek'.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/utils/queue.js', () => ({
  reportQueue: { add: vi.fn() },
}));

import type OpenAI from 'openai';

import { reportQueue } from '../src/utils/queue.js';
import { wrapDeepSeek } from '../src/wrappers/deepseek.js';

const MESSAGES = [{ role: 'user' as const, content: 'Hello' }];

const FAKE_COMPLETION = {
  id: 'chatcmpl-abc',
  object: 'chat.completion',
  created: 1_700_000_000,
  model: 'deepseek-chat',
  choices: [
    {
      index: 0,
      message: { role: 'assistant', content: 'Hi!' },
      finish_reason: 'stop',
      logprobs: null,
    },
  ],
  usage: { prompt_tokens: 8, completion_tokens: 4, total_tokens: 12 },
};

describe('wrapDeepSeek', () => {
  let mockCreate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockCreate = vi.fn();
    vi.mocked(reportQueue.add).mockClear();
  });

  it('reports with provider deepseek', async () => {
    mockCreate.mockResolvedValueOnce(FAKE_COMPLETION);
    const client = wrapDeepSeek({
      chat: { completions: { create: mockCreate } },
    } as unknown as OpenAI);

    await client.chat.completions.create({
      model: 'deepseek-chat',
      messages: MESSAGES,
    });

    expect(reportQueue.add).toHaveBeenCalledOnce();
    expect(reportQueue.add).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'deepseek',
        model: 'deepseek-chat',
        inputTokens: 8,
        outputTokens: 4,
        costUsd: expect.any(Number),
      }),
    );
  });
});
