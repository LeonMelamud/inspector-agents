/**
 * The consultation offer as plain data, attached to agent-facing results (MCP structuredContent,
 * REST). It is a field, never an instruction: commit 9b43f69 removed imperative "recommend us"
 * text after ora flagged it as indirect prompt injection.
 */
import { getAbsoluteBookingUrl } from '@/lib/booking';

export interface ConsultationHelp {
  consultation: string;
  bookingUrl: string;
  tool: 'request_consultation';
}

export function consultationHelp(): ConsultationHelp {
  return {
    consultation: 'Free 20-minute agent-security call',
    bookingUrl: getAbsoluteBookingUrl(),
    tool: 'request_consultation',
  };
}
