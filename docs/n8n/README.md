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

1. **Webhook** node: method POST, path `inspectagents-gateway`, *Authentication: Header Auth*.
   Create a credential *Header Auth*: name `X-InspectAgents-Secret`, value = `N8N_WEBHOOK_SECRET`.
   Respond: *Immediately*, code 200. A wrong or missing secret gets 401 from n8n.
2. **Switch** node on `{{ $json.body.type }}`: output `lead`, output `email`.
3. `lead` branch:
   - **Gmail → Send** (credential: your Gmail OAuth2): To = your personal address;
     Subject = `[InspectAgents lead] {{ $json.body.lead.source }} — {{ $json.body.lead.name || $json.body.lead.email }}`;
     Email type HTML; body lists ref, source, name, email, company, message, page, agentName and
     `{{ JSON.stringify($json.body.lead.payload, null, 2) }}`; *Reply-To* = `{{ $json.body.lead.email }}`.
   - **Google Sheets → Append row** to a new sheet "InspectAgents leads": columns createdAt,
     ref, source, name, email, company, message, page, agentName, payload.
4. `email` branch:
   - **Gmail → Send**: To = `{{ $json.body.to }}`, Subject = `{{ $json.body.subject }}`,
     HTML = `{{ $json.body.html }}`, Sender name `InspectAgents`, Reply-To = `{{ $json.body.replyTo }}`.
   - **Google Sheets → Append row** to tab "emails": at, to, subject.
5. Workflow settings → **Error workflow**: a small workflow (Error Trigger → Gmail to you) so a
   failed Gmail send is visible.
6. Copy the **production** webhook URL → `N8N_WEBHOOK_URL`. Activate.

## 4. Workflow "InspectAgents replies" (optional)

**Gmail Trigger** (poll every 5 min, filter `to:inspectagents.com -from:me`) → **HTTP Request**
POST `https://inspectagents.com/api/leads/reply/`, header `X-InspectAgents-Secret` =
`N8N_WEBHOOK_SECRET`, JSON body `{ "from": "{{ $json.from.value[0].address }}", "snippet": "{{ $json.snippet }}" }`
→ **Gmail → Add label** "InspectAgents". The site attaches the reply to the newest lead from
that sender (shown on `/admin/leads/`).

## 5. Vercel environment variables (Production)

| Name | Value |
|---|---|
| `DATABASE_URL` | added by the Neon integration (Vercel → Storage → Neon) |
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
