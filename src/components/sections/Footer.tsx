import Link from 'next/link';

export function Footer() {
  return (
    <footer className="bg-primary-900 text-white">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="py-14 grid md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="lg:col-span-1">
            <div className="flex items-center gap-3 mb-4">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm bg-accent-500 text-primary-900 text-sm font-bold">IA</span>
              <span className="font-display text-lg font-bold">InspectAgents</span>
            </div>
            <p className="text-primary-300 text-sm leading-relaxed">Making AI agent testing accessible, practical, and transparent for every business.</p>
          </div>
          <div>
            <h3 className="font-bold text-accent-400 text-sm tracking-wide uppercase mb-4">Resources</h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/quiz" className="text-primary-300 hover:text-white transition-colors">Agent Exposure Check</Link></li>
              <li><Link href="/failures" className="text-primary-300 hover:text-white transition-colors">Failures Database</Link></li>
              <li><Link href="/threats" className="text-primary-300 hover:text-white transition-colors">Live Threats</Link></li>
              <li><Link href="/blog" className="text-primary-300 hover:text-white transition-colors">Blog</Link></li>
              <li><Link href="/glossary" className="text-primary-300 hover:text-white transition-colors">Glossary</Link></li>
              <li><Link href="/checklist" className="text-primary-300 hover:text-white transition-colors">Testing Checklist</Link></li>
              <li><Link href="/docs" className="text-primary-300 hover:text-white transition-colors">InspectAgents API Docs</Link></li>
              <li><Link href="/mcp" className="text-primary-300 hover:text-white transition-colors">MCP Server</Link></li>
              <li><Link href="/pricing" className="text-primary-300 hover:text-white transition-colors">Pricing (coming soon)</Link></li>
              <li><Link href="/demo" className="text-primary-300 hover:text-white transition-colors">Live Demo (coming soon)</Link></li>
              <li><Link href="/how-it-works" className="text-primary-300 hover:text-white transition-colors">Methodology (coming soon)</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-accent-400 text-sm tracking-wide uppercase mb-4">Company</h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/about" className="text-primary-300 hover:text-white transition-colors">About</Link></li>
              <li><a href="https://www.linkedin.com/in/leon-melamud" className="text-primary-300 hover:text-white transition-colors" target="_blank" rel="noopener noreferrer">LinkedIn</a></li>
              <li><a href="https://github.com/LeonMelamud/inspector-agents" className="text-primary-300 hover:text-white transition-colors" target="_blank" rel="noopener noreferrer">GitHub</a></li>
              <li><a href="https://github.com/LeonMelamud/inspector-agents/tree/main/packages/inspectagents" className="text-primary-300 hover:text-white transition-colors" target="_blank" rel="noopener noreferrer">SDK &amp; CLI</a></li>
              <li><a href="https://www.npmjs.com/package/inspectagents" className="text-primary-300 hover:text-white transition-colors" target="_blank" rel="noopener noreferrer">npm package</a></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-accent-400 text-sm tracking-wide uppercase mb-4">Legal</h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/privacy" className="text-primary-300 hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="text-primary-300 hover:text-white transition-colors">Terms of Service</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-primary-700 py-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-primary-400 text-sm">&copy; {new Date().getFullYear()} InspectAgents. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <a href="https://github.com/LeonMelamud/inspector-agents" target="_blank" rel="noopener noreferrer" className="text-primary-400 hover:text-white transition-colors" aria-label="InspectAgents source code on GitHub">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
              </svg>
            </a>
            <a href="https://www.linkedin.com/in/leon-melamud" target="_blank" rel="noopener noreferrer" className="text-primary-400 hover:text-white transition-colors" aria-label="Visit our LinkedIn">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
