import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Crown,
  Edit3,
  FileText,
  Scale,
  UserCheck,
  Vote,
} from 'lucide-react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useApp } from '../contexts/AppContext';
import { VideoEmbedPlayer } from '../components/VideoEmbedPlayer';
import { getLawTypographyClasses } from '../utils/lawTypography';

export const LeadersAndElectionsPage: React.FC = () => {
  const {
    activeView,
    selectedLeaderUid,
    navigate,
    firebaseUser,
    currentUserPublic,
    electedLeaders,
    candidates,
    leaderVotes,
    certificates,
    laws,
    tests,
    usersPublic,
    getLeaderVoteStats,
    castLeaderVote,
    showToast,
  } = useApp();

  const [applyOpen, setApplyOpen] = useState(false);
  const [selectedCertId, setSelectedCertId] = useState('');
  const [presentationVideoUrl, setPresentationVideoUrl] = useState('');
  const [manifesto, setManifesto] = useState('');
  const [includeDraftConstitution, setIncludeDraftConstitution] = useState(true);
  const [savingCandidate, setSavingCandidate] = useState(false);

  const myLeaderVote = useMemo(
    () => (firebaseUser ? leaderVotes.find((v) => v.voterId === firebaseUser.uid)?.targetUserId : null),
    [leaderVotes, firebaseUser]
  );

  const myCertificates = useMemo(
    () => (firebaseUser ? certificates.filter((c) => c.userId === firebaseUser.uid) : []),
    [certificates, firebaseUser]
  );

  const existingCandidacy = useMemo(
    () => (firebaseUser ? candidates.find((c) => c.uid === firebaseUser.uid) : undefined),
    [candidates, firebaseUser]
  );

  // ==================== DEDICATED LEADER CONSTITUTIONAL PAGE ====================
  if (activeView === 'leader-page' && selectedLeaderUid) {
    const leader = electedLeaders.find((l) => l.uid === selectedLeaderUid);
    const leaderUser = usersPublic.find((u) => u.uid === selectedLeaderUid);
    const leaderLaws = laws.filter((l) => l.authorId === selectedLeaderUid);
    const leaderTests = tests.filter((t) => t.leaderId === selectedLeaderUid);
    const voteStats = getLeaderVoteStats(selectedLeaderUid);

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => navigate('leaders')}
          className="inline-flex items-center gap-2 text-xs font-medium text-[var(--gold-text)] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Elected Leaders &amp; Candidates
        </button>

        <section className="rounded-xl border border-[var(--gold-primary)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-[var(--gold-text)] font-semibold">
                <Crown className="w-4 h-4" />
                <span>{leader?.isFounder ? 'Founder & Constitutional Leader' : 'Elected Constitutional Leader'}</span>
              </div>
              <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                {leader?.displayName || leaderUser?.displayName || 'Constitutional Leader'}
              </h2>
              {leader?.title && <p className="text-sm text-[var(--text-secondary)]">{leader.title}</p>}
              {leaderUser?.bio && <p className="text-sm text-[var(--text-muted)] max-w-2xl pt-1">{leaderUser.bio}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('profile', { profileUid: selectedLeaderUid })}
                className="px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold hover:border-[var(--gold-primary)] cursor-pointer"
              >
                View Full Profile
              </button>
              <button
                type="button"
                onClick={() => castLeaderVote(selectedLeaderUid)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  myLeaderVote === selectedLeaderUid
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[var(--gold-primary)] text-[var(--gold-ink)] hover:bg-[var(--gold-hover)]'
                }`}
              >
                <Vote className="w-3.5 h-3.5" />
                {myLeaderVote === selectedLeaderUid ? 'Voted (Click to Keep)' : 'Vote for Leader'} (
                <span className="tabular-nums">{voteStats.votes}</span>)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[var(--border-subtle)] text-xs">
            <div>
              <p className="text-[var(--text-muted)]">Constitutional Articles</p>
              <p className="font-mono-tabular text-lg font-bold text-[var(--text-primary)]">{leaderLaws.length}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Higher Law Tests</p>
              <p className="font-mono-tabular text-lg font-bold text-[var(--text-primary)]">{leaderTests.length}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Citizen Votes</p>
              <p className="font-mono-tabular text-lg font-bold text-[var(--gold-text)]">{voteStats.votes}</p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Akrmna UIN</p>
              <p className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] truncate">
                {leader?.akrmnaUin || leader?.aliradaUid || 'Pending'}
              </p>
            </div>
          </div>
        </section>

        {/* Leader's Constitutional Laws */}
        <section className="space-y-3">
          <h3 className="font-cinzel text-lg font-semibold text-[var(--text-primary)]">
            Constitution Page of {leader?.displayName || 'Leader'}
          </h3>
          {leaderLaws.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No rules published on this page yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {leaderLaws.map((law) => {
                const typo = getLawTypographyClasses(law.textStyle);
                const canEdit = Boolean(firebaseUser && law.authorId === firebaseUser.uid);
                return (
                  <div
                    key={law.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2"
                  >
                    <div className="text-xs text-[var(--text-muted)] flex items-center gap-2">
                      <span className="text-[var(--gold-text)] font-semibold">{law.section}</span>
                      <span aria-hidden="true">·</span>
                      <span>{law.subject}</span>
                    </div>
                    <h4 className="font-cinzel text-base font-bold">{law.title}</h4>
                    {law.referencedFromLeaderName && (
                      <p className="text-xs text-[var(--gold-text)]">
                        Referenced from: {law.referencedFromLeaderName}
                      </p>
                    )}
                    <p className={`text-[var(--text-secondary)] line-clamp-3 ${typo.textClass}`}>
                      {law.explanation}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => navigate('law-detail', { lawId: law.id })}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--gold-text)] hover:underline cursor-pointer"
                      >
                        <Scale className="w-3.5 h-3.5" />
                        Read Full Rule &amp; Vote
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => navigate('law-detail', { lawId: law.id })}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--gold-text)] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit &amp; Format
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // ==================== CANDIDATE APPLICATION HANDLER ====================
  const handleSubmitCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      showToast('Sign in first to apply for candidacy.');
      return;
    }
    const cert = myCertificates.find((c) => c.id === selectedCertId) || myCertificates[0];
    if (!cert) {
      showToast('A Graduate Certificate from an Elected Leader or Founder is required.');
      return;
    }
    if (!presentationVideoUrl.trim() || !manifesto.trim()) return;

    setSavingCandidate(true);
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'candidates', firebaseUser.uid), {
        uid: firebaseUser.uid,
        displayName: currentUserPublic?.displayName || firebaseUser.displayName || 'Candidate',
        photoURL: currentUserPublic?.photoURL || firebaseUser.photoURL || '',
        country: currentUserPublic?.country || '',
        city: currentUserPublic?.city || '',
        certificateId: cert.id,
        certificateTitle: cert.certificateTitle,
        presentationVideoUrl: presentationVideoUrl.trim(),
        manifesto: manifesto.trim(),
        includeDraftConstitution,
        createdAt: existingCandidacy?.createdAt || now,
        updatedAt: now,
      });

      if (currentUserPublic?.role === 'user') {
        await updateDoc(doc(db, 'users_public', firebaseUser.uid), {
          role: 'candidate',
          updatedAt: now,
        });
      }

      setApplyOpen(false);
      showToast('Your Holy Constitution Leadership candidacy is live!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `candidates/${firebaseUser.uid}`);
    } finally {
      setSavingCandidate(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Candidacy Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-cinzel text-2xl font-bold text-[var(--text-primary)]">
            Elected Leaders &amp; Candidates
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Cast one changeable vote for leadership. Candidates achieving majority vote automatically
            receive an Elected Leader Constitutional Page and Dashboard.
          </p>
        </div>

        {firebaseUser && (
          <button
            type="button"
            onClick={() => {
              if (existingCandidacy) {
                setSelectedCertId(existingCandidacy.certificateId);
                setPresentationVideoUrl(existingCandidacy.presentationVideoUrl);
                setManifesto(existingCandidacy.manifesto);
                setIncludeDraftConstitution(existingCandidacy.includeDraftConstitution ?? true);
              } else if (myCertificates[0]) {
                setSelectedCertId(myCertificates[0].id);
              }
              setApplyOpen((o) => !o);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            {existingCandidacy ? 'Update My Candidacy Presentation' : 'Apply as Leadership Candidate'}
          </button>
        )}
      </div>

      {/* Candidacy Form */}
      {applyOpen && (
        <section className="rounded-xl border border-[var(--gold-primary)] bg-[var(--bg-surface)] p-6 space-y-4">
          <h3 className="font-cinzel text-lg font-semibold text-[var(--gold-text)]">
            Holy Constitution Leadership Candidacy
          </h3>

          {myCertificates.length === 0 ? (
            <div className="space-y-3 text-sm text-[var(--text-secondary)]">
              <p>
                Eligibility requirement: You must hold at least one verified{' '}
                <strong>Graduate Certificate</strong> from an Elected Leader or the Founder before
                running for leadership.
              </p>
              <button
                type="button"
                onClick={() => navigate('tests')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
              >
                <Award className="w-4 h-4" />
                Take a Higher Law Certification Test
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitCandidate} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Qualifying Graduate Certificate
                  </label>
                  <select
                    value={selectedCertId || myCertificates[0].id}
                    onChange={(e) => setSelectedCertId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
                  >
                    {myCertificates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.certificateTitle} ({c.scorePercentage}% — {c.leaderName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Presentation Video URL (YouTube, Vimeo, or MP4)
                  </label>
                  <input
                    type="url"
                    required
                    value={presentationVideoUrl}
                    onChange={(e) => setPresentationVideoUrl(e.target.value)}
                    placeholder="https://youtube.com/watch?v=..."
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Constitutional Manifesto &amp; Vision
                </label>
                <textarea
                  rows={3}
                  required
                  value={manifesto}
                  onChange={(e) => setManifesto(e.target.value)}
                  placeholder="Present your constitutional principles, scriptural methodology, and civic goals..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDraftConstitution}
                  onChange={(e) => setIncludeDraftConstitution(e.target.checked)}
                />
                Attach my personal Draft Constitution link to this candidacy presentation
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApplyOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[var(--border-subtle)] text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCandidate}
                  className="px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
                >
                  {savingCandidate ? 'Saving...' : 'Publish Candidacy'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Elected Leaders Section */}
      <section className="space-y-4">
        <h3 className="font-cinzel text-lg font-semibold text-[var(--gold-text)] flex items-center gap-2">
          <Crown className="w-4 h-4" />
          Elected Holy Constitution Leaders ({electedLeaders.length})
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {electedLeaders.map((leader) => {
            const stats = getLeaderVoteStats(leader.uid);
            const leaderLawCount = laws.filter((l) => l.authorId === leader.uid).length;
            const votedForThis = myLeaderVote === leader.uid;

            return (
              <div
                key={leader.uid}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[var(--gold-text)] font-semibold">
                      {leader.isFounder ? 'Platform Founder & Leader' : 'Elected Leader'}
                    </div>
                    <h4 className="font-cinzel text-lg font-bold text-[var(--text-primary)]">
                      {leader.displayName}
                    </h4>
                    <p className="text-xs text-[var(--text-muted)]">
                      {leader.title || 'Holy Constitution Leader'} ·{' '}
                      <span className="tabular-nums">{leaderLawCount} articles</span>
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="font-mono-tabular text-lg font-bold text-[var(--gold-text)]">
                      {stats.votes}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {stats.percentage}% share
                    </div>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full h-1.5 rounded-full bg-[var(--bg-canvas)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--gold-primary)]"
                    style={{ width: `${Math.min(100, stats.percentage)}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('leader-page', { leaderUid: leader.uid })}
                      className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold hover:border-[var(--gold-primary)] cursor-pointer"
                    >
                      Constitution Page
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('profile', { profileUid: leader.uid })}
                      className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Profile
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => castLeaderVote(leader.uid)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      votedForThis
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[var(--gold-primary)] text-[var(--gold-ink)] hover:bg-[var(--gold-hover)]'
                    }`}
                  >
                    {votedForThis ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Vote className="w-3.5 h-3.5" />}
                    {votedForThis ? 'Your Vote' : 'Vote'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Candidates Section */}
      <section className="space-y-4">
        <h3 className="font-cinzel text-lg font-semibold text-[var(--text-primary)]">
          Certified Leadership Candidates ({candidates.length})
        </h3>

        {candidates.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-muted)]">
            No active candidates yet. Earn a Graduate Certificate from an Elected Leader or the Founder to declare your candidacy.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {candidates.map((cand) => {
              const stats = getLeaderVoteStats(cand.uid);
              const votedForThis = myLeaderVote === cand.uid;
              const isAlreadyElected = electedLeaders.some((l) => l.uid === cand.uid);

              return (
                <div
                  key={cand.uid}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {isAlreadyElected ? 'Elected Leader' : 'Certified Candidate'} ·{' '}
                        {[cand.city, cand.country].filter(Boolean).join(', ') || 'Global'}
                      </div>
                      <h4 className="font-cinzel text-lg font-bold">{cand.displayName}</h4>
                      <p className="text-xs text-[var(--gold-text)]">
                        Graduate: {cand.certificateTitle || 'Verified Certificate'}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="font-mono-tabular text-lg font-bold text-[var(--gold-text)]">
                        {stats.votes}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {stats.percentage}% {stats.hasMajority ? '· Majority' : ''}
                      </div>
                    </div>
                  </div>

                  <VideoEmbedPlayer
                    url={cand.presentationVideoUrl}
                    title={`${cand.displayName} Candidacy Presentation`}
                    compact
                  />

                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {cand.manifesto}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2">
                      {cand.includeDraftConstitution && (
                        <button
                          type="button"
                          onClick={() => navigate('draft-view', { profileUid: cand.uid })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--gold-text)] hover:border-[var(--gold-primary)] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Draft Constitution
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate('profile', { profileUid: cand.uid })}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] cursor-pointer"
                      >
                        Profile
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => castLeaderVote(cand.uid)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        votedForThis
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[var(--gold-primary)] text-[var(--gold-ink)] hover:bg-[var(--gold-hover)]'
                      }`}
                    >
                      <Vote className="w-3.5 h-3.5" />
                      {votedForThis ? 'Voted' : 'Vote Candidate'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
