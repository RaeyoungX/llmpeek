/**
 * Thin LLM call helpers used by experiment execution.
 * Uses the OpenAI SDK wire format (works for OpenAI + DeepSeek).
 * Anthropic and Gemini have their own formats handled separately.
 */

// ---------------------------------------------------------------------------
// OpenAI-compatible call (OpenAI, DeepSeek)
// ---------------------------------------------------------------------------

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface LLMCallResult {
  output: string;
  inputTokens: number | null;
  outputTokens: number | null;
  latencyMs: number;
}

export async function callOpenAICompatible(
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number,
): Promise<LLMCallResult> {
  const start = Date.now();
  const res = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages, temperature }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LLM API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  const latencyMs = Date.now() - start;

  return {
    output: data.choices?.[0]?.message?.content ?? "",
    inputTokens: data.usage?.prompt_tokens ?? null,
    outputTokens: data.usage?.completion_tokens ?? null,
    latencyMs,
  };
}

// ---------------------------------------------------------------------------
// Anthropic call
// ---------------------------------------------------------------------------

export async function callAnthropic(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number,
): Promise<LLMCallResult> {
  const systemMsg = messages.find((m) => m.role === "system");
  const userMessages = messages.filter((m) => m.role !== "system");

  const start = Date.now();
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      temperature,
      ...(systemMsg && { system: systemMsg.content }),
      messages: userMessages.map((m) => ({ role: m.role, content: m.content })),
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  const latencyMs = Date.now() - start;

  return {
    output: data.content?.[0]?.text ?? "",
    inputTokens: data.usage?.input_tokens ?? null,
    outputTokens: data.usage?.output_tokens ?? null,
    latencyMs,
  };
}

// ---------------------------------------------------------------------------
// Gemini call
// ---------------------------------------------------------------------------

export async function callGemini(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number,
): Promise<LLMCallResult> {
  const systemMsg = messages.find((m) => m.role === "system");
  const userMessages = messages.filter((m) => m.role !== "system");

  const start = Date.now();
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(systemMsg && {
          systemInstruction: { parts: [{ text: systemMsg.content }] },
        }),
        contents: userMessages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: { temperature },
      }),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  const latencyMs = Date.now() - start;

  return {
    output: data.candidates?.[0]?.content?.parts?.[0]?.text ?? "",
    inputTokens: data.usageMetadata?.promptTokenCount ?? null,
    outputTokens: data.usageMetadata?.candidatesTokenCount ?? null,
    latencyMs,
  };
}

// ---------------------------------------------------------------------------
// Unified dispatcher
// ---------------------------------------------------------------------------

export async function callLLM(
  provider: string,
  model: string,
  messages: ChatMessage[],
  temperature: number,
): Promise<LLMCallResult> {
  switch (provider) {
    case "openai":
      return callOpenAICompatible(
        "https://api.openai.com",
        process.env.OPENAI_API_KEY!,
        model,
        messages,
        temperature,
      );
    case "deepseek":
      return callOpenAICompatible(
        "https://api.deepseek.com",
        process.env.DEEPSEEK_API_KEY!,
        model,
        messages,
        temperature,
      );
    case "anthropic":
      return callAnthropic(
        process.env.ANTHROPIC_API_KEY!,
        model,
        messages,
        temperature,
      );
    case "gemini":
      return callGemini(
        process.env.GOOGLE_API_KEY!,
        model,
        messages,
        temperature,
      );
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

// ---------------------------------------------------------------------------
// AI Judge — scores an LLM output 0.0–1.0
// ---------------------------------------------------------------------------

export async function judgeOutput(
  input: string,
  output: string,
  expected: string | null,
): Promise<{ score: number; reason: string; judgeModel: string }> {
  const judgeModel = "gpt-4o";
  const systemPrompt = `You are an impartial AI judge. Score the assistant's output on a scale of 0.0 to 1.0.

Criteria:
- Relevance: Does it answer the question?
- Accuracy: Is the information correct?
- Completeness: Does it cover all key points?
${expected ? "- Match: How well does it align with the expected output?" : ""}

Respond with ONLY a JSON object: {"score": <number>, "reason": "<brief explanation>"}`;

  const userPrompt = `Input: ${input}

Output: ${output}
${expected ? `\nExpected: ${expected}` : ""}

Score this output:`;

  const result = await callOpenAICompatible(
    "https://api.openai.com",
    process.env.OPENAI_API_KEY!,
    judgeModel,
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    0,
  );

  try {
    const parsed = JSON.parse(result.output);
    return {
      score: Math.max(0, Math.min(1, Number(parsed.score) || 0)),
      reason: String(parsed.reason || ""),
      judgeModel,
    };
  } catch {
    return { score: 0, reason: "Failed to parse judge response", judgeModel };
  }
}
