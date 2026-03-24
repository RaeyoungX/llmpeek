/**
 * Integration tests for wrapOpenAI.
 *
 * The OpenAI client and the ingest network call are both fully mocked —
 * no real API requests are made.
 *
 * Module-mocking strategy: vi.mock is hoisted before any import, so the
 * `reportQueue` used inside openai.ts and the one imported here are the
 * same mock object.  We can therefore assert on `.add` call arguments.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Must be declared before the module imports they affect (vitest hoists this).
vi.mock('../src/utils/queue.js', () => ({
  reportQueue: { add: vi.fn() },
}));

import type OpenAI from 'openai';
import type { ChatCompletionChunk } from 'openai/resources/chat/completions';
import type { Stream } from 'openai/streaming';

import { reportQueue } from '../src/utils/queue.js';
import { wrapOpenAI } from '../src/wrappers/openai.js';

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

const MESSAGES = [{ role: 'user' as const, content: 'Hello' }];

/** Minimal valid ChatCompletion. */
const FAKE_COMPLETION = {
  id: 'chatcmpl-abc',
  object: 'chat.completion',
  created: 1_700_000_000,
  model: 'gpt-4o',
  choices: [
    {
      index: 0,
      message: { role: 'assistant', content: 'Hi there!', refusal: null },
      finish_reason: 'stop',
      logprobs: null,
    },
  ],
  usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
};

/**
 * Two-chunk stream: one content delta + one usage-only chunk
 * (mirrors the `stream_options: { include_usage: true }` behaviour).
 */
const STREAM_CHUNKS = [
  {
    id: 'chatcmpl-abc',
    object: 'chat.completion.chunk',
    created: 1_700_000_000,
    model: 'gpt-4o',
    choices: [{ index: 0, delta: { content: 'Hi' }, finish_reason: null, logprobs: null }],
  },
  {
    id: 'chatcmpl-abc',
    object: 'chat.completion.chunk',
    created: 1_700_000_000,
    model: 'gpt-4o',
    choices: [],
    // Usage is delivered in a trailing chunk when include_usage is enabled.
    usage: { prompt_tokens: 10, completion_tokens: 3, total_tokens: 13 },
  },
] as unknown as ChatCompletionChunk[];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Builds a minimal fake OpenAI client whose only real member is
 * `chat.completions.create`, wired to the supplied mock function.
 */
function makeFakeClient(createFn: ReturnType<typeof vi.fn>): OpenAI {
  return {
    chat: { completions: { create: createFn } },
  } as unknown as OpenAI;
}

/**
 * Returns a minimal AsyncIterable that the wrapStream Proxy can intercept.
 * The Proxy calls `stream[Symbol.asyncIterator]()` internally, so we only
 * need to implement that one method.
 */
function makeStream(chunks: ChatCompletionChunk[]): Stream<ChatCompletionChunk> {
  return {
    [Symbol.asyncIterator]() {
      let i = 0;
      return {
        async next(): Promise<IteratorResult<ChatCompletionChunk>> {
          if (i < chunks.length) {
            // Non-null assertion is safe: we checked the bounds above.
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            return { done: false, value: chunks[i++]! };
          }
          return { done: true, value: undefined as unknown as ChatCompletionChunk };
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      };
    },
  } as unknown as Stream<ChatCompletionChunk>;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('wrapOpenAI', () => {
  let mockCreate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockCreate = vi.fn();
    vi.mocked(reportQueue.add).mockClear();
  });

  // ── Test 1 ────────────────────────────────────────────────────────────────

  it('adds a record to reportQueue after a successful non-streaming call', async () => {
    mockCreate.mockResolvedValueOnce(FAKE_COMPLETION);
    const client = wrapOpenAI(makeFakeClient(mockCreate));

    const result = await client.chat.completions.create({
      model: 'gpt-4o',
      messages: MESSAGES,
    });

    // The original response is returned unchanged.
    expect(result).toBe(FAKE_COMPLETION);

    // Exactly one record is enqueued, never awaited by the wrapper.
    expect(reportQueue.add).toHaveBeenCalledOnce();
    expect(reportQueue.add).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'openai',
        model: 'gpt-4o',
        inputTokens: 10,
        outputTokens: 5,
        costUsd: expect.any(Number),
        latencyMs: expect.any(Number),
        messages: MESSAGES,
        response: FAKE_COMPLETION,
      }),
    );
  });

  // ── Test 2 ────────────────────────────────────────────────────────────────

  it('propagates OpenAI API errors to the caller and does not report', async () => {
    const apiError = new Error('429 Too Many Requests');
    mockCreate.mockRejectedValueOnce(apiError);
    const client = wrapOpenAI(makeFakeClient(mockCreate));

    // The error must reach the caller exactly as thrown.
    await expect(
      client.chat.completions.create({ model: 'gpt-4o', messages: MESSAGES }),
    ).rejects.toThrow('429 Too Many Requests');

    // reportQueue.add must not be called when the API itself fails.
    expect(reportQueue.add).not.toHaveBeenCalled();
  });

  // ── Test 3 ────────────────────────────────────────────────────────────────

  it('adds a record to reportQueue only after the stream is fully consumed', async () => {
    mockCreate.mockResolvedValueOnce(makeStream(STREAM_CHUNKS));
    const client = wrapOpenAI(makeFakeClient(mockCreate), {
      metadata: { feature: 'chat-v2', promptVersion: 'v1' },
    });

    const stream = await client.chat.completions.create({
      model: 'gpt-4o',
      messages: MESSAGES,
      stream: true,
    });

    // No report yet — the stream hasn't been iterated.
    expect(reportQueue.add).not.toHaveBeenCalled();

    // Consume every chunk.
    const collected: ChatCompletionChunk[] = [];
    for await (const chunk of stream) {
      collected.push(chunk);
    }

    // Both content chunk and usage chunk should reach the consumer.
    expect(collected).toHaveLength(2);

    // Report fires exactly once, after the iterator signals done.
    expect(reportQueue.add).toHaveBeenCalledOnce();
    expect(reportQueue.add).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'openai',
        model: 'gpt-4o',
        inputTokens: 10,
        outputTokens: 3,
        costUsd: expect.any(Number),
        latencyMs: expect.any(Number),
        messages: MESSAGES,
        metadata: { feature: 'chat-v2', promptVersion: 'v1' },
      }),
    );
  });
});
