/**
 * Integration tests for wrapGemini.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/utils/queue.js', () => ({
  reportQueue: { add: vi.fn() },
}));

import type {
  GoogleGenerativeAI,
  GenerativeModel,
  GenerateContentResult,
  GenerateContentStreamResult,
  EnhancedGenerateContentResponse,
} from '@google/generative-ai';

import { reportQueue } from '../src/utils/queue.js';
import { wrapGemini } from '../src/wrappers/gemini.js';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const FAKE_RESPONSE = {
  text: () => 'Hi there!',
  usageMetadata: {
    promptTokenCount: 10,
    candidatesTokenCount: 6,
    totalTokenCount: 16,
  },
  functionCalls: () => [],
} as unknown as EnhancedGenerateContentResponse;

const FAKE_RESULT: GenerateContentResult = {
  response: FAKE_RESPONSE,
} as GenerateContentResult;

const STREAM_RESPONSES = [
  {
    text: () => 'Hi',
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 2, totalTokenCount: 12 },
  },
  {
    text: () => ' there!',
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 6, totalTokenCount: 16 },
  },
] as unknown as EnhancedGenerateContentResponse[];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeFakeModel(overrides: Partial<GenerativeModel> = {}): GenerativeModel {
  return {
    model: 'gemini-2.5-flash',
    generateContent: vi.fn(),
    generateContentStream: vi.fn(),
    ...overrides,
  } as unknown as GenerativeModel;
}

function makeFakeClient(model: GenerativeModel): GoogleGenerativeAI {
  return {
    getGenerativeModel: vi.fn().mockReturnValue(model),
  } as unknown as GoogleGenerativeAI;
}

function makeStreamResult(responses: EnhancedGenerateContentResponse[]): GenerateContentStreamResult {
  return {
    stream: {
      [Symbol.asyncIterator]() {
        let i = 0;
        return {
          async next(): Promise<IteratorResult<EnhancedGenerateContentResponse>> {
            if (i < responses.length) {
              return { done: false, value: responses[i++]! };
            }
            return { done: true, value: undefined as unknown as EnhancedGenerateContentResponse };
          },
          [Symbol.asyncIterator]() {
            return this;
          },
        };
      },
    },
    response: Promise.resolve(responses[responses.length - 1]!),
  } as unknown as GenerateContentStreamResult;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('wrapGemini', () => {
  beforeEach(() => {
    vi.mocked(reportQueue.add).mockClear();
  });

  it('reports after generateContent', async () => {
    const model = makeFakeModel({
      generateContent: vi.fn().mockResolvedValue(FAKE_RESULT),
    } as unknown as Partial<GenerativeModel>);
    const client = wrapGemini(makeFakeClient(model));

    const wrappedModel = client.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await wrappedModel.generateContent('Hello');

    expect(result.response).toBe(FAKE_RESPONSE);
    expect(reportQueue.add).toHaveBeenCalledOnce();
    expect(reportQueue.add).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        inputTokens: 10,
        outputTokens: 6,
        costUsd: expect.any(Number),
      }),
    );
  });

  it('reports after streaming is fully consumed', async () => {
    const streamResult = makeStreamResult(STREAM_RESPONSES);
    const model = makeFakeModel({
      generateContentStream: vi.fn().mockResolvedValue(streamResult),
    } as unknown as Partial<GenerativeModel>);
    const client = wrapGemini(makeFakeClient(model), {
      metadata: { feature: 'translate' },
    });

    const wrappedModel = client.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await wrappedModel.generateContentStream('Hello');

    expect(reportQueue.add).not.toHaveBeenCalled();

    const collected: EnhancedGenerateContentResponse[] = [];
    for await (const chunk of result.stream) {
      collected.push(chunk);
    }

    expect(collected).toHaveLength(2);
    expect(reportQueue.add).toHaveBeenCalledOnce();
    expect(reportQueue.add).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        inputTokens: 10,
        outputTokens: 6,
        metadata: { feature: 'translate' },
      }),
    );
  });
});
