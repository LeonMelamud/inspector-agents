'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { failures } from './data';
import { getCategoryColor, getSeverityColor } from './badges';

export default function FailuresPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Get unique values for filters
  const categories = useMemo(() => {
    return Array.from(new Set(failures.map(f => f.category))).sort();
  }, []);

  const severities: Array<'Low' | 'Medium' | 'High' | 'Critical'> = ['Low', 'Medium', 'High', 'Critical'];

  const dateRange = useMemo(() => {
    const dates = failures.map(f => f.date).sort();
    return { min: dates[0], max: dates[dates.length - 1] };
  }, []);

  const years = useMemo(() => {
    return Array.from(new Set(failures.map(f => new Date(f.date).getFullYear()))).sort((a, b) => b - a);
  }, []);

  // Filter failures based on search and filters
  const filteredFailures = useMemo(() => {
    return failures.filter(failure => {
      // Search filter
      const matchesSearch = searchQuery === '' || 
        failure.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        failure.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
        failure.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        failure.impact.toLowerCase().includes(searchQuery.toLowerCase());

      // Category filter
      const matchesCategory = selectedCategory === 'all' || failure.category === selectedCategory;

      // Severity filter
      const matchesSeverity = selectedSeverity === 'all' || failure.severity === selectedSeverity;

      // Date range filter
      const matchesDateFrom = !dateFrom || failure.date >= dateFrom;
      const matchesDateTo = !dateTo || failure.date <= dateTo;

      return matchesSearch && matchesCategory && matchesSeverity && matchesDateFrom && matchesDateTo;
    });
  }, [searchQuery, selectedCategory, selectedSeverity, dateFrom, dateTo]);

  return (
    <div className="min-h-screen bg-console-950">
      {/* Header */}
      <div className="bg-linear-to-b from-console-850 to-console-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <h1 className="text-4xl sm:text-5xl font-bold mb-4">
              AI Failures Database
            </h1>
            <p className="text-xl text-console-200 max-w-3xl mx-auto mb-6">
              A comprehensive, searchable collection of real AI incidents, failures, and disasters. Learn from what went wrong.
            </p>
            <div className="flex flex-wrap justify-center gap-8 text-console-200">
              <div className="text-center">
                <div className="text-3xl font-bold">{failures.length}</div>
                <div className="text-sm">Documented Failures</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold">{categories.length}</div>
                <div className="text-sm">Categories</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold">{years.length}</div>
                <div className="text-sm">Years Covered</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-console-900 border-b border-console-700 sticky top-0 z-10 shadow-xs" data-agent-tool="search_failures" data-agent-description="Search and filter AI failures database">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative">
              <input
                type="text"
                placeholder="Search failures by company, incident, or keywords..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                data-agent-field="query"
                data-agent-description="Free-text search across title, company, description, impact"
                className="w-full px-4 py-3 pl-12 border-2 border-console-600 rounded-lg focus:ring-2 focus:ring-safe-500 focus:border-transparent"
              />
              <svg className="absolute left-4 top-3.5 h-5 w-5 text-console-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Category Filter */}
            <div>
              <label className="block text-sm font-medium text-console-200 mb-2">
                Category
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                data-agent-field="category"
                className="w-full px-4 py-2 border border-console-600 rounded-lg focus:ring-2 focus:ring-safe-500 focus:border-transparent"
              >
                <option value="all">All Categories</option>
                {categories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Severity Filter */}
            <div>
              <label className="block text-sm font-medium text-console-200 mb-2">
                Severity
              </label>
              <select
                value={selectedSeverity}
                onChange={(e) => setSelectedSeverity(e.target.value)}
                data-agent-field="severity"
                className="w-full px-4 py-2 border border-console-600 rounded-lg focus:ring-2 focus:ring-safe-500 focus:border-transparent"
              >
                <option value="all">All Severities</option>
                {severities.map(sev => (
                  <option key={sev} value={sev}>{sev}</option>
                ))}
              </select>
            </div>

            {/* Date From Filter */}
            <div>
              <label className="block text-sm font-medium text-console-200 mb-2">
                From Date
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                min={dateRange.min}
                max={dateTo || dateRange.max}
                className="w-full px-4 py-2 border border-console-600 rounded-lg focus:ring-2 focus:ring-safe-500 focus:border-transparent"
              />
            </div>

            {/* Date To Filter */}
            <div>
              <label className="block text-sm font-medium text-console-200 mb-2">
                To Date
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                min={dateFrom || dateRange.min}
                max={dateRange.max}
                className="w-full px-4 py-2 border border-console-600 rounded-lg focus:ring-2 focus:ring-safe-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Results Count */}
          <div className="mt-4 text-sm text-console-200">
            Showing <span className="font-semibold">{filteredFailures.length}</span> of {failures.length} failures
            {(searchQuery || selectedCategory !== 'all' || selectedSeverity !== 'all' || dateFrom || dateTo) && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  setSelectedSeverity('all');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="ml-4 text-safe-400 hover:text-console-200 font-medium"
              >
                Clear all filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Failures Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {filteredFailures.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-console-200 text-lg">No failures match your search criteria.</p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedSeverity('all');
                setDateFrom('');
                setDateTo('');
              }}
              className="mt-4 text-safe-400 hover:text-console-200 font-medium"
            >
              Clear filters to see all failures
            </button>
          </div>
        ) : (
          <div className="grid gap-6">
            {filteredFailures.map(failure => (
              <div
                key={failure.id}
                id={failure.id}
                className="bg-console-900 rounded-lg shadow-md hover:shadow-lg transition-shadow border border-console-700 p-6"
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-2xl font-bold text-console-50 mb-2">
                      <Link href={`/failures/${failure.id}/`} className="hover:text-console-200">
                        {failure.title}
                      </Link>
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-console-200">
                      <span className="font-medium">{failure.company}</span>
                      <span>•</span>
                      <span>{new Date(failure.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getCategoryColor(failure.category)}`}>
                      {failure.category}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getSeverityColor(failure.severity)}`}>
                      {failure.severity}
                    </span>
                  </div>
                </div>

                {/* Description */}
                <p className="text-console-200 mb-4">
                  {failure.description}
                </p>

                {/* Impact */}
                <div className="mb-4">
                  <h4 className="font-semibold text-console-50 mb-2">Impact:</h4>
                  <p className="text-console-200">{failure.impact}</p>
                  {failure.cost && (
                    <p className="text-signal-400 font-semibold mt-2">
                      💰 Cost: {failure.cost}
                    </p>
                  )}
                </div>

                {/* Prevention Tips */}
                <div className="mb-4">
                  <h4 className="font-semibold text-console-50 mb-2">How to Prevent:</h4>
                  <ul className="list-disc list-inside space-y-1">
                    {failure.prevention.map((tip, idx) => (
                      <li key={idx} className="text-console-200 text-sm">{tip}</li>
                    ))}
                  </ul>
                </div>

                {/* Source */}
                <div className="pt-4 border-t border-console-700 flex flex-wrap items-center justify-between gap-3">
                  <a
                    href={failure.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-safe-400 hover:text-console-200 font-medium text-sm inline-flex items-center"
                  >
                    <span>Source: {failure.source}</span>
                    <svg className="ml-1 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                  <Link
                    href={`/failures/${failure.id}/`}
                    className="text-safe-400 hover:text-console-200 font-semibold text-sm"
                  >
                    Read full analysis →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CTA Section */}
      <div className="bg-linear-to-r from-console-850 to-console-950 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
          <h2 className="text-3xl font-bold mb-4">
            Don't Let Your Company Be the Next Case Study
          </h2>
          <p className="text-xl text-console-200 mb-6">
            Take our 2-minute quiz to identify your AI risks before they become failures.
          </p>
          <Link
            href="/quiz"
            className="inline-block bg-console-900 text-console-200 px-8 py-4 rounded-lg font-semibold text-lg hover:bg-console-850 transition-colors shadow-lg"
          >
            Assess Your AI Risks Now →
          </Link>
          <p className="mt-4 text-sm text-console-200">
            Free • 2 minutes • No account required
          </p>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-console-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-console-400">
            <p className="mb-2">
              Database compiled and maintained by <Link href="/" className="text-console-400 hover:text-console-400">InspectAgents.com</Link>
            </p>
            <p className="text-sm">
              Know of an AI failure we should add? <a href="mailto:hello@inspectagents.com" className="text-console-400 hover:text-console-400">Contact us</a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
