#!/usr/bin/env node
/**
 * inspectagents: command line for the InspectAgents API (https://inspectagents.com).
 * Run `inspectagents --help`.
 */

import { randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  CHECKLIST_SEVERITIES,
  FAILURE_CATEGORIES,
  FAILURE_SEVERITIES,
  FEEDBACK_TYPES,
  InspectAgents,
  InspectAgentsError,
  VERSION,
} from './index.js';

const HELP = `inspectagents ${VERSION}: search documented AI chatbot and agent failures from the terminal

Usage: inspectagents <command> [arguments] [options]

Commands:
  search [words]        Search documented AI failures
  failure <id>          The full record of one failure, with prevention steps
  checklist [words]     Items of the AI Agent Risk Checklist
  feedback <message>    Send feedback, a correction or a new incident report

Options:
  --category <name>     search: ${FAILURE_CATEGORIES.join(', ')}
  --severity <level>    search: ${FAILURE_SEVERITIES.join(', ')}
                        checklist: ${CHECKLIST_SEVERITIES.join(', ')}
  --year <yyyy>         search: incidents from one year
  --section <name>      checklist: one section, e.g. "Prompt Injection"
  --limit <n>           How many results
  --type <type>         feedback: ${FEEDBACK_TYPES.join(', ')} (default feedback)
  --url <url>           feedback: a reference URL
  --test                feedback: validate only, record nothing
  --json                Print the raw JSON
  --base-url <url>      API origin (default https://inspectagents.com)
  -h, --help            Show this help
  -v, --version         Show the version

Examples:
  inspectagents search "prompt injection" --severity High
  inspectagents failure <id> --json
  inspectagents checklist --severity critical
  inspectagents feedback "Chatbot X leaked pricing data" --type incident --url https://example.com/story

Free, no API key. Docs: https://inspectagents.com/docs/`;

const FLAGS_WITH_VALUES = new Set(['category', 'severity', 'year', 'section', 'limit', 'type', 'url', 'base-url']);

export function parseArgs(argv) {
  const positional = [];
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') options.help = true;
    else if (arg === '-v' || arg === '--version') options.version = true;
    else if (arg.startsWith('--')) {
      const [name, inline] = arg.slice(2).split(/=(.*)/s, 2);
      if (FLAGS_WITH_VALUES.has(name)) {
        const value = inline ?? argv[++i];
        if (value === undefined) throw new Error(`--${name} needs a value`);
        options[name] = value;
      } else {
        options[name] = true;
      }
    } else positional.push(arg);
  }
  return { command: positional[0], args: positional.slice(1), options };
}

function failureLine(f) {
  return `${f.title}\n  ${[f.date, f.company, f.category, f.severity].filter(Boolean).join(' · ')}\n  id: ${f.id}`;
}

function failureDetail(f) {
  const prevention = (f.prevention ?? []).map(step => `  - ${step}`).join('\n');
  return [
    failureLine(f),
    '',
    f.description,
    '',
    `Impact: ${f.impact}`,
    f.cost ? `Cost: ${f.cost}` : '',
    `Source: ${f.source} ${f.sourceUrl}`,
    prevention ? `\nPrevention:\n${prevention}` : '',
  ]
    .filter(part => part !== '')
    .join('\n');
}

function more(pagination, shown) {
  return pagination && pagination.has_more ? `\n\n${shown} of ${pagination.total} shown. Use --limit or --json for more.` : '';
}

export async function run(argv, { client, out = console.log } = {}) {
  const { command, args, options } = parseArgs(argv);
  if (options.version) return out(VERSION);
  if (options.help || !command) return out(HELP);

  const api = client ?? new InspectAgents({ baseUrl: options['base-url'] });
  const limit = options.limit === undefined ? undefined : Number(options.limit);
  const print = (value, text) => out(options.json ? JSON.stringify(value, null, 2) : text(value));

  switch (command) {
    case 'search': {
      const result = await api.listFailures({
        q: args.join(' '),
        category: options.category,
        severity: options.severity,
        year: options.year,
        limit: limit ?? 10,
      });
      return print(result, r =>
        r.data.length ? `${r.data.map(failureLine).join('\n\n')}${more(r.pagination, r.data.length)}` : 'No failures found.'
      );
    }
    case 'failure': {
      if (!args[0]) throw new Error('failure needs an id (see inspectagents search)');
      return print(await api.getFailure(args[0]), failureDetail);
    }
    case 'checklist': {
      const result = await api.listChecklist({
        q: args.join(' '),
        severity: options.severity,
        section: options.section,
        limit: limit ?? 25,
      });
      return print(result, r =>
        r.data.length
          ? `${r.data.map(i => `[${i.severity}] ${i.name} (${i.section})\n  ${i.description}`).join('\n\n')}${more(r.pagination, r.data.length)}`
          : 'No checklist items found.'
      );
    }
    case 'feedback': {
      const message = args.join(' ');
      if (!message) throw new Error('feedback needs a message');
      const result = await api.sendFeedback(
        { type: options.type ?? 'feedback', message, url: options.url, source: `inspectagents-cli/${VERSION}` },
        { idempotencyKey: randomUUID(), test: Boolean(options.test) }
      );
      return print(result, r =>
        `${r.message}${r.test && !/test mode/i.test(r.message) ? ' (test mode: nothing was recorded)' : ''}\nid: ${r.id}`);
    }
    default:
      throw new Error(`Unknown command "${command}". Run inspectagents --help.`);
  }
}

function isMain() {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (isMain()) {
  run(process.argv.slice(2)).catch(error => {
    const prefix = error instanceof InspectAgentsError && error.status ? `HTTP ${error.status}: ` : '';
    console.error(`inspectagents: ${prefix}${error.message}`);
    process.exitCode = 1;
  });
}
