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

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`API ${res.status}: ${errText.slice(0, 300)}`);
  }
  const data = await res.json();
  const textBlock = (data.content || []).find((b) => b.type === 'text');
  if (!textBlock) throw new Error('no text block in judge response');
  return extractJson(textBlock.text);
}
