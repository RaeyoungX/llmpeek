import Link from "next/link";
import {
  Activity,
  BarChart3,
  Zap,
  Code2,
  FlaskConical,
  Shield,
  Check,
} from "lucide-react";

const FEATURES = [
  {
    icon: Zap,
    title: "Zero-Config Tracing",
    desc: "Wrap your client in one line. Every prompt, response, and token cost is captured automatically.",
  },
  {
    icon: BarChart3,
    title: "Real-Time Dashboard",
    desc: "KPI cards, daily call charts, provider breakdowns, and searchable log history with detail modals.",
  },
  {
    icon: Code2,
    title: "Multi-Provider",
    desc: "First-class wrappers for OpenAI, Anthropic, DeepSeek, and Google Gemini. Same API, zero lock-in.",
  },
  {
    icon: FlaskConical,
    title: "Prompt Experiments",
    desc: "Create test sets, run A/B experiments across models, and compare results with AI judge scoring.",
  },
  {
    icon: Shield,
    title: "Secure by Design",
    desc: "API keys are SHA-256 hashed, shown once at creation. All dashboard routes are auth-protected via Clerk.",
  },
  {
    icon: Activity,
    title: "Cost Tracking",
    desc: "Automatic per-call cost estimation for 25+ models. See spend by provider, model, and feature.",
  },
];

const PLANS = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    highlight: false,
    features: [
      "10,000 traces / month",
      "30-day log retention",
      "Up to 3 experiments",
      "1 team member",
      "Community support",
    ],
  },
  {
    name: "Pro",
    price: "$12",
    period: "/ month",
    highlight: true,
    features: [
      "500,000 traces / month",
      "90-day log retention",
      "Unlimited experiments",
      "Up to 3 team members",
      "Priority support",
    ],
  },
  {
    name: "Team",
    price: "$39",
    period: "/ month",
    highlight: false,
    features: [
      "Unlimited traces",
      "Unlimited retention",
      "Unlimited experiments",
      "Unlimited team members",
      "Dedicated support",
    ],
  },
];

const CODE_EXAMPLES = [
  {
    label: "OpenAI",
    code: `import OpenAI from "openai";
import { wrapOpenAI } from "llmpeek";

const client = wrapOpenAI(new OpenAI());

const res = await client.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "Hello" }],
});`,
  },
  {
    label: "Anthropic",
    code: `import Anthropic from "@anthropic-ai/sdk";
import { wrapAnthropic } from "llmpeek";

const client = wrapAnthropic(new Anthropic());

const msg = await client.messages.create({
  model: "claude-sonnet-4-0",
  max_tokens: 1024,
  messages: [{ role: "user", content: "Hello" }],
});`,
  },
  {
    label: "Gemini",
    code: `import { GoogleGenerativeAI } from "@google/generative-ai";
import { wrapGemini } from "llmpeek";

const genAI = wrapGemini(new GoogleGenerativeAI(key));
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

const result = await model.generateContent("Hello");`,
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Nav */}
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-border bg-background/80 px-6 py-4 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          <span className="text-lg font-semibold">LLMPeek</span>
        </div>
        <nav className="hidden items-center gap-6 text-sm md:flex">
          <a href="#features" className="text-muted-foreground hover:text-foreground">
            Features
          </a>
          <a href="#examples" className="text-muted-foreground hover:text-foreground">
            Examples
          </a>
          <a href="#pricing" className="text-muted-foreground hover:text-foreground">
            Pricing
          </a>
          <Link href="/docs" className="text-muted-foreground hover:text-foreground">
            Docs
          </Link>
        </nav>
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
      <section className="flex flex-col items-center px-6 pb-20 pt-24 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
          Now supporting 4 providers &middot; 25+ models
        </div>
        <h1 className="max-w-3xl text-5xl font-bold leading-[1.1] tracking-tight sm:text-6xl">
          LLM Observability,
          <br />
          <span className="text-primary">One Line of Code</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Trace every LLM call. Track costs, latency, and errors. Run prompt A/B
          experiments with AI scoring. Works with OpenAI, Anthropic, DeepSeek,
          and Gemini.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <Link
            href="/sign-up"
            className="rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Start Free
          </Link>
          <Link
            href="/docs"
            className="rounded-md border border-border px-6 py-3 text-sm font-medium hover:bg-muted"
          >
            Read the Docs
          </Link>
        </div>

        {/* Install command */}
        <div className="mt-10 flex items-center gap-3 rounded-lg border border-border bg-card px-5 py-3 font-mono text-sm">
          <span className="text-muted-foreground">$</span>
          <span>npm install llmpeek</span>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-border px-6 py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center text-3xl font-bold">
            Everything you need to observe your LLM stack
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-center text-muted-foreground">
            From one-line integration to full prompt experiment management.
          </p>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="space-y-2">
                <f.icon className="h-6 w-6 text-primary" />
                <h3 className="font-semibold">{f.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {f.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Code Examples */}
      <section id="examples" className="border-t border-border bg-muted/30 px-6 py-20">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-center text-3xl font-bold">
            Drop-in wrappers for every provider
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-center text-muted-foreground">
            Same client API, zero type changes, zero runtime overhead.
          </p>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {CODE_EXAMPLES.map((ex) => (
              <div
                key={ex.label}
                className="rounded-lg border border-border bg-card overflow-hidden"
              >
                <div className="border-b border-border px-4 py-2 text-xs font-medium text-muted-foreground">
                  {ex.label}
                </div>
                <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed">
                  {ex.code}
                </pre>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-border px-6 py-20">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-center text-3xl font-bold">
            Simple, transparent pricing
          </h2>
          <p className="mx-auto mt-3 max-w-md text-center text-muted-foreground">
            Start free, scale when ready. No credit card required.
          </p>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-lg border p-6 ${
                  plan.highlight
                    ? "border-primary bg-accent shadow-sm"
                    : "border-border bg-card"
                }`}
              >
                {plan.highlight && (
                  <span className="mb-3 inline-block rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
                    Most Popular
                  </span>
                )}
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-bold">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">
                    {plan.period}
                  </span>
                </div>
                <ul className="mt-6 space-y-2">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/sign-up"
                  className={`mt-6 block rounded-md py-2 text-center text-sm font-medium ${
                    plan.highlight
                      ? "bg-primary text-primary-foreground hover:opacity-90"
                      : "border border-border hover:bg-muted"
                  }`}
                >
                  Get Started
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border bg-muted/30 px-6 py-20 text-center">
        <h2 className="text-3xl font-bold">Ready to see inside your LLM stack?</h2>
        <p className="mx-auto mt-3 max-w-md text-muted-foreground">
          Add one line of code. Get full observability in seconds.
        </p>
        <Link
          href="/sign-up"
          className="mt-6 inline-block rounded-md bg-primary px-8 py-3 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Start Free &mdash; No Credit Card
        </Link>
      </section>

      {/* Footer */}
      <footer className="border-t border-border px-6 py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">LLMPeek</span>
          </div>
          <nav className="flex gap-6 text-sm text-muted-foreground">
            <Link href="/docs" className="hover:text-foreground">
              Docs
            </Link>
            <a href="#pricing" className="hover:text-foreground">
              Pricing
            </a>
            <a
              href="https://github.com/anthropics/llmpeek"
              className="hover:text-foreground"
            >
              GitHub
            </a>
          </nav>
          <p className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} LLMPeek. MIT License.
          </p>
        </div>
      </footer>
    </div>
  );
}
