import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Coffee,
  Printer,
  Share2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { AKRMNA_LOGO_URL, db, handleFirestoreError, OperationType } from '../firebase';
import { makeId } from '../data/foundingSeed';
import { useApp } from '../contexts/AppContext';
import { AkrmnaPayWidget } from '../components/AkrmnaPayWidget';
import { AkrmnaPayConfirmation, Certificate, LeaderTest } from '../types/akrmna';

export const TestsAndCertificatesPage: React.FC = () => {
  const {
    activeView,
    selectedCertificateId,
    navigate,
    buildShareUrl,
    firebaseUser,
    currentUserPublic,
    tests,
    testPayments,
    certificates,
    akrmnaPayConfig,
    isElectedLeader,
    showToast,
  } = useApp();

  const [activeTest, setActiveTest] = useState<LeaderTest | null>(null);
  const [sectionIdx, setSectionIdx] = useState(0);
  const [onBreak, setOnBreak] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [testResult, setTestResult] = useState<{
    score: number;
    maxScore: number;
    percentage: number;
    passed: boolean;
    certificate?: Certificate;
  } | null>(null);
  const [viewingCert, setViewingCert] = useState<Certificate | null>(null);

  const deepLinkedCert = useMemo(
    () =>
      activeView === 'certificate-view'
        ? certificates.find((c) => c.id === selectedCertificateId) || null
        : null,
    [activeView, certificates, selectedCertificateId]
  );

  // Countdown Timer for active section (pauses during inter-section break)
  useEffect(() => {
    if (!activeTest || onBreak || testResult) return;
    if (secondsLeft <= 0) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          // Time expired for current section -> move to break or submit
          if (sectionIdx + 1 < activeTest.sections.length) {
            setOnBreak(true);
          } else {
            finalizeTest(activeTest, answers);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeTest, onBreak, testResult, secondsLeft, sectionIdx]);

  const startTest = (test: LeaderTest) => {
    if (!firebaseUser) {
      showToast('Sign in with Google to take Higher Law examinations.');
      return;
    }
    const firstSec = test.sections[0];
    const secTime = firstSec
      ? firstSec.questions.reduce((acc, q) => acc + (q.timeSeconds || 30), 0)
      : 60;
    setActiveTest(test);
    setSectionIdx(0);
    setOnBreak(false);
    setSecondsLeft(secTime);
    setAnswers({});
    setTestResult(null);
  };

  const handleReadyNextSection = () => {
    if (!activeTest) return;
    const nextIdx = sectionIdx + 1;
    const nextSec = activeTest.sections[nextIdx];
    if (!nextSec) return;
    const nextTime = nextSec.questions.reduce((acc, q) => acc + (q.timeSeconds || 30), 0);
    setSectionIdx(nextIdx);
    setOnBreak(false);
    setSecondsLeft((prev) => prev + nextTime);
  };

  const finalizeTest = async (test: LeaderTest, userAnswers: Record<string, number>) => {
    let earned = 0;
    let maxScore = 0;

    test.sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        const pts = q.points || 10;
        maxScore += pts;
        if (userAnswers[q.id] === q.correctIndex) {
          earned += pts;
        }
      });
    });

    const percentage = maxScore > 0 ? Math.round((earned / maxScore) * 100) : 0;
    const passed = percentage >= test.passingPercentage;

    let issuedCert: Certificate | undefined;
    if (passed && firebaseUser) {
      const certId = makeId('cert');
      const now = new Date().toISOString();
      const gradDate = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      const newCert: Certificate = {
        id: certId,
        userId: firebaseUser.uid,
        userFullName: currentUserPublic?.displayName || firebaseUser.displayName || 'Graduate Scholar',
        userCountry: currentUserPublic?.country || '',
        userCity: currentUserPublic?.city || '',
        leaderId: test.leaderId,
        leaderName: test.leaderName,
        testId: test.id,
        certificateTitle: test.title,
        scorePercentage: percentage,
        graduationDate: gradDate,
        createdAt: now,
      };
      try {
        await setDoc(doc(db, 'certificates', certId), newCert);
        issuedCert = newCert;
        showToast('Congratulations! Your Official Akrmna Certificate has been issued.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `certificates/${certId}`);
      }
    }

    setTestResult({ score: earned, maxScore, percentage, passed, certificate: issuedCert });
  };

  const handlePaymentSuccess = async (
    test: LeaderTest,
    confirmation: AkrmnaPayConfirmation
  ) => {
    if (!firebaseUser) {
      throw new Error('Please sign in with Google before completing Akrmna Pay checkout.');
    }
    const payId = `${test.id}_${firebaseUser.uid}`;
    const resolvedReceiverUin =
      confirmation.receiverUin.trim() ||
      test.akrmnaUin?.trim() ||
      test.aliradaUid?.trim() ||
      akrmnaPayConfig.defaultReceiverUin ||
      'UIN-1';
    try {
      await setDoc(doc(db, 'test_payments', payId), {
        testId: test.id,
        userId: firebaseUser.uid,
        leaderId: test.leaderId,
        senderUin: confirmation.senderUin || akrmnaPayConfig.defaultSenderUin || 'AKRMNA-ACCOUNT',
        receiverUin: resolvedReceiverUin,
        confirmationId: confirmation.confirmationId,
        amountKaram: confirmation.amountKaram,
        reference: confirmation.reference,
        paymentMethod: confirmation.paymentMethod,
        amount: test.price,
        status: 'paid',
        paidAt: new Date().toISOString(),
      });
      showToast('Akrmna Pay confirmed. Examination unlocked!');
      startTest(test);
    } catch (err) {
      showToast('Failed to save Akrmna Pay confirmation record.');
      handleFirestoreError(err, OperationType.CREATE, `test_payments/${payId}`);
    }
  };

  const handleShareCertificate = async (certId: string) => {
    const url = buildShareUrl({ view: 'certificate-view', id: certId });
    try {
      await navigator.clipboard.writeText(url);
      showToast('Certificate verification link copied to clipboard.');
    } catch {
      showToast(`Share URL: ${url}`);
    }
  };

  const renderCertificateCard = (cert: Certificate) => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <button
          type="button"
          onClick={() => {
            setViewingCert(null);
            if (activeView === 'certificate-view') navigate('graduates');
          }}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--gold-text)] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleShareCertificate(cert.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold hover:border-[var(--gold-primary)] cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share Certificate
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Certificate
          </button>
        </div>
      </div>

      {/* Printable Official Akrmna Certificate */}
      <div className="akrmna-printable-certificate rounded-xl border-2 border-[var(--gold-primary)] bg-[var(--bg-surface)] p-8 sm:p-12 text-center space-y-6">
        <div className="flex flex-col items-center gap-2">
          <img
            src={AKRMNA_LOGO_URL}
            alt="Akrmna Platform Seal"
            referrerPolicy="no-referrer"
            className="w-16 h-16 object-contain bg-transparent border-0"
          />
          <div className="font-cinzel text-2xl font-bold tracking-widest text-[var(--gold-text)]">
            AKRMNA
          </div>
          <p className="text-xs tracking-widest uppercase text-[var(--text-muted)]">
            Holy Constitution Platform · Official Graduate Certificate
          </p>
        </div>

        <div className="space-y-2 py-4 border-y border-[var(--border-hairline)]">
          <p className="text-sm text-[var(--text-secondary)]">This certifies that</p>
          <h3 className="font-cinzel text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
            {cert.userFullName}
          </h3>
          <p className="text-sm text-[var(--text-secondary)]">
            has successfully passed the Higher Law Examination
          </p>
          <p className="font-cinzel text-xl font-semibold text-[var(--gold-text)] pt-1">
            {cert.certificateTitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2">
          <div>
            <p className="text-[var(--text-muted)]">Issuing Elected Leader</p>
            <p className="font-semibold text-sm text-[var(--text-primary)] mt-0.5">
              {cert.leaderName}
            </p>
          </div>
          <div>
            <p className="text-[var(--text-muted)]">Graduation Date</p>
            <p className="font-semibold text-sm text-[var(--text-primary)] mt-0.5">
              {cert.graduationDate}
            </p>
          </div>
          <div>
            <p className="text-[var(--text-muted)]">Verified Score</p>
            <p className="font-mono-tabular font-bold text-sm text-[var(--gold-text)] mt-0.5">
              {cert.scorePercentage}%
            </p>
          </div>
        </div>

        <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
          Certificate Verification ID: {cert.id}
        </p>
      </div>
    </div>
  );

  if (deepLinkedCert) return renderCertificateCard(deepLinkedCert);
  if (viewingCert) return renderCertificateCard(viewingCert);

  // ==================== ACTIVE TIMED TEST SESSION ====================
  if (activeTest) {
    if (testResult) {
      return (
        <div className="max-w-2xl mx-auto rounded-xl border border-[var(--gold-primary)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5 text-center">
          {testResult.passed ? (
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
          ) : (
            <XCircle className="w-12 h-12 text-red-400 mx-auto" />
          )}

          <h2 className="font-cinzel text-2xl font-bold">
            {testResult.passed ? 'Examination Passed' : 'Examination Not Passed'}
          </h2>

          <p className="text-sm text-[var(--text-secondary)]">
            Score:{' '}
            <strong className="font-mono-tabular text-[var(--gold-text)]">
              {testResult.score} / {testResult.maxScore} ({testResult.percentage}%)
            </strong>{' '}
            · Required to pass:{' '}
            <span className="font-mono-tabular">{activeTest.passingPercentage}%</span>
          </p>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {testResult.certificate && (
              <button
                type="button"
                onClick={() => setViewingCert(testResult.certificate!)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
              >
                <Award className="w-4 h-4" />
                View, Print &amp; Share Certificate
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveTest(null);
                setTestResult(null);
              }}
              className="px-4 py-2.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer"
            >
              Return to Examinations
            </button>
          </div>
        </div>
      );
    }

    if (onBreak) {
      const nextSection = activeTest.sections[sectionIdx + 1];
      const nextAddedSeconds = nextSection
        ? nextSection.questions.reduce((acc, q) => acc + (q.timeSeconds || 30), 0)
        : 0;

      return (
        <div className="max-w-xl mx-auto rounded-xl border border-[var(--gold-primary)] bg-[var(--bg-surface)] p-8 text-center space-y-5">
          <Coffee className="w-10 h-10 text-[var(--gold-text)] mx-auto" />
          <h2 className="font-cinzel text-2xl font-bold">Inter-Section Break</h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Section {sectionIdx + 1} is complete. Your remaining timer (
            <span className="font-mono-tabular font-semibold">{secondsLeft}s</span>) is paused. The
            next section remains sealed until you are ready.
          </p>
          <p className="text-xs text-[var(--gold-text)] font-mono-tabular">
            Next section will add +{nextAddedSeconds} seconds to your timer.
          </p>
          <button
            type="button"
            onClick={handleReadyNextSection}
            className="px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-sm font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
          >
            Ready for Next Section
          </button>
        </div>
      );
    }

    const currentSection = activeTest.sections[sectionIdx];
    const isLastSection = sectionIdx + 1 >= activeTest.sections.length;

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="rounded-xl border border-[var(--gold-primary)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[var(--gold-text)] font-semibold">
              Section {sectionIdx + 1} of {activeTest.sections.length}
            </p>
            <h2 className="font-cinzel text-lg font-bold">{currentSection.title}</h2>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            <Clock className="w-4 h-4 text-[var(--gold-text)]" />
            <span className="font-mono-tabular text-base font-bold text-[var(--text-primary)]">
              {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {currentSection.questions.map((q, qIdx) => (
            <div
              key={q.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>Question {qIdx + 1}</span>
                <span className="font-mono-tabular">
                  {q.points} pts · {q.timeSeconds}s allocation
                </span>
              </div>
              <p className="text-base font-medium text-[var(--text-primary)]">{q.prompt}</p>
              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  const chosen = answers[q.id] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer ${
                        chosen
                          ? 'border-[var(--gold-primary)] bg-[var(--gold-soft)] text-[var(--text-primary)] font-semibold'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hairline)]'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTest(null)}
            className="px-4 py-2 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] cursor-pointer"
          >
            Exit Test
          </button>

          {isLastSection ? (
            <button
              type="button"
              onClick={() => finalizeTest(activeTest, answers)}
              className="px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-sm font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
            >
              Submit Whole Examination
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setOnBreak(true)}
              className="px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-sm font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
            >
              Finish Section &amp; Take Break
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==================== EXAMINATIONS DIRECTORY ====================
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-cinzel text-2xl font-bold text-[var(--text-primary)]">
            Higher Law Certification Tests &amp; Akrmna Pay
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Earn official Akrmna Graduate Certificates from Elected Leaders. Paid examinations route
            directly to each Leader’s Akrmna UIN in Karam via Akrmna Pay.
          </p>
        </div>

        {isElectedLeader && (
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
          >
            Open Test Builder in Studio
          </button>
        )}
      </div>

      {tests.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
          No certification examinations published yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {tests.map((test) => {
            const totalQuestions = test.sections.reduce((acc, s) => acc + s.questions.length, 0);
            const totalTime = test.sections.reduce(
              (acc, s) => acc + s.questions.reduce((qAcc, q) => qAcc + (q.timeSeconds || 30), 0),
              0
            );
            const hasPaid =
              test.price === 0 ||
              (firebaseUser &&
                testPayments.some(
                  (p) => p.testId === test.id && p.userId === firebaseUser.uid && p.status === 'paid'
                ));
            const myCert = firebaseUser
              ? certificates.find((c) => c.testId === test.id && c.userId === firebaseUser.uid)
              : undefined;

            return (
              <div
                key={test.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--gold-text)]">
                      {test.levelOrSection || 'Higher Law Examination'}
                    </span>
                    <span className="font-mono-tabular">
                      Pass: {test.passingPercentage}%
                    </span>
                  </div>

                  <h3 className="font-cinzel text-lg font-bold text-[var(--text-primary)]">
                    {test.title}
                  </h3>
                  {test.description && (
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {test.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] pt-1">
                    <span>Leader: {test.leaderName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{test.sections.length} sections</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{totalQuestions} questions</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{Math.ceil(totalTime / 60)} min total</span>
                  </div>
                </div>

                {myCert && (
                  <button
                    type="button"
                    onClick={() => setViewingCert(myCert)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-emerald-500/40 bg-emerald-950/20 text-emerald-400 text-xs font-semibold cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Earned ({myCert.scorePercentage}%) — View &amp; Print Certificate
                  </button>
                )}

                {hasPaid ? (
                  <button
                    type="button"
                    onClick={() => startTest(test)}
                    className="w-full py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
                  >
                    {test.price === 0
                      ? 'Start Free Examination'
                      : 'Confirmed via Akrmna Pay — Start Examination'}
                  </button>
                ) : firebaseUser ? (
                  <AkrmnaPayWidget
                    leaderName={test.leaderName}
                    receiverUin={
                      test.akrmnaUin?.trim() ||
                      test.aliradaUid?.trim() ||
                      akrmnaPayConfig.defaultReceiverUin ||
                      'UIN-1'
                    }
                    testId={test.id}
                    testTitle={test.title}
                    amountKaram={test.price}
                    currency={test.currency || akrmnaPayConfig.currencyLabel || 'Karam'}
                    defaultSenderUin={akrmnaPayConfig.defaultSenderUin || 'AUTO'}
                    onPaymentVerified={(confirmation) =>
                      handlePaymentSuccess(test, confirmation)
                    }
                  />
                ) : (
                  <p className="text-xs text-[var(--text-muted)] text-center py-2 border border-[var(--border-subtle)] rounded-lg">
                    Sign in with Google to pay via Akrmna Pay ({test.price}{' '}
                    {test.currency || akrmnaPayConfig.currencyLabel || 'Karam'}) and start.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
