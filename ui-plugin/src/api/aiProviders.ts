export interface AiProviderPreset {
  id: string;
  name: string;
  shortName: string;
  region: "global" | "cn" | "tool";
  color: string;
  supportsKeySync: boolean;
  adapter?: "openai" | "openrouter" | "oneapi" | "standard";
  defaultEndpoint?: string;
  keyPlaceholder?: string;
  keyHint?: string;
  aliases: string[];
  svgPath: string;
}

export const GLOBAL_AI_PROVIDERS: AiProviderPreset[] = [
  {
    id: "gemini",
    name: "Google Gemini",
    shortName: "Gemini",
    region: "global",
    color: "#4285f4",
    supportsKeySync: false,
    aliases: ["gemini", "google", "google-ai-studio", "vertex"],
    svgPath:
      '<path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10Z"/>',
  },
  {
    id: "openai",
    name: "OpenAI / GPT",
    shortName: "OpenAI / GPT",
    region: "global",
    color: "#10a37f",
    supportsKeySync: true,
    adapter: "openai",
    defaultEndpoint: "https://api.openai.com/v1/organization/usage/completions",
    keyPlaceholder: "sk-admin-...（OpenAI Admin Key）",
    keyHint: "使用 OpenAI Organization Admin Key 自动拉取近 90 天每日用量",
    aliases: ["openai", "gpt", "chatgpt", "codex", "o1", "o3", "o4"],
    svgPath:
      '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5a4.5 4.5 0 0 1 4.3 3.2A4.5 4.5 0 0 1 20 11a4.5 4.5 0 0 1-1.7 3.5 4.5 4.5 0 0 1-4.1 6 4.5 4.5 0 0 1-4.3-1.4A4.5 4.5 0 0 1 4 14a4.5 4.5 0 0 1 1.7-3.5A4.5 4.5 0 0 1 9.8 4.5 4.5 4.5 0 0 1 12 3.5Z"/>',
  },
  {
    id: "claude",
    name: "Anthropic Claude",
    shortName: "Claude",
    region: "global",
    color: "#d97757",
    supportsKeySync: false,
    aliases: ["claude", "anthropic"],
    svgPath:
      '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M7.5 4.2l9 15.6M16.5 4.2l-9 15.6"/>',
  },
  {
    id: "antigravity",
    name: "反重力 Antigravity",
    shortName: "反重力",
    region: "tool",
    color: "#f59e0b",
    supportsKeySync: false,
    aliases: ["antigravity", "反重力"],
    svgPath:
      '<path d="M7.5 16C4.4 16 2 13.8 2 11s2.4-5 5.5-5c3.8 0 6.2 10 9 10 3.1 0 5.5-2.2 5.5-5s-2.4-5-5.5-5c-3.8 0-6.2 10-9 10Z"/>',
  },
  {
    id: "opencode",
    name: "OpenCode",
    shortName: "OpenCode",
    region: "tool",
    color: "#22d3ee",
    supportsKeySync: false,
    aliases: ["opencode"],
    svgPath:
      '<polyline points="8 7 3 12 8 17"/><polyline points="16 7 21 12 16 17"/><line x1="14" y1="5" x2="10" y2="19"/>',
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    shortName: "OpenRouter",
    region: "global",
    color: "#6366f1",
    supportsKeySync: true,
    adapter: "openrouter",
    defaultEndpoint: "https://openrouter.ai/api/v1/activity",
    keyPlaceholder: "sk-or-v1-...（OpenRouter API Key）",
    keyHint: "填 OpenRouter Key 直接拉取每日模型调用与 Token 明细",
    aliases: ["openrouter"],
    svgPath:
      '<circle cx="5" cy="12" r="2.2"/><circle cx="19" cy="6" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M7.2 12h4.2c1.6 0 2.4-6 5.4-6M11.4 12c1.6 0 2.4 6 5.4 6"/>',
  },
  {
    id: "grok",
    name: "xAI Grok",
    shortName: "Grok",
    region: "global",
    color: "#e2e8f0",
    supportsKeySync: false,
    aliases: ["grok", "xai"],
    svgPath: '<circle cx="12" cy="12" r="8"/><path d="M5.5 18.5 18.5 5.5"/>',
  },
  {
    id: "deepseek",
    name: "DeepSeek 深度求索",
    shortName: "DeepSeek",
    region: "cn",
    color: "#4f46e5",
    supportsKeySync: false,
    aliases: ["deepseek", "深度求索"],
    svgPath:
      '<path d="M3 14c2.5-5 6.5-7 11-7 3.2 0 5.5 1.8 7 4.2-2.2 0-3.5.8-4.5 2 1.2 1.8.4 4.8-3.5 4.8-4.2 0-7.5-1.5-10-4Z"/><circle cx="14.5" cy="11" r="1" fill="currentColor" stroke="none"/>',
  },
  {
    id: "qwen",
    name: "通义千问 Qwen",
    shortName: "通义千问",
    region: "cn",
    color: "#8b5cf6",
    supportsKeySync: false,
    aliases: ["qwen", "通义", "通义千问", "aliyun", "dashscope"],
    svgPath:
      '<polygon points="12 2.5 20.2 7.25 20.2 16.75 12 21.5 3.8 16.75 3.8 7.25"/><circle cx="12" cy="12" r="3"/>',
  },
  {
    id: "kimi",
    name: "Kimi 月之暗面",
    shortName: "Kimi",
    region: "cn",
    color: "#06b6d4",
    supportsKeySync: false,
    aliases: ["kimi", "moonshot", "月之暗面"],
    svgPath:
      '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/>',
  },
  {
    id: "zhipu",
    name: "智谱 GLM",
    shortName: "智谱 GLM",
    region: "cn",
    color: "#3b82f6",
    supportsKeySync: false,
    aliases: ["zhipu", "glm", "chatglm", "智谱"],
    svgPath: '<path d="M5 6h14L5 18h14"/>',
  },
  {
    id: "doubao",
    name: "豆包 / 火山引擎",
    shortName: "豆包",
    region: "cn",
    color: "#ec4899",
    supportsKeySync: false,
    aliases: ["doubao", "volcengine", "bytedance", "ark", "豆包", "火山"],
    svgPath:
      '<path d="M12 3c2.5 3 6 5.5 6 10a6 6 0 0 1-12 0c0-4.5 3.5-7 6-10Z"/><circle cx="12" cy="14" r="2"/>',
  },
  {
    id: "minimax",
    name: "MiniMax",
    shortName: "MiniMax",
    region: "cn",
    color: "#f43f5e",
    supportsKeySync: false,
    aliases: ["minimax", "abab"],
    svgPath: '<path d="M3 17V7l4.5 6L12 7l4.5 6L21 7v10"/>',
  },
  {
    id: "cursor",
    name: "Cursor",
    shortName: "Cursor",
    region: "tool",
    color: "#38bdf8",
    supportsKeySync: false,
    aliases: ["cursor"],
    svgPath:
      '<polygon points="12 2.5 20.5 7.2 12 12 3.5 7.2"/><path d="M3.5 7.2v9.6L12 21.5l8.5-4.7V7.2"/><line x1="12" y1="12" x2="12" y2="21.5"/>',
  },
  {
    id: "copilot",
    name: "GitHub Copilot",
    shortName: "Copilot",
    region: "tool",
    color: "#a78bfa",
    supportsKeySync: false,
    aliases: ["copilot", "github copilot"],
    svgPath:
      '<rect x="3" y="8" width="18" height="10" rx="4"/><circle cx="9" cy="13" r="1.5"/><circle cx="15" cy="13" r="1.5"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',
  },
  {
    id: "mistral",
    name: "Mistral AI",
    shortName: "Mistral",
    region: "global",
    color: "#fb923c",
    supportsKeySync: false,
    aliases: ["mistral", "codestral"],
    svgPath:
      '<path d="M4 5h4v4h8V5h4v14h-4v-6h-2v3h-4v-3H8v6H4V5Z"/>',
  },
  {
    id: "llama",
    name: "Meta Llama",
    shortName: "Llama",
    region: "global",
    color: "#0ea5e9",
    supportsKeySync: false,
    aliases: ["llama", "meta"],
    svgPath:
      '<path d="M4 15c0-3.5 2.2-6 4.6-6 2.1 0 3.4 2.2 3.4 3 0-.8 1.3-3 3.4-3 2.4 0 4.6 2.5 4.6 6s-2.2 4-4.2 4c-1.8 0-3-1.4-3.8-2.8-.8 1.4-2 2.8-3.8 2.8-2 0-4.2-1.2-4.2-4Z"/>',
  },
  {
    id: "perplexity",
    name: "Perplexity",
    shortName: "Perplexity",
    region: "global",
    color: "#14b8a6",
    supportsKeySync: false,
    aliases: ["perplexity", "sonar"],
    svgPath:
      '<path d="M12 3v18M5 7l7 5 7-5M5 17l7-5 7 5M5 7v10M19 7v10"/>',
  },
  {
    id: "siliconflow",
    name: "硅基流动 SiliconFlow",
    shortName: "硅基流动",
    region: "cn",
    color: "#a855f7",
    supportsKeySync: false,
    aliases: ["siliconflow", "硅基流动", "硅基"],
    svgPath:
      '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  },
  {
    id: "oneapi",
    name: "One-API / New-API",
    shortName: "One-API",
    region: "tool",
    color: "#eab308",
    supportsKeySync: true,
    adapter: "oneapi",
    defaultEndpoint: "",
    keyPlaceholder: "输入中转站 Access Token",
    keyHint: "填你的 One-API / New-API 域名（自动拼接 /api/data/self）与令牌",
    aliases: ["oneapi", "newapi", "one-api", "new-api"],
    svgPath:
      '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="4" r="1.8"/><circle cx="19" cy="16" r="1.8"/><circle cx="5" cy="16" r="1.8"/><path d="M12 6v3M14.6 13.5l2.8 1.6M9.4 13.5l-2.8 1.6"/>',
  },
];

export function resolveAiProviderPreset(raw: string): AiProviderPreset {
  const lower = (raw || "").trim().toLowerCase();
  for (const p of GLOBAL_AI_PROVIDERS) {
    if (
      p.id === lower ||
      p.name.toLowerCase() === lower ||
      p.shortName.toLowerCase() === lower ||
      p.aliases.some((a) => lower.includes(a))
    ) {
      return p;
    }
  }
  return {
    id: "custom",
    name: raw || "AI",
    shortName: raw || "AI",
    region: "global",
    color: "#94a3b8",
    supportsKeySync: false,
    aliases: [],
    svgPath: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  };
}

/**
 * Supports intuitive token shorthand like "1.5M", "250K", "120000", "2.4w".
 */
export function parseHumanTokenCount(input: string | number): number {
  if (typeof input === "number") return Number.isFinite(input) ? Math.max(0, Math.round(input)) : 0;
  const raw = String(input || "").trim().replace(/,/g, "").toLowerCase();
  if (!raw) return 0;
  const m = raw.match(/^([\d.]+)\s*(b|m|k|w|万|百万|亿)?$/);
  if (!m) {
    const num = Number(raw);
    return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
  }
  const val = Number(m[1]);
  if (!Number.isFinite(val)) return 0;
  const unit = m[2] || "";
  if (unit === "b") return Math.round(val * 1e9);
  if (unit === "亿") return Math.round(val * 1e8);
  if (unit === "m" || unit === "百万") return Math.round(val * 1e6);
  if (unit === "w" || unit === "万") return Math.round(val * 1e4);
  if (unit === "k") return Math.round(val * 1e3);
  return Math.round(val);
}
