// Optional: if GEMINI_API_KEY is set, a language model rewrites the
// numbered points of a request that did not match one of the built-in
// cases, and gives an English version next to the user's language.
// It never touches fees, deadlines, offices or any other legal fact; those
// stay from the rules files. Any error falls back to the rules-only draft.

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const ENDPOINT = (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;

export function llmEnabled() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

const LANG_NAME = { kn: 'Kannada', hi: 'Hindi', en: 'English' };

export function buildPrompt(draft) {
  const local = draft.lang;
  return [
    'You help a citizen in Karnataka, India write the "information sought" part of a Right to Information (RTI) application.',
    `The citizen said (in ${LANG_NAME[local]}): "${draft.question}"`,
    `Office they named: "${draft.office.en}". Place: "${draft.place}". Period: "${draft.period}".`,
    'Write 3 to 5 numbered points. Each point must ask for existing records: copies of files, orders, registers, bills, dates, amounts, names and designations of officers, action taken. Do not ask "why" questions or for opinions. Do not mention fees, deadlines, sections of law, or the name of any office.',
    'Refer to the place and period as "the place mentioned above" and "the period mentioned above".',
    `Return JSON only: {"subject": {"en": "...", "${local}": "..."}, "points": [{"en": "...", "${local}": "..."}]}.`,
    local === 'en' ? '' : `The ${LANG_NAME[local]} text must be natural, formal ${LANG_NAME[local]} as used in government letters, in the native script.`,
  ].filter(Boolean).join('\n');
}

// Accept only the shape we asked for; anything else is rejected.
export function parseLlmJson(text, langs) {
  let obj;
  try {
    obj = JSON.parse(String(text).replace(/^```(json)?|```$/g, '').trim());
  } catch {
    return null;
  }
  if (!obj || !Array.isArray(obj.points) || obj.points.length < 1) return null;
  const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
  const points = obj.points.slice(0, 6).map((p) => Object.fromEntries(langs.map((l) => [l, clean(p?.[l])])));
  if (points.some((p) => langs.some((l) => !p[l]))) return null;
  const subject = Object.fromEntries(langs.map((l) => [l, clean(obj.subject?.[l])]));
  return { subject, points };
}

export async function improveDraft(draft, { fetchImpl = globalThis.fetch, timeoutMs = 12000 } = {}) {
  if (!llmEnabled() || draft.caseId !== 'generic') return draft;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(ENDPOINT(MODEL), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY.trim() },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: buildPrompt(draft) }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) return draft;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? '';
    const parsed = parseLlmJson(text, draft.langs);
    if (!parsed) return draft;
    return {
      ...draft,
      subject: Object.values(parsed.subject).every(Boolean) ? parsed.subject : draft.subject,
      points: parsed.points.map((p) => ({ text: p, edited: false })),
      drafter: 'rules+llm',
    };
  } catch {
    return draft;
  } finally {
    clearTimeout(timer);
  }
}
