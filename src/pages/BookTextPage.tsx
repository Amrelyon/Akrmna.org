import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, ExternalLink, Scale } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const BookTextPage: React.FC = () => {
  const { bookTexts, electedLeaders, laws, isElectedLeader, navigate } = useApp();

  const [leaderFilter, setLeaderFilter] = useState<string>('all');
  const [bookFilter, setBookFilter] = useState<string>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [subsectionFilter, setSubsectionFilter] = useState<string>('all');

  const uniqueBooks = useMemo(
    () => Array.from(new Set(bookTexts.map((b) => b.bookName))).sort(),
    [bookTexts]
  );
  const uniqueSections = useMemo(
    () =>
      Array.from(
        new Set(
          bookTexts
            .filter((b) => bookFilter === 'all' || b.bookName === bookFilter)
            .map((b) => b.bookSection)
        )
      ).sort(),
    [bookTexts, bookFilter]
  );
  const uniqueSubsections = useMemo(
    () =>
      Array.from(
        new Set(
          bookTexts
            .filter(
              (b) =>
                (bookFilter === 'all' || b.bookName === bookFilter) &&
                (sectionFilter === 'all' || b.bookSection === sectionFilter) &&
                b.subsection
            )
            .map((b) => b.subsection as string)
        )
      ).sort(),
    [bookTexts, bookFilter, sectionFilter]
  );

  const filteredEntries = useMemo(() => {
    return bookTexts
      .filter((entry) => {
        if (leaderFilter !== 'all' && entry.leaderId !== leaderFilter) return false;
        if (bookFilter !== 'all' && entry.bookName !== bookFilter) return false;
        if (sectionFilter !== 'all' && entry.bookSection !== sectionFilter) return false;
        if (subsectionFilter !== 'all' && (entry.subsection || '') !== subsectionFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.order - b.order);
  }, [bookTexts, leaderFilter, bookFilter, sectionFilter, subsectionFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-cinzel text-2xl font-bold text-[var(--text-primary)]">
            Sacred Book Texts &amp; Constitutional Anchors
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Ordered scriptural references authored by Elected Leaders, arranged by Book, Section,
            Subsection, and linked directly to Constitutional Laws.
          </p>
        </div>

        {isElectedLeader && (
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
          >
            Add / Arrange Book Texts in Studio
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select
          value={leaderFilter}
          onChange={(e) => setLeaderFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
        >
          <option value="all">All Elected Leaders</option>
          {electedLeaders.map((l) => (
            <option key={l.uid} value={l.uid}>
              {l.displayName}
            </option>
          ))}
        </select>

        <select
          value={bookFilter}
          onChange={(e) => {
            setBookFilter(e.target.value);
            setSectionFilter('all');
            setSubsectionFilter('all');
          }}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
        >
          <option value="all">All Books (Quran / Hadeeth / Bible / Optional)</option>
          {uniqueBooks.map((bk) => (
            <option key={bk} value={bk}>
              {bk}
            </option>
          ))}
        </select>

        <select
          value={sectionFilter}
          onChange={(e) => {
            setSectionFilter(e.target.value);
            setSubsectionFilter('all');
          }}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
        >
          <option value="all">All Book Sections</option>
          {uniqueSections.map((sec) => (
            <option key={sec} value={sec}>
              {sec}
            </option>
          ))}
        </select>

        <select
          value={subsectionFilter}
          onChange={(e) => setSubsectionFilter(e.target.value)}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
        >
          <option value="all">All Subsections (Optional)</option>
          {uniqueSubsections.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
        </select>
      </div>

      {/* Ordered Book Text Entries */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
          No book text passages match the selected filters.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEntries.map((entry) => {
            const attached = laws.filter((l) => entry.attachedLawIds.includes(l.id));
            return (
              <article
                key={entry.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-[var(--text-muted)]">
                    <span className="font-mono-tabular font-bold text-[var(--gold-text)]">
                      Order #{entry.order}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 text-[var(--gold-text)]" />
                      {entry.bookName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.bookSection}</span>
                    {entry.subsection && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{entry.subsection}</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('leader-page', { leaderUid: entry.leaderId })}
                    className="text-xs font-medium text-[var(--gold-text)] hover:underline cursor-pointer"
                  >
                    Curated by {entry.leaderName}
                  </button>
                </div>

                <blockquote className="text-base sm:text-lg text-[var(--text-primary)] leading-relaxed font-medium">
                  “{entry.holyText}”
                </blockquote>

                {entry.commentary && (
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {entry.commentary}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[var(--text-muted)]">Attached Laws:</span>
                    {attached.length === 0 ? (
                      <span className="text-xs text-[var(--text-muted)]">None attached</span>
                    ) : (
                      attached.map((law) => (
                        <button
                          key={law.id}
                          type="button"
                          onClick={() => navigate('law-detail', { lawId: law.id })}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--gold-text)] hover:border-[var(--gold-primary)] cursor-pointer"
                        >
                          <Scale className="w-3 h-3" />
                          <span className="truncate max-w-[240px]">{law.title}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      ))
                    )}
                  </div>

                  {entry.sourceLink && (
                    <a
                      href={entry.sourceLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[var(--gold-text)] hover:underline"
                    >
                      Verify Reference <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
