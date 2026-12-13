// Optional: if OPENAI_API_KEY or GEMINI_API_KEY is set (OpenAI first), a
// language model rewrites the
// numbered points of a request that did not match one of the built-in
// cases, and gives an English version next to the user's language.
// It never touches fees, deadlines, offices or any other legal fact; those
// stay from the rules files. Any error falls back to the rules-only draft.

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const ENDPOINT = (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;

const has = (k) => Boolean(process.env[k] && process.env[k].trim());

export function llmProvider() {
  if (has('OPENAI_API_KEY')) return 'openai';
  if (has('GEMINI_API_KEY')) return 'gemini';
  return null;
}

export function llmEnabled() {
  return llmProvider() !== null;
}

// The model's JSON reply as text, or '' on any failure.
async function complete(prompt, fetchImpl, signal, model = null) {
  if (llmProvider() === 'openai') {
    const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY.trim()}` },
      body: JSON.stringify({
        model: model || process.env.OPENAI_MODEL || 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        temperature: 0.2,
      }),
      signal,
    });
    if (!res.ok) return '';
    const data = await res.json();
    return data?.choices?.[0]?.message?.content ?? '';
  }
  const res = await fetchImpl(ENDPOINT(MODEL), {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY.trim() },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    }),
    signal,
  });
  if (!res.ok) return '';
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? '';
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
    local === 'kn' ? 'In Kannada, "copy" is ಪ್ರತಿ and "certified copy" is ದೃಢೀಕೃತ ಪ್ರತಿ. Never use ನಕಲಿ (it means fake). Use ಮೇಲೆ ತಿಳಿಸಿದ ಸ್ಥಳ / ಮೇಲೆ ತಿಳಿಸಿದ ಅವಧಿ for the place and period. Do not start points with ದಯವಿಟ್ಟು.' : '',
    'Each point is one short sentence naming the records wanted, not a polite request.',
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
    const text = await complete(buildPrompt(draft), fetchImpl, ctrl.signal);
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


// ---- Which department is this about? -------------------------------------
// People do not know which office handles their problem; that is why they
// come to Mahiti. The model reads what they said (the speech may be
// misheard), picks one of Mahiti's known cases or names the department, and
// lists what is usually needed. Everything it says is shown as "please
// confirm"; the RTI rules themselves still come only from the rules files.
const ROUTE_CASES = {
  road_repair: 'road not repaired / road work', ration_card: 'ration card not received or delayed',
  pension: 'old-age / widow / disability pension not paid', mid_day_meal: 'school mid-day meal',
  crop_insurance: 'crop insurance claim', streetlight: 'streetlight not working',
  water_supply: 'drinking water supply', garbage: 'garbage not collected', drainage: 'drain / sewage blocked',
  e_khata: 'e-Khata / e-Swathu / khata for a house or site', generic: 'anything else',
};

export function routePrompt(text, alts = []) {
  return `A person in Karnataka spoke to a voice assistant in Kannada (or Hindi/English). Speech recognition may have misheard government words, e.g. "ಇ-ಖಾತಾ" heard as "ಈಗ ಅರ್ಥ", "ಪಹಣಿ" as "ಪಾಣಿ".
What they said: "${text}"${alts.length ? `\nOther hearings: ${alts.map((a) => `"${a}"`).join(', ')}` : ''}

Reply in JSON only:
{"caseId": one of ${JSON.stringify(Object.keys(ROUTE_CASES))} (${Object.entries(ROUTE_CASES).map(([k, v]) => `${k}=${v}`).join('; ')}),
 "fixed_kn": what they most likely meant, in simple Kannada,
 "department_kn": the Karnataka government department or office that handles it, short, in Kannada,
 "department_en": the same in English,
 "needs_kn": up to 3 short Kannada phrases: what a person usually needs or does for this (documents or steps)}
Note: e_khata is only for urban house/site property tax records (e-Khata) or village e-Swathu. Farm land records (ಪಹಣಿ / RTC, mutation) are "generic", handled by the Revenue Department (Tahsildar office, Bhoomi). Use plain, correct Kannada words a villager knows.
Never invent laws, fees or deadlines. If unsure of the department, say the most likely one.`;
}

export async function routeQuestion(text, alts = [], { fetchImpl = globalThis.fetch, timeoutMs = 6000 } = {}) {
  if (!llmEnabled() || !text) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const raw = await complete(routePrompt(text, alts), fetchImpl, ctl.signal, process.env.OPENAI_ROUTE_MODEL || 'gpt-4o');
    const j = JSON.parse(raw || '{}');
    const caseId = Object.hasOwn(ROUTE_CASES, j.caseId) ? j.caseId : 'generic';
    const clip = (v, n) => String(v ?? '').trim().slice(0, n);
    return {
      caseId,
      fixed: clip(j.fixed_kn, 300),
      department: { kn: clip(j.department_kn, 120), en: clip(j.department_en, 120) },
      needs: Array.isArray(j.needs_kn) ? j.needs_kn.slice(0, 3).map((x) => clip(x, 120)).filter(Boolean) : [],
    };
  } catch { return null; } finally { clearTimeout(timer); }
}
