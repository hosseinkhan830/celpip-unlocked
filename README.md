# CELPIP score proxy (Cloudflare Worker)

A ~90-line worker that lets the unlocked CELPIP Exam Hero copy grade writing
answers with **the real Exam Hero AI coach**.

The original API (`https://celpip.examhero.ca/api/ai/grade`) sends no CORS
headers, so a browser on another domain cannot call it. This worker forwards
the request, adds the headers, and returns the answer unchanged.

```
browser (unlocked site) -> this worker -> celpip.examhero.ca/api/ai/grade
```

It stores nothing. The Exam Hero ID token is cached in memory for ~40 minutes.

## Deploy (2 minutes, free tier, no card)

### Option A — Cloudflare dashboard

1. Sign in to <https://dash.cloudflare.com> → **Workers & Pages** → **Create** → **Worker**.
2. Name it `celpip-score`, **Deploy** the hello-world template.
3. **Edit code**, paste the contents of `worker.js` over it, **Deploy**.
4. Copy the URL you get: `https://celpip-score.<your-subdomain>.workers.dev`
5. Open the unlocked site, writing task, and paste that URL into the engine field
   (the page remembers it in `localStorage`).

### Option B — Wrangler CLI

```bash
npx wrangler login
npx wrangler deploy
```

### Option C — GitHub Actions

Add two repository secrets and every push to `main` redeploys:

| Secret | Value |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | token with *Edit Workers* permission |
| `CLOUDFLARE_ACCOUNT_ID` | your account id |

## Optional configuration

The worker signs in with a disposable Exam Hero account so it can attach the
`Authorization` header:

```
wrangler secret put EH_EMAIL
wrangler secret put EH_PASSWORD
```

Defaults are baked in for convenience; override them if the shared account is
rate-limited or you want your own.

## Test

```bash
curl -s https://celpip-score.<subdomain>.workers.dev/ping
# {"ok":true,"engine":"celpip-score-proxy"}

curl -s -X POST https://celpip-score.<subdomain>.workers.dev/ \
  -H 'Content-Type: application/json' \
  -d '{"skill":"writing","source":{"kind":"bank","partId":"Part1","taskId":"task1"},"answer":"Dear Manager, I am writing regarding the outage."}'
# {"analysis":{"Score":4, ...}}
```

## Files

- `worker.js` — the proxy (ES module, `export default { fetch }`)
- `wrangler.toml` — worker name + entry point
- `.github/workflows/deploy.yml` — optional CI deploy

## Notes

- Free plan limits are far above what a single learner needs.
- Requests time out around 30 s upstream; the grader usually answers in 5–15 s.
- Nothing is logged, so answers stay between your browser, the worker and Exam Hero.

## Live instance

A worker is already deployed and wired into the site:
`https://celpip-score.viridian-comic-d07.workers.dev`

It currently runs on a **temporary Cloudflare account** created by
`wrangler deploy --temporary`. Open the claim link within 60 minutes to keep it
permanently, or run `npx wrangler login && npx wrangler deploy` yourself and
update `WORKER` in `site/assets/app.js`.
