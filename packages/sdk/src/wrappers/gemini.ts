/**
 * Google Gemini client wrapper for LLMPeek observability.
 *
 * Intercepts `model.generateContent()` and `model.generateContentStream()`
 * on `GoogleGenerativeAI.getGenerativeModel()` results.
 *
 * peerDependency: @google/generative-ai ^0.21.0
 */
import type {
  GoogleGenerativeAI,
  GenerativeModel,
  GenerateContentResult,
  GenerateContentStreamResult,
  GenerateContentRequest,
  EnhancedGenerateContentResponse,
} from '@google/generative-ai';

import { reportQueue } from '../utils/queue.js';
import { estimateCost } from '../utils/cost.js';
import type { LLMPeekOptions } from '../types.js';

// ---------------------------------------------------------------------------
// Streaming path
// ---------------------------------------------------------------------------

function createTrackingIterator(
  source: AsyncIterator<EnhancedGenerateContentResponse>,
  model: string,
  request: unknown,
  startTime: number,
  llmpeekOptions: LLMPeekOptions | undefined,
): AsyncIterableIterator<EnhancedGenerateContentResponse> {
  let reported = false;
  let inputTokens: number | null = null;
  let outputTokens: number | null = null;

  const report = (): void => {
    if (reported) return;
    reported = true;
    try {
      reportQueue.add({
        provider: 'gemini',
        model,
        startTime: new Date(startTime).toISOString(),
        latencyMs: Date.now() - startTime,
        inputTokens,
        outputTokens,
        costUsd: estimateCost('gemini', model, inputTokens, outputTokens),
        messages: request,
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
          const usage = result.value.usageMetadata;
          if (usage) {
            inputTokens = usage.promptTokenCount ?? null;
            outputTokens = usage.candidatesTokenCount ?? null;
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

// ---------------------------------------------------------------------------
// Model proxy
// ---------------------------------------------------------------------------

function wrapModel(
  genModel: GenerativeModel,
  llmpeekOptions: LLMPeekOptions | undefined,
): GenerativeModel {
  const modelName = genModel.model;

  return new Proxy(genModel, {
    get(target, prop, receiver) {
      // ── generateContent (non-streaming) ─────────────────────────────
      if (prop === 'generateContent') {
        const original = target.generateContent.bind(target);
        return async function wrappedGenerateContent(
          ...args: Parameters<GenerativeModel['generateContent']>
        ): Promise<GenerateContentResult> {
          const startTime = Date.now();
          const request = args[0];
          const result = await original(...args);
          try {
            const usage = result.response.usageMetadata;
            const inputTokens = usage?.promptTokenCount ?? null;
            const outputTokens = usage?.candidatesTokenCount ?? null;
            reportQueue.add({
              provider: 'gemini',
              model: modelName,
              startTime: new Date(startTime).toISOString(),
              latencyMs: Date.now() - startTime,
              inputTokens,
              outputTokens,
              costUsd: estimateCost('gemini', modelName, inputTokens, outputTokens),
              messages: request,
              response: result.response,
              metadata: llmpeekOptions?.metadata,
            });
          } catch {
            // Silent.
          }
          return result;
        };
      }

      // ── generateContentStream ───────────────────────────────────────
      if (prop === 'generateContentStream') {
        const original = target.generateContentStream.bind(target);
        return async function wrappedGenerateContentStream(
          ...args: Parameters<GenerativeModel['generateContentStream']>
        ): Promise<GenerateContentStreamResult> {
          const startTime = Date.now();
          const request = args[0];
          const result = await original(...args);

          // Wrap the stream's async iterator.
          const originalStream = result.stream;
          const wrappedStream = {
            [Symbol.asyncIterator](): AsyncIterableIterator<EnhancedGenerateContentResponse> {
              const iterator = originalStream[Symbol.asyncIterator]();
              return createTrackingIterator(iterator, modelName, request, startTime, llmpeekOptions);
            },
          };

          return new Proxy(result, {
            get(t, p, r) {
              if (p === 'stream') return wrappedStream;
              return Reflect.get(t, p, r);
            },
          });
        };
      }

      return Reflect.get(target, prop, receiver);
    },
  });
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Wraps a GoogleGenerativeAI instance with LLMPeek observability.
 *
 * Intercepts `getGenerativeModel()` so every model returned has its
 * `generateContent` and `generateContentStream` calls tracked.
 *
 * @example
 * ```ts
 * import { GoogleGenerativeAI } from '@google/generative-ai';
 * import { wrapGemini } from '@llmpeek/sdk';
 *
 * const genAI = wrapGemini(new GoogleGenerativeAI(apiKey), {
 *   metadata: { feature: 'translate' },
 * });
 *
 * const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
 * const result = await model.generateContent('Hello');
 * ```
 */
export function wrapGemini<T extends GoogleGenerativeAI>(
  client: T,
  llmpeekOptions?: LLMPeekOptions,
): T {
  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop !== 'getGenerativeModel') {
        return Reflect.get(target, prop, receiver);
      }

      const original = target.getGenerativeModel.bind(target);
      return function wrappedGetGenerativeModel(
        ...args: Parameters<GoogleGenerativeAI['getGenerativeModel']>
      ): GenerativeModel {
        const model = original(...args);
        return wrapModel(model, llmpeekOptions);
      };
    },
  });
}
