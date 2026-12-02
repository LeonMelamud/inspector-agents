/**
 * Documentation MCP server tests (POST /api/mcp/docs/).
 *
 *   node --test tests/docs-mcp.test.mjs                      # production
 *   MCP_URL=http://localhost:3100/api/mcp/ node --test tests/docs-mcp.test.mjs
 *
 * DOCS_MCP_URL overrides the endpoint; otherwise it is MCP_URL + "docs/".
 * The docs server has its own 30/min budget, separate from the product server.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const MCP_URL = process.env.MCP_URL || 'https://inspectagents.com/api/mcp/';
const DOCS_MCP_URL = process.env.DOCS_MCP_URL || new URL('docs/', MCP_URL).toString();

const HEADERS = {
  'Content-Type': 'application/json',
  Accept: 'application/json, text/event-stream',
};

let nextId = 1;

async function rpc(method, params = {}) {
  const id = nextId++;
  const res = await fetch(DOCS_MCP_URL, {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  assert.equal(res.status, 200, `Expected 200 for ${method}, got ${res.status}`);
  const body = await res.json();
  assert.equal(body.jsonrpc, '2.0');
  assert.equal(body.id, id);
  return body;
}

async function callTool(name, args) {
  const body = await rpc('tools/call', { name, arguments: args });
  assert.ok(body.result, `tools/call ${name} must return a result`);
  return body.result;
}

describe('Docs MCP server', () => {
  it('initialize names the docs server and advertises tools', async () => {
    const body = await rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'docs-mcp-test', version: '1.0.0' },
    });
    assert.equal(body.result.serverInfo.name, 'inspectagents-docs');
    assert.ok(body.result.capabilities.tools);
    assert.match(body.result.instructions, /search_docs/);
  });

  it('tools/list returns search_docs and get_doc, read-only with outputSchema', async () => {
    const body = await rpc('tools/list');
    const tools = body.result.tools;
    assert.deepEqual(tools.map((t) => t.name).sort(), ['get_doc', 'search_docs']);
    for (const tool of tools) {
      assert.equal(tool.outputSchema?.type, 'object', `${tool.name} needs an outputSchema`);
      assert.equal(tool.annotations?.readOnlyHint, true, `${tool.name} must be read-only`);
      assert.ok(tool.description.length >= 80, `${tool.name} description should be 80+ chars`);
    }
  });

  it('search_docs finds the test mode documentation', async () => {
    const result = await callTool('search_docs', { query: 'test mode sandbox', limit: 5 });
    assert.ok(!result.isError, result.content?.[0]?.text);
    const data = result.structuredContent;
    assert.equal(data.query, 'test mode sandbox');
    assert.ok(data.returned >= 1 && data.returned <= 5);
    assert.equal(data.results.length, data.returned);
    for (const hit of data.results) {
      assert.ok(hit.path && hit.url.startsWith('https://inspectagents.com/') && hit.section && hit.snippet);
    }
    assert.ok(
      data.results.some((h) => /test mode/i.test(`${h.section} ${h.snippet}`)),
      'A result should mention test mode'
    );
  });

  it('get_doc returns the MCP guide as Markdown', async () => {
    const result = await callTool('get_doc', { path: '/mcp/' });
    assert.ok(!result.isError, result.content?.[0]?.text);
    const doc = result.structuredContent;
    assert.equal(doc.path, '/mcp/');
    assert.equal(doc.url, 'https://inspectagents.com/mcp/');
    assert.match(doc.markdown, /^# InspectAgents MCP Server$/m);
    assert.equal(doc.offset, 0);
  });

  it('get_doc accepts a URL and pages long documents with nextOffset', async () => {
    const first = (await callTool('get_doc', { path: 'https://inspectagents.com/llms-full.txt', maxChars: 1000 }))
      .structuredContent;
    assert.equal(first.path, '/llms-full.txt');
    assert.equal(first.markdown.length, 1000);
    assert.ok(first.totalChars > 1000);
    assert.equal(first.nextOffset, 1000);
    const second = (await callTool('get_doc', { path: '/llms-full.txt', offset: first.nextOffset, maxChars: 1000 }))
      .structuredContent;
    assert.equal(second.offset, 1000);
  });

  it('get_doc with an unknown path returns isError NOT_FOUND with the valid paths', async () => {
    const result = await callTool('get_doc', { path: '/no-such-page/' });
    assert.equal(result.isError, true);
    const data = JSON.parse(result.content[0].text);
    assert.equal(data.code, 'NOT_FOUND');
    assert.ok(data.available_paths.includes('/docs/'));
  });

  it('unknown tool name returns JSON-RPC error -32602 with availableTools', async () => {
    const body = await rpc('tools/call', { name: 'search_failures', arguments: {} });
    assert.equal(body.error?.code, -32602);
    assert.deepEqual(body.error.data.availableTools, ['search_docs', 'get_doc']);
  });

  it('GET returns 405 and OPTIONS returns 204 with CORS', async () => {
    const get = await fetch(DOCS_MCP_URL, { headers: { Accept: HEADERS.Accept } });
    assert.equal(get.status, 405);
    const options = await fetch(DOCS_MCP_URL, { method: 'OPTIONS' });
    assert.equal(options.status, 204);
    assert.equal(options.headers.get('access-control-allow-origin'), '*');
  });
});
