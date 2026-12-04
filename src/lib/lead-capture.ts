/**
 * Capture a lead: store it, then forward it to n8n, and record the outcome on the row.
 *
 * - With a database, the stored row is the source of truth; a failed forward is retried by
 *   /api/cron/retry-leads/. A database error is logged and capture still forwards.
 * - Without a database, the lead is only forwarded.
 * - Only when nothing was stored AND nothing was forwarded does the caller get 503.
 */
import { isDbConfigured } from '@/lib/db';
import { generateRef, insertLead, markForwarded, markForwardFailed, toLeadPayload, type LeadInput } from '@/lib/leads';
import { isGatewayConfigured, sendToGateway, type GatewayEvent, type GatewayResult } from '@/lib/n8n-gateway';

export type CaptureResult =
  | { ok: true; ref: string; stored: boolean; forwarded: boolean }
  | { ok: false; status: 503; error: string };

export interface CaptureDeps {
  send?: (event: GatewayEvent) => Promise<GatewayResult>;
  gatewayConfigured?: () => boolean;
}

export const CAPTURE_UNAVAILABLE =
  'We could not take your request right now. Please email hello@inspectagents.com.';

export async function captureLead(input: LeadInput, deps: CaptureDeps = {}): Promise<CaptureResult> {
  const send = deps.send ?? ((e: GatewayEvent) => sendToGateway(e));
  const gatewayConfigured = (deps.gatewayConfigured ?? isGatewayConfigured)();

  let stored: { id: string } | null = null;
  let ref = generateRef();
  let createdAt = new Date();

  if (isDbConfigured()) {
    try {
      const lead = await insertLead(input, ref);
      stored = { id: lead.id };
      ref = lead.ref;
      createdAt = lead.createdAt;
    } catch (err) {
      console.error('[leads] store failed:', err instanceof Error ? err.message : String(err));
    }
  }

  let forwarded = false;
  if (gatewayConfigured) {
    const result = await send({
      type: 'lead',
      lead: toLeadPayload({
        ref,
        source: input.source,
        name: input.name ?? null,
        email: input.email,
        company: input.company ?? null,
        message: input.message ?? null,
        page: input.page ?? null,
        agentName: input.agentName ?? null,
        payload: input.payload ?? null,
        createdAt,
      }),
    });
    forwarded = result.ok;
    if (stored) {
      try {
        if (result.ok) await markForwarded(stored.id);
        else await markForwardFailed(stored.id, result.error);
      } catch (err) {
        console.error('[leads] status update failed:', err instanceof Error ? err.message : String(err));
      }
    }
    if (!result.ok) console.error(`[leads] forward failed for ${ref}: ${result.error}`);
  } else if (stored) {
    try {
      await markForwardFailed(stored.id, 'gateway not configured');
    } catch {
      /* the row stays unforwarded either way */
    }
  }

  if (!stored && !forwarded) return { ok: false, status: 503, error: CAPTURE_UNAVAILABLE };
  return { ok: true, ref, stored: stored !== null, forwarded };
}
