interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatRequestBody {
  systemPrompt?: string;
  history?: ChatHistoryItem[];
  userMessage?: string;
  searchGrounding?: boolean;
}

interface Env {
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  GEMINI_MODEL?: string;
  GROQ_MODEL?: string;
  AI_PRIMARY?: string;
  GEMINI_SEARCH_GROUNDING?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

interface ProviderResult {
  text: string;
  provider: 'groq' | 'gemini';
  model: string;
  sources?: Array<{ title: string; uri: string }>;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
    },
  });
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 20000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGroq(
  apiKey: string,
  model: string,
  systemPrompt: string,
  history: ChatHistoryItem[],
  userMessage: string
): Promise<ProviderResult> {
  const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
        ...history,
        { role: 'user', content: userMessage },
      ],
      temperature: 0.5,
      max_tokens: 2400,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Groq ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data?.choices?.[0]?.message?.content?.trim() || '';
  if (!text) throw new Error('Groq returned an empty response');

  return { text, provider: 'groq', model };
}

async function callGemini(
  apiKey: string,
  model: string,
  systemPrompt: string,
  history: ChatHistoryItem[],
  userMessage: string,
  useGrounding: boolean
): Promise<ProviderResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const makeBody = (withTools: boolean) => ({
    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
    contents: [
      ...history.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      { role: 'user', parts: [{ text: userMessage }] },
    ],
    ...(withTools ? { tools: [{ google_search: {} }] } : {}),
    generationConfig: {
      temperature: 0.5,
      maxOutputTokens: 2400,
    },
  });

  let res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(makeBody(useGrounding)),
  });

  // Retry once without search grounding if the model/region rejects the tool parameter
  if (!res.ok && useGrounding && res.status === 400) {
    res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(makeBody(false)),
    });
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: {
        groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
      };
    }>;
  };

  const candidate = data?.candidates?.[0];
  const text =
    candidate?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim() || '';

  if (!text) throw new Error('Gemini returned an empty response');

  const sources = (candidate?.groundingMetadata?.groundingChunks || [])
    .map((chunk) => chunk.web)
    .filter((w): w is { title: string; uri: string } => Boolean(w?.uri && w?.title))
    .slice(0, 4);

  return { text, provider: 'gemini', model, sources };
}

export const onRequestOptions = async (): Promise<Response> => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;

  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const userMessage = typeof body.userMessage === 'string' ? body.userMessage.trim() : '';
  if (!userMessage) {
    return jsonResponse({ error: 'userMessage is required' }, 400);
  }

  const systemPrompt = typeof body.systemPrompt === 'string' ? body.systemPrompt.slice(0, 8000) : '';
  const history = Array.isArray(body.history)
    ? body.history
        .filter(
          (m): m is ChatHistoryItem =>
            Boolean(m) &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' &&
            m.content.trim().length > 0
        )
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
    : [];

  const groqKey = env.GROQ_API_KEY?.trim() || '';
  const geminiKey = env.GEMINI_API_KEY?.trim() || '';

  if (!groqKey && !geminiKey) {
    return jsonResponse(
      {
        error: 'Server AI keys not configured. Add GROQ_API_KEY or GEMINI_API_KEY in Cloudflare Pages environment variables.',
        code: 'NO_SERVER_KEY',
      },
      503
    );
  }

  const groqModel = env.GROQ_MODEL?.trim() || 'llama-3.3-70b-versatile';
  const geminiModel = env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash';
  const useGrounding = body.searchGrounding ?? env.GEMINI_SEARCH_GROUNDING !== 'false';
  const primaryPref = env.AI_PRIMARY?.trim().toLowerCase() || 'groq';

  const attempts: Array<() => Promise<ProviderResult>> = [];
  const tryGroq = () => callGroq(groqKey, groqModel, systemPrompt, history, userMessage);
  const tryGemini = () => callGemini(geminiKey, geminiModel, systemPrompt, history, userMessage, useGrounding);

  if (primaryPref === 'gemini') {
    if (geminiKey) attempts.push(tryGemini);
    if (groqKey) attempts.push(tryGroq);
  } else {
    if (groqKey) attempts.push(tryGroq);
    if (geminiKey) attempts.push(tryGemini);
  }

  const errors: string[] = [];
  for (const run of attempts) {
    try {
      const result = await run();
      return jsonResponse(result, 200);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Upstream provider error');
    }
  }

  return jsonResponse(
    {
      error: errors.join(' | ') || 'All AI providers failed',
      code: 'UPSTREAM_FAILED',
    },
    502
  );
};
