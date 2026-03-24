import Link from "next/link";
import { Activity, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "LLMPeek Docs — Getting Started",
};

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-border bg-card p-4 font-mono text-sm leading-relaxed">
      {children}
    </pre>
  );
}

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="mt-12 mb-4 text-2xl font-bold scroll-mt-20">
      {children}
    </h2>
  );
}

function H3({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-8 mb-3 text-lg font-semibold">{children}</h3>;
}

export default function DocsPage() {
  return (
    <div className="min-h-screen">
      {/* Nav */}
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-border bg-background/80 px-6 py-4 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <span className="text-lg font-semibold">LLMPeek</span>
          </Link>
          <span className="text-sm text-muted-foreground">/</span>
          <span className="text-sm font-medium">Docs</span>
        </div>
        <Link
          href="/sign-up"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Get Started
        </Link>
      </header>

      <div className="mx-auto flex max-w-5xl gap-8 px-6 py-10">
        {/* Sidebar TOC */}
        <aside className="hidden w-48 shrink-0 lg:block">
          <nav className="sticky top-24 space-y-2 text-sm">
            <a href="#install" className="block text-muted-foreground hover:text-foreground">Installation</a>
            <a href="#quickstart" className="block text-muted-foreground hover:text-foreground">Quick Start</a>
            <a href="#providers" className="block text-muted-foreground hover:text-foreground">Providers</a>
            <a href="#metadata" className="block text-muted-foreground hover:text-foreground">Metadata</a>
            <a href="#streaming" className="block text-muted-foreground hover:text-foreground">Streaming</a>
            <a href="#cost" className="block text-muted-foreground hover:text-foreground">Cost Estimation</a>
            <a href="#api-ingest" className="block text-muted-foreground hover:text-foreground">Ingest API</a>
            <a href="#env" className="block text-muted-foreground hover:text-foreground">Environment</a>
          </nav>
        </aside>

        {/* Content */}
        <article className="min-w-0 flex-1">
          <Link
            href="/"
            className="mb-6 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" /> Back to Home
          </Link>

          <h1 className="text-4xl font-bold">Getting Started</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Add LLM observability to your app in under 2 minutes.
          </p>

          <H2 id="install">Installation</H2>
          <CodeBlock>{`npm install llmpeek`}</CodeBlock>
          <p className="mt-3 text-sm text-muted-foreground">
            The SDK has zero runtime dependencies. Provider SDKs (openai,
            @anthropic-ai/sdk, @google/generative-ai) are optional peer
            dependencies — install only the ones you use.
          </p>

          <H2 id="quickstart">Quick Start</H2>
          <p className="mb-4 text-muted-foreground">
            Wrap your existing client. That&apos;s it — all calls are now traced.
          </p>
          <CodeBlock>{`import OpenAI from "openai";
import { wrapOpenAI } from "llmpeek";

const client = wrapOpenAI(new OpenAI(), {
  metadata: {
    feature: "chat",
    promptVersion: "v2",
  },
});

// Use exactly like a normal OpenAI client:
const res = await client.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "Hello!" }],
});`}</CodeBlock>

          <H2 id="providers">Providers</H2>

          <H3>OpenAI</H3>
          <CodeBlock>{`import { wrapOpenAI } from "llmpeek";
const client = wrapOpenAI(new OpenAI());`}</CodeBlock>

          <H3>Anthropic</H3>
          <CodeBlock>{`import { wrapAnthropic } from "llmpeek";
const client = wrapAnthropic(new Anthropic());`}</CodeBlock>

          <H3>DeepSeek</H3>
          <p className="mb-3 text-sm text-muted-foreground">
            DeepSeek uses an OpenAI-compatible API. Create the client with the
            OpenAI SDK, then wrap with <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">wrapDeepSeek</code>.
          </p>
          <CodeBlock>{`import OpenAI from "openai";
import { wrapDeepSeek } from "llmpeek";

const client = wrapDeepSeek(
  new OpenAI({
    baseURL: "https://api.deepseek.com",
    apiKey: process.env.DEEPSEEK_API_KEY,
  })
);`}</CodeBlock>

          <H3>Google Gemini</H3>
          <CodeBlock>{`import { GoogleGenerativeAI } from "@google/generative-ai";
import { wrapGemini } from "llmpeek";

const genAI = wrapGemini(new GoogleGenerativeAI(apiKey));
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

const result = await model.generateContent("Hello");`}</CodeBlock>

          <H2 id="metadata">Metadata</H2>
          <p className="mb-4 text-muted-foreground">
            Attach context to every trace for filtering and analysis.
          </p>
          <CodeBlock>{`const client = wrapOpenAI(new OpenAI(), {
  metadata: {
    feature: "bill-parsing",     // Group by feature
    promptVersion: "v2.3",       // Track prompt versions
    userId: "user_abc123",       // Your internal user ID
    externalUserId: "ext_456",   // End-user facing ID
    expectedSchema: BillSchema,  // For structured output tracking
  },
});`}</CodeBlock>

          <H2 id="streaming">Streaming</H2>
          <p className="mb-4 text-muted-foreground">
            Streaming works transparently. The trace is reported after the
            stream is fully consumed.
          </p>
          <CodeBlock>{`const stream = await client.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "Hello" }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? "");
}
// ^ Trace is reported here, after stream ends.`}</CodeBlock>

          <H2 id="cost">Cost Estimation</H2>
          <p className="mb-4 text-muted-foreground">
            The SDK auto-estimates cost for 25+ models. You can also use the
            utility directly:
          </p>
          <CodeBlock>{`import { estimateCost } from "llmpeek";

const cost = estimateCost("openai", "gpt-4o", 1000, 500);
// => 0.0075 (USD)`}</CodeBlock>

          <H2 id="api-ingest">Ingest API</H2>
          <p className="mb-4 text-muted-foreground">
            Traces are sent to your LLMPeek dashboard via the ingest endpoint.
          </p>
          <CodeBlock>{`POST /api/ingest
Content-Type: application/json
X-API-Key: llmpeek_sk_...

[
  {
    "provider": "openai",
    "model": "gpt-4o",
    "startTime": "2025-01-15T10:30:00Z",
    "latencyMs": 1200,
    "inputTokens": 150,
    "outputTokens": 80,
    "costUsd": 0.00118,
    "messages": [{"role": "user", "content": "Hello"}],
    "response": { ... }
  }
]`}</CodeBlock>

          <H2 id="env">Environment Variables</H2>
          <H3>Web Dashboard</H3>
          <CodeBlock>{`# Database
DATABASE_URL="postgresql://..."

# Clerk Auth
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_..."
CLERK_SECRET_KEY="sk_..."
NEXT_PUBLIC_CLERK_SIGN_IN_URL="/sign-in"
NEXT_PUBLIC_CLERK_SIGN_UP_URL="/sign-up"

# LLM keys (for experiments execution)
OPENAI_API_KEY="sk-..."
ANTHROPIC_API_KEY="sk-ant-..."
DEEPSEEK_API_KEY="sk-..."
GOOGLE_API_KEY="AIza..."`}</CodeBlock>

          <H3>SDK (local dev)</H3>
          <CodeBlock>{`LLMPEEK_API_KEY="llmpeek_sk_..."
LLMPEEK_BASE_URL="http://localhost:3000"`}</CodeBlock>

          <div className="mt-16 rounded-lg border border-border bg-accent p-6 text-center">
            <h3 className="text-lg font-semibold">Ready to get started?</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a free account and get your API key in seconds.
            </p>
            <Link
              href="/sign-up"
              className="mt-4 inline-block rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Create Free Account
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
