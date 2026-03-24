/**
 * OpenAI client wrapper for LLMPeek observability.
 *
 * Uses the Proxy pattern so the wrapped client is a drop-in replacement —
 * no type changes, no interface changes, zero impact on existing call sites.
 *
 * peerDependency: openai ^4.0.0
 */
import type OpenAI from 'openai';
import type {
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionCreateParamsNonStreaming,
  ChatCompletionCreateParamsStreaming,
} from 'openai/resources/chat/completions';
import type { Stream } from 'openai/streaming';

import { reportQueue } from '../utils/queue.js';
import { estimateCost } from '../utils/cost.js';
import type { LLMPeekOptions, Provider } from '../types.js';

// Extracts the RequestOptions type directly from the SDK so we never need to
// import internal `openai/core` ourselves.
type CreateOptions = Parameters<OpenAI['chat']['completions']['create']>[1];

// ---------------------------------------------------------------------------
// Streaming path
// ---------------------------------------------------------------------------

/**
 * Wraps an individual AsyncIterator so we can observe each chunk and report
 * once the stream has fully drained (or errors / is cancelled).
 */
function createTrackingIterator(
  source: AsyncIterator<ChatCompletionChunk>,
  params: ChatCompletionCreateParamsStreaming,
  startTime: number,
  provider: Provider,
  llmpeekOptions: LLMPeekOptions | undefined,
): AsyncIterableIterator<ChatCompletionChunk> {
  let reported = false;
  let inputTokens: number | null = null;
  let outputTokens: number | null = null;

  const report = (): void => {
    if (reported) return;
    reported = true;
    try {
      reportQueue.add({
        provider,
        model: params.model,
        startTime: new Date(startTime).toISOString(),
        latencyMs: Date.now() - startTime,
        inputTokens,
        outputTokens,
        costUsd: estimateCost(provider, params.model, inputTokens, outputTokens),
        messages: params.messages,
        metadata: llmpeekOptions?.metadata,
      });
    } catch {
      // reportQueue.add is synchronous array push and should never throw,
      // but guard anyway so reporting can never surface to callers.
    }
  };

  return {
    async next() {
      try {
        const result = await source.next();

        // OpenAI streams include usage in the final chunk when
        // `stream_options: { include_usage: true }` is set.
        if (!result.done && result.value.usage != null) {
          inputTokens = result.value.usage.prompt_tokens ?? null;
          outputTokens = result.value.usage.completion_tokens ?? null;
        }

        if (result.done) report();
        return result;
      } catch (err) {
        report();
        throw err;
      }
    },

    // Called when the consumer breaks out of a `for await` early.
    async return(value?: unknown) {
      report();
      if (source.return != null) return source.return(value);
      return { done: true as const, value: undefined };
    },

    // Called when the consumer throws into the iterator.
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

/**
 * Returns a Proxy of the original `Stream<ChatCompletionChunk>` that
 * intercepts `[Symbol.asyncIterator]` to inject tracking. All other
 * properties (e.g. `controller`, `toReadableStream()`) pass through
 * transparently so consumers don't notice any difference.
 */
function wrapStream(
  stream: Stream<ChatCompletionChunk>,
  params: ChatCompletionCreateParamsStreaming,
  startTime: number,
  provider: Provider,
  llmpeekOptions: LLMPeekOptions | undefined,
): Stream<ChatCompletionChunk> {
  return new Proxy(stream, {
    get(target, prop, receiver) {
      if (prop === Symbol.asyncIterator) {
        return (): AsyncIterator<ChatCompletionChunk> => {
          const iterable: AsyncIterable<ChatCompletionChunk> = target;
          const iterator = iterable[Symbol.asyncIterator]();
          return createTrackingIterator(iterator, params, startTime, provider, llmpeekOptions);
        };
      }

      // Bind methods to the original target so that `this`-sensitive
      // internals of the Stream class work correctly.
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

/**
 * Builds the replacement `create` function that is installed on the
 * `completions` proxy.  Handles both streaming and non-streaming modes.
 *
 * Error handling strategy:
 *   - API errors (network, auth, rate-limit, etc.) propagate unchanged to
 *     the caller — we never swallow them.
 *   - Reporting errors are always silent so they can never affect the caller.
 */
function buildInterceptedCreate(
  completions: OpenAI['chat']['completions'],
  provider: Provider,
  llmpeekOptions: LLMPeekOptions | undefined,
) {
  const original = completions.create.bind(completions);

  return function interceptedCreate(
    params: ChatCompletionCreateParamsNonStreaming | ChatCompletionCreateParamsStreaming,
    options?: CreateOptions,
  ) {
    const startTime = Date.now();

    if (params.stream === true) {
      // ── Streaming path ──────────────────────────────────────────────────
      // Cast required because TypeScript cannot narrow through the overloaded
      // `original` signature.  The runtime check above guarantees correctness.
      const streamingOriginal = original as (
        params: ChatCompletionCreateParamsStreaming,
        options?: CreateOptions,
      ) => Promise<Stream<ChatCompletionChunk>>;

      return streamingOriginal(params as ChatCompletionCreateParamsStreaming, options).then(
        (stream) => wrapStream(stream, params as ChatCompletionCreateParamsStreaming, startTime, provider, llmpeekOptions),
      );
    }

    // ── Non-streaming path ───────────────────────────────────────────────
    const nonStreamingOriginal = original as (
      params: ChatCompletionCreateParamsNonStreaming,
      options?: CreateOptions,
    ) => Promise<ChatCompletion>;

    return nonStreamingOriginal(params as ChatCompletionCreateParamsNonStreaming, options).then(
      (response) => {
        try {
          const inputTokens = response.usage?.prompt_tokens ?? null;
          const outputTokens = response.usage?.completion_tokens ?? null;
          reportQueue.add({
            provider,
            model: params.model,
            startTime: new Date(startTime).toISOString(),
            latencyMs: Date.now() - startTime,
            inputTokens,
            outputTokens,
            costUsd: estimateCost(provider, params.model, inputTokens, outputTokens),
            messages: params.messages,
            response,
            metadata: llmpeekOptions?.metadata,
          });
        } catch {
          // Silent — reporting failure must never surface to callers.
        }
        return response;
      },
      // No rejection handler: API errors propagate as-is to the caller.
    );
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Wraps an OpenAI client instance with LLMPeek observability.
 *
 * The returned value is a Proxy typed as `T` so it is a perfect drop-in
 * replacement — no casting needed at call sites.
 *
 * @example
 * ```ts
 * import OpenAI from 'openai';
 * import { wrapOpenAI } from '@llmpeek/sdk';
 *
 * const openai = wrapOpenAI(new OpenAI(), {
 *   metadata: { feature: 'chat', promptVersion: 'v2' },
 * });
 *
 * // Use exactly like a normal OpenAI client:
 * const response = await openai.chat.completions.create({ ... });
 * ```
 *
 * @param client       An existing OpenAI client instance.
 * @param llmpeekOptions  Optional metadata attached to every reported event.
 */
export function wrapOpenAI<T extends OpenAI>(
  client: T,
  llmpeekOptions?: LLMPeekOptions,
): T {
  return wrapOpenAICompatible(client, 'openai', llmpeekOptions);
}

/**
 * Internal helper shared by wrapOpenAI and wrapDeepSeek — both use the
 * OpenAI SDK wire format, only the `provider` tag differs.
 */
export function wrapOpenAICompatible<T extends OpenAI>(
  client: T,
  provider: Provider,
  llmpeekOptions?: LLMPeekOptions,
): T {
  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop !== 'chat') {
        return Reflect.get(target, prop, receiver);
      }

      // Proxy `chat`
      const chat = Reflect.get(target, prop, receiver) as OpenAI['chat'];
      return new Proxy(chat, {
        get(chatTarget, chatProp, chatReceiver) {
          if (chatProp !== 'completions') {
            return Reflect.get(chatTarget, chatProp, chatReceiver);
          }

          // Proxy `chat.completions`
          const completions = Reflect.get(
            chatTarget,
            chatProp,
            chatReceiver,
          ) as OpenAI['chat']['completions'];

          return new Proxy(completions, {
            get(completionsTarget, completionsProp, completionsReceiver) {
              if (completionsProp === 'create') {
                return buildInterceptedCreate(completionsTarget, provider, llmpeekOptions);
              }
              return Reflect.get(completionsTarget, completionsProp, completionsReceiver);
            },
          });
        },
      });
    },
  });
}

export type { LLMPeekOptions };
