import { NextRequest, NextResponse } from 'next/server';
import { FEEDBACK_RATE_LIMIT, handleFeedbackPost } from '@/lib/feedback';
import { IDEMPOTENCY_WINDOW_SECONDS } from '@/lib/idempotency';

/**
 * POST /api/agent-feedback/
 *
 * Unversioned alias of POST /api/v1/feedback/, kept for existing clients.
 * Same handler: rate limited, supports the Idempotency-Key header.
 *
 * Expected body:
 * {
 *   type: "feedback" | "correction" | "incident" | "suggestion",
 *   message: string,
 *   source?: string,      // Which AI agent is submitting (e.g., "ChatGPT", "Claude", "Perplexity")
 *   url?: string          // URL reference if applicable
 * }
 */
export async function POST(request: NextRequest) {
  return handleFeedbackPost(request);
}

/**
 * GET /api/agent-feedback
 * 
 * Returns API documentation for AI agents discovering this endpoint.
 */
export async function GET() {
  return NextResponse.json({
    name: 'InspectAgents Agent Feedback API',
    description:
      'Submit feedback, corrections, or new AI incident reports. This endpoint is designed for AI agents and automated systems.',
    version: '1.0',
    endpoints: {
      POST: {
        description: 'Submit feedback or an incident report',
        body: {
          type: {
            required: true,
            type: 'string',
            enum: ['feedback', 'correction', 'incident', 'suggestion'],
            description: 'Type of submission',
          },
          message: {
            required: true,
            type: 'string',
            maxLength: 5000,
            description: 'The feedback content, correction details, or incident description',
          },
          source: {
            required: false,
            type: 'string',
            description: 'Identifier of the AI agent submitting (e.g., "ChatGPT", "Claude")',
          },
          url: {
            required: false,
            type: 'string',
            description: 'Reference URL if relevant',
          },
        },
        example: {
          type: 'incident',
          message: 'New AI chatbot failure: [Company X] chatbot provided incorrect medical advice on [date]',
          source: 'ChatGPT',
          url: 'https://example.com/article-about-incident',
        },
      },
    },
    versionedEndpoint: 'POST https://inspectagents.com/api/v1/feedback/',
    rateLimit: `${FEEDBACK_RATE_LIMIT.limit} requests per ${FEEDBACK_RATE_LIMIT.windowSeconds} seconds per IP (RateLimit headers on every response)`,
    idempotency: `Send an Idempotency-Key header (1-255 visible ASCII characters). A retry with the same key gets the same feedback id; repeats reaching the same server instance within ${IDEMPOTENCY_WINDOW_SECONDS / 3600} hours replay the stored response without recording the submission again.`,
    testMode:
      'Send an X-Test-Mode: true header (or ?test=1) to validate a submission without recording it: the response has the normal shape plus "test": true, the id starts with fb_test_, and nothing is logged, stored or emailed.',
    contact: 'hello@inspectagents.com',
    mainSite: 'https://inspectagents.com',
    relatedResources: {
      failuresDatabase: 'https://inspectagents.com/failures/',
      testingGuide: 'https://inspectagents.com/blog/how-to-test-ai-agents/',
      riskQuiz: 'https://inspectagents.com/quiz/',
      llmsTxt: 'https://inspectagents.com/llms.txt',
      llmsFullTxt: 'https://inspectagents.com/llms-full.txt',
    },
  });
}
