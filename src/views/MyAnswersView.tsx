import {Bookmark, Copy, Download, Search, Star, Trash2} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  copyToClipboard,
  downloadTextFile,
  formatAnswerPlainText,
} from '../data/defaults';
import {AppRoute, StarAnswer} from '../types';

interface MyAnswersViewProps {
  savedAnswers: StarAnswer[];
  showDemoFallback: boolean;
  onToggleDemoFallback: () => void;
  onOpenAnswer: (answer: StarAnswer) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteAnswer: (id: string) => void;
  onNavigate: (route: AppRoute) => void;
  onToast: (msg: string) => void;
}

export function MyAnswersView({
  savedAnswers,
  showDemoFallback,
  onToggleDemoFallback,
  onOpenAnswer,
  onToggleFavorite,
  onDeleteAnswer,
  onNavigate,
  onToast,
}: MyAnswersViewProps) {
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('All Domains');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'favorites'>('newest');

  const sourceList = showDemoFallback ? [] : savedAnswers;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = sourceList.filter((item) => {
      const matchesDomain =
        domainFilter === 'All Domains' ||
        item.domain.toLowerCase().includes(domainFilter.toLowerCase());
      const matchesSearch =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.situation.toLowerCase().includes(q) ||
        item.action.toLowerCase().includes(q) ||
        item.result.toLowerCase().includes(q);
      return matchesDomain && matchesSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'favorites') {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      }
      const ta = new Date(a.createdAt).getTime();
      const tb = new Date(b.createdAt).getTime();
      return sortBy === 'oldest' ? ta - tb : tb - ta;
    });
  }, [sourceList, search, domainFilter, sortBy]);

  const hasDemoItems = savedAnswers.some((a) => a.isDemo);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[26px] lg:text-[34px] font-bold tracking-[-0.02em] text-ink">
            My Saved Answers
          </h1>
          <p className="text-[14px] text-ink-muted mt-1">
            Search, filter, favourite, and export your structured STAR interview responses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
          {hasDemoItems && !showDemoFallback && (
            <span className="text-[12px] font-semibold text-warning">
              Demo Samples Included Below
            </span>
          )}
          <button
            type="button"
            onClick={onToggleDemoFallback}
            className="px-3.5 py-1.5 rounded-lg border border-line bg-card text-[12px] font-semibold text-ink hover:bg-subtle transition-colors cursor-pointer whitespace-nowrap"
          >
            {showDemoFallback ? 'Show Saved Answers' : 'Toggle Empty State'}
          </button>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="bg-card border border-line rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-6 relative flex items-center">
          <Search
            className="w-4 h-4 text-ink-muted absolute left-3.5 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved answers by question or keyword..."
            className="w-full rounded-lg border border-line bg-canvas pl-10 pr-4 py-2 text-[14px] text-ink placeholder:text-ink-muted/70 focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
          />
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter by technical domain"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
          >
            <option value="All Domains">All Domains</option>
            <option value="AI">AI / Machine Learning</option>
            <option value="Software">Software Development</option>
            <option value="Data">Data Science</option>
            <option value="Behavioural">Behavioural &amp; Leadership</option>
            <option value="Project">Project Experience</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Sort answers"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'favorites')}
            className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2 text-[14px] text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="favorites">Favourites first</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <section className="bg-card border border-dashed border-line rounded-xl py-14 px-6 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-container flex items-center justify-center text-brand">
            <Bookmark className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-[20px] font-semibold text-ink">
            {sourceList.length === 0 ? 'No saved answers yet' : 'No matching answers found'}
          </h2>
          <p className="text-[14px] text-ink-muted max-w-md">
            {sourceList.length === 0
              ? 'Generate a structured STAR answer in the Interview Workspace and save it to build your personal interview library.'
              : 'Try adjusting your search query or domain filter.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand text-on-brand text-[14px] font-semibold hover:bg-brand-container transition-colors cursor-pointer"
          >
            <span>Go to Interview Workspace</span>
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-card border border-line rounded-xl p-6 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[12px] font-semibold text-ink-muted truncate">
                    {item.domain}
                    {item.isDemo ? ' · Demo' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    aria-label={item.favorite ? 'Remove from favourites' : 'Favourite answer'}
                    className={`p-1 rounded transition-colors cursor-pointer ${
                      item.favorite ? 'text-brand' : 'text-ink-muted hover:text-brand'
                    }`}
                  >
                    <Star
                      className="w-[18px] h-[18px]"
                      fill={item.favorite ? 'currentColor' : 'none'}
                    />
                  </button>
                </div>
                <h2 className="text-[16px] font-semibold text-ink leading-snug">
                  {item.question}
                </h2>
                <p className="text-[13px] text-ink-muted mt-2 line-clamp-3">
                  Situation: {item.situation}
                </p>
              </div>

              <footer className="flex items-center justify-between pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => onOpenAnswer(item)}
                  className="text-[13px] font-semibold text-brand hover:underline cursor-pointer"
                >
                  Open Answer
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Copy answer"
                    onClick={async () => {
                      const ok = await copyToClipboard(formatAnswerPlainText(item));
                      onToast(ok ? 'Copied answer to clipboard' : 'Could not access clipboard');
                    }}
                    className="p-1.5 rounded-lg hover:bg-subtle text-ink-muted hover:text-ink cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Export answer"
                    onClick={() => {
                      downloadTextFile(`star-${item.id}.txt`, formatAnswerPlainText(item));
                      onToast('Exported answer as TXT');
                    }}
                    className="p-1.5 rounded-lg hover:bg-subtle text-ink-muted hover:text-ink cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete answer"
                    onClick={() => onDeleteAnswer(item.id)}
                    className="p-1.5 rounded-lg hover:bg-danger-container text-danger cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </footer>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
