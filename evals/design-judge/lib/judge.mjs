// One pairwise judgment via the Claude Messages API (raw HTTP — no SDK dependency
// in the repo). Sends image A + image B + the art-director rubric and asks which
// reads more premium, constrained to a JSON verdict via output_config.format.
//
// Model: JUDGE_MODEL env or claude-opus-4-8 (strong vision + aesthetic judgment;
// no temperature param — 4.8 rejects it). This runs on Calle's key, offline only.

const DIM = ['hierarchy', 'typography', 'whitespace', 'color', 'imagery', 'polish'];

const VERDICT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    winner: { type: 'string', enum: ['A', 'B', 'tie'] },
    confidence: { type: 'number' },
    dimensions: {
      type: 'object',
      additionalProperties: false,
      properties: Object.fromEntries(
        DIM.map((d) => [
          d,
          {
            type: 'object',
            additionalProperties: false,
            properties: {
              winner: { type: 'string', enum: ['A', 'B', 'tie'] },
              note: { type: 'string' },
            },
            required: ['winner', 'note'],
          },
        ])
      ),
      required: DIM,
    },
  },
  required: ['winner', 'confidence', 'dimensions'],
};

function extractJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(text.slice(start, end + 1));
    }
    throw new Error('judge returned unparseable JSON');
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Transient HTTP statuses worth retrying (rate-limit, overload, gateway blips).
const RETRYABLE_STATUS = new Set([408, 409, 429, 500, 502, 503, 504, 529]);

// POST once with a per-attempt timeout. Distinguishes a "retryable" failure
// (network throw or transient status) from a terminal one (4xx like a bad
// request/auth — retrying those just wastes money and time).
async function postOnce(body, apiKey, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (err) {
    // fetch threw (DNS/connreset/abort-timeout) — always retryable.
    const e = new Error(`network: ${err.message || err}`);
    e.retryable = true;
    throw e;
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const errText = await res.text();
    const e = new Error(`API ${res.status}: ${errText.slice(0, 300)}`);
    e.retryable = RETRYABLE_STATUS.has(res.status);
    throw e;
  }
  return res.json();
}

export async function judgePair({ model, apiKey, rubric, aB64, bB64, axis }) {
  const body = {
    model,
    max_tokens: 1024,
    system: rubric,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: `Image A (${axis}):` },
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: aB64 } },
          { type: 'text', text: `Image B (${axis}):` },
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: bB64 } },
          { type: 'text', text: 'Which reads more premium? Respond only with the JSON verdict.' },
        ],
      },
    ],
    output_config: { format: { type: 'json_schema', schema: VERDICT_SCHEMA } },
  };

  // Retry transient failures with exponential backoff + jitter. The judge fans
  // out ~150 requests each carrying two multi-MB base64 PNGs, so occasional
  // connection resets are expected — without this they surfaced as dropped
  // verdicts that muddied the pairwise win counts and forced re-runs.
  const MAX_ATTEMPTS = 4;
  let data;
  for (let attempt = 1; ; attempt++) {
    try {
      data = await postOnce(body, apiKey, 90_000);
      break;
    } catch (err) {
      if (!err.retryable || attempt >= MAX_ATTEMPTS) throw err;
      const backoff = Math.round(500 * 2 ** (attempt - 1) * (1 + Math.random() * 0.3));
      await sleep(backoff);
    }
  }

  const textBlock = (data.content || []).find((b) => b.type === 'text');
  if (!textBlock) throw new Error('no text block in judge response');
  return extractJson(textBlock.text);
}
