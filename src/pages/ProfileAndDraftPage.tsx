import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Edit3,
  FileText,
  Globe,
  Lock,
  Plus,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Video as VideoIcon,
} from 'lucide-react';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { makeId } from '../data/foundingSeed';
import { useApp } from '../contexts/AppContext';
import { HolySourceType } from '../types/akrmna';

type ProfileTab = 'agreements' | 'disagreements' | 'videos' | 'certificates' | 'draft';

export const ProfileAndDraftPage: React.FC = () => {
  const {
    activeView,
    selectedProfileUid,
    firebaseUser,
    currentUserPublic,
    currentUserPrivate,
    usersPublic,
    laws,
    lawVotes,
    videos,
    certificates,
    draftLaws,
    navigate,
    buildShareUrl,
    signIn,
    showToast,
  } = useApp();

  const targetUid = selectedProfileUid || firebaseUser?.uid || '';
  const isOwnProfile = Boolean(firebaseUser && targetUid === firebaseUser.uid);

  const profileUser = useMemo(
    () => usersPublic.find((u) => u.uid === targetUid) || (isOwnProfile ? currentUserPublic : null),
    [usersPublic, targetUid, isOwnProfile, currentUserPublic]
  );

  const [tab, setTab] = useState<ProfileTab>(
    activeView === 'draft-view' ? 'draft' : 'agreements'
  );

  useEffect(() => {
    if (activeView === 'draft-view') setTab('draft');
  }, [activeView]);

  // Editable profile fields
  const [editingProfile, setEditingProfile] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [twitter, setTwitter] = useState('');
  const [youtube, setYoutube] = useState('');
  const [website, setWebsite] = useState('');
  const [privateEmail, setPrivateEmail] = useState('');
  const [akrmnaUin, setAkrmnaUin] = useState('');
  const [showDraftPublicly, setShowDraftPublicly] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Draft Constitution Composer State
  const [draftSection, setDraftSection] = useState('Civic Ethics');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftExplanation, setDraftExplanation] = useState('');
  const [draftSourceType, setDraftSourceType] = useState<HolySourceType>('Quran');
  const [draftSourceRef, setDraftSourceRef] = useState('');
  const [draftSourceText, setDraftSourceText] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);

  useEffect(() => {
    if (profileUser && isOwnProfile) {
      setDisplayName(profileUser.displayName || '');
      setBio(profileUser.bio || '');
      setPhotoURL(profileUser.photoURL || '');
      setCountry(profileUser.country || '');
      setCity(profileUser.city || '');
      setContactInfo(profileUser.contactInfo || '');
      setTwitter(profileUser.socialLinks?.twitter || '');
      setYoutube(profileUser.socialLinks?.youtube || '');
      setWebsite(profileUser.socialLinks?.website || '');
      setAkrmnaUin(profileUser.akrmnaUin || '');
      setShowDraftPublicly(Boolean(profileUser.showDraftPublicly));
      setPrivateEmail(currentUserPrivate?.email || firebaseUser?.email || '');
    }
  }, [profileUser, isOwnProfile, currentUserPrivate, firebaseUser]);

  if (!targetUid) {
    return (
      <div className="max-w-lg mx-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center space-y-4">
        <h2 className="font-cinzel text-xl font-bold">Citizen &amp; Leader Profile</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Sign in with Google to configure your profile, country &amp; city scope, certificates, and
          personal Draft Constitution.
        </p>
        <button
          type="button"
          onClick={signIn}
          className="px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  const userAgreements = lawVotes
    .filter((v) => v.userId === targetUid && v.choice === 'agree')
    .map((v) => laws.find((l) => l.id === v.lawId))
    .filter(Boolean);

  const userDisagreements = lawVotes
    .filter((v) => v.userId === targetUid && v.choice === 'disagree')
    .map((v) => laws.find((l) => l.id === v.lawId))
    .filter(Boolean);

  const userVideos = videos.filter((v) => v.uploaderId === targetUid && !v.isHidden);
  const userCerts = certificates.filter((c) => c.userId === targetUid);
  const userDrafts = draftLaws.filter((d) => d.authorId === targetUid);

  const canViewDrafts =
    isOwnProfile ||
    Boolean(profileUser?.showDraftPublicly) ||
    activeView === 'draft-view';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isOwnProfile) return;
    setSavingProfile(true);
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'users_public', firebaseUser.uid), {
        displayName: displayName.trim() || 'Citizen',
        bio: bio.trim(),
        photoURL: photoURL.trim(),
        country: country.trim(),
        city: city.trim(),
        contactInfo: contactInfo.trim(),
        socialLinks: {
          twitter: twitter.trim(),
          youtube: youtube.trim(),
          website: website.trim(),
        },
        akrmnaUin: akrmnaUin.trim(),
        showDraftPublicly,
        updatedAt: now,
      });

      if (privateEmail.trim()) {
        await setDoc(
          doc(db, 'users_private', firebaseUser.uid),
          {
            uid: firebaseUser.uid,
            email: privateEmail.trim(),
            updatedAt: now,
          },
          { merge: true }
        );
      }

      // Update shareability of existing drafts to match showDraftPublicly or keep shareable when linked
      setEditingProfile(false);
      showToast('Profile updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users_public/${firebaseUser.uid}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isOwnProfile) return;
    if (!draftTitle.trim() || !draftExplanation.trim() || !draftSubject.trim()) return;
    setSavingDraft(true);
    const id = makeId('draft');
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'draft_laws', id), {
        id,
        authorId: firebaseUser.uid,
        authorName: profileUser?.displayName || firebaseUser.displayName || 'Citizen',
        section: draftSection.trim(),
        subject: draftSubject.trim(),
        title: draftTitle.trim(),
        explanation: draftExplanation.trim(),
        sources: draftSourceText.trim()
          ? [
              {
                id: makeId('dsrc'),
                type: draftSourceType,
                order: 1,
                referenceTitle: draftSourceRef.trim() || draftSourceType,
                exactText: draftSourceText.trim(),
                description: '',
              },
            ]
          : [],
        isShareable: true,
        createdAt: now,
        updatedAt: now,
      });
      setDraftTitle('');
      setDraftSubject('');
      setDraftExplanation('');
      setDraftSourceRef('');
      setDraftSourceText('');
      showToast('Draft constitutional article saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `draft_laws/${id}`);
    } finally {
      setSavingDraft(false);
    }
  };

  const handleCopyDraftLink = async () => {
    const url = buildShareUrl({ view: 'draft-view', uid: targetUid });
    try {
      await navigator.clipboard.writeText(url);
      showToast('Shareable Draft Constitution link copied.');
    } catch {
      showToast(`Draft URL: ${url}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Header Card */}
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            {profileUser?.photoURL ? (
              <img
                src={profileUser.photoURL}
                alt={profileUser.displayName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-xl object-cover border border-[var(--border-hairline)] shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-[var(--gold-soft)] text-[var(--gold-text)] flex items-center justify-center font-cinzel text-2xl font-bold shrink-0">
                {(profileUser?.displayName || 'A')[0]}
              </div>
            )}

            <div className="space-y-1">
              <div className="text-xs font-semibold text-[var(--gold-text)] capitalize">
                {profileUser?.role || 'user'}
                {(profileUser?.city || profileUser?.country) &&
                  ` · ${[profileUser?.city, profileUser?.country].filter(Boolean).join(', ')}`}
              </div>
              <h2 className="font-cinzel text-2xl font-bold text-[var(--text-primary)]">
                {profileUser?.displayName || 'Akrmna Member'}
              </h2>
              {profileUser?.bio && (
                <p className="text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                  {profileUser.bio}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] pt-1">
                {isOwnProfile && currentUserPrivate?.email && (
                  <span>Email: {currentUserPrivate.email}</span>
                )}
                {profileUser?.contactInfo && <span>Contact: {profileUser.contactInfo}</span>}
                {profileUser?.socialLinks?.website && (
                  <a
                    href={profileUser.socialLinks.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--gold-text)] hover:underline"
                  >
                    <Globe className="w-3 h-3" /> Website
                  </a>
                )}
                {profileUser?.socialLinks?.youtube && (
                  <a
                    href={profileUser.socialLinks.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--gold-text)] hover:underline"
                  >
                    YouTube
                  </a>
                )}
                {profileUser?.socialLinks?.twitter && (
                  <a
                    href={profileUser.socialLinks.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--gold-text)] hover:underline"
                  >
                    X / Social
                  </a>
                )}
              </div>
            </div>
          </div>

          {isOwnProfile && (
            <button
              type="button"
              onClick={() => setEditingProfile((e) => !e)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold hover:border-[var(--gold-primary)] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {editingProfile ? 'Close Editor' : 'Edit Profile'}
            </button>
          )}
        </div>

        {/* Editable Profile Form */}
        {editingProfile && isOwnProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="pt-4 border-t border-[var(--border-subtle)] space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Full Name"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Country (for local law scope)"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City (for local law scope)"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
              <input
                type="email"
                value={privateEmail}
                onChange={(e) => setPrivateEmail(e.target.value)}
                placeholder="Email"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
              <input
                type="url"
                value={photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                placeholder="Profile Image URL"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="Public Contact Handle"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="Website URL"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
              <input
                type="url"
                value={youtube}
                onChange={(e) => setYoutube(e.target.value)}
                placeholder="YouTube Channel URL"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
              <input
                type="url"
                value={twitter}
                onChange={(e) => setTwitter(e.target.value)}
                placeholder="Social / X URL"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={akrmnaUin}
                onChange={(e) => setAkrmnaUin(e.target.value)}
                placeholder="Akrmna Pay UIN (e.g. UIN-1)"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm font-mono-tabular"
              />
            </div>

            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Biography & constitutional interests..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />

            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={showDraftPublicly}
                onChange={(e) => setShowDraftPublicly(e.target.checked)}
              />
              Show my Draft Constitution tab on my public profile (read-only until elected)
            </label>

            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        )}
      </section>

      {/* Profile Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        {[
          { id: 'agreements' as ProfileTab, label: `Agreements (${userAgreements.length})`, icon: ThumbsUp },
          { id: 'disagreements' as ProfileTab, label: `Disagreements (${userDisagreements.length})`, icon: ThumbsDown },
          { id: 'videos' as ProfileTab, label: `Videos (${userVideos.length})`, icon: VideoIcon },
          { id: 'certificates' as ProfileTab, label: `Certificates (${userCerts.length})`, icon: Award },
          { id: 'draft' as ProfileTab, label: `Draft Constitution (${userDrafts.length})`, icon: FileText },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT */}
      {tab === 'agreements' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {userAgreements.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No agreed laws recorded yet.</p>
          ) : (
            userAgreements.map(
              (law) =>
                law && (
                  <button
                    key={law.id}
                    type="button"
                    onClick={() => navigate('law-detail', { lawId: law.id })}
                    className="text-left rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1.5 hover:border-[var(--gold-primary)] cursor-pointer"
                  >
                    <div className="text-xs text-[var(--gold-text)]">{law.section}</div>
                    <h4 className="font-cinzel font-bold">{law.title}</h4>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {law.explanation}
                    </p>
                  </button>
                )
            )
          )}
        </div>
      )}

      {tab === 'disagreements' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {userDisagreements.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No disagreed laws recorded yet.</p>
          ) : (
            userDisagreements.map(
              (law) =>
                law && (
                  <button
                    key={law.id}
                    type="button"
                    onClick={() => navigate('law-detail', { lawId: law.id })}
                    className="text-left rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1.5 hover:border-[var(--gold-primary)] cursor-pointer"
                  >
                    <div className="text-xs text-red-400">{law.section}</div>
                    <h4 className="font-cinzel font-bold">{law.title}</h4>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {law.explanation}
                    </p>
                  </button>
                )
            )
          )}
        </div>
      )}

      {tab === 'videos' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {userVideos.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No videos attached yet.</p>
          ) : (
            userVideos.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-2"
              >
                <h4 className="font-semibold text-sm">{v.title}</h4>
                <p className="text-xs text-[var(--text-muted)]">
                  Law: {v.lawTitle || v.lawId}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('law-detail', { lawId: v.lawId })}
                  className="text-xs text-[var(--gold-text)] hover:underline cursor-pointer"
                >
                  Open Law &amp; Watch
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'certificates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {userCerts.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No certificates earned yet.</p>
          ) : (
            userCerts.map((cert) => (
              <div
                key={cert.id}
                className="rounded-xl border border-[var(--gold-primary)] bg-[var(--bg-surface)] p-5 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-[var(--gold-text)]">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <CheckCircle2 className="w-4 h-4" /> Verified Graduate
                  </span>
                  <span className="font-mono-tabular font-bold">{cert.scorePercentage}%</span>
                </div>
                <h4 className="font-cinzel text-lg font-bold">{cert.certificateTitle}</h4>
                <p className="text-xs text-[var(--text-muted)]">
                  Issued by {cert.leaderName} · {cert.graduationDate}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('certificate-view', { certificateId: cert.id })}
                  className="px-3.5 py-1.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
                >
                  View, Print &amp; Share
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'draft' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <div className="space-y-0.5">
              <h3 className="font-cinzel text-base font-bold text-[var(--gold-text)]">
                Personal Draft Constitution
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Non-interactive preview for citizens &amp; candidacy presentations until the author is
                elected as a Holy Constitution Leader.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyDraftLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--gold-primary)] text-[var(--gold-text)] text-xs font-semibold cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share Draft Link
            </button>
          </div>

          {!canViewDrafts ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
              <Lock className="w-6 h-6 text-[var(--text-muted)] mx-auto" />
              <p className="text-sm text-[var(--text-secondary)]">
                This user’s Draft Constitution is currently private.
              </p>
            </div>
          ) : (
            <>
              {isOwnProfile && (
                <form
                  onSubmit={handleCreateDraft}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3"
                >
                  <h4 className="text-sm font-semibold">Add Rule to Your Draft Constitution</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={draftSection}
                      onChange={(e) => setDraftSection(e.target.value)}
                      placeholder="Section"
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={draftSubject}
                      onChange={(e) => setDraftSubject(e.target.value)}
                      placeholder="Subject"
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="Draft Rule Title"
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                    />
                  </div>
                  <textarea
                    rows={3}
                    required
                    value={draftExplanation}
                    onChange={(e) => setDraftExplanation(e.target.value)}
                    placeholder="Draft rule explanation..."
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={draftSourceType}
                      onChange={(e) => setDraftSourceType(e.target.value as HolySourceType)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                    >
                      <option value="Quran">Quran</option>
                      <option value="Hadeeth">Hadeeth</option>
                      <option value="Bible">Bible</option>
                      <option value="Optional">Optional Open Source</option>
                    </select>
                    <input
                      type="text"
                      value={draftSourceRef}
                      onChange={(e) => setDraftSourceRef(e.target.value)}
                      placeholder="Source Reference (Optional)"
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={draftSourceText}
                      onChange={(e) => setDraftSourceText(e.target.value)}
                      placeholder="Holy Text Quote (Optional)"
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingDraft}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {savingDraft ? 'Saving...' : 'Save Draft Rule'}
                  </button>
                </form>
              )}

              <div className="space-y-3">
                {userDrafts.length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)]">
                    No draft rules authored yet.
                  </p>
                ) : (
                  userDrafts.map((d) => (
                    <article
                      key={d.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span>
                          {d.section} · {d.subject} · Read-Only Draft
                        </span>
                        {isOwnProfile && (
                          <button
                            type="button"
                            onClick={() => deleteDoc(doc(db, 'draft_laws', d.id))}
                            className="text-red-400 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <h4 className="font-cinzel text-lg font-bold">{d.title}</h4>
                      <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap">
                        {d.explanation}
                      </p>
                      {d.sources && d.sources.length > 0 && (
                        <div className="pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                          {d.sources.map((s) => (
                            <p key={s.id}>
                              <strong className="text-[var(--gold-text)]">
                                {s.type} ({s.referenceTitle}):
                              </strong>{' '}
                              “{s.exactText}”
                            </p>
                          ))}
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
