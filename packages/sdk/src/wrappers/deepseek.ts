/**
 * DeepSeek client wrapper for LLMPeek observability.
 *
 * DeepSeek uses an OpenAI-compatible API, so this is a thin re-export that
 * delegates to the same proxy machinery with `provider: 'deepseek'`.
 *
 * peerDependency: openai ^4.0.0
 */
import type OpenAI from 'openai';

import { wrapOpenAICompatible } from './openai.js';
import type { LLMPeekOptions } from '../types.js';

/**
 * Wraps a DeepSeek client (which uses the OpenAI SDK) with LLMPeek
 * observability. Events are tagged with `provider: 'deepseek'`.
 *
 * @example
 * ```ts
 * import OpenAI from 'openai';
 * import { wrapDeepSeek } from '@llmpeek/sdk';
 *
 * const client = wrapDeepSeek(
 *   new OpenAI({ baseURL: 'https://api.deepseek.com', apiKey: '...' }),
 * );
 *
 * const res = await client.chat.completions.create({
 *   model: 'deepseek-chat',
 *   messages: [{ role: 'user', content: 'Hello' }],
 * });
 * ```
 */
export function wrapDeepSeek<T extends OpenAI>(
  client: T,
  llmpeekOptions?: LLMPeekOptions,
): T {
  return wrapOpenAICompatible(client, 'deepseek', llmpeekOptions);
}
