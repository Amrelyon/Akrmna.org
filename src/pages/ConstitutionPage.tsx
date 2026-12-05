import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  BookMarked,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Globe,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Video as VideoIcon,
} from 'lucide-react';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ASSET_HERO_BANNER, makeId } from '../data/foundingSeed';
import { useApp } from '../contexts/AppContext';
import { CommentsThread } from '../components/CommentsThread';
import { LawEditorPanel } from '../components/LawEditorPanel';
import { VideoEmbedPlayer } from '../components/VideoEmbedPlayer';
import { getLawTypographyClasses } from '../utils/lawTypography';
import { ScopeFilter, VideoEntry } from '../types/akrmna';

export const ConstitutionPage: React.FC = () => {
  const {
    activeView,
    selectedLawId,
    navigate,
    buildShareUrl,
    firebaseUser,
    currentUserPublic,
    isFounderAdmin,
    isElectedLeader,
    initializeFoundingData,
    laws,
    electedLeaders,
    videos,
    scopeFilter,
    setScopeFilter,
    getLawStats,
    castLawVote,
    showToast,
  } = useApp();

  // Main Constitution Filters
  const [leaderFilter, setLeaderFilter] = useState<string>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Law Detail Video controls
  const [videoSearch, setVideoSearch] = useState('');
  const [showHiddenVideos, setShowHiddenVideos] = useState(false);
  const [hiddenWordFilter, setHiddenWordFilter] = useState<string>('all');
  const [addVideoOpen, setAddVideoOpen] = useState(false);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoDesc, setVideoDesc] = useState('');
  const [videoThumb, setVideoThumb] = useState('');
  const [submittingVideo, setSubmittingVideo] = useState(false);

  // Moderation modals/inline inputs
  const [reportingVideoId, setReportingVideoId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [hidingVideoId, setHidingVideoId] = useState<string | null>(null);
  const [hideReasonWord, setHideReasonWord] = useState('Offtopic');
  const [replyingVideoId, setReplyingVideoId] = useState<string | null>(null);
  const [leaderReplyText, setLeaderReplyText] = useState('');

  // Authoring Elected Leader edit & delete controls
  const [editingLawId, setEditingLawId] = useState<string | null>(null);
  const [confirmDeleteLawId, setConfirmDeleteLawId] = useState<string | null>(null);

  const uniqueSections = useMemo(
    () => Array.from(new Set(laws.map((l) => l.section))).sort(),
    [laws]
  );
  const uniqueSubjects = useMemo(
    () => Array.from(new Set(laws.map((l) => l.subject))).sort(),
    [laws]
  );

  const filteredLaws = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return laws
      .filter((law) => {
        if (leaderFilter !== 'all' && law.authorId !== leaderFilter) return false;
        if (sectionFilter !== 'all' && law.section !== sectionFilter) return false;
        if (subjectFilter !== 'all' && law.subject !== subjectFilter) return false;
        if (q) {
          const lawVideos = videos.filter((v) => v.lawId === law.id && !v.isHidden);
          const matchLaw =
            law.title.toLowerCase().includes(q) ||
            law.explanation.toLowerCase().includes(q) ||
            law.section.toLowerCase().includes(q) ||
            law.subject.toLowerCase().includes(q) ||
            law.authorName.toLowerCase().includes(q) ||
            law.sources.some(
              (s) =>
                s.exactText.toLowerCase().includes(q) ||
                s.referenceTitle.toLowerCase().includes(q)
            );
          const matchVideo = lawVideos.some(
            (v) =>
              v.title.toLowerCase().includes(q) ||
              (v.description || '').toLowerCase().includes(q)
          );
          if (!matchLaw && !matchVideo) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [laws, videos, leaderFilter, sectionFilter, subjectFilter, searchQuery]);

  const activeLaw = useMemo(
    () => (activeView === 'law-detail' ? laws.find((l) => l.id === selectedLawId) : null),
    [activeView, laws, selectedLawId]
  );

  const handleCopyShareLink = async (lawId: string) => {
    const url = buildShareUrl({ view: 'law-detail', id: lawId });
    try {
      await navigator.clipboard.writeText(url);
      showToast('Official Law link copied to clipboard.');
    } catch {
      showToast(`Share URL: ${url}`);
    }
  };

  // ==================== INTERACTIVE LAW DETAIL PAGE ====================
  if (activeView === 'law-detail') {
    if (!activeLaw) {
      return (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center space-y-4">
          <p className="text-[var(--text-secondary)]">
            This constitutional article could not be found or is loading.
          </p>
          <button
            type="button"
            onClick={() => navigate('constitution')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-sm font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Main Constitution
          </button>
        </div>
      );
    }

    const stats = getLawStats(activeLaw.id, scopeFilter);
    const lawVideosAll = videos.filter((v) => v.lawId === activeLaw.id);
    const hiddenReasonWords = Array.from(
      new Set(
        lawVideosAll
          .filter((v) => v.isHidden && v.hiddenReasonWord)
          .map((v) => v.hiddenReasonWord as string)
      )
    );

    const visibleVideos = lawVideosAll
      .filter((v) => {
        if (!showHiddenVideos && v.isHidden) return false;
        if (showHiddenVideos && v.isHidden && hiddenWordFilter !== 'all') {
          if (v.hiddenReasonWord !== hiddenWordFilter) return false;
        }
        if (videoSearch.trim()) {
          const q = videoSearch.toLowerCase();
          return (
            v.title.toLowerCase().includes(q) ||
            (v.description || '').toLowerCase().includes(q) ||
            (v.uploaderName || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        // Elected leaders' videos always embedded at top
        if (a.isLeaderVideo !== b.isLeaderVideo) return a.isLeaderVideo ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });

    const handleAddVideo = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!firebaseUser) {
        showToast('Sign in to attach a related video.');
        return;
      }
      if (currentUserPublic?.isVideoBlocked) {
        showToast('Your account is restricted from submitting videos.');
        return;
      }
      if (!videoTitle.trim() || !videoUrl.trim()) return;

      setSubmittingVideo(true);
      const vid = makeId('vid');
      const now = new Date().toISOString();
      try {
        await setDoc(doc(db, 'videos', vid), {
          id: vid,
          lawId: activeLaw.id,
          lawTitle: activeLaw.title,
          section: activeLaw.section,
          subject: activeLaw.subject,
          uploaderId: firebaseUser.uid,
          uploaderName: currentUserPublic?.displayName || firebaseUser.displayName || 'Citizen',
          uploaderPhoto: currentUserPublic?.photoURL || firebaseUser.photoURL || '',
          uploaderRole: currentUserPublic?.role || 'user',
          country: currentUserPublic?.country || '',
          city: currentUserPublic?.city || '',
          title: videoTitle.trim(),
          videoUrl: videoUrl.trim(),
          thumbnailUrl: videoThumb.trim(),
          description: videoDesc.trim(),
          isLeaderVideo: isElectedLeader,
          isCheckedByLeader: isElectedLeader,
          isHidden: false,
          createdAt: now,
          updatedAt: now,
        });
        setVideoTitle('');
        setVideoUrl('');
        setVideoDesc('');
        setVideoThumb('');
        setAddVideoOpen(false);
        showToast(
          isElectedLeader
            ? 'Leader video embedded and verified for News.'
            : 'Related video attached under Higher Law.'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `videos/${vid}`);
      } finally {
        setSubmittingVideo(false);
      }
    };

    const handleReportVideo = async (videoId: string) => {
      if (!firebaseUser) {
        showToast('Sign in to report videos.');
        return;
      }
      if (!reportReason.trim()) return;
      const rid = makeId('rep');
      try {
        await setDoc(doc(db, 'video_reports', rid), {
          id: rid,
          videoId,
          reporterId: firebaseUser.uid,
          reason: reportReason.trim().slice(0, 120),
          createdAt: new Date().toISOString(),
        });
        setReportingVideoId(null);
        setReportReason('');
        showToast('Video reported to Elected Leaders.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `video_reports/${rid}`);
      }
    };

    const handleHideVideo = async (video: VideoEntry) => {
      if (!firebaseUser || !isElectedLeader) return;
      const word = hideReasonWord.trim().split(/\s+/)[0] || 'Moderated';
      try {
        if (word.toLowerCase() === 'nudity' || word.toLowerCase() === 'sex') {
          await deleteDoc(doc(db, 'videos', video.id));
          showToast('Nudity/Sex content permanently removed from the platform.');
        } else {
          await updateDoc(doc(db, 'videos', video.id), {
            isHidden: true,
            hiddenReasonWord: word,
            hiddenByLeaderId: firebaseUser.uid,
            updatedAt: new Date().toISOString(),
          });
          showToast(`Video hidden under category "${word}".`);
        }
        setHidingVideoId(null);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `videos/${video.id}`);
      }
    };

    const handleBlockUploader = async (uploaderId: string) => {
      if (!isElectedLeader) return;
      try {
        await updateDoc(doc(db, 'users_public', uploaderId), {
          isVideoBlocked: true,
          updatedAt: new Date().toISOString(),
        });
        showToast('User blocked from submitting videos.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users_public/${uploaderId}`);
      }
    };

    const handleLeaderReply = async (videoId: string) => {
      if (!isElectedLeader || !leaderReplyText.trim()) return;
      try {
        await updateDoc(doc(db, 'videos', videoId), {
          leaderReply: leaderReplyText.trim(),
          isCheckedByLeader: true,
          updatedAt: new Date().toISOString(),
        });
        setReplyingVideoId(null);
        setLeaderReplyText('');
        showToast('Leader reply published and video marked checked.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `videos/${videoId}`);
      }
    };

    const canEditActiveLaw = Boolean(
      firebaseUser && isElectedLeader && (activeLaw.authorId === firebaseUser.uid || isFounderAdmin)
    );
    const activeLawTypo = getLawTypographyClasses(activeLaw.textStyle);
    const activeExplanationParagraphs = activeLaw.explanation
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    const handleDeleteLaw = async (lawId: string) => {
      if (!canEditActiveLaw) return;
      try {
        await deleteDoc(doc(db, 'laws', lawId));
        setConfirmDeleteLawId(null);
        setEditingLawId(null);
        showToast('Constitutional article deleted.');
        navigate('constitution');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `laws/${lawId}`);
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingLawId(null);
              navigate('constitution');
            }}
            className="inline-flex items-center gap-2 text-xs font-medium text-[var(--gold-text)] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            All Constitutional Laws
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {canEditActiveLaw && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setEditingLawId((prev) => (prev === activeLaw.id ? null : activeLaw.id))
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {editingLawId === activeLaw.id ? 'Close Editor' : 'Edit Law & Text Organizer'}
                </button>

                {confirmDeleteLawId === activeLaw.id ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDeleteLaw(activeLaw.id)}
                      className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteLawId(null)}
                      className="px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteLawId(activeLaw.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-red-400/40 text-red-400 text-xs font-semibold hover:bg-red-950/20 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => handleCopyShareLink(activeLaw.id)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--gold-primary)] bg-[var(--gold-soft)] text-[var(--gold-text)] text-xs font-semibold hover:bg-[var(--gold-primary)] hover:text-[var(--gold-ink)] transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share Official Law Link
            </button>
          </div>
        </div>

        {canEditActiveLaw && editingLawId === activeLaw.id && (
          <LawEditorPanel
            key={activeLaw.id}
            existingLaw={activeLaw}
            onSaved={() => setEditingLawId(null)}
            onCancel={() => setEditingLawId(null)}
          />
        )}

        {/* Highlighted Official Law Article */}
        <article className="rounded-xl border border-[var(--gold-primary)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="text-[var(--gold-text)] font-semibold">{activeLaw.section}</span>
              <span aria-hidden="true">·</span>
              <span>{activeLaw.subject}</span>
              <span aria-hidden="true">·</span>
              <span>
                {stats.isHigherLaw ? 'Higher Law (Majority Agreed)' : 'Proposed Rule'}
              </span>
              {activeLaw.referencedFromLeaderName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Adopted from{' '}
                    <button
                      type="button"
                      onClick={() =>
                        navigate('leader-page', {
                          leaderUid: activeLaw.referencedFromLeaderId,
                        })
                      }
                      className="text-[var(--gold-text)] hover:underline cursor-pointer"
                    >
                      {activeLaw.referencedFromLeaderName}
                    </button>
                  </span>
                </>
              )}
            </div>

            <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-snug">
              {activeLaw.title}
            </h2>

            <div className="text-xs text-[var(--text-secondary)]">
              Authored by{' '}
              <button
                type="button"
                onClick={() => navigate('leader-page', { leaderUid: activeLaw.authorId })}
                className="font-semibold text-[var(--gold-text)] hover:underline cursor-pointer"
              >
                {activeLaw.authorName}
              </button>
              <span aria-hidden="true" className="mx-2">
                ·
              </span>
              <span className="tabular-nums">
                {new Date(activeLaw.createdAt).toLocaleDateString()}
              </span>
              {activeLaw.updatedAt && activeLaw.updatedAt !== activeLaw.createdAt && (
                <>
                  <span aria-hidden="true" className="mx-2">
                    ·
                  </span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    Edited {new Date(activeLaw.updatedAt).toLocaleDateString()}
                  </span>
                </>
              )}
            </div>
          </div>

          <div
            className={`max-w-4xl text-[var(--text-secondary)] ${activeLawTypo.containerClass}`}
          >
            {activeExplanationParagraphs.map((para, idx) => (
              <p key={idx} className={activeLawTypo.textClass}>
                {para}
              </p>
            ))}
          </div>

          {/* Ordered Holy Text Sources */}
          <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
            <h3 className="font-cinzel text-base font-semibold text-[var(--gold-text)] flex items-center gap-2">
              <BookMarked className="w-4 h-4" />
              Sacred &amp; Constitutional Sources (Ordered)
            </h3>

            <div className="space-y-3">
              {activeLaw.sources
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((src, idx) => (
                  <div
                    key={src.id || idx}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular font-semibold text-[var(--gold-text)]">
                          0{idx + 1}. {src.type}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {src.referenceTitle}
                        </span>
                      </div>
                      {src.link && (
                        <a
                          href={src.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--gold-text)] hover:underline"
                        >
                          Source Link <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <blockquote className="text-sm text-[var(--text-primary)] italic leading-relaxed">
                      “{src.exactText}”
                    </blockquote>
                    {src.description && (
                      <p className="text-xs text-[var(--text-muted)]">{src.description}</p>
                    )}
                  </div>
                ))}
            </div>
          </div>

          {/* Area-Scoped Ratification Voting */}
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Citizen Ratification Vote
                </h4>
                <p className="text-xs text-[var(--text-muted)]">
                  Filter local &amp; global consensus. Majority agreement elevates this rule to Higher Law.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                {(['global', 'country', 'city'] as ScopeFilter[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScopeFilter(s)}
                    className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer whitespace-nowrap ${
                      scopeFilter === s
                        ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {s === 'country'
                      ? currentUserPublic?.country || 'My Country'
                      : s === 'city'
                      ? currentUserPublic?.city || 'My City'
                      : 'Global'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => castLawVote(activeLaw.id, 'agree')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  stats.myChoice === 'agree'
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--gold-primary)]'
                }`}
              >
                <ThumbsUp className="w-4 h-4" />
                Agree (<span className="tabular-nums">{stats.agree}</span>)
              </button>

              <button
                type="button"
                onClick={() => castLawVote(activeLaw.id, 'disagree')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  stats.myChoice === 'disagree'
                    ? 'bg-red-600 text-white border-red-500'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-red-400'
                }`}
              >
                <ThumbsDown className="w-4 h-4" />
                Disagree (<span className="tabular-nums">{stats.disagree}</span>)
              </button>

              <span className="text-xs text-[var(--text-muted)] tabular-nums ml-auto">
                Total in scope: {stats.total}
              </span>
            </div>
          </div>

          {/* Related Videos Section */}
          <div className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-cinzel text-lg font-semibold flex items-center gap-2">
                  <VideoIcon className="w-4 h-4 text-[var(--gold-text)]" />
                  Related Videos
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Elected Leaders’ videos are embedded at the top; citizen videos appear below on Higher Laws.
                </p>
              </div>

              {(stats.isHigherLaw || isElectedLeader) && firebaseUser && (
                <button
                  type="button"
                  onClick={() => setAddVideoOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Attach Video
                </button>
              )}
            </div>

            {!stats.isHigherLaw && !isElectedLeader && (
              <p className="text-xs text-[var(--text-muted)]">
                Citizen video attachments unlock automatically once majority agreement elevates this rule to Higher Law.
              </p>
            )}

            {addVideoOpen && (
              <form
                onSubmit={handleAddVideo}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={videoTitle}
                    onChange={(e) => setVideoTitle(e.target.value)}
                    placeholder="Video Title"
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
                  />
                  <input
                    type="url"
                    required
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="Video URL (YouTube, Vimeo, or MP4)"
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
                  />
                </div>
                <input
                  type="url"
                  value={videoThumb}
                  onChange={(e) => setVideoThumb(e.target.value)}
                  placeholder="Optional Thumbnail Image URL"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
                />
                <textarea
                  rows={2}
                  value={videoDesc}
                  onChange={(e) => setVideoDesc(e.target.value)}
                  placeholder="Brief commentary on how this video relates to the Higher Law..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddVideoOpen(false)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingVideo}
                    className="px-4 py-1.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
                  >
                    {submittingVideo ? 'Publishing...' : 'Publish Video'}
                  </button>
                </div>
              </form>
            )}

            {/* Video search & hidden filters */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={videoSearch}
                  onChange={(e) => setVideoSearch(e.target.value)}
                  placeholder="Search related videos (sorted by newest)..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[var(--gold-primary)]"
                />
              </div>

              {lawVideosAll.some((v) => v.isHidden) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowHiddenVideos((s) => !s)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--gold-text)] hover:underline cursor-pointer"
                  >
                    {showHiddenVideos ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showHiddenVideos ? 'Hide Moderated Videos' : 'Show Hidden Videos'}
                  </button>
                  {showHiddenVideos && hiddenReasonWords.length > 0 && (
                    <select
                      value={hiddenWordFilter}
                      onChange={(e) => setHiddenWordFilter(e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-xs"
                    >
                      <option value="all">All Reason Words</option>
                      {hiddenReasonWords.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            {visibleVideos.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-3">
                No videos match the current filter.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {visibleVideos.map((vid) => (
                  <div
                    key={vid.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      vid.isLeaderVideo
                        ? 'border-[var(--gold-primary)] bg-[var(--bg-subtle)]'
                        : vid.isHidden
                        ? 'border-amber-500/40 bg-amber-950/10 opacity-80'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--gold-text)]">
                        {vid.isLeaderVideo ? 'Pinned Elected Leader Video' : 'Citizen Video'}
                      </span>
                      <div className="flex items-center gap-2 text-[var(--text-muted)]">
                        <button
                          type="button"
                          onClick={() => navigate('profile', { profileUid: vid.uploaderId })}
                          className="hover:underline text-[var(--text-primary)] font-medium cursor-pointer"
                        >
                          {vid.uploaderName || 'Member'}
                        </button>
                        {vid.country && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {[vid.city, vid.country].filter(Boolean).join(', ')}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <VideoEmbedPlayer
                      url={vid.videoUrl}
                      title={vid.title}
                      thumbnailUrl={vid.thumbnailUrl}
                      compact
                    />

                    <div>
                      <h4 className="font-semibold text-sm text-[var(--text-primary)]">
                        {vid.title}
                      </h4>
                      {vid.description && (
                        <p className="text-xs text-[var(--text-secondary)] mt-1">
                          {vid.description}
                        </p>
                      )}
                      {vid.isHidden && (
                        <p className="text-xs text-amber-400 mt-1">
                          Hidden reason: {vid.hiddenReasonWord || 'Moderated'}
                        </p>
                      )}
                      {vid.leaderReply && (
                        <div className="mt-2 p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs">
                          <span className="font-semibold text-[var(--gold-text)]">
                            Elected Leader Reply:{' '}
                          </span>
                          <span className="text-[var(--text-secondary)]">{vid.leaderReply}</span>
                        </div>
                      )}
                    </div>

                    {/* Video Actions & Leader Moderation */}
                    <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
                      {firebaseUser && (
                        <button
                          type="button"
                          onClick={() =>
                            setReportingVideoId(reportingVideoId === vid.id ? null : vid.id)
                          }
                          className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-amber-400 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          Report
                        </button>
                      )}

                      {isElectedLeader && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingVideoId(replyingVideoId === vid.id ? null : vid.id);
                              setLeaderReplyText(vid.leaderReply || '');
                            }}
                            className="inline-flex items-center gap-1 text-[var(--gold-text)] hover:underline cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Reply
                          </button>

                          {!vid.isCheckedByLeader && (
                            <button
                              type="button"
                              onClick={async () => {
                                await updateDoc(doc(db, 'videos', vid.id), {
                                  isCheckedByLeader: true,
                                  updatedAt: new Date().toISOString(),
                                });
                                showToast('Video approved for News feed.');
                              }}
                              className="inline-flex items-center gap-1 text-emerald-400 hover:underline cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve News
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setHidingVideoId(hidingVideoId === vid.id ? null : vid.id)
                            }
                            className="inline-flex items-center gap-1 text-amber-400 hover:underline cursor-pointer"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Hide / Moderate
                          </button>

                          <button
                            type="button"
                            onClick={() => handleBlockUploader(vid.uploaderId)}
                            className="inline-flex items-center gap-1 text-red-400 hover:underline cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Block User
                          </button>
                        </>
                      )}
                    </div>

                    {reportingVideoId === vid.id && (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          placeholder="Reason for reporting to leaders..."
                          className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleReportVideo(vid.id)}
                          className="px-3 py-1 rounded-lg bg-amber-500 text-black text-xs font-semibold cursor-pointer"
                        >
                          Submit
                        </button>
                      </div>
                    )}

                    {replyingVideoId === vid.id && (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={leaderReplyText}
                          onChange={(e) => setLeaderReplyText(e.target.value)}
                          placeholder="Write official leader reply..."
                          className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleLeaderReply(vid.id)}
                          className="px-3 py-1 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
                        >
                          Save Reply
                        </button>
                      </div>
                    )}

                    {hidingVideoId === vid.id && (
                      <div className="p-2.5 rounded-lg border border-amber-500/30 bg-[var(--bg-surface)] space-y-2">
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Enter one word describing why hidden (choose <strong>Nudity</strong> or{' '}
                          <strong>Sex</strong> to permanently delete):
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={hideReasonWord}
                            onChange={(e) => setHideReasonWord(e.target.value)}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-xs"
                          >
                            <option value="Offtopic">Offtopic</option>
                            <option value="Misleading">Misleading</option>
                            <option value="Spam">Spam</option>
                            <option value="Disrespect">Disrespect</option>
                            <option value="Nudity">Nudity (Permanent Delete)</option>
                            <option value="Sex">Sex (Permanent Delete)</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => handleHideVideo(vid)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Apply
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <CommentsThread
            targetType="law"
            targetId={activeLaw.id}
            linkView="law-detail"
            linkId={activeLaw.id}
          />
        </article>
      </div>
    );
  }

  // ==================== MAIN CONSTITUTION VIEW ====================
  return (
    <div className="space-y-6">
      {/* Institutional Hero Section */}
      <section className="relative overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-[var(--gold-text)] uppercase">
                By The Name of Allah The Merciful · Akrmna.org
              </p>
              <h2 className="font-cinzel text-2xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight text-balance">
                The Living Holy Constitution
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                Authored by Elected Holy Constitution Leaders grounded in the Quran, the Hadeeth,
                the Bible, and verified open sources — ratified locally and globally by citizen vote.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('leaders')}
                className="px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] transition-colors cursor-pointer"
              >
                Elect Constitution Leaders
              </button>
              <button
                type="button"
                onClick={() => navigate('book-texts')}
                className="px-4 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-semibold hover:border-[var(--gold-primary)] transition-colors cursor-pointer"
              >
                Explore Holy Book Texts
              </button>
              {isFounderAdmin && laws.length === 0 && (
                <button
                  type="button"
                  onClick={initializeFoundingData}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[var(--gold-primary)] text-[var(--gold-text)] text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Initialize Founding Articles
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full">
            <img
              src={ASSET_HERO_BANNER}
              alt="Akrmna Constitutional Sanctuary Hall"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[var(--bg-surface)] via-transparent to-transparent" />
          </div>
        </div>
      </section>

      {/* Filters & Geographic Scope Bar */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search laws, verses, or videos..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
            />
          </div>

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
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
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
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--gold-primary)]"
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
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <MapPin className="w-3.5 h-3.5 text-[var(--gold-text)]" />
            <span>
              Vote Consensus Scope:{' '}
              <strong className="text-[var(--text-primary)]">
                {scopeFilter === 'global'
                  ? 'Global'
                  : scopeFilter === 'country'
                  ? currentUserPublic?.country || 'Set country in Profile'
                  : currentUserPublic?.city || 'Set city in Profile'}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            {(['global', 'country', 'city'] as ScopeFilter[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScopeFilter(s)}
                className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer whitespace-nowrap ${
                  scopeFilter === s
                    ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Globe className="w-3 h-3" />
                {s === 'global' ? 'Global' : s === 'country' ? 'My Country' : 'My City'}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Constitution Rules Thumbnail Grid */}
      {filteredLaws.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
          <p className="text-base font-medium text-[var(--text-primary)]">
            No constitutional articles match your filter yet.
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            {isFounderAdmin
              ? 'Use the "Initialize Founding Articles" button above or open Leader Studio to author articles.'
              : 'Sign in or adjust filters to view published constitutional rules.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredLaws.map((law) => {
            const stats = getLawStats(law.id, scopeFilter);
            const attachedVideos = videos.filter((v) => v.lawId === law.id && !v.isHidden);
            const pinnedLeaderVideo = attachedVideos.find((v) => v.isLeaderVideo);
            const lawTypo = getLawTypographyClasses(law.textStyle);
            const canEditCard = Boolean(
              firebaseUser && isElectedLeader && (law.authorId === firebaseUser.uid || isFounderAdmin)
            );

            return (
              <article
                key={law.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4 hover:border-[var(--gold-primary)] transition-colors"
              >
                <div className="space-y-3">
                  {/* Unboxed Typographic Metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[var(--gold-text)]">{law.section}</span>
                      <span aria-hidden="true">·</span>
                      <span>{law.subject}</span>
                    </div>
                    <span
                      className={`font-semibold ${
                        stats.isHigherLaw ? 'text-emerald-400' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {stats.isHigherLaw ? 'Higher Law' : 'Proposed Rule'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('law-detail', { lawId: law.id })}
                    className="text-left group cursor-pointer"
                  >
                    <h3 className="font-cinzel text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--gold-text)] transition-colors leading-snug">
                      {law.title}
                    </h3>
                  </button>

                  <p className={`text-[var(--text-secondary)] line-clamp-3 ${lawTypo.textClass}`}>
                    {law.explanation}
                  </p>

                  {/* Sources Summary */}
                  <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[var(--text-secondary)]">Sources:</span>
                    {law.sources.map((s, idx) => (
                      <React.Fragment key={s.id || idx}>
                        {idx > 0 && <span aria-hidden="true">/</span>}
                        <span>
                          {s.type}: {s.referenceTitle}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>

                  {/* Thumbnail Preview of Related Video if attached */}
                  {pinnedLeaderVideo && (
                    <button
                      type="button"
                      onClick={() => navigate('law-detail', { lawId: law.id })}
                      className="w-full text-left rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5 flex items-center gap-3 hover:border-[var(--gold-primary)] cursor-pointer"
                    >
                      <VideoIcon className="w-4 h-4 text-[var(--gold-text)] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {pinnedLeaderVideo.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {attachedVideos.length} related video{attachedVideos.length > 1 ? 's' : ''}
                        </p>
                      </div>
                    </button>
                  )}
                </div>

                {/* Card Footer: Leader Link, Vote Controls, Open, Edit & Share */}
                <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('leader-page', { leaderUid: law.authorId })}
                    className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--gold-text)] truncate max-w-[180px] cursor-pointer"
                  >
                    By {law.authorName}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => castLawVote(law.id, 'agree')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        stats.myChoice === 'agree'
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--gold-primary)]'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{stats.agree}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => castLawVote(law.id, 'disagree')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        stats.myChoice === 'disagree'
                          ? 'bg-red-600 text-white border-red-500'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-red-400'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{stats.disagree}</span>
                    </button>

                    {canEditCard && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLawId(law.id);
                          navigate('law-detail', { lawId: law.id });
                        }}
                        title="Edit Law & Text Organizer"
                        className="p-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--gold-text)] hover:border-[var(--gold-primary)] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(law.id)}
                      title="Share Official Law Link"
                      className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--gold-text)] cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingLawId(null);
                        navigate('law-detail', { lawId: law.id });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
                    >
                      Open
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
