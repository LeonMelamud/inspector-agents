# n8n gateway for InspectAgents: owner runbook

The site sends every lead and every visitor email to one n8n webhook. n8n sends the mail from
the owner's Gmail and logs a row in a Google Sheet. This repo is public: the webhook URL,
the secret and every address live only in n8n and in Vercel environment variables.

## 1. Mailbox: receive mail at @inspectagents.com (Cloudflare, 5 minutes)

1. Cloudflare dashboard → inspectagents.com → **Email** → **Email Routing** → *Get started* /
   *Enable*. Accept the MX and TXT records it adds.
2. **Destination addresses** → add your personal Gmail → click the link in the verification email.
3. **Routing rules** → custom address `hello@inspectagents.com` → *Send to* your Gmail.
4. **Catch-all** → *Send to* your Gmail (any address@inspectagents.com now reaches you; use it
   for third-party sign-ups that require a company address).
5. Check: `dig MX inspectagents.com +short` shows Cloudflare's `route*.mx.cloudflare.net`.

Optional, to reply *as* hello@: Gmail → Settings → Accounts → *Send mail as* → add
`hello@inspectagents.com`, SMTP server `smtp.resend.com`, port 465, user `resend`, password a
Resend API key with sending access (the domain is already verified in Resend).

## 2. Secrets

Generate two random strings (`openssl rand -hex 32`):
- `N8N_WEBHOOK_SECRET`: shared by the site and the n8n webhook.
- `CRON_SECRET`: the site's schedules and anyone triggering the cron routes by hand.

## 3. Workflow "InspectAgents gateway" (build fresh; do not duplicate the startup workflow)

n8n must answer 200 only after Gmail has sent. The site marks a lead "forwarded" on any 2xx and
retries everything else every 2 hours, so a 200 sent before Gmail runs would hide an expired
Gmail credential.

1. **Webhook** node: method POST, path `inspectagents-gateway`, *Authentication: None*,
   *Respond*: **Using 'Respond to Webhook' node**.
2. **IF "Secret matches?"**: the expression
   `{{ String($json.headers['x-inspectagents-secret'] ?? '').hash('sha256') === '<sha256 of N8N_WEBHOOK_SECRET>' }}`
   is true. Only the hash is stored in n8n (`printf '%s' "$N8N_WEBHOOK_SECRET" | shasum -a 256`).
   False → **Respond to Webhook** 401 `{"ok":false,"error":"unauthorized"}`.
3. **Set "Read event"**: copy `type`, the `lead.*` fields, `to`, `subject`, `html`, `replyTo` out of
   `$json.body` (with `?? ''` defaults), plus `details` = `JSON.stringify(lead.payload, null, 2)`.
4. **Switch** on `type`: output `lead`, output `email`, fallback → **Respond to Webhook** 400.
5. `lead` branch, in this order:
   - **Gmail → Send** (your Gmail OAuth2): To = your personal address;
     Subject = `[InspectAgents lead] {{ source }} — {{ ref }}`; **Email type: Text** (never HTML:
     every field is visitor- or agent-supplied text); one line per field (ref, source, name, email,
     company, page, agent, received), then the message and the details; *Reply-To* = the lead's email;
     *Append attribution* off.
   - **Respond to Webhook**: 200, JSON `{"ok":true}`.
   - **Data table → Insert** into "InspectAgents gateway log" (columns at, kind, ref, source,
     recipient, subject). Settings → *On Error* = **Continue**: the log is best-effort.
6. `email` branch, in this order:
   - **Gmail → Send**: To = `to`, Subject = `subject`, Email type HTML, Message = `html` (the site
     escapes visitor text in it), Sender name `InspectAgents`, Reply-To = `replyTo`.
   - **Respond to Webhook**: 200, JSON `{"ok":true}`.
   - **Data table → Insert** into the same log (same *On Error* setting).
   If Gmail fails, the run stops before Respond to Webhook, n8n answers 500, and the site keeps
   the lead as "not sent" and retries it.
7. Optional, workflow settings → **Error workflow**: Error Trigger → an alert that does **not** go
   through Gmail (Telegram, Slack, or another SMTP account), since the failure is most likely the
   Gmail credential itself. `/admin/leads/` also lists unsent leads.
8. Copy the **production** webhook URL → `N8N_WEBHOOK_URL`. Publish (activate).

Check it before wiring the site:

```bash
U=<production webhook URL>
curl -s -o /dev/null -w '%{http_code}\n' -X POST $U -H 'X-InspectAgents-Secret: wrong' -d '{}'   # 401
curl -s -X POST $U -H 'Content-Type: application/json' -H "X-InspectAgents-Secret: $N8N_WEBHOOK_SECRET" \
  -d '{"type":"nope"}'                                                                              # 400
```

## 4. Workflow "InspectAgents replies" (optional)

**Gmail Trigger** (poll every 5 min, filter `to:inspectagents.com -from:me`) → **HTTP Request**
POST `https://inspectagents.com/api/leads/reply/`, header `X-InspectAgents-Secret` =
`N8N_WEBHOOK_SECRET`, JSON body `{ "from": "{{ $json.from.value[0].address }}", "snippet": "{{ $json.snippet }}" }`
→ **Gmail → Add label** "InspectAgents". The site attaches the reply to the newest lead from
that sender (shown on `/admin/leads/`).

## 5. Vercel environment variables (Production)

| Name | Value |
|---|---|
| `DATABASE_URL` | the Neon project's pooled connection string (or the Vercel → Storage → Neon integration) |
| `N8N_WEBHOOK_URL` | the production webhook URL from step 3 |
| `N8N_WEBHOOK_SECRET` | from step 2 |
| `CRON_SECRET` | from step 2 |
| `ADMIN_PASSWORD` | any long password; enables `/admin/leads/` |
| `NEXT_PUBLIC_BOOKING_URL` | your calendar booking page (https) |

The site builds and runs without any of them; forms answer 503 only when both the database and
the webhook are missing. The tables are created on first use.

## 6. Check it end to end

```bash
# a test-mode request: validated, nothing stored or sent
curl -s -X POST https://inspectagents.com/api/contact/ -H 'Content-Type: application/json' \
  -H 'X-Test-Mode: true' -d '{"email":"you@example.com","message":"pipeline check, ignore"}'
# a real one: you should get the [InspectAgents lead] email within a minute
# retry anything n8n missed:
curl -s https://inspectagents.com/api/cron/retry-leads/ -H "Authorization: Bearer $CRON_SECRET"
# fill the threat feed now instead of waiting for the 2-hourly schedule:
curl -s https://inspectagents.com/api/cron/fetch-feeds/ -H "Authorization: Bearer $CRON_SECRET"
```
