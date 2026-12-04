import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Flag,
  Globe,
  MessageSquare,
  Scale,
  Search,
} from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { makeId } from '../data/foundingSeed';
import { useApp } from '../contexts/AppContext';
import { CommentsThread } from '../components/CommentsThread';
import { VideoEmbedPlayer } from '../components/VideoEmbedPlayer';
import { ScopeFilter } from '../types/akrmna';

export const NewsPage: React.FC = () => {
  const {
    videos,
    currentUserPublic,
    firebaseUser,
    navigate,
    showToast,
  } = useApp();

  const [sectionFilter, setSectionFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [geoScope, setGeoScope] = useState<ScopeFilter>('global');
  const [searchQuery, setSearchQuery] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [hiddenWordFilter, setHiddenWordFilter] = useState('all');
  const [expandedCommentsVideoId, setExpandedCommentsVideoId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportText, setReportText] = useState('');

  const checkedVideos = useMemo(
    () => videos.filter((v) => v.isCheckedByLeader),
    [videos]
  );

  const uniqueSections = useMemo(
    () => Array.from(new Set(checkedVideos.map((v) => v.section).filter(Boolean) as string[])).sort(),
    [checkedVideos]
  );
  const uniqueSubjects = useMemo(
    () => Array.from(new Set(checkedVideos.map((v) => v.subject).filter(Boolean) as string[])).sort(),
    [checkedVideos]
  );
  const hiddenWords = useMemo(
    () =>
      Array.from(
        new Set(
          checkedVideos
            .filter((v) => v.isHidden && v.hiddenReasonWord)
            .map((v) => v.hiddenReasonWord as string)
        )
      ),
    [checkedVideos]
  );

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const myCountry = currentUserPublic?.country?.trim().toLowerCase() || '';
    const myCity = currentUserPublic?.city?.trim().toLowerCase() || '';

    return checkedVideos
      .filter((v) => {
        if (!showHidden && v.isHidden) return false;
        if (showHidden && v.isHidden && hiddenWordFilter !== 'all') {
          if (v.hiddenReasonWord !== hiddenWordFilter) return false;
        }
        if (sectionFilter !== 'all' && v.section !== sectionFilter) return false;
        if (subjectFilter !== 'all' && v.subject !== subjectFilter) return false;
        if (geoScope === 'country' && myCountry) {
          if ((v.country || '').trim().toLowerCase() !== myCountry) return false;
        }
        if (geoScope === 'city' && myCity) {
          if ((v.city || '').trim().toLowerCase() !== myCity) return false;
        }
        if (q) {
          const match =
            v.title.toLowerCase().includes(q) ||
            (v.description || '').toLowerCase().includes(q) ||
            (v.lawTitle || '').toLowerCase().includes(q) ||
            (v.uploaderName || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [
    checkedVideos,
    showHidden,
    hiddenWordFilter,
    sectionFilter,
    subjectFilter,
    geoScope,
    searchQuery,
    currentUserPublic,
  ]);

  const handleReport = async (videoId: string) => {
    if (!firebaseUser) {
      showToast('Sign in to report videos.');
      return;
    }
    if (!reportText.trim()) return;
    const rid = makeId('rep');
    try {
      await setDoc(doc(db, 'video_reports', rid), {
        id: rid,
        videoId,
        reporterId: firebaseUser.uid,
        reason: reportText.trim().slice(0, 120),
        createdAt: new Date().toISOString(),
      });
      setReportingId(null);
      setReportText('');
      showToast('Report submitted to Elected Leaders.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `video_reports/${rid}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-cinzel text-2xl font-bold text-[var(--text-primary)]">
          Constitutional News &amp; Verified Videos
        </h2>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Videos reviewed and verified by Elected Holy Constitution Leaders, filterable by section,
          subject, and community location.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search news videos..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
            />
          </div>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
          >
            <option value="all">All Sections</option>
            {uniqueSections.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
          >
            <option value="all">All Subjects</option>
            {uniqueSubjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            {(['global', 'country', 'city'] as ScopeFilter[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setGeoScope(s)}
                className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  geoScope === s
                    ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Globe className="w-3 h-3" />
                {s === 'global' ? 'Global' : s === 'country' ? 'My Country' : 'My City'}
              </button>
            ))}
          </div>

          {checkedVideos.some((v) => v.isHidden) && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowHidden((s) => !s)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--gold-text)] hover:underline cursor-pointer"
              >
                {showHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showHidden ? 'Hide Moderated Videos' : 'Show Hidden Videos'}
              </button>
              {showHidden && hiddenWords.length > 0 && (
                <select
                  value={hiddenWordFilter}
                  onChange={(e) => setHiddenWordFilter(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-xs"
                >
                  <option value="all">All Hidden Categories</option>
                  {hiddenWords.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Video Feed */}
      {filteredVideos.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
          No leader-verified news videos match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredVideos.map((vid) => (
            <article
              key={vid.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--gold-text)] font-semibold">
                    {vid.section || 'Constitution'}
                  </span>
                  {vid.subject && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{vid.subject}</span>
                    </>
                  )}
                </div>
                <span className="tabular-nums">
                  {new Date(vid.createdAt).toLocaleDateString()}
                </span>
              </div>

              <VideoEmbedPlayer
                url={vid.videoUrl}
                title={vid.title}
                thumbnailUrl={vid.thumbnailUrl}
              />

              <div className="space-y-1.5">
                <h3 className="font-cinzel text-lg font-bold text-[var(--text-primary)]">
                  {vid.title}
                </h3>
                {vid.description && (
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {vid.description}
                  </p>
                )}
                {vid.leaderReply && (
                  <div className="p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs">
                    <span className="font-semibold text-[var(--gold-text)]">Leader Note: </span>
                    <span className="text-[var(--text-secondary)]">{vid.leaderReply}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
                <button
                  type="button"
                  onClick={() => navigate('profile', { profileUid: vid.uploaderId })}
                  className="font-medium text-[var(--text-primary)] hover:text-[var(--gold-text)] hover:underline cursor-pointer"
                >
                  {vid.uploaderName || 'Member'}
                  {vid.country ? ` · ${[vid.city, vid.country].filter(Boolean).join(', ')}` : ''}
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('law-detail', { lawId: vid.lawId })}
                    className="inline-flex items-center gap-1 text-[var(--gold-text)] hover:underline cursor-pointer"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    View Law
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCommentsVideoId(
                        expandedCommentsVideoId === vid.id ? null : vid.id
                      )
                    }
                    className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Comments
                  </button>
                  {firebaseUser && (
                    <button
                      type="button"
                      onClick={() => setReportingId(reportingId === vid.id ? null : vid.id)}
                      className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-amber-400 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Report
                    </button>
                  )}
                </div>
              </div>

              {reportingId === vid.id && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={reportText}
                    onChange={(e) => setReportText(e.target.value)}
                    placeholder="Reason for reporting..."
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleReport(vid.id)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 text-black text-xs font-semibold cursor-pointer"
                  >
                    Submit
                  </button>
                </div>
              )}

              {expandedCommentsVideoId === vid.id && (
                <CommentsThread
                  targetType="video"
                  targetId={vid.id}
                  linkView="news"
                  linkId={vid.id}
                />
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
