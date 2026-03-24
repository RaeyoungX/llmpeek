/**
 * Anthropic client wrapper for LLMPeek observability.
 *
 * Intercepts `client.messages.create()` for both streaming and non-streaming
 * calls using the same Proxy pattern as the OpenAI wrapper.
 *
 * peerDependency: @anthropic-ai/sdk ^0.30.0
 */
import type Anthropic from '@anthropic-ai/sdk';
import type { Message, RawMessageStreamEvent } from '@anthropic-ai/sdk/resources/messages';
import type { Stream } from '@anthropic-ai/sdk/streaming';

import { reportQueue } from '../utils/queue.js';
import { estimateCost } from '../utils/cost.js';
import type { LLMPeekOptions } from '../types.js';

// ---------------------------------------------------------------------------
// Streaming path
// ---------------------------------------------------------------------------

function createTrackingIterator(
  source: AsyncIterator<RawMessageStreamEvent>,
  model: string,
  messages: unknown,
  startTime: number,
  llmpeekOptions: LLMPeekOptions | undefined,
): AsyncIterableIterator<RawMessageStreamEvent> {
  let reported = false;
  let inputTokens: number | null = null;
  let outputTokens: number | null = null;

  const report = (): void => {
    if (reported) return;
    reported = true;
    try {
      reportQueue.add({
        provider: 'anthropic',
        model,
        startTime: new Date(startTime).toISOString(),
        latencyMs: Date.now() - startTime,
        inputTokens,
        outputTokens,
        costUsd: estimateCost('anthropic', model, inputTokens, outputTokens),
        messages,
        metadata: llmpeekOptions?.metadata,
      });
    } catch {
      // Silent.
    }
  };

  return {
    async next() {
      try {
        const result = await source.next();

        if (!result.done) {
          const event = result.value;
          // message_start carries input_tokens
          if (event.type === 'message_start' && event.message?.usage) {
            inputTokens = event.message.usage.input_tokens ?? null;
          }
          // message_delta carries output_tokens
          if (event.type === 'message_delta' && (event as { usage?: { output_tokens?: number } }).usage) {
            outputTokens = (event as { usage?: { output_tokens?: number } }).usage?.output_tokens ?? null;
          }
        }

        if (result.done) report();
        return result;
      } catch (err) {
        report();
        throw err;
      }
    },

    async return(value?: unknown) {
      report();
      if (source.return != null) return source.return(value);
      return { done: true as const, value: undefined };
    },

    async throw(err?: unknown) {
      report();
      if (source.throw != null) return source.throw(err);
      throw err;
    },

    [Symbol.asyncIterator]() {
      return this;
    },
  };
}

function wrapStream(
  stream: Stream<RawMessageStreamEvent>,
  model: string,
  messages: unknown,
  startTime: number,
  llmpeekOptions: LLMPeekOptions | undefined,
): Stream<RawMessageStreamEvent> {
  return new Proxy(stream, {
    get(target, prop, receiver) {
      if (prop === Symbol.asyncIterator) {
        return (): AsyncIterator<RawMessageStreamEvent> => {
          const iterable: AsyncIterable<RawMessageStreamEvent> = target;
          const iterator = iterable[Symbol.asyncIterator]();
          return createTrackingIterator(iterator, model, messages, startTime, llmpeekOptions);
        };
      }

      const value = Reflect.get(target, prop, receiver);
      if (typeof value === 'function') {
        return (value as (...args: unknown[]) => unknown).bind(target);
      }
      return value;
    },
  });
}

// ---------------------------------------------------------------------------
// Intercepted `create` factory
// ---------------------------------------------------------------------------

function buildInterceptedCreate(
  messages: Anthropic['messages'],
  llmpeekOptions: LLMPeekOptions | undefined,
) {
  const original = messages.create.bind(messages);

  return function interceptedCreate(
    params: Anthropic.MessageCreateParams,
    options?: Anthropic.RequestOptions,
  ) {
    const startTime = Date.now();

    if (params.stream === true) {
      const streamOriginal = original as (
        params: Anthropic.MessageCreateParamsStreaming,
        options?: Anthropic.RequestOptions,
      ) => Promise<Stream<RawMessageStreamEvent>>;

      return streamOriginal(params as Anthropic.MessageCreateParamsStreaming, options).then(
        (stream) => wrapStream(stream, params.model, params.messages, startTime, llmpeekOptions),
      );
    }

    const nonStreamOriginal = original as (
      params: Anthropic.MessageCreateParamsNonStreaming,
      options?: Anthropic.RequestOptions,
    ) => Promise<Message>;

    return nonStreamOriginal(params as Anthropic.MessageCreateParamsNonStreaming, options).then(
      (response) => {
        try {
          const inputTokens = response.usage?.input_tokens ?? null;
          const outputTokens = response.usage?.output_tokens ?? null;
          reportQueue.add({
            provider: 'anthropic',
            model: params.model,
            startTime: new Date(startTime).toISOString(),
            latencyMs: Date.now() - startTime,
            inputTokens,
            outputTokens,
            costUsd: estimateCost('anthropic', params.model, inputTokens, outputTokens),
            messages: params.messages,
            response,
            metadata: llmpeekOptions?.metadata,
          });
        } catch {
          // Silent.
        }
        return response;
      },
    );
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Wraps an Anthropic client instance with LLMPeek observability.
 *
 * @example
 * ```ts
 * import Anthropic from '@anthropic-ai/sdk';
 * import { wrapAnthropic } from '@llmpeek/sdk';
 *
 * const client = wrapAnthropic(new Anthropic(), {
 *   metadata: { feature: 'summarize', promptVersion: 'v1' },
 * });
 *
 * const msg = await client.messages.create({ model: 'claude-sonnet-4-0', ... });
 * ```
 */
export function wrapAnthropic<T extends Anthropic>(
  client: T,
  llmpeekOptions?: LLMPeekOptions,
): T {
  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop !== 'messages') {
        return Reflect.get(target, prop, receiver);
      }

      const messages = Reflect.get(target, prop, receiver) as Anthropic['messages'];
      return new Proxy(messages, {
        get(messagesTarget, messagesProp, messagesReceiver) {
          if (messagesProp === 'create') {
            return buildInterceptedCreate(messagesTarget, llmpeekOptions);
          }
          return Reflect.get(messagesTarget, messagesProp, messagesReceiver);
        },
      });
    },
  });
}
