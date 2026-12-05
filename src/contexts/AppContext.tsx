import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  FOUNDER_EMAIL,
  FOUNDER_NAME,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from '../firebase';
import { seedFoundingConstitutionIfEmpty } from '../data/foundingSeed';
import { DEFAULT_ALIRADA_CONFIG } from '../data/aliradaDefaults';
import {
  AdminUser,
  AdvisoryMessage,
  AliradaPlatformConfig,
  AppView,
  BookText,
  Candidate,
  Certificate,
  CommentItem,
  CommentReaction,
  DraftLaw,
  ElectedLeader,
  Law,
  LawVote,
  LeaderTest,
  LeaderVote,
  NotificationItem,
  ScopeFilter,
  TestPayment,
  ThemeMode,
  UserPrivate,
  UserPublic,
  VideoEntry,
  VideoReport,
} from '../types/akrmna';

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  authReady: boolean;
  firebaseUser: User | null;
  currentUserPublic: UserPublic | null;
  currentUserPrivate: UserPrivate | null;
  isFounderAdmin: boolean;
  isPlatformAdmin: boolean;
  isElectedLeader: boolean;
  admins: AdminUser[];
  aliradaConfig: AliradaPlatformConfig;
  activeView: AppView;
  selectedLawId: string | null;
  selectedProfileUid: string | null;
  selectedCertificateId: string | null;
  selectedLeaderUid: string | null;
  navigate: (
    view: AppView,
    opts?: { lawId?: string; profileUid?: string; certificateId?: string; leaderUid?: string }
  ) => void;
  buildShareUrl: (params: Record<string, string>) => string;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  initializeFoundingData: () => Promise<void>;

  // Live Collections
  usersPublic: UserPublic[];
  electedLeaders: ElectedLeader[];
  laws: Law[];
  lawVotes: LawVote[];
  leaderVotes: LeaderVote[];
  candidates: Candidate[];
  bookTexts: BookText[];
  videos: VideoEntry[];
  videoReports: VideoReport[];
  comments: CommentItem[];
  commentReactions: CommentReaction[];
  notifications: NotificationItem[];
  tests: LeaderTest[];
  testPayments: TestPayment[];
  certificates: Certificate[];
  draftLaws: DraftLaw[];
  advisoryMessages: AdvisoryMessage[];

  // Helpers
  scopeFilter: ScopeFilter;
  setScopeFilter: (s: ScopeFilter) => void;
  getLawStats: (lawId: string, scope?: ScopeFilter) => {
    agree: number;
    disagree: number;
    total: number;
    isHigherLaw: boolean;
    myChoice: 'agree' | 'disagree' | null;
  };
  getLeaderVoteStats: (targetUid: string) => {
    votes: number;
    totalVotes: number;
    percentage: number;
    hasMajority: boolean;
  };
  castLawVote: (lawId: string, choice: 'agree' | 'disagree') => Promise<void>;
  castLeaderVote: (targetUserId: string) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('akrmna_theme');
    return saved === 'gray' || saved === 'white' || saved === 'green' ? saved : 'green';
  });

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [currentUserPublic, setCurrentUserPublic] = useState<UserPublic | null>(null);
  const [currentUserPrivate, setCurrentUserPrivate] = useState<UserPrivate | null>(null);

  const [activeView, setActiveView] = useState<AppView>('constitution');
  const [selectedLawId, setSelectedLawId] = useState<string | null>(null);
  const [selectedProfileUid, setSelectedProfileUid] = useState<string | null>(null);
  const [selectedCertificateId, setSelectedCertificateId] = useState<string | null>(null);
  const [selectedLeaderUid, setSelectedLeaderUid] = useState<string | null>(null);
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('global');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Collections
  const [usersPublic, setUsersPublic] = useState<UserPublic[]>([]);
  const [electedLeaders, setElectedLeaders] = useState<ElectedLeader[]>([]);
  const [laws, setLaws] = useState<Law[]>([]);
  const [lawVotes, setLawVotes] = useState<LawVote[]>([]);
  const [leaderVotes, setLeaderVotes] = useState<LeaderVote[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [bookTexts, setBookTexts] = useState<BookText[]>([]);
  const [videos, setVideos] = useState<VideoEntry[]>([]);
  const [videoReports, setVideoReports] = useState<VideoReport[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentReactions, setCommentReactions] = useState<CommentReaction[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tests, setTests] = useState<LeaderTest[]>([]);
  const [testPayments, setTestPayments] = useState<TestPayment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [publicDrafts, setPublicDrafts] = useState<DraftLaw[]>([]);
  const [myDrafts, setMyDrafts] = useState<DraftLaw[]>([]);
  const [advisoryMessages, setAdvisoryMessages] = useState<AdvisoryMessage[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [myAdminRecord, setMyAdminRecord] = useState<AdminUser | null>(null);
  const [aliradaConfig, setAliradaConfig] = useState<AliradaPlatformConfig>(DEFAULT_ALIRADA_CONFIG);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    localStorage.setItem('akrmna_theme', next);
  }, []);

  // Sync theme to document root
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    if (theme === 'white') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
  }, [theme]);

  // Parse initial deep-link URL query parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view') as AppView | null;
    const id = params.get('id');
    const uid = params.get('uid');
    if (view) {
      setActiveView(view);
      if (view === 'law-detail' && id) setSelectedLawId(id);
      if (view === 'certificate-view' && id) setSelectedCertificateId(id);
      if ((view === 'profile' || view === 'draft-view') && uid) setSelectedProfileUid(uid);
      if (view === 'leader-page' && uid) setSelectedLeaderUid(uid);
    }
  }, []);

  const navigate = useCallback(
    (
      view: AppView,
      opts?: { lawId?: string; profileUid?: string; certificateId?: string; leaderUid?: string }
    ) => {
      setActiveView(view);
      if (opts?.lawId !== undefined) setSelectedLawId(opts.lawId);
      if (opts?.profileUid !== undefined) setSelectedProfileUid(opts.profileUid);
      if (opts?.certificateId !== undefined) setSelectedCertificateId(opts.certificateId);
      if (opts?.leaderUid !== undefined) setSelectedLeaderUid(opts.leaderUid);

      const params = new URLSearchParams();
      params.set('view', view);
      if (view === 'law-detail' && opts?.lawId) params.set('id', opts.lawId);
      if (view === 'certificate-view' && opts?.certificateId) params.set('id', opts.certificateId);
      if ((view === 'profile' || view === 'draft-view') && opts?.profileUid) {
        params.set('uid', opts.profileUid);
      }
      if (view === 'leader-page' && opts?.leaderUid) params.set('uid', opts.leaderUid);

      const newUrl = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState({}, '', newUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const buildShareUrl = useCallback((params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return `${window.location.origin}${window.location.pathname}?${qs}`;
  }, []);

  // Test Firestore connectivity on mount
  useEffect(() => {
    testConnection();
  }, []);

  const isFounderAdmin = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === FOUNDER_EMAIL.toLowerCase()
  );

  const isPlatformAdmin = Boolean(isFounderAdmin || myAdminRecord);

  const isElectedLeader = useMemo(() => {
    if (isFounderAdmin) return true;
    if (!firebaseUser) return false;
    return electedLeaders.some((l) => l.uid === firebaseUser.uid);
  }, [isFounderAdmin, firebaseUser, electedLeaders]);

  // Auth listener & profile provisioning
  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setCurrentUserPublic(null);
        setCurrentUserPrivate(null);
        return;
      }

      const isFounder =
        user.emailVerified && user.email?.toLowerCase() === FOUNDER_EMAIL.toLowerCase();
      const now = new Date().toISOString();

      try {
        const pubRef = doc(db, 'users_public', user.uid);
        const pubSnap = await getDoc(pubRef);
        if (!pubSnap.exists()) {
          const newPub: UserPublic = {
            uid: user.uid,
            displayName: isFounder ? FOUNDER_NAME : user.displayName || 'Citizen Scholar',
            bio: isFounder
              ? 'Founder of Akrmna.org — Holy Constitution Platform.'
              : 'Participant on the Akrmna Holy Constitution Platform.',
            photoURL: user.photoURL || '',
            country: isFounder ? 'Saudi Arabia' : '',
            city: isFounder ? 'Jeddah' : '',
            socialLinks: {},
            contactInfo: '',
            role: isFounder ? 'founder' : 'user',
            aliradaUid: isFounder ? 'ALIRADA-FOUNDER-001' : '',
            isVideoBlocked: false,
            showDraftPublicly: false,
            createdAt: now,
            updatedAt: now,
          };
          await setDoc(pubRef, newPub);
        }

        const privRef = doc(db, 'users_private', user.uid);
        const privSnap = await getDoc(privRef);
        if (!privSnap.exists()) {
          const newPriv: UserPrivate = {
            uid: user.uid,
            email: user.email || '',
            phone: '',
            updatedAt: now,
          };
          await setDoc(privRef, newPriv);
        }

        if (isFounder) {
          const leaderRef = doc(db, 'elected_leaders', user.uid);
          const leaderSnap = await getDoc(leaderRef);
          if (!leaderSnap.exists()) {
            await setDoc(leaderRef, {
              uid: user.uid,
              displayName: FOUNDER_NAME,
              title: 'Founder & Senior Constitutional Leader',
              aliradaUid: 'ALIRADA-FOUNDER-001',
              isFounder: true,
              electedAt: now,
            });
          }
          await seedFoundingConstitutionIfEmpty(user.uid);
          const aliradaRef = doc(db, 'platform_config', 'alirada');
          const aliradaSnap = await getDoc(aliradaRef);
          if (!aliradaSnap.exists()) {
            await setDoc(aliradaRef, {
              ...DEFAULT_ALIRADA_CONFIG,
              updatedByUid: user.uid,
              updatedByEmail: user.email || FOUNDER_EMAIL,
              updatedAt: now,
            });
          }
        }
      } catch (err) {
        console.error('Profile initialization error:', err);
      }
    });

    return () => unsub();
  }, []);

  // Live public collections
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        collection(db, 'users_public'),
        (snap) => setUsersPublic(snap.docs.map((d) => d.data() as UserPublic)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'users_public')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'elected_leaders'),
        (snap) => setElectedLeaders(snap.docs.map((d) => d.data() as ElectedLeader)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'elected_leaders')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'laws'),
        (snap) => setLaws(snap.docs.map((d) => d.data() as Law)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'laws')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'law_votes'),
        (snap) => setLawVotes(snap.docs.map((d) => d.data() as LawVote)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'law_votes')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'leader_votes'),
        (snap) => setLeaderVotes(snap.docs.map((d) => d.data() as LeaderVote)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'leader_votes')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'candidates'),
        (snap) => setCandidates(snap.docs.map((d) => d.data() as Candidate)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'candidates')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'book_texts'),
        (snap) => setBookTexts(snap.docs.map((d) => d.data() as BookText)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'book_texts')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'videos'),
        (snap) => setVideos(snap.docs.map((d) => d.data() as VideoEntry)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'videos')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'comments'),
        (snap) => setComments(snap.docs.map((d) => d.data() as CommentItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'comments')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'comment_reactions'),
        (snap) => setCommentReactions(snap.docs.map((d) => d.data() as CommentReaction)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'comment_reactions')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'tests'),
        (snap) => setTests(snap.docs.map((d) => d.data() as LeaderTest)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'tests')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'certificates'),
        (snap) => setCertificates(snap.docs.map((d) => d.data() as Certificate)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'certificates')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'draft_laws'), where('isShareable', '==', true)),
        (snap) => setPublicDrafts(snap.docs.map((d) => d.data() as DraftLaw)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'draft_laws')
      )
    );
    unsubs.push(
      onSnapshot(
        doc(db, 'platform_config', 'alirada'),
        (snap) => {
          if (snap.exists()) {
            setAliradaConfig(snap.data() as AliradaPlatformConfig);
          } else {
            setAliradaConfig(DEFAULT_ALIRADA_CONFIG);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'platform_config/alirada')
      )
    );

    return () => unsubs.forEach((u) => u());
  }, []);

  // Auth-gated private & role-scoped listeners
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !firebaseUser) {
      setNotifications([]);
      setTestPayments([]);
      setMyDrafts([]);
      setAdvisoryMessages([]);
      setVideoReports([]);
      setMyAdminRecord(null);
      setAdmins([]);
      return;
    }

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users_public', firebaseUser.uid),
        (snap) => {
          if (snap.exists()) setCurrentUserPublic(snap.data() as UserPublic);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users_public/${firebaseUser.uid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'users_private', firebaseUser.uid),
        (snap) => {
          if (snap.exists()) setCurrentUserPrivate(snap.data() as UserPrivate);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users_private/${firebaseUser.uid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('recipientId', '==', firebaseUser.uid)),
        (snap) => setNotifications(snap.docs.map((d) => d.data() as NotificationItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'draft_laws'), where('authorId', '==', firebaseUser.uid)),
        (snap) => setMyDrafts(snap.docs.map((d) => d.data() as DraftLaw)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'draft_laws')
      )
    );

    const normalizedEmail = firebaseUser.email?.trim().toLowerCase();
    if (normalizedEmail && firebaseUser.emailVerified) {
      unsubs.push(
        onSnapshot(
          doc(db, 'admins', normalizedEmail),
          (snap) => {
            setMyAdminRecord(snap.exists() ? (snap.data() as AdminUser) : null);
          },
          (err) => handleFirestoreError(err, OperationType.GET, `admins/${normalizedEmail}`)
        )
      );
    } else {
      setMyAdminRecord(null);
    }

    if (isPlatformAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'admins'),
          (snap) => setAdmins(snap.docs.map((d) => d.data() as AdminUser)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'admins')
        )
      );
    } else {
      setAdmins([]);
    }

    unsubs.push(
      onSnapshot(
        isPlatformAdmin
          ? collection(db, 'test_payments')
          : query(collection(db, 'test_payments'), where('userId', '==', firebaseUser.uid)),
        (snap) => setTestPayments(snap.docs.map((d) => d.data() as TestPayment)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'test_payments')
      )
    );

    if (isElectedLeader) {
      unsubs.push(
        onSnapshot(
          collection(db, 'advisory_messages'),
          (snap) => setAdvisoryMessages(snap.docs.map((d) => d.data() as AdvisoryMessage)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'advisory_messages')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'video_reports'),
          (snap) => setVideoReports(snap.docs.map((d) => d.data() as VideoReport)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'video_reports')
        )
      );
    } else {
      setAdvisoryMessages([]);
      setVideoReports([]);
    }

    return () => unsubs.forEach((u) => u());
  }, [firebaseUser, isFounderAdmin, isPlatformAdmin, isElectedLeader]);

  // Automatic Majority Promotion (runs when Founder Admin is signed in)
  useEffect(() => {
    if (!isFounderAdmin || leaderVotes.length === 0 || candidates.length === 0) return;

    const total = leaderVotes.length;
    const voteCounts = new Map<string, number>();
    leaderVotes.forEach((v) => {
      voteCounts.set(v.targetUserId, (voteCounts.get(v.targetUserId) || 0) + 1);
    });

    candidates.forEach(async (cand) => {
      const count = voteCounts.get(cand.uid) || 0;
      const alreadyLeader = electedLeaders.some((l) => l.uid === cand.uid);
      if (count > total / 2 && !alreadyLeader) {
        const now = new Date().toISOString();
        try {
          await setDoc(doc(db, 'elected_leaders', cand.uid), {
            uid: cand.uid,
            displayName: cand.displayName,
            title: 'Elected Holy Constitution Leader',
            aliradaUid: `ALIRADA-${cand.uid.slice(0, 8).toUpperCase()}`,
            isFounder: false,
            electedAt: now,
          });
          await updateDoc(doc(db, 'users_public', cand.uid), {
            role: 'leader',
            aliradaUid: `ALIRADA-${cand.uid.slice(0, 8).toUpperCase()}`,
            updatedAt: now,
          });
          showToast(`${cand.displayName} reached majority vote and is now an Elected Leader!`);
        } catch (err) {
          console.error('Majority promotion error:', err);
        }
      }
    });
  }, [isFounderAdmin, leaderVotes, candidates, electedLeaders, showToast]);

  const draftLaws = useMemo(() => {
    const map = new Map<string, DraftLaw>();
    publicDrafts.forEach((d) => map.set(d.id, d));
    myDrafts.forEach((d) => map.set(d.id, d));
    return Array.from(map.values());
  }, [publicDrafts, myDrafts]);

  const getLawStats = useCallback(
    (lawId: string, scope: ScopeFilter = scopeFilter) => {
      const myCountry = currentUserPublic?.country?.trim().toLowerCase() || '';
      const myCity = currentUserPublic?.city?.trim().toLowerCase() || '';

      const filtered = lawVotes.filter((v) => {
        if (v.lawId !== lawId) return false;
        if (scope === 'country' && myCountry) {
          return v.country.trim().toLowerCase() === myCountry;
        }
        if (scope === 'city' && myCity) {
          return (
            v.city.trim().toLowerCase() === myCity &&
            (!myCountry || v.country.trim().toLowerCase() === myCountry)
          );
        }
        return true;
      });

      const agree = filtered.filter((v) => v.choice === 'agree').length;
      const disagree = filtered.filter((v) => v.choice === 'disagree').length;
      const globalVotes = lawVotes.filter((v) => v.lawId === lawId);
      const globalAgree = globalVotes.filter((v) => v.choice === 'agree').length;
      const globalDisagree = globalVotes.filter((v) => v.choice === 'disagree').length;

      const myVote = firebaseUser
        ? lawVotes.find((v) => v.lawId === lawId && v.userId === firebaseUser.uid)?.choice ?? null
        : null;

      return {
        agree,
        disagree,
        total: agree + disagree,
        isHigherLaw: globalAgree > globalDisagree && globalVotes.length > 0,
        myChoice: myVote,
      };
    },
    [lawVotes, scopeFilter, currentUserPublic, firebaseUser]
  );

  const getLeaderVoteStats = useCallback(
    (targetUid: string) => {
      const totalVotes = leaderVotes.length;
      const votes = leaderVotes.filter((v) => v.targetUserId === targetUid).length;
      const percentage = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
      const hasMajority = totalVotes > 0 && votes > totalVotes / 2;
      return { votes, totalVotes, percentage, hasMajority };
    },
    [leaderVotes]
  );

  const castLawVote = useCallback(
    async (lawId: string, choice: 'agree' | 'disagree') => {
      if (!isFirebaseConfigured || !db) {
        showToast('Database configuration is missing.');
        return;
      }
      if (!firebaseUser) {
        showToast('Please sign in with Google to vote on constitutional rules.');
        return;
      }
      const voteId = `${lawId}_${firebaseUser.uid}`;
      try {
        await setDoc(doc(db, 'law_votes', voteId), {
          lawId,
          userId: firebaseUser.uid,
          choice,
          country: currentUserPublic?.country || '',
          city: currentUserPublic?.city || '',
          updatedAt: new Date().toISOString(),
        });
        showToast(`Vote recorded: ${choice === 'agree' ? 'Agree' : 'Disagree'}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `law_votes/${voteId}`);
      }
    },
    [firebaseUser, currentUserPublic, showToast]
  );

  const castLeaderVote = useCallback(
    async (targetUserId: string) => {
      if (!isFirebaseConfigured || !db) {
        showToast('Database configuration is missing.');
        return;
      }
      if (!firebaseUser) {
        showToast('Please sign in with Google to cast your leadership vote.');
        return;
      }
      try {
        await setDoc(doc(db, 'leader_votes', firebaseUser.uid), {
          voterId: firebaseUser.uid,
          targetUserId,
          voterCountry: currentUserPublic?.country || '',
          voterCity: currentUserPublic?.city || '',
          updatedAt: new Date().toISOString(),
        });
        showToast('Your changeable leadership vote has been updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `leader_votes/${firebaseUser.uid}`);
      }
    },
    [firebaseUser, currentUserPublic, showToast]
  );

  const markNotificationRead = useCallback(async (notifId: string) => {
    if (!isFirebaseConfigured || !db) return;
    try {
      await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
    }
  }, []);

  const signIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in to Akrmna.');
    } catch (err) {
      console.error('Sign in failed:', err);
      showToast('Sign-in was cancelled or blocked by popup settings.');
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    await signOutUser();
    showToast('Signed out.');
  }, [showToast]);

  const initializeFoundingData = useCallback(async () => {
    if (!firebaseUser || !isFounderAdmin) return;
    await seedFoundingConstitutionIfEmpty(firebaseUser.uid);
    showToast('Founding Constitution archive synchronized.');
  }, [firebaseUser, isFounderAdmin, showToast]);

  const value: AppContextValue = {
    theme,
    setTheme,
    authReady,
    firebaseUser,
    currentUserPublic,
    currentUserPrivate,
    isFounderAdmin,
    isPlatformAdmin,
    isElectedLeader,
    admins,
    aliradaConfig,
    activeView,
    selectedLawId,
    selectedProfileUid,
    selectedCertificateId,
    selectedLeaderUid,
    navigate,
    buildShareUrl,
    signIn,
    signOut,
    initializeFoundingData,
    usersPublic,
    electedLeaders,
    laws,
    lawVotes,
    leaderVotes,
    candidates,
    bookTexts,
    videos,
    videoReports,
    comments,
    commentReactions,
    notifications,
    tests,
    testPayments,
    certificates,
    draftLaws,
    advisoryMessages,
    scopeFilter,
    setScopeFilter,
    getLawStats,
    getLeaderVoteStats,
    castLawVote,
    castLeaderVote,
    markNotificationRead,
    toastMessage,
    showToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
