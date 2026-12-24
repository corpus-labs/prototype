import type { Provider } from "@/lib/store";

/** How each AI provider is named in the UI. Corpus works with whichever one the owner picks. */
export const PROVIDER_LABEL: Record<Provider, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  zai: "Z.ai",
  deepseek: "DeepSeek",
  openrouter: "OpenRouter",
  ollama: "Ollama",
};

export function modelLabel(provider: string, model: string) {
  const m = model.match(/^claude-(sonnet|haiku|opus)-(\d+)-(\d+)$/);
  if (provider === "anthropic" && m)
    return `Claude ${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}.${m[3]}`;
  return model || "your model";
}
