/**
 * A stand-in for the n8n gateway webhook, for local end-to-end runs (scripts/e2e-smoke.mjs).
 *
 *   FAKE_N8N_SECRET=s FAKE_N8N_PORT=3199 node scripts/fake-n8n.mjs
 *
 * POST /hook       the webhook: 401 without the right X-InspectAgents-Secret, 503 while "down",
 *                  otherwise records the JSON body and answers 200
 * GET  /__events   every recorded body, oldest first
 * POST /__reset    forget recorded bodies and come back up
 * POST /__down     answer 503 to /hook until /__up
 * POST /__up
 */
import { createServer } from 'node:http';

const PORT = Number(process.env.FAKE_N8N_PORT || 3199);
const SECRET = process.env.FAKE_N8N_SECRET;
if (!SECRET) {
  console.error('FAKE_N8N_SECRET is required');
  process.exit(1);
}

let events = [];
let down = false;

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => {
    if (req.method === 'GET' && req.url === '/__events') return send(res, 200, events);
    if (req.method === 'POST' && req.url === '/__reset') return (events = [], (down = false), send(res, 200, { ok: true }));
    if (req.method === 'POST' && req.url === '/__down') return ((down = true), send(res, 200, { ok: true }));
    if (req.method === 'POST' && req.url === '/__up') return ((down = false), send(res, 200, { ok: true }));
    if (req.method === 'POST' && req.url === '/hook') {
      if (req.headers['x-inspectagents-secret'] !== SECRET) return send(res, 401, { error: 'bad secret' });
      if (down) return send(res, 503, { error: 'down' });
      try {
        events.push(JSON.parse(raw));
      } catch {
        return send(res, 400, { error: 'not json' });
      }
      return send(res, 200, { ok: true });
    }
    send(res, 404, { error: 'not found' });
  });
}).listen(PORT, () => console.log(`fake n8n on :${PORT}`));
