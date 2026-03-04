# LLMPeek

轻量级 AI 应用可观测性平台: 用一行代码接入，自动追踪每次 LLM 调用的 Prompt、输出、Token 成本、耗时与结构化解析结果，并提供 Dashboard 可视化。

## 项目定位

- 目标用户: 使用 OpenAI/Anthropic/DeepSeek/Gemini API 构建应用的个人开发者
- 核心价值: 低接入成本 + 可直接落地的可观测性 + Prompt A/B 实验
- 差异化: 相比企业向平台，更强调个人开发者可用性与“最小改动接入”

## 当前状态

- 仓库已初始化为 Turborepo monorepo
- `apps/web` 与 `packages/ui` 已有基础代码
- `packages/sdk` 目录已创建，核心实现待补全
- 本 README 基于 `Spec v1.0`，用于驱动后续完整开发

## 仓库结构

```text
llmpeek/
├── apps/
│   └── web/
│       ├── app/
│       │   ├── (marketing)/
│       │   ├── (dashboard)/
│       │   └── api/
│       └── components/
└── packages/
    └── sdk/
        └── src/
```

## 技术栈

- 前端/全栈: Next.js (App Router) + TypeScript
- 样式: Tailwind CSS + shadcn/ui
- 数据库: Neon (PostgreSQL) + Prisma ORM
- 认证: Clerk
- SDK: TypeScript（零依赖设计）
- 图表: Recharts
- 部署: Vercel（Web）+ npm registry（SDK）

## SDK 接入（目标体验）

接入前:

```ts
import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const res = await client.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "解析这张账单..." }],
});
```

接入后（核心目标: 只改一行）:

```ts
import OpenAI from "openai";
import { wrapOpenAI } from "llmpeek";

const client = wrapOpenAI(new OpenAI({ apiKey: process.env.OPENAI_API_KEY }), {
  apiKey: process.env.LLMPEEK_API_KEY!,
});

const res = await client.chat.completions.create({
  model: "gpt-4o",
  messages: [{ role: "user", content: "解析这张账单..." }],
});
```

支持的包装器（规划）:

```ts
import { wrapOpenAI } from "llmpeek";
import { wrapAnthropic } from "llmpeek";
import { wrapDeepSeek } from "llmpeek";
import { wrapGemini } from "llmpeek";
```

可选 metadata:

```ts
await client.chat.completions.create(
  {
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
  },
  {
    metadata: {
      feature: "bill-parsing",
      promptVersion: "v2.3",
      userId: "user_abc123",
      expectedSchema: BillSchema,
    },
  },
);
```

## 核心功能范围（v1.0）

1. SDK 自动追踪
- provider、model、messages、response、error
- inputTokens、outputTokens、costUsd、latencyMs
- metadata（feature、promptVersion、externalUserId）
- 结构化输出追踪（parsedSuccess、parsedOutput、parseError）

2. Dashboard 核心页面
- `/dashboard`: 总览指标与图表
- `/logs`: 调用日志筛选与详情
- `/experiments`: Prompt A/B 实验管理与结果对比
- `/settings`: API Key 管理与额度展示

## API 设计（v1.0）

| 路由 | 说明 |
|---|---|
| `POST /api/ingest` | SDK 上报 `TraceEvent[]`，使用 `X-API-Key` 鉴权 |
| `GET /api/stats` | 汇总调用量、成本、延迟、错误率、模型分组 |
| `GET /api/logs` | 日志分页与多维筛选 |
| `GET /api/logs/[id]` | 单条日志完整详情 |
| `GET /api/experiments` | 实验列表 |
| `POST /api/experiments` | 创建实验 |
| `POST /api/experiments/[id]/runs` | 启动实验运行（异步） |
| `GET /api/experiments/[id]/runs/[runId]` | 获取运行结果与 case 对比 |

## 数据模型（Prisma）

核心模型:

- `User`
- `ApiKey`
- `Trace`
- `Experiment`
- `ExperimentRun`
- `ExperimentScore`

详见 `Spec v1.0` 中的完整 `prisma/schema.prisma` 设计。

## 定价与配额（产品规划）

| 套餐 | 调用追踪 | 日志保留 | 实验数 | 团队成员 |
|---|---:|---|---|---|
| Free | 10,000 次/月 | 30 天 | 最多 3 个 | 1 |
| Pro ($12/月) | 500,000 次/月 | 90 天 | 无限 | 最多 3 人 |
| Team ($39/月) | 无限 | 永久 | 无限 | 无限 |

## 开发路线图

### Phase 1: SDK MVP

- `wrapOpenAI`（Proxy）实现
- 异步上报队列
- 成本计算工具
- `/api/ingest` + API Key 鉴权
- Prisma schema + migration

### Phase 2: Dashboard 核心

- Clerk 登录与租户隔离
- Settings API Key 管理
- Dashboard 总览图表
- Logs 筛选、分页、详情

### Phase 3: Experiments

- Anthropic/DeepSeek/Gemini 包装器
- 测试集管理
- 实验运行与进度
- 多版本对比与 AI Judge 评分

### Phase 4: 上线准备

- Marketing 页面
- npm 发布 `llmpeek`
- 文档完善与生产部署

## 环境变量

`apps/web/.env.local`:

```bash
DATABASE_URL="postgresql://..."

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_CLERK_SIGN_IN_URL="/sign-in"
NEXT_PUBLIC_CLERK_SIGN_UP_URL="/sign-up"

LLMPEEK_INTERNAL_SECRET="your-internal-secret"
OPENAI_API_KEY="sk-..."
```

`packages/sdk/.env`（本地联调）:

```bash
LLMPEEK_API_KEY="llmpeek_sk_test_..."
LLMPEEK_BASE_URL="http://localhost:3000"
```

## 本地开发

要求:

- Node.js `>=18`
- npm `11`（当前仓库锁定 `npm@11.6.2`）

命令:

```bash
npm install
npm run dev
npm run build
npm run lint
npm run check-types
npm run format
```

访问: `http://localhost:3000`

## License

待补充（建议: MIT）。
