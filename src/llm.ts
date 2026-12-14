import { Message } from './prompt';

export interface LlmOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  reasoningEffort: string;
  maxTokens: number;
  temperature: number;
  stop?: string[];
  timeoutMs?: number;
}

/** One OpenAI-compatible chat completion. Throws on HTTP errors; rejects with AbortError when cancelled. */
export async function chat(messages: Message[], opts: LlmOptions, signal?: AbortSignal): Promise<string> {
  const body: Record<string, unknown> = {
    model: opts.model,
    messages,
    temperature: opts.temperature,
    // reasoning models count their hidden thinking against this, so keep it generous
    max_completion_tokens: opts.maxTokens,
  };
  if (opts.stop) body.stop = opts.stop;
  if (opts.reasoningEffort) body.reasoning_effort = opts.reasoningEffort;
  if (opts.model.startsWith('openai/gpt-oss')) body.include_reasoning = false;

  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), opts.timeoutMs ?? 10000);
  signal?.addEventListener('abort', () => timeout.abort());

  try {
    const res = await fetch(`${opts.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${opts.apiKey}` },
      body: JSON.stringify(body),
      signal: timeout.signal,
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      throw new Error(`API ${res.status}: ${detail}`);
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
    return data.choices?.[0]?.message?.content ?? '';
  } finally {
    clearTimeout(timer);
  }
}
