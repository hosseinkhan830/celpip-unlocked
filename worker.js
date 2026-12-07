/**
 * CELPIP Exam Hero — scoring proxy worker
 *
 * Cloudflare Worker that forwards writing-grading requests to the Exam Hero
 * AI endpoint and adds the CORS headers the original domain does not send.
 * Nothing is stored; the token is cached in memory for a few minutes.
 *
 * Routes
 *   GET  /            -> { ok: true }
 *   GET  /ping        -> { ok: true }
 *   POST /            -> grade (same body as /api/ai/grade)
 *   POST /api/ai/grade
 *   POST /grade
 */

const ORIGIN = 'https://celpip.examhero.ca/api/ai/grade';
const FIREBASE_KEY = 'AIzaSyAiMp7nuF1Iw_K4IOtRfuvTv8-XvFpmG28';
const DEFAULT_EMAIL = 'celpip.study.1a7c1c@mailinator.com';
const DEFAULT_PASSWORD = 'CelpipStudy!2026';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Private-Network': 'true',
  'Access-Control-Max-Age': '86400'
};

let token = null;
let tokenAt = 0;

async function getToken(env) {
  if (token && Date.now() - tokenAt < 40 * 60 * 1000) return token;
  const r = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + FIREBASE_KEY,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: env.EH_EMAIL || DEFAULT_EMAIL,
        password: env.EH_PASSWORD || DEFAULT_PASSWORD,
        returnSecureToken: true
      })
    }
  );
  const j = await r.json();
  if (!j.idToken) throw new Error(j.error ? j.error.message : 'sign-in failed');
  token = j.idToken;
  tokenAt = Date.now();
  return token;
}

const json = (status, obj) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS }
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    if (request.method === 'GET') {
      return json(200, { ok: true, engine: 'celpip-score-proxy' });
    }

    if (request.method !== 'POST') return json(405, { error: 'method not allowed' });

    let body;
    try {
      body = await request.text();
      JSON.parse(body);
    } catch {
      return json(400, { error: 'body must be JSON' });
    }

    try {
      const t = await getToken(env);
      const upstream = await fetch(ORIGIN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
        body
      });
      const text = await upstream.text();
      return new Response(text, {
        status: upstream.status,
        headers: { 'Content-Type': 'application/json', ...CORS }
      });
    } catch (e) {
      return json(502, { error: String((e && e.message) || e) });
    }
  }
};
