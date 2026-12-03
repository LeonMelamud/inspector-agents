/**
 * NLWeb v0.55 /ask (served at /ask and /api/nlweb/ask/). POST a JSON body with query.text;
 * GET takes ?query= (or ?q=) for clients of earlier NLWeb versions. Streams SSE when
 * prefer.streaming is true or the client accepts only text/event-stream.
 */
import { ask, jsonBody, sseBody, type AskRequest } from '@/lib/nlweb/ask';
import { createRateLimiter, getClientIp } from '@/lib/ratelimit';

const limiter = createRateLimiter({ limit: 60, windowSeconds: 60, prefix: 'nlweb-ask' });

function respond(req: AskRequest, request: Request): Response {
  const accept = request.headers.get('accept') ?? '';
  const wantsStream =
    req.prefer?.streaming === true ||
    (accept.includes('text/event-stream') && !accept.includes('application/json'));
  const outcome = ask(req);
  const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
  if (wantsStream) {
    return new Response(sseBody(outcome), {
      headers: { ...headers, 'Content-Type': 'text/event-stream; charset=utf-8' },
    });
  }
  return Response.json(jsonBody(outcome), { headers });
}

function limited(request: Request): Response | null {
  const rl = limiter.limit(getClientIp(request));
  if (rl.success) return null;
  return Response.json(
    { _meta: { response_type: 'failure', version: '0.55' }, error: { code: 'RATE_LIMITED', message: 'Too many requests.' } },
    { status: 429, headers: limiter.headers(rl) },
  );
}

export async function POST(request: Request) {
  const blocked = limited(request);
  if (blocked) return blocked;
  let body: AskRequest;
  try {
    body = (await request.json()) as AskRequest;
  } catch {
    return Response.json(
      { _meta: { response_type: 'failure', version: '0.55' }, error: { code: 'INVALID_QUERY', message: 'Body must be JSON with query.text.' } },
      { status: 400 },
    );
  }
  return respond(body ?? {}, request);
}

export async function GET(request: Request) {
  const blocked = limited(request);
  if (blocked) return blocked;
  const sp = new URL(request.url).searchParams;
  const text = sp.get('query') ?? sp.get('q') ?? '';
  const streaming = sp.get('streaming');
  return respond(
    {
      query: { text },
      prefer: {
        ...(streaming !== null ? { streaming: streaming === 'true' || streaming === '1' } : {}),
        ...(sp.get('mode') ? { mode: sp.get('mode') } : {}),
      },
    },
    request,
  );
}

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
    },
  });
}
