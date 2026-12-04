import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Agent Exposure Check - How Exposed Is Your AI Agent?',
  description: 'Five questions score how exposed your AI agent is, show what drives the score, and match it to real documented incidents. Free, no account.',
  alternates: {
    canonical: 'https://inspectagents.com/quiz/',
  },
  openGraph: {
    title: 'Agent Exposure Check - How Exposed Is Your AI Agent?',
    description: 'Five questions score how exposed your AI agent is, show what drives the score, and match it to real documented incidents. Free, no account.',
    type: 'website',
    url: 'https://inspectagents.com/quiz',
    images: [
      {
        url: 'https://inspectagents.com/images/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Agent Exposure Check - InspectAgents',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Agent Exposure Check - How Exposed Is Your AI Agent?',
    description: 'Five questions score how exposed your AI agent is, show what drives the score, and match it to real documented incidents. Free, no account.',
    images: ['https://inspectagents.com/images/og-image.png'],
    creator: '@inspectagents',
  },
};

export default function QuizLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
