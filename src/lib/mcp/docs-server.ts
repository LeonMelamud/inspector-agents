/**
 * InspectAgents documentation MCP server (POST /api/mcp/docs/).
 *
 * Read-only and separate from the product server at /api/mcp/: two tools over
 * the site's own documentation (see src/lib/mcp/docs.ts):
 *   1. search_docs – ranked sections matching a query
 *   2. get_doc     – one document as Markdown
 * Same conventions as the product server: outputSchema + structuredContent on
 * every tool, isError with a fix-it message for bad arguments, JSON-RPC -32602
 * for an unknown tool name (src/lib/mcp/http.ts).
 */

import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { DOC_PATHS, loadCorpus, loadDoc, resolveDocPath, searchCorpus } from './docs';

/** Names of every registered docs tool; the route rejects other names with -32602. */
export const DOCS_TOOL_NAMES = ['search_docs', 'get_doc'] as const;

const SERVER_NAME = 'inspectagents-docs';
const SERVER_VERSION = '1.0.0';

const DEFAULT_MAX_CHARS = 30000;

function structured<T extends Record<string, unknown>>(data: T) {
  return {
    structuredContent: data,
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
  };
}

function toolError(data: Record<string, unknown>) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data) }],
    isError: true,
  };
}

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

/** `origin` is where the site's pages and static files are fetched from. */
export function createDocsMCPServer(origin: string): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    {
      capabilities: { tools: {} },
      instructions:
        'InspectAgents documentation server: read-only access to the InspectAgents API docs, MCP server guide, ' +
        'llms.txt, the AI Agent Risk Checklist page, glossary, playbook and blog guides. ' +
        'Use search_docs to find the sections that answer a question, then get_doc to read a whole page as Markdown. ' +
        'To query the failures database, assess risk or submit feedback, use the product MCP server at ' +
        'https://inspectagents.com/api/mcp/ instead. Free, no authentication.',
    }
  );

  // ──────────────────────── 1. search_docs ────────────────────────────────
  server.registerTool(
    'search_docs',
    {
      title: 'Search InspectAgents Docs',
      description:
        'Search the InspectAgents documentation (API and MCP docs, llms.txt, checklist, glossary, playbook, blog guides) ' +
        'for a question or keywords, e.g. "idempotency key" or "test mode". Returns the best-matching sections, each with ' +
        'its page path, URL, section heading and a text snippet; pass the path to get_doc to read the full page.',
      inputSchema: {
        query: z.string().min(1).max(200).describe('Question or keywords to search for'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(20)
          .default(5)
          .describe('Maximum number of sections to return (default 5, max 20)'),
      },
      outputSchema: {
        query: z.string(),
        total: z.number().int().describe('Number of matching sections'),
        returned: z.number().int().describe('Number of sections in this response'),
        results: z.array(
          z.object({
            path: z.string().describe('Document path, usable with get_doc'),
            url: z.string().describe('Canonical URL of the page'),
            title: z.string().describe('Document title'),
            section: z.string().describe('Heading of the matching section'),
            snippet: z.string().describe('Text around the first match'),
            score: z.number().describe('Relevance score; higher is better'),
          })
        ),
      },
      annotations: { title: 'Search InspectAgents Docs', ...READ_ONLY },
    },
    async ({ query, limit }) => {
      const corpus = await loadCorpus(origin);
      if (corpus.length === 0) {
        return toolError({
          error: 'The documentation could not be loaded. Try again shortly.',
          code: 'DOCS_UNAVAILABLE',
        });
      }
      const { total, hits } = searchCorpus(corpus, query, limit);
      return structured({ query, total, returned: hits.length, results: hits });
    }
  );

  // ──────────────────────── 2. get_doc ────────────────────────────────────
  server.registerTool(
    'get_doc',
    {
      title: 'Get InspectAgents Doc',
      description:
        'Read one InspectAgents documentation page as Markdown by its path (from search_docs, e.g. "/docs/", "/mcp/", ' +
        '"/llms-full.txt", "/blog/how-to-test-ai-agents/") or its https://inspectagents.com URL. Long pages are returned ' +
        'in parts: use offset and maxChars, and follow nextOffset until it is null. An unknown path returns isError with the valid paths.',
      inputSchema: {
        path: z.string().min(1).max(500).describe('Document path or https://inspectagents.com URL'),
        offset: z.number().int().min(0).default(0).describe('Character offset to start from (default 0)'),
        maxChars: z
          .number()
          .int()
          .min(1000)
          .max(100000)
          .default(DEFAULT_MAX_CHARS)
          .describe(`Maximum characters to return (default ${DEFAULT_MAX_CHARS}, max 100000)`),
      },
      outputSchema: {
        path: z.string(),
        url: z.string().describe('Canonical URL of the page'),
        title: z.string(),
        description: z.string(),
        markdown: z.string().describe('The document (or the requested part of it) as Markdown'),
        totalChars: z.number().int().describe('Length of the whole document'),
        offset: z.number().int(),
        nextOffset: z.number().int().nullable().describe('Offset of the next part, null when this is the end'),
      },
      annotations: { title: 'Get InspectAgents Doc', ...READ_ONLY },
    },
    async ({ path, offset, maxChars }) => {
      const resolved = resolveDocPath(path);
      if (!resolved) {
        return toolError({
          error: 'Document not found',
          code: 'NOT_FOUND',
          message: `"${path}" is not an InspectAgents documentation page. Use search_docs, or one of available_paths.`,
          available_paths: DOC_PATHS,
        });
      }
      const doc = await loadDoc(origin, resolved);
      if (!doc) {
        return toolError({
          error: `The document ${resolved} could not be loaded. Try again shortly.`,
          code: 'DOCS_UNAVAILABLE',
        });
      }
      const totalChars = doc.markdown.length;
      const start = Math.min(offset, totalChars);
      const end = Math.min(start + maxChars, totalChars);
      return structured({
        path: doc.path,
        url: doc.url,
        title: doc.title,
        description: doc.description,
        markdown: doc.markdown.slice(start, end),
        totalChars,
        offset: start,
        nextOffset: end < totalChars ? end : null,
      });
    }
  );

  return server;
}
