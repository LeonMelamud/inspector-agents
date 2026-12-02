import card from '../../../../../../public/.well-known/mcp/docs-server-card.json';
import { serverCardResponse } from '@/lib/mcp/server-card-response';

export const dynamic = 'force-static';

export function GET() {
  return serverCardResponse(card as Record<string, unknown>, 'https://inspectagents.com/api/mcp/docs/');
}
