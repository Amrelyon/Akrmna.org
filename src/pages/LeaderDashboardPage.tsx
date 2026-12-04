import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Ban,
  BookOpen,
  CheckCircle2,
  CopyPlus,
  LayoutDashboard,
  Lock,
  Plus,
  Scale,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { makeId } from '../data/foundingSeed';
import { useApp } from '../contexts/AppContext';
import {
  HolySourceReference,
  HolySourceType,
  Law,
  TestQuestion,
  TestSection,
} from '../types/akrmna';

type StudioTab = 'law' | 'adopt' | 'books' | 'tests' | 'moderation' | 'settings';

export const LeaderDashboardPage: React.FC = () => {
  const {
    firebaseUser,
    currentUserPublic,
    isElectedLeader,
    isFounderAdmin,
    electedLeaders,
    laws,
    videos,
    videoReports,
    usersPublic,
    initializeFoundingData,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<StudioTab>('law');

  // Author Law State
  const [lawSection, setLawSection] = useState('Foundational Governance');
  const [lawSubject, setLawSubject] = useState('');
  const [lawTitle, setLawTitle] = useState('');
  const [lawExplanation, setLawExplanation] = useState('');
  const [sources, setSources] = useState<HolySourceReference[]>([
    {
      id: makeId('src'),
      type: 'Quran',
      order: 1,
      referenceTitle: '',
      exactText: '',
      description: '',
      link: '',
    },
  ]);
  const [savingLaw, setSavingLaw] = useState(false);

  // Book Text Studio State
  const [bookName, setBookName] = useState('Quran');
  const [bookSection, setBookSection] = useState('');
  const [bookSubsection, setBookSubsection] = useState('');
  const [bookOrder, setBookOrder] = useState(1);
  const [bookHolyText, setBookHolyText] = useState('');
  const [bookCommentary, setBookCommentary] = useState('');
  const [bookSourceLink, setBookSourceLink] = useState('');
  const [attachedLawIds, setAttachedLawIds] = useState<string[]>([]);
  const [savingBook, setSavingBook] = useState(false);

  // Test Builder State
  const [testTitle, setTestTitle] = useState('');
  const [testDesc, setTestDesc] = useState('');
  const [testLevel, setTestLevel] = useState('Level I Certification');
  const [testPrice, setTestPrice] = useState(0);
  const [testCurrency, setTestCurrency] = useState('USD');
  const [testPassPct, setTestPassPct] = useState(70);
  const [testSections, setTestSections] = useState<TestSection[]>([
    {
      id: makeId('sec'),
      title: 'Section 1: Core Principles',
      questions: [
        {
          id: makeId('q'),
          prompt: '',
          options: ['', '', '', ''],
          correctIndex: 0,
          timeSeconds: 45,
          points: 10,
        },
      ],
    },
  ]);
  const [savingTest, setSavingTest] = useState(false);

  // Leader Settings State
  const myLeaderRecord = useMemo(
    () => (firebaseUser ? electedLeaders.find((l) => l.uid === firebaseUser.uid) : undefined),
    [electedLeaders, firebaseUser]
  );
  const [leaderTitle, setLeaderTitle] = useState(
    myLeaderRecord?.title || 'Elected Holy Constitution Leader'
  );
  const [aliradaUid, setAliradaUid] = useState(
    myLeaderRecord?.aliradaUid || currentUserPublic?.aliradaUid || ''
  );

  // Moderation state
  const [hideWords, setHideWords] = useState<Record<string, string>>({});

  if (!isElectedLeader || !firebaseUser) {
    return (
      <div className="max-w-lg mx-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
        <Lock className="w-8 h-8 text-[var(--gold-text)] mx-auto" />
        <h2 className="font-cinzel text-xl font-bold">Elected Leader Studio</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          This dashboard is automatically unlocked when a candidate achieves majority election votes
          or for the Platform Founder.
        </p>
      </div>
    );
  }

  // ==================== AUTHOR LAW HANDLERS ====================
  const addSourceSlot = () => {
    setSources((prev) => [
      ...prev,
      {
        id: makeId('src'),
        type: 'Quran',
        order: prev.length + 1,
        referenceTitle: '',
        exactText: '',
        description: '',
        link: '',
      },
    ]);
  };

  const moveSource = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sources.length) return;
    const copy = [...sources];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setSources(copy.map((s, i) => ({ ...s, order: i + 1 })));
  };

  const handlePublishLaw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lawTitle.trim() || !lawExplanation.trim() || !lawSection.trim() || !lawSubject.trim()) {
      return;
    }
    setSavingLaw(true);
    const id = makeId('law');
    const now = new Date().toISOString();
    const cleanedSources = sources
      .filter((s) => s.exactText.trim() || s.referenceTitle.trim())
      .map((s, idx) => ({ ...s, order: idx + 1 }));

    try {
      await setDoc(doc(db, 'laws', id), {
        id,
        authorId: firebaseUser.uid,
        authorName: currentUserPublic?.displayName || firebaseUser.displayName || 'Elected Leader',
        section: lawSection.trim(),
        subject: lawSubject.trim(),
        title: lawTitle.trim(),
        explanation: lawExplanation.trim(),
        sources: cleanedSources,
        createdAt: now,
        updatedAt: now,
      });
      setLawTitle('');
      setLawSubject('');
      setLawExplanation('');
      setSources([
        {
          id: makeId('src'),
          type: 'Quran',
          order: 1,
          referenceTitle: '',
          exactText: '',
          description: '',
          link: '',
        },
      ]);
      showToast('Constitutional Law published to Main Constitution & your Leader Page.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `laws/${id}`);
    } finally {
      setSavingLaw(false);
    }
  };

  // Adopt Law from another leader
  const handleAdoptLaw = async (sourceLaw: Law) => {
    const id = makeId('law');
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'laws', id), {
        id,
        authorId: firebaseUser.uid,
        authorName: currentUserPublic?.displayName || firebaseUser.displayName || 'Elected Leader',
        section: sourceLaw.section,
        subject: sourceLaw.subject,
        title: sourceLaw.title,
        explanation: sourceLaw.explanation,
        sources: sourceLaw.sources,
        referencedFromLeaderId: sourceLaw.authorId,
        referencedFromLeaderName: sourceLaw.authorName,
        referencedFromLawId: sourceLaw.id,
        createdAt: now,
        updatedAt: now,
      });
      showToast(`Adopted "${sourceLaw.title}" onto your Constitution Page with attribution.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `laws/${id}`);
    }
  };

  // ==================== BOOK TEXT STUDIO HANDLER ====================
  const handlePublishBookText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookName.trim() || !bookSection.trim() || !bookHolyText.trim()) return;
    setSavingBook(true);
    const id = makeId('book');
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'book_texts', id), {
        id,
        leaderId: firebaseUser.uid,
        leaderName: currentUserPublic?.displayName || firebaseUser.displayName || 'Elected Leader',
        bookName: bookName.trim(),
        bookSection: bookSection.trim(),
        subsection: bookSubsection.trim(),
        order: Number(bookOrder) || 1,
        holyText: bookHolyText.trim(),
        commentary: bookCommentary.trim(),
        sourceLink: bookSourceLink.trim(),
        attachedLawIds,
        createdAt: now,
        updatedAt: now,
      });
      setBookHolyText('');
      setBookCommentary('');
      setBookSourceLink('');
      setAttachedLawIds([]);
      setBookOrder((o) => o + 1);
      showToast('Ordered Book Text published.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `book_texts/${id}`);
    } finally {
      setSavingBook(false);
    }
  };

  // ==================== TEST BUILDER HANDLERS ====================
  const addTestSection = () => {
    setTestSections((prev) => [
      ...prev,
      {
        id: makeId('sec'),
        title: `Section ${prev.length + 1}`,
        questions: [
          {
            id: makeId('q'),
            prompt: '',
            options: ['', '', '', ''],
            correctIndex: 0,
            timeSeconds: 45,
            points: 10,
          },
        ],
      },
    ]);
  };

  const addQuestionToSection = (secIdx: number) => {
    setTestSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? {
              ...sec,
              questions: [
                ...sec.questions,
                {
                  id: makeId('q'),
                  prompt: '',
                  options: ['', '', '', ''],
                  correctIndex: 0,
                  timeSeconds: 45,
                  points: 10,
                },
              ],
            }
          : sec
      )
    );
  };

  const updateQuestion = (secIdx: number, qIdx: number, patch: Partial<TestQuestion>) => {
    setTestSections((prev) =>
      prev.map((sec, i) =>
        i === secIdx
          ? {
              ...sec,
              questions: sec.questions.map((q, j) => (j === qIdx ? { ...q, ...patch } : q)),
            }
          : sec
      )
    );
  };

  const handlePublishTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveAliradaUid =
      aliradaUid.trim() ||
      myLeaderRecord?.aliradaUid ||
      currentUserPublic?.aliradaUid ||
      `ALIRADA-${firebaseUser.uid.slice(0, 8).toUpperCase()}`;

    if (!testTitle.trim()) return;

    const validSections = testSections
      .map((s) => ({
        ...s,
        questions: s.questions.filter(
          (q) => q.prompt.trim() && q.options.some((o) => o.trim())
        ),
      }))
      .filter((s) => s.questions.length > 0);

    if (validSections.length === 0) {
      showToast('Add at least one complete question and options before publishing.');
      return;
    }

    setSavingTest(true);
    const id = makeId('test');
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'tests', id), {
        id,
        leaderId: firebaseUser.uid,
        leaderName: currentUserPublic?.displayName || firebaseUser.displayName || 'Elected Leader',
        aliradaUid: effectiveAliradaUid,
        title: testTitle.trim(),
        description: testDesc.trim(),
        levelOrSection: testLevel.trim(),
        price: Number(testPrice) || 0,
        currency: testCurrency.trim() || 'USD',
        passingPercentage: Math.min(100, Math.max(1, Number(testPassPct) || 70)),
        sections: validSections,
        createdAt: now,
        updatedAt: now,
      });
      setTestTitle('');
      setTestDesc('');
      showToast('Higher Law Certification Test published with Alirada Pay!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tests/${id}`);
    } finally {
      setSavingTest(false);
    }
  };

  const handleSaveLeaderSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'elected_leaders', firebaseUser.uid), {
        displayName: currentUserPublic?.displayName || firebaseUser.displayName || 'Leader',
        title: leaderTitle.trim(),
        aliradaUid: aliradaUid.trim(),
      });
      await updateDoc(doc(db, 'users_public', firebaseUser.uid), {
        aliradaUid: aliradaUid.trim(),
        updatedAt: now,
      });
      showToast('Leader Alirada UID & Title updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `elected_leaders/${firebaseUser.uid}`);
    }
  };

  const otherLeadersLaws = laws.filter((l) => l.authorId !== firebaseUser.uid);

  const tabs: { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'law', label: 'Author Law', icon: Scale },
    { id: 'adopt', label: 'Adopt Laws', icon: CopyPlus },
    { id: 'books', label: 'Book Texts', icon: BookOpen },
    { id: 'tests', label: 'Test Builder', icon: Award },
    { id: 'moderation', label: `Moderation (${videoReports.length})`, icon: ShieldAlert },
    { id: 'settings', label: 'Alirada & Settings', icon: LayoutDashboard },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-cinzel text-2xl font-bold text-[var(--text-primary)]">
            Elected Leader Studio
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Author constitutional rules, organize ordered Book Texts, build Alirada-powered
            examinations, and moderate community videos.
          </p>
        </div>

        {isFounderAdmin && (
          <button
            type="button"
            onClick={initializeFoundingData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--gold-primary)] text-[var(--gold-text)] text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Sync Founding Archive
          </button>
        )}
      </div>

      {/* Studio Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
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

      {/* TAB 1: AUTHOR LAW */}
      {tab === 'law' && (
        <form
          onSubmit={handlePublishLaw}
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5"
        >
          <h3 className="font-cinzel text-lg font-bold text-[var(--gold-text)]">
            Author New Constitutional Rule
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-secondary)]">Section</label>
              <input
                type="text"
                required
                value={lawSection}
                onChange={(e) => setLawSection(e.target.value)}
                placeholder="e.g. Foundational Governance"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-secondary)]">Subject</label>
              <input
                type="text"
                required
                value={lawSubject}
                onChange={(e) => setLawSubject(e.target.value)}
                placeholder="e.g. Judicial Impartiality"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-secondary)]">Rule Title</label>
            <input
              type="text"
              required
              value={lawTitle}
              onChange={(e) => setLawTitle(e.target.value)}
              placeholder="Article Title..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              Rule Explanation &amp; Legal Commentary
            </label>
            <textarea
              rows={4}
              required
              value={lawExplanation}
              onChange={(e) => setLawExplanation(e.target.value)}
              placeholder="Explain the constitutional rule and its civic application..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
          </div>

          {/* Ordered Holy Text Sources */}
          <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                Holy Text References (Quran, Hadeeth, Bible &amp; Optional Open Sources)
              </h4>
              <button
                type="button"
                onClick={addSourceSlot}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--gold-primary)] text-[var(--gold-text)] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Source
              </button>
            </div>

            {sources.map((src, idx) => (
              <div
                key={src.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs font-bold text-[var(--gold-text)]">
                    Order #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveSource(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded border border-[var(--border-subtle)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSource(idx, 1)}
                      disabled={idx === sources.length - 1}
                      className="p-1 rounded border border-[var(--border-subtle)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {sources.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSources((prev) =>
                            prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i + 1 }))
                          )
                        }
                        className="p-1 rounded text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={src.type}
                    onChange={(e) =>
                      setSources((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, type: e.target.value as HolySourceType } : s
                        )
                      )
                    }
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                  >
                    <option value="Quran">Quran</option>
                    <option value="Hadeeth">Hadeeth</option>
                    <option value="Bible">Bible</option>
                    <option value="Optional">Optional Open Source</option>
                  </select>
                  <input
                    type="text"
                    value={src.referenceTitle}
                    onChange={(e) =>
                      setSources((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, referenceTitle: e.target.value } : s
                        )
                      )
                    }
                    placeholder="Reference (e.g. Surah Al-Ma'idah 5:8)"
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                  />
                  <input
                    type="url"
                    value={src.link || ''}
                    onChange={(e) =>
                      setSources((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, link: e.target.value } : s))
                      )
                    }
                    placeholder="Source Link (Optional)"
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                  />
                </div>

                <textarea
                  rows={2}
                  value={src.exactText}
                  onChange={(e) =>
                    setSources((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, exactText: e.target.value } : s))
                    )
                  }
                  placeholder="Exact Holy Text or Quoted Source..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                />

                <input
                  type="text"
                  value={src.description}
                  onChange={(e) =>
                    setSources((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, description: e.target.value } : s))
                    )
                  }
                  placeholder="Text describing this source..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingLaw}
            className="px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
          >
            {savingLaw ? 'Publishing Law...' : 'Publish Constitutional Rule'}
          </button>
        </form>
      )}

      {/* TAB 2: ADOPT / REFERENCE LAWS FROM OTHER LEADERS */}
      {tab === 'adopt' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
          <h3 className="font-cinzel text-lg font-bold text-[var(--gold-text)]">
            Adopt Rules From Other Elected Leaders
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Select any rule you agree with from another Elected Leader’s Constitution Page to copy
            onto your own page, preserving formal attribution to its original author.
          </p>

          {otherLeadersLaws.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-4">
              No rules from other Elected Leaders are available to adopt yet.
            </p>
          ) : (
            <div className="space-y-3">
              {otherLeadersLaws.map((law) => (
                <div
                  key={law.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="text-xs text-[var(--text-muted)]">
                      {law.section} · {law.subject} · Authored by{' '}
                      <strong className="text-[var(--gold-text)]">{law.authorName}</strong>
                    </div>
                    <h4 className="font-cinzel text-base font-bold">{law.title}</h4>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {law.explanation}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAdoptLaw(law)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    Adopt to My Page
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BOOK TEXT STUDIO */}
      {tab === 'books' && (
        <form
          onSubmit={handlePublishBookText}
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
        >
          <h3 className="font-cinzel text-lg font-bold text-[var(--gold-text)]">
            Book Text &amp; Attached Law Curator
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={bookName}
              onChange={(e) => setBookName(e.target.value)}
              placeholder="Book Name (Quran, Hadeeth, Bible...)"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={bookSection}
              onChange={(e) => setBookSection(e.target.value)}
              placeholder="Book Section (e.g. Surah Al-Baqarah)"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={bookSubsection}
              onChange={(e) => setBookSubsection(e.target.value)}
              placeholder="Optional Subsection"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              required
              value={bookOrder}
              onChange={(e) => setBookOrder(Number(e.target.value))}
              placeholder="Order #"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm font-mono-tabular"
            />
          </div>

          <textarea
            rows={3}
            required
            value={bookHolyText}
            onChange={(e) => setBookHolyText(e.target.value)}
            placeholder="Exact Holy Text passage..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={bookCommentary}
              onChange={(e) => setBookCommentary(e.target.value)}
              placeholder="Leader Commentary (Optional)"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <input
              type="url"
              value={bookSourceLink}
              onChange={(e) => setBookSourceLink(e.target.value)}
              placeholder="Source Link (Optional)"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Attach Related Constitutional Laws to this Text Reference:
            </p>
            <div className="max-h-40 overflow-y-auto akrmna-scroll rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 space-y-1.5">
              {laws.map((law) => (
                <label key={law.id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attachedLawIds.includes(law.id)}
                    onChange={(e) =>
                      setAttachedLawIds((prev) =>
                        e.target.checked ? [...prev, law.id] : prev.filter((x) => x !== law.id)
                      )
                    }
                  />
                  <span>{law.title}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingBook}
            className="px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
          >
            {savingBook ? 'Saving Book Text...' : 'Publish Book Text Entry'}
          </button>
        </form>
      )}

      {/* TAB 4: TEST BUILDER */}
      {tab === 'tests' && (
        <form
          onSubmit={handlePublishTest}
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-cinzel text-lg font-bold text-[var(--gold-text)]">
                Higher Law Test Builder
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Build multi-section timed tests with per-question seconds, point scores, passing
                percentage, and Alirada Pay pricing.
              </p>
            </div>
            <button
              type="button"
              onClick={addTestSection}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--gold-primary)] text-[var(--gold-text)] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Test Section
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={testTitle}
              onChange={(e) => setTestTitle(e.target.value)}
              placeholder="Examination / Certificate Title"
              className="sm:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={testLevel}
              onChange={(e) => setTestLevel(e.target.value)}
              placeholder="Level or Section"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                value={testPrice}
                onChange={(e) => setTestPrice(Number(e.target.value))}
                placeholder="Price"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm font-mono-tabular"
              />
              <input
                type="text"
                value={testCurrency}
                onChange={(e) => setTestCurrency(e.target.value)}
                className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={testDesc}
              onChange={(e) => setTestDesc(e.target.value)}
              placeholder="Examination description..."
              className="sm:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <div className="flex items-center gap-2">
              <label className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                Pass %:
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={testPassPct}
                onChange={(e) => setTestPassPct(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
          </div>

          {/* Sections & Questions */}
          <div className="space-y-4">
            {testSections.map((sec, sIdx) => (
              <div
                key={sec.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    value={sec.title}
                    onChange={(e) =>
                      setTestSections((prev) =>
                        prev.map((s, i) => (i === sIdx ? { ...s, title: e.target.value } : s))
                      )
                    }
                    className="font-semibold text-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 min-w-[240px]"
                  />
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs text-[var(--gold-text)]">
                      Section Timer:{' '}
                      {sec.questions.reduce((acc, q) => acc + (q.timeSeconds || 30), 0)}s
                    </span>
                    <button
                      type="button"
                      onClick={() => addQuestionToSection(sIdx)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Question
                    </button>
                  </div>
                </div>

                {sec.questions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-muted)]">
                        Q{qIdx + 1}
                      </span>
                      <div className="flex items-center gap-3 text-xs">
                        <label className="flex items-center gap-1">
                          <span>Sec:</span>
                          <input
                            type="number"
                            min={10}
                            value={q.timeSeconds}
                            onChange={(e) =>
                              updateQuestion(sIdx, qIdx, { timeSeconds: Number(e.target.value) })
                            }
                            className="w-16 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 font-mono-tabular"
                          />
                        </label>
                        <label className="flex items-center gap-1">
                          <span>Pts:</span>
                          <input
                            type="number"
                            min={1}
                            value={q.points}
                            onChange={(e) =>
                              updateQuestion(sIdx, qIdx, { points: Number(e.target.value) })
                            }
                            className="w-16 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 font-mono-tabular"
                          />
                        </label>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={q.prompt}
                      onChange={(e) => updateQuestion(sIdx, qIdx, { prompt: e.target.value })}
                      placeholder="Question prompt..."
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct_${q.id}`}
                            checked={q.correctIndex === optIdx}
                            onChange={() => updateQuestion(sIdx, qIdx, { correctIndex: optIdx })}
                            title="Mark as correct answer"
                          />
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const nextOpts = [...q.options];
                              nextOpts[optIdx] = e.target.value;
                              updateQuestion(sIdx, qIdx, { options: nextOpts });
                            }}
                            placeholder={`Option ${optIdx + 1}`}
                            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingTest}
            className="px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
          >
            {savingTest ? 'Publishing Examination...' : 'Publish Examination'}
          </button>
        </form>
      )}

      {/* TAB 5: MODERATION & REPORTS */}
      {tab === 'moderation' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h3 className="font-cinzel text-lg font-bold text-[var(--gold-text)]">
              Reported Videos Queue ({videoReports.length})
            </h3>
            {videoReports.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No pending user reports.</p>
            ) : (
              <div className="space-y-2">
                {videoReports.map((rep) => {
                  const vid = videos.find((v) => v.id === rep.videoId);
                  return (
                    <div
                      key={rep.id}
                      className="rounded-lg border border-amber-500/30 bg-[var(--bg-subtle)] p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {vid?.title || rep.videoId}
                        </p>
                        <p className="text-amber-400">Report reason: {rep.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteDoc(doc(db, 'video_reports', rep.id))}
                        className="px-3 py-1 rounded border border-[var(--border-subtle)] text-[var(--text-muted)] cursor-pointer"
                      >
                        Dismiss Report
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h3 className="font-cinzel text-lg font-bold">All Platform Videos</h3>
            <div className="space-y-3">
              {videos.map((v) => {
                const uploader = usersPublic.find((u) => u.uid === v.uploaderId);
                const word = hideWords[v.id] ?? 'Offtopic';
                return (
                  <div
                    key={v.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1 max-w-xl">
                      <p className="font-semibold text-sm text-[var(--text-primary)]">{v.title}</p>
                      <p className="text-[var(--text-muted)]">
                        Uploader: {v.uploaderName} · Checked: {v.isCheckedByLeader ? 'Yes' : 'No'}{' '}
                        · Hidden: {v.isHidden ? `Yes (${v.hiddenReasonWord})` : 'No'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!v.isCheckedByLeader && (
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'videos', v.id), {
                              isCheckedByLeader: true,
                              updatedAt: new Date().toISOString(),
                            });
                            showToast('Approved for News Feed.');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve News
                        </button>
                      )}

                      <select
                        value={word}
                        onChange={(e) => setHideWords((p) => ({ ...p, [v.id]: e.target.value }))}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5"
                      >
                        <option value="Offtopic">Offtopic</option>
                        <option value="Spam">Spam</option>
                        <option value="Misleading">Misleading</option>
                        <option value="Nudity">Nudity (Delete)</option>
                        <option value="Sex">Sex (Delete)</option>
                      </select>

                      <button
                        type="button"
                        onClick={async () => {
                          if (word === 'Nudity' || word === 'Sex') {
                            await deleteDoc(doc(db, 'videos', v.id));
                            showToast('Nudity/Sex video permanently removed.');
                          } else {
                            await updateDoc(doc(db, 'videos', v.id), {
                              isHidden: !v.isHidden,
                              hiddenReasonWord: v.isHidden ? '' : word,
                              hiddenByLeaderId: firebaseUser.uid,
                              updatedAt: new Date().toISOString(),
                            });
                            showToast(v.isHidden ? 'Video restored.' : `Hidden (${word}).`);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded bg-amber-600 text-white font-semibold cursor-pointer"
                      >
                        {word === 'Nudity' || word === 'Sex'
                          ? 'Delete Permanently'
                          : v.isHidden
                          ? 'Unhide'
                          : 'Hide'}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          const nextState = !(uploader?.isVideoBlocked ?? false);
                          await updateDoc(doc(db, 'users_public', v.uploaderId), {
                            isVideoBlocked: nextState,
                            updatedAt: new Date().toISOString(),
                          });
                          showToast(
                            nextState
                              ? 'User blocked from participating in videos.'
                              : 'User video block lifted.'
                          );
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-red-400/40 text-red-400 font-semibold cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        {uploader?.isVideoBlocked ? 'Unblock User' : 'Block User'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: ALIRADA UID & LEADER SETTINGS */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveLeaderSettings}
          className="max-w-xl rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
        >
          <h3 className="font-cinzel text-lg font-bold text-[var(--gold-text)]">
            Alirada UID &amp; Constitutional Office Settings
          </h3>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              Constitutional Title
            </label>
            <input
              type="text"
              value={leaderTitle}
              onChange={(e) => setLeaderTitle(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              Alirada Pay Recipient UID (Required for paid certification tests)
            </label>
            <input
              type="text"
              required
              value={aliradaUid}
              onChange={(e) => setAliradaUid(e.target.value)}
              placeholder="e.g. ALIRADA-LEADER-9021"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
          >
            Save Leader Credentials
          </button>
        </form>
      )}
    </div>
  );
};
