import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { CHECKLIST_ITEM_COUNT, CHECKLIST_SECTION_COUNT, INCIDENT_COUNT } from '@/lib/site-stats';

export const metadata: Metadata = {
  title: 'About InspectAgents - Our Mission to Make AI Safe',
  description: 'Founded to prevent AI disasters after analyzing real-world chatbot failures. Learn our story, mission, and commitment to making AI agent testing accessible to every business.',
  alternates: {
    canonical: 'https://inspectagents.com/about/',
  },
  openGraph: {
    title: 'About InspectAgents - Our Mission to Make AI Safe',
    description: 'Founded to prevent AI disasters after analyzing real-world chatbot failures. Learn our story and mission.',
    type: 'website',
    url: 'https://inspectagents.com/about',
  },
};

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-console-950">
      {/* Founder structured data for E-E-A-T */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Person',
            name: 'Leon Melamud',
            jobTitle: 'Founder & GenAI Lead',
            url: 'https://www.linkedin.com/in/leon-melamud',
            worksFor: {
              '@type': 'Organization',
              name: 'InspectAgents',
              url: 'https://inspectagents.com',
            },
            knowsAbout: [
              'Generative AI',
              'AI Safety',
              'AI Agent Testing',
              'Prompt Injection Prevention',
              'LLM Security',
              'Model Context Protocol',
            ],
            sameAs: [
              'https://www.linkedin.com/in/leon-melamud',
            ],
          }),
        }}
      />
      {/* Hero Section */}
      <section className="bg-linear-to-b from-console-900 to-console-850 py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-5xl md:text-6xl font-bold text-console-50 mb-6 leading-tight md:leading-(--text-6xl--line-height)">
              Making AI Safe Shouldn't Be This Hard
            </h1>
            <p className="text-xl md:text-2xl text-console-200 mb-8 leading-relaxed md:leading-(--text-2xl--line-height)">
              After documenting {INCIDENT_COUNT} public AI failures, from chatbots to autonomous agents,
              <br />
              <span className="text-console-50 font-semibold">
                we decided someone had to fix this.
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Founder Story */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <div className="bg-console-900 rounded-xl shadow-lg p-8 md:p-12 mb-12">
              <div className="flex flex-col md:flex-row gap-8 items-start mb-8">
                <div className="shrink-0">
                  <Image
                    src="/images/linkedin_profile.jpeg"
                    alt="Leon Melamud, Founder of InspectAgents"
                    width={128}
                    height={128}
                    className="w-32 h-32 rounded-full object-cover shadow-lg"
                    priority
                  />
                </div>
                <div>
                  <h2 className="text-3xl font-bold text-console-50 mb-2">The Story</h2>
                  <p className="text-lg text-console-200 mb-1">
                    <span className="font-semibold text-console-50">Leon Melamud, Founder</span>
                  </p>
                  <p className="text-sm font-semibold text-safe-400 mb-3">
                    GenAI Lead &bull; AWS Expert &bull; AI Community Builder
                  </p>
                  <p className="text-sm text-console-400 mb-4 flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                    </svg>
                    Miami, Florida
                  </p>
                  <div className="flex items-center gap-3">
                    <a 
                      href="https://www.linkedin.com/in/leon-melamud" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-safe-400 hover:text-console-200 font-semibold"
                    >
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                      </svg>
                      Connect on LinkedIn
                    </a>
                  </div>
                </div>
              </div>

              <div className="prose prose-lg max-w-none text-console-200 space-y-6">
                <p className="text-xl leading-relaxed">
                  I'll never forget the day I watched Chevrolet's chatbot agree to sell a $70,000 SUV for $1.
                </p>
                
                <p>
                  It wasn't funny. It was terrifying. Because I knew <span className="font-semibold text-console-50">that could be any of us</span>.
                </p>

                <p>
                  I&apos;m a <span className="font-semibold text-console-50">GenAI Lead</span> and
                  full-stack engineer with years of experience building AI-powered products at scale
                  for major enterprises in the <span className="font-semibold text-console-50">finance and cybersecurity</span> industries.
                  From serverless architectures on AWS to complex data pipelines, I&apos;ve shipped
                  systems used by millions of people every day.
                </p>

                <p>
                  Beyond engineering, I&apos;m passionate about growing the AI ecosystem.
                  I&apos;m a <span className="font-semibold text-console-50">co-founder of several AI
                  communities</span>, including <span className="font-semibold text-console-50">MCP
                  Israel</span>, <span className="font-semibold text-console-50">A2A</span>,{' '}
                  <span className="font-semibold text-console-50">WebMCP</span>,{' '}
                  <span className="font-semibold text-console-50">n8n Israel</span>, and{' '}
                  <span className="font-semibold text-console-50">AI Transformation Leaders</span>.
                  I&apos;m also an active <span className="font-semibold text-console-50">mentor and
                  public speaker</span>, sharing practical knowledge on GenAI adoption, agent
                  architectures, and AI safety at conferences and meetups.
                </p>

                <p>
                  But I&apos;d also seen the dark side. The late-night Slack messages about hallucinations in production. The support tickets from confused users who got nonsensical answers. The security reviews that found prompt injection vulnerabilities nobody had thought to test for.
                </p>

                <p className="font-semibold text-console-50">
                  The problem? Everyone was building AI agents. Nobody was testing them properly.
                </p>

                <p>
                  Not because they didn't care. Because <span className="italic">they didn't know how</span>. The tools were scattered. The knowledge was locked in research papers. The playbooks didn't exist.
                </p>

                <p>
                  So I started documenting every AI failure I could find. Chevrolet. Air Canada. DPD. Google Bard's $100 billion mistake. ChatGPT's lawyer citing fake cases. The list kept growing.
                </p>

                <p>
                  <span className="font-bold text-console-50">Dozens of documented failures later</span>, the patterns became crystal clear:
                </p>

                <ul className="list-disc pl-6 space-y-2">
                  <li><strong>90% of failures were preventable</strong> with proper testing</li>
                  <li><strong>Most companies had no testing process</strong> beyond "try it and see"</li>
                  <li><strong>The few who tested well</strong> caught vulnerabilities before launch</li>
                  <li><strong>Nobody was sharing what worked</strong> — everyone was learning the hard way</li>
                </ul>

                <p>
                  That's when it hit me: <span className="font-semibold text-console-50">this is fixable</span>.
                </p>

                <p>
                  Not with another complex enterprise platform. Not with academic papers nobody reads. But with something simple: <span className="italic">help people understand their risks, learn from others' failures, and get a clear path forward</span>.
                </p>

                <p className="text-xl font-semibold text-console-50 pt-4">
                  That's why I built InspectAgents.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Communities & Leadership */}
      <section className="py-16 bg-console-900">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold text-console-50 mb-8 text-center">
              Communities &amp; Leadership
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  name: 'MCP Israel',
                  role: 'Co-Founder',
                  description: 'Model Context Protocol community connecting developers with the latest in AI agent tooling.',
                },
                {
                  name: 'A2A',
                  role: 'Co-Founder',
                  description: 'Agent-to-Agent protocol community advancing multi-agent collaboration standards.',
                },
                {
                  name: 'WebMCP',
                  role: 'Co-Founder',
                  description: 'Web-based MCP community pushing browser-native AI agent capabilities forward.',
                },
                {
                  name: 'n8n Israel',
                  role: 'Co-Founder',
                  description: 'Community for the open-source workflow automation platform — AI-powered automations at scale.',
                },
                {
                  name: 'AI Transformation Leaders',
                  role: 'Co-Founder',
                  description: 'Executive community for leaders driving AI adoption and transformation in enterprise organizations.',
                },
                {
                  name: 'Mentoring & Speaking',
                  role: 'Active Speaker',
                  description: 'Sharing practical GenAI knowledge at conferences — agent architectures, AI safety, and cloud-native AI.',
                },
              ].map(item => (
                <div
                  key={item.name}
                  className="rounded-xl border border-console-700 bg-console-900 p-5 shadow-xs"
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <h3 className="text-base font-bold text-console-50">
                      {item.name}
                    </h3>
                    <span className="inline-flex items-center rounded-full bg-console-850 px-2.5 py-0.5 text-xs font-semibold text-console-200">
                      {item.role}
                    </span>
                  </div>
                  <p className="text-sm text-console-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Mission Section */}
      <section className="py-20 bg-linear-to-b from-console-900 to-console-850">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-4xl md:text-5xl font-bold text-console-50 mb-6">Our Mission</h2>
              <p className="text-2xl text-console-200 leading-relaxed">
                Make AI agent testing <span className="text-safe-400 font-semibold">accessible, practical, and transparent</span> for every business — not just tech giants.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 mb-12">
              <div className="bg-console-900 rounded-xl shadow-lg p-8 text-center">
                <div className="text-4xl mb-4">🎯</div>
                <h3 className="text-xl font-bold text-console-50 mb-3">Accessible</h3>
                <p className="text-console-200">
                  No PhD required. No enterprise contracts. Start with a free quiz and get actionable insights in 5 minutes.
                </p>
              </div>

              <div className="bg-console-900 rounded-xl shadow-lg p-8 text-center">
                <div className="text-4xl mb-4">🔧</div>
                <h3 className="text-xl font-bold text-console-50 mb-3">Practical</h3>
                <p className="text-console-200">
                  Learn from real failures, not theory. Get step-by-step playbooks, not abstract frameworks.
                </p>
              </div>

              <div className="bg-console-900 rounded-xl shadow-lg p-8 text-center">
                <div className="text-4xl mb-4">🌐</div>
                <h3 className="text-xl font-bold text-console-50 mb-3">Transparent</h3>
                <p className="text-console-200">
                  Share what works. Build in public. Help the entire industry learn faster together.
                </p>
              </div>
            </div>

            <div className="bg-console-900 rounded-xl shadow-lg p-8 md:p-12">
              <h3 className="text-2xl font-bold text-console-50 mb-6">What We Believe</h3>
              <div className="space-y-4 text-console-200">
                <div className="flex gap-4">
                  <span className="text-safe-400 font-bold text-xl">✓</span>
                  <p><strong className="text-console-50">Every AI failure is a lesson</strong> — document it, learn from it, prevent it next time</p>
                </div>
                <div className="flex gap-4">
                  <span className="text-safe-400 font-bold text-xl">✓</span>
                  <p><strong className="text-console-50">Testing should be simple</strong> — if it's complicated, nobody will do it</p>
                </div>
                <div className="flex gap-4">
                  <span className="text-safe-400 font-bold text-xl">✓</span>
                  <p><strong className="text-console-50">Knowledge should be shared</strong> — keeping AI safety secrets doesn't help anyone</p>
                </div>
                <div className="flex gap-4">
                  <span className="text-safe-400 font-bold text-xl">✓</span>
                  <p><strong className="text-console-50">Prevention beats reaction</strong> — catch issues before they reach customers</p>
                </div>
                <div className="flex gap-4">
                  <span className="text-safe-400 font-bold text-xl">✓</span>
                  <p><strong className="text-console-50">Small teams can build safely</strong> — you don't need a 50-person safety team</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The Work */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <div className="bg-console-900 rounded-xl shadow-lg p-8 md:p-12">
              <h2 className="text-3xl font-bold text-console-50 mb-6">What We're Building</h2>
              
              <div className="space-y-8">
                <div>
                  <h3 className="text-xl font-bold text-console-50 mb-3">📚 The Failure Database</h3>
                  <p className="text-console-200 mb-2">
                    Documented AI failures with root causes, business impact, and prevention strategies — a public collection that grows every month.
                  </p>
                  <Link href="/failures" className="text-safe-400 hover:text-console-200 font-semibold">
                    Browse the database →
                  </Link>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-console-50 mb-3">🎯 The Agent Exposure Check</h3>
                  <p className="text-console-200 mb-2">
                    Five questions score how exposed your agent is and match it to real documented incidents.
                  </p>
                  <Link href="/quiz" className="text-safe-400 hover:text-console-200 font-semibold">
                    Take the quiz →
                  </Link>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-console-50 mb-3">📖 Testing Playbooks</h3>
                  <p className="text-console-200 mb-2">
                    Step-by-step guides for hallucination detection, prompt injection testing, security audits, and more — written for developers, not researchers.
                  </p>
                  <Link href="/blog" className="text-safe-400 hover:text-console-200 font-semibold">
                    Read the guides →
                  </Link>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-console-50 mb-3">🔍 The Glossary</h3>
                  <p className="text-console-200 mb-2">
                    Plain-English definitions of 20+ AI safety terms with real examples. No jargon, no academic papers — just clear explanations.
                  </p>
                  <Link href="/glossary" className="text-safe-400 hover:text-console-200 font-semibold">
                    Explore the glossary →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Community Section */}
      <section className="py-20 bg-linear-to-b from-console-900 to-console-850">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-4xl font-bold text-console-50 mb-6">Join the Movement</h2>
            <p className="text-xl text-console-200 mb-8 leading-relaxed">
              We're building a community of founders, developers, and product leaders who care about deploying AI safely.
            </p>
            
            <div className="bg-console-900 rounded-xl shadow-lg p-8 md:p-12 mb-8">
              <div className="grid md:grid-cols-3 gap-8 mb-8">
                <div>
                  <div className="text-4xl font-bold text-safe-400 mb-2">{CHECKLIST_ITEM_COUNT}</div>
                  <div className="text-console-200">Testing criteria in our checklist</div>
                </div>
                <div>
                  <div className="text-4xl font-bold text-safe-400 mb-2">{CHECKLIST_SECTION_COUNT}</div>
                  <div className="text-console-200">Risk categories covered</div>
                </div>
                <div>
                  <div className="text-4xl font-bold text-safe-400 mb-2">100%</div>
                  <div className="text-console-200">Free resources</div>
                </div>
              </div>

              <Link 
                href="/quiz"
                className="inline-block bg-teal-600 text-white px-8 py-4 rounded-lg font-semibold hover:bg-teal-600 transition-colors shadow-lg hover:shadow-xl text-lg"
              >
                Start Your Free Risk Assessment →
              </Link>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 bg-teal-600 text-white px-8 py-4 rounded-lg font-semibold hover:bg-teal-600 transition-colors shadow-lg hover:shadow-xl text-lg"
              >
                Request a Service
              </Link>
              <a 
                href="https://www.linkedin.com/in/leon-melamud" 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border-2 border-safe-500 text-safe-400 px-8 py-4 rounded-lg font-semibold hover:bg-console-850 transition-colors text-lg"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
                Connect on LinkedIn
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-console-900 text-console-200 py-12">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid md:grid-cols-4 gap-8 mb-8">
              <div>
                <h3 className="text-white font-bold mb-4">Resources</h3>
                <ul className="space-y-2">
                  <li><Link href="/quiz" className="hover:text-white transition-colors">Agent Exposure Check</Link></li>
                  <li><Link href="/failures" className="hover:text-white transition-colors">Failures Database</Link></li>
                  <li><Link href="/blog" className="hover:text-white transition-colors">Blog</Link></li>
                  <li><Link href="/glossary" className="hover:text-white transition-colors">Glossary</Link></li>
                </ul>
              </div>
              
              <div>
                <h3 className="text-white font-bold mb-4">Company</h3>
                <ul className="space-y-2">
                  <li><Link href="/about" className="hover:text-white transition-colors">About</Link></li>
                  <li><Link href="/contact" className="hover:text-white transition-colors">Contact</Link></li>
                  <li><a href="https://www.linkedin.com/in/leon-melamud" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">LinkedIn</a></li>
                </ul>
              </div>

              <div>
                <h3 className="text-white font-bold mb-4">Legal</h3>
                <ul className="space-y-2">
                  <li><Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
                  <li><Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link></li>
                </ul>
              </div>

              <div>
                <h3 className="text-white font-bold mb-4">InspectAgents</h3>
                <p className="text-sm">
                  Making AI agent testing accessible, practical, and transparent for every business.
                </p>
              </div>
            </div>

            <div className="border-t border-console-700 pt-8 text-center text-sm">
              <p>&copy; {new Date().getFullYear()} InspectAgents. All rights reserved.</p>
            </div>
          </div>
        </div>
      </footer>
      </main>
  );
}
