/**
 * Emails to visitors, rendered to HTML here and sent as `email` events through n8n.
 * Every email carries the booking link. Visitor-supplied text is always escaped.
 */
import { createElement } from 'react';
import { render } from '@react-email/render';
import WelcomeHighRisk from '@/emails/WelcomeHighRisk';
import WelcomeMediumRisk from '@/emails/WelcomeMediumRisk';
import WelcomeLowRisk from '@/emails/WelcomeLowRisk';
import { BOOKING_LABEL, getAbsoluteBookingUrl } from '@/lib/booking';
import { CHECKLIST_ITEM_COUNT, INCIDENT_COUNT } from '@/lib/site-stats';

export const REPLY_TO = 'hello@inspectagents.com';

export interface RenderedEmail {
  subject: string;
  html: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function bookingBlock(): string {
  const url = escapeHtml(getAbsoluteBookingUrl());
  return `
    <div style="text-align:center;margin:28px 0;">
      <a href="${url}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;">${BOOKING_LABEL}</a>
      <p style="margin:8px 0 0;font-size:12px;color:#6b7280;">20 minutes, free. Bring your agent's hardest problem.</p>
    </div>`;
}

function shell(body: string): string {
  return `
  <div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#111827;">
    <p style="margin:0 0 20px;font-weight:700;font-size:18px;">InspectAgents</p>
    ${body}
    ${bookingBlock()}
    <p style="color:#9ca3af;font-size:12px;margin-top:24px;">InspectAgents · <a href="https://inspectagents.com/" style="color:#9ca3af;">inspectagents.com</a> · reply to this email to reach a person.</p>
  </div>`;
}

export function renderContactConfirmation(input: { name?: string | null; subject: string; ref: string }): RenderedEmail {
  const greeting = input.name ? `Hi ${escapeHtml(input.name)},` : 'Hi there,';
  const ref = escapeHtml(input.ref);
  return {
    subject: `We received your request — ${input.ref}`,
    html: shell(`
      <p style="font-size:16px;line-height:1.6;">${greeting}</p>
      <p style="font-size:16px;line-height:1.6;">We received your message about <strong>${escapeHtml(input.subject)}</strong>. A person reads every message and replies within one business day.</p>
      <p style="font-size:14px;color:#4b5563;">Your reference: <strong style="font-family:monospace;">${ref}</strong></p>
      <p style="font-size:14px;color:#4b5563;">Faster: skip the wait and pick a time below.</p>
      <ul style="font-size:14px;line-height:1.7;color:#4b5563;padding-left:18px;">
        <li><a href="https://inspectagents.com/failures/" style="color:#0f766e;">${INCIDENT_COUNT} documented AI failures</a></li>
        <li><a href="https://inspectagents.com/checklist/" style="color:#0f766e;">${CHECKLIST_ITEM_COUNT}-point agent safety checklist</a></li>
        <li><a href="https://inspectagents.com/threats/" style="color:#0f766e;">Live AI threat feed</a></li>
      </ul>`),
  };
}

const WELCOME = {
  high: { Template: WelcomeHighRisk, subject: 'Your AI risk report + urgent next steps' },
  medium: { Template: WelcomeMediumRisk, subject: 'Your AI risk assessment + what to do next' },
  low: { Template: WelcomeLowRisk, subject: 'Your AI safety checklist + best practices' },
} as const;

export async function renderWelcome(input: {
  firstName: string;
  riskLevel: 'low' | 'medium' | 'high';
  topPainPoints: string[];
}): Promise<RenderedEmail> {
  const { Template, subject } = WELCOME[input.riskLevel];
  const body = await render(createElement(Template, { firstName: input.firstName, topPainPoints: input.topPainPoints }));
  return { subject, html: `${body}${shell('')}` };
}

const LEVEL_COLOR: Record<string, string> = { low: '#0f766e', elevated: '#b45309', high: '#c2410c', critical: '#b91c1c' };

export function renderExposureReport(input: {
  name?: string | null;
  level: 'low' | 'elevated' | 'high' | 'critical';
  score: number;
  max: number;
  drivers: string[];
  incidents: Array<{ id: string; company: string; year: string; tldr: string }>;
}): RenderedEmail {
  const label = input.level.charAt(0).toUpperCase() + input.level.slice(1);
  const greeting = input.name ? `Hi ${escapeHtml(input.name)},` : 'Hi,';
  const drivers = input.drivers.map((d) => `<li>${escapeHtml(d)}</li>`).join('');
  const incidents = input.incidents
    .map(
      (i) =>
        `<li style="margin-bottom:8px;"><a href="https://inspectagents.com/failures/${encodeURIComponent(i.id)}/" style="color:#0f766e;font-weight:600;">${escapeHtml(i.company)} (${escapeHtml(i.year)})</a>: ${escapeHtml(i.tldr)}</li>`,
    )
    .join('');
  return {
    subject: `Your agent exposure: ${label} (${input.score}/${input.max})`,
    html: shell(`
      <p style="font-size:16px;line-height:1.6;">${greeting}</p>
      <p style="font-size:16px;line-height:1.6;">Here is the result of your Agent Exposure Check.</p>
      <p style="font-size:28px;font-weight:700;margin:8px 0;color:${LEVEL_COLOR[input.level]};">${label} <span style="font-size:14px;color:#6b7280;font-weight:400;">score ${input.score}/${input.max}</span></p>
      ${drivers ? `<p style="font-size:14px;font-weight:600;margin-bottom:4px;">Why</p><ul style="font-size:14px;line-height:1.6;color:#374151;padding-left:18px;">${drivers}</ul>` : ''}
      <p style="font-size:14px;font-weight:600;margin-bottom:4px;">It already happened to them</p>
      <ul style="font-size:14px;line-height:1.6;color:#374151;padding-left:18px;">${incidents}</ul>
      <p style="font-size:14px;color:#374151;">In 20 minutes we can go through your agent and name the two or three gaps that matter most.</p>`),
  };
}
