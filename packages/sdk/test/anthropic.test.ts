/**
 * Integration tests for wrapAnthropic.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/utils/queue.js', () => ({
  reportQueue: { add: vi.fn() },
}));

import type Anthropic from '@anthropic-ai/sdk';
import type { Message, RawMessageStreamEvent } from '@anthropic-ai/sdk/resources/messages';
import type { Stream } from '@anthropic-ai/sdk/streaming';

import { reportQueue } from '../src/utils/queue.js';
import { wrapAnthropic } from '../src/wrappers/anthropic.js';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const MESSAGES: Anthropic.MessageCreateParams['messages'] = [
  { role: 'user', content: 'Hello' },
];

const FAKE_MESSAGE: Message = {
  id: 'msg_abc',
  type: 'message',
  role: 'assistant',
  model: 'claude-sonnet-4-0',
  content: [{ type: 'text', text: 'Hi there!' }],
  stop_reason: 'end_turn',
  stop_sequence: null,
  usage: { input_tokens: 12, output_tokens: 8, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
} as Message;

const STREAM_EVENTS: RawMessageStreamEvent[] = [
  {
    type: 'message_start',
    message: {
      id: 'msg_abc',
      type: 'message',
      role: 'assistant',
      model: 'claude-sonnet-4-0',
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 12, output_tokens: 0 },
    },
  } as RawMessageStreamEvent,
  {
    type: 'content_block_delta',
    index: 0,
    delta: { type: 'text_delta', text: 'Hi' },
  } as RawMessageStreamEvent,
  {
    type: 'message_delta',
    delta: { stop_reason: 'end_turn', stop_sequence: null },
    usage: { output_tokens: 5 },
  } as unknown as RawMessageStreamEvent,
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeFakeClient(createFn: ReturnType<typeof vi.fn>): Anthropic {
  return {
    messages: { create: createFn },
  } as unknown as Anthropic;
}

function makeStream(events: RawMessageStreamEvent[]): Stream<RawMessageStreamEvent> {
  return {
    [Symbol.asyncIterator]() {
      let i = 0;
      return {
        async next(): Promise<IteratorResult<RawMessageStreamEvent>> {
          if (i < events.length) {
            return { done: false, value: events[i++]! };
          }
          return { done: true, value: undefined as unknown as RawMessageStreamEvent };
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      };
    },
  } as unknown as Stream<RawMessageStreamEvent>;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('wrapAnthropic', () => {
  let mockCreate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockCreate = vi.fn();
    vi.mocked(reportQueue.add).mockClear();
  });

  it('reports after a successful non-streaming call', async () => {
    mockCreate.mockResolvedValueOnce(FAKE_MESSAGE);
    const client = wrapAnthropic(makeFakeClient(mockCreate));

    const result = await client.messages.create({
      model: 'claude-sonnet-4-0',
      max_tokens: 1024,
      messages: MESSAGES,
    });

    expect(result).toBe(FAKE_MESSAGE);
    expect(reportQueue.add).toHaveBeenCalledOnce();
    expect(reportQueue.add).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'anthropic',
        model: 'claude-sonnet-4-0',
        inputTokens: 12,
        outputTokens: 8,
        costUsd: expect.any(Number),
      }),
    );
  });

  it('propagates API errors and does not report', async () => {
    mockCreate.mockRejectedValueOnce(new Error('401 Unauthorized'));
    const client = wrapAnthropic(makeFakeClient(mockCreate));

    await expect(
      client.messages.create({
        model: 'claude-sonnet-4-0',
        max_tokens: 1024,
        messages: MESSAGES,
      }),
    ).rejects.toThrow('401 Unauthorized');

    expect(reportQueue.add).not.toHaveBeenCalled();
  });

  it('reports after the stream is fully consumed', async () => {
    mockCreate.mockResolvedValueOnce(makeStream(STREAM_EVENTS));
    const client = wrapAnthropic(makeFakeClient(mockCreate), {
      metadata: { feature: 'summarize' },
    });

    const stream = await client.messages.create({
      model: 'claude-sonnet-4-0',
      max_tokens: 1024,
      messages: MESSAGES,
      stream: true,
    });

    expect(reportQueue.add).not.toHaveBeenCalled();

    const collected: RawMessageStreamEvent[] = [];
    for await (const event of stream) {
      collected.push(event);
    }

    expect(collected).toHaveLength(3);
    expect(reportQueue.add).toHaveBeenCalledOnce();
    expect(reportQueue.add).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'anthropic',
        model: 'claude-sonnet-4-0',
        inputTokens: 12,
        outputTokens: 5,
        metadata: { feature: 'summarize' },
      }),
    );
  });
});
