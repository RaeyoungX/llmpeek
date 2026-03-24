import Link from "next/link";
import { Activity, BarChart3, Zap, Code2 } from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Nav */}
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          <span className="text-lg font-semibold">LLMPeek</span>
        </div>
        <div className="flex gap-3">
          <Link
            href="/sign-in"
            className="rounded-md px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Sign In
          </Link>
          <Link
            href="/sign-up"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Get Started
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <h1 className="max-w-2xl text-5xl font-bold leading-tight tracking-tight">
          LLM Observability,
          <br />
          <span className="text-primary">One Line of Code</span>
        </h1>
        <p className="mt-4 max-w-lg text-lg text-muted-foreground">
          Trace every LLM call. Track costs, latency, and errors. Run prompt
          experiments. Works with OpenAI, Anthropic, DeepSeek, and Gemini.
        </p>

        {/* Code snippet */}
        <pre className="mt-8 max-w-lg rounded-lg border border-border bg-card p-4 text-left font-mono text-sm leading-relaxed">
          <span className="text-muted-foreground">{"// Before"}</span>
          {"\n"}
          <span className="text-muted-foreground">const client = </span>
          <span>new OpenAI();</span>
          {"\n\n"}
          <span className="text-muted-foreground">{"// After"}</span>
          {"\n"}
          <span className="text-muted-foreground">const client = </span>
          <span className="text-primary font-semibold">wrapOpenAI</span>
          <span>(new OpenAI());</span>
        </pre>

        <div className="mt-8 flex gap-4">
          <Link
            href="/sign-up"
            className="rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Start Free
          </Link>
          <Link
            href="/dashboard"
            className="rounded-md border border-border px-6 py-3 text-sm font-medium hover:bg-muted"
          >
            View Dashboard
          </Link>
        </div>
      </main>

      {/* Feature grid */}
      <section className="border-t border-border px-6 py-16">
        <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-3">
          <div className="space-y-2">
            <Zap className="h-6 w-6 text-primary" />
            <h3 className="font-semibold">Zero-Config Tracing</h3>
            <p className="text-sm text-muted-foreground">
              Wrap your client, get instant visibility into every prompt,
              response, and token cost.
            </p>
          </div>
          <div className="space-y-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            <h3 className="font-semibold">Real-Time Dashboard</h3>
            <p className="text-sm text-muted-foreground">
              KPI cards, daily charts, provider breakdowns, and searchable log
              history.
            </p>
          </div>
          <div className="space-y-2">
            <Code2 className="h-6 w-6 text-primary" />
            <h3 className="font-semibold">Multi-Provider</h3>
            <p className="text-sm text-muted-foreground">
              First-class support for OpenAI, Anthropic, DeepSeek, and Google
              Gemini.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border px-6 py-6 text-center text-sm text-muted-foreground">
        LLMPeek &mdash; Lightweight LLM Observability
      </footer>
    </div>
  );
}
