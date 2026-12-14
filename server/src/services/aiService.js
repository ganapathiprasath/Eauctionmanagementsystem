/**
 * Unified AI service supporting Google Gemini API (GEMINI_API_KEY)
 * and OpenAI-compatible APIs (OPENAI_API_KEY), with clean JSON extraction
 * and honest fallback behavior when no API key is configured yet.
 */

function getAIStatus() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return {
      configured: true,
      provider: 'gemini',
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    };
  }
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()) {
    return {
      configured: true,
      provider: 'openai',
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    };
  }
  return {
    configured: false,
    provider: 'fallback',
    model: 'local-heuristic',
  };
}

function extractJSON(text) {
  if (!text) return null;
  const cleaned = String(text)
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (_err) {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch (_inner) {
        return null;
      }
    }
    return null;
  }
}

async function callAI({ systemPrompt, userPrompt, expectJson = false }) {
  const status = getAIStatus();
  if (!status.configured) {
    return { aiPowered: false, provider: 'fallback', text: null, json: null };
  }

  if (status.provider === 'gemini') {
    const apiKey = process.env.GEMINI_API_KEY.trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      status.model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.4,
        ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      },
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${errBody.slice(0, 200)}`);
    }

    const data = await response.json();
    const text =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';

    return {
      aiPowered: true,
      provider: 'gemini',
      model: status.model,
      text: text.trim(),
      json: expectJson ? extractJSON(text) : null,
    };
  }

  // OpenAI-compatible provider
  const apiKey = process.env.OPENAI_API_KEY.trim();
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: status.model,
      temperature: 0.4,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${errBody.slice(0, 200)}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content || '';

  return {
    aiPowered: true,
    provider: 'openai',
    model: status.model,
    text: text.trim(),
    json: expectJson ? extractJSON(text) : null,
  };
}

module.exports = {
  getAIStatus,
  callAI,
  extractJSON,
};
