import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  buildAuthorizationEndpointUrl,
  buildStandaloneCheckoutUrl,
  DEFAULT_AKRMNA_PAY_SDK_URL,
  deriveRestBaseFromSdkUrl,
  isSafeHttpUrl,
} from '../data/akrmnaPayDefaults';
import { AkrmnaPayConfirmation } from '../types/akrmna';

interface AkrmnaBankWidgetConfirmation {
  confirmationId?: string;
  senderUin?: string;
  receiverUin?: string;
  amountKaram?: number;
  reference?: string;
  [key: string]: unknown;
}

interface AkrmnaBankWidgetInstance {
  renderButton?: (selectorOrEl: string | HTMLElement) => void;
  open?: () => void;
  pay?: (options?: {
    receiverUin?: string;
    amountKaram?: number;
    reference?: string;
  }) => Promise<unknown> | void;
}

interface AkrmnaBankWidgetConstructor {
  new (options: {
    receiverUin?: string;
    amountKaram?: number;
    reference?: string;
    senderUin?: string;
    onConfirmed?: (res: AkrmnaBankWidgetConfirmation) => void;
    onCancel?: () => void;
  }): AkrmnaBankWidgetInstance;
}

declare global {
  interface Window {
    AkrmnaBankWidget?: AkrmnaBankWidgetConstructor;
  }
}

type SdkLoadState = 'loading' | 'ready' | 'unavailable';

interface AkrmnaPayWidgetProps {
  leaderName: string;
  receiverUin: string;
  testId: string;
  testTitle: string;
  amountKaram: number;
  currency?: string;
  defaultSenderUin?: string;
  onPaymentVerified: (confirmation: AkrmnaPayConfirmation) => Promise<void>;
}

export const AkrmnaPayWidget: React.FC<AkrmnaPayWidgetProps> = ({
  leaderName,
  receiverUin,
  testId,
  testTitle,
  amountKaram,
  currency,
  defaultSenderUin,
  onPaymentVerified,
}) => {
  const { akrmnaPayConfig, currentUserPublic } = useApp();
  const reactId = useId();
  const safeContainerId = useMemo(
    () => `akrmna-pay-button-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`,
    [reactId]
  );

  const buttonContainerRef = useRef<HTMLDivElement | null>(null);
  const verifiedOnceRef = useRef(false);
  const onPaymentVerifiedRef = useRef(onPaymentVerified);
  onPaymentVerifiedRef.current = onPaymentVerified;

  const [sdkState, setSdkState] = useState<SdkLoadState>(() =>
    typeof window !== 'undefined' && typeof window.AkrmnaBankWidget === 'function'
      ? 'ready'
      : 'loading'
  );
  const [sdkButtonMounted, setSdkButtonMounted] = useState(false);
  const [inlineCheckoutOpen, setInlineCheckoutOpen] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [senderUinInput, setSenderUinInput] = useState(
    () =>
      currentUserPublic?.akrmnaUin?.trim() ||
      (defaultSenderUin && defaultSenderUin !== 'AUTO' ? defaultSenderUin.trim() : '') ||
      ''
  );
  const [manualConfirmationId, setManualConfirmationId] = useState('');
  const [processing, setProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedUin, setCopiedUin] = useState(false);

  const effectiveCurrency = currency || akrmnaPayConfig.currencyLabel || 'Karam';
  const effectiveReceiverUin =
    receiverUin.trim() || akrmnaPayConfig.defaultReceiverUin || 'UIN-1';
  const effectiveSdkUrl = (akrmnaPayConfig.sdkScriptUrl || DEFAULT_AKRMNA_PAY_SDK_URL).trim();
  const txReference = `Higher Law Certificate - ${testTitle}`;

  const expectedOrigin = useMemo(
    () =>
      akrmnaPayConfig.restApiBaseUrl?.trim()
        ? deriveRestBaseFromSdkUrl(akrmnaPayConfig.restApiBaseUrl)
        : deriveRestBaseFromSdkUrl(effectiveSdkUrl),
    [akrmnaPayConfig.restApiBaseUrl, effectiveSdkUrl]
  );

  const standaloneCheckoutUrl = useMemo(
    () =>
      buildStandaloneCheckoutUrl(akrmnaPayConfig, {
        receiverUin: effectiveReceiverUin,
        amountKaram,
        reference: txReference,
      }),
    [akrmnaPayConfig, effectiveReceiverUin, amountKaram, txReference]
  );

  const authEndpointUrl = useMemo(
    () => buildAuthorizationEndpointUrl(akrmnaPayConfig),
    [akrmnaPayConfig]
  );

  useEffect(() => {
    verifiedOnceRef.current = false;
  }, [testId]);

  useEffect(() => {
    if (!senderUinInput && currentUserPublic?.akrmnaUin?.trim()) {
      setSenderUinInput(currentUserPublic.akrmnaUin.trim());
    }
  }, [currentUserPublic?.akrmnaUin, senderUinInput]);

  const completeVerification = async (confirmation: AkrmnaPayConfirmation) => {
    if (verifiedOnceRef.current) return;
    verifiedOnceRef.current = true;
    setProcessing(true);
    setErrorMsg('');
    setStatusMsg('Akrmna Pay confirmed. Unlocking examination...');
    try {
      await onPaymentVerifiedRef.current(confirmation);
      setVerifyModalOpen(false);
      setInlineCheckoutOpen(false);
    } catch (err) {
      verifiedOnceRef.current = false;
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to record Akrmna Pay confirmation. Please try again.'
      );
      setStatusMsg('');
    } finally {
      setProcessing(false);
    }
  };

  // Load the Admin-configured Akrmna Pay JS SDK script safely
  useEffect(() => {
    if (!effectiveSdkUrl || !isSafeHttpUrl(effectiveSdkUrl)) {
      setSdkState('unavailable');
      return;
    }

    if (typeof window.AkrmnaBankWidget === 'function') {
      setSdkState('ready');
      return;
    }

    let cancelled = false;
    setSdkState('loading');

    const existing = Array.from(document.querySelectorAll('script')).find(
      (el) => el.dataset.akrmnaPaySdk === 'true' && el.getAttribute('src') === effectiveSdkUrl
    );

    const finishCheck = () => {
      if (cancelled) return;
      if (typeof window.AkrmnaBankWidget === 'function') {
        setSdkState('ready');
      } else {
        setSdkState('unavailable');
      }
    };

    if (existing) {
      const handleLoad = () => finishCheck();
      const handleErr = () => {
        if (!cancelled) setSdkState('unavailable');
      };
      existing.addEventListener('load', handleLoad);
      existing.addEventListener('error', handleErr);
      const timer = window.setTimeout(finishCheck, 2500);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
        existing.removeEventListener('load', handleLoad);
        existing.removeEventListener('error', handleErr);
      };
    }

    const script = document.createElement('script');
    script.src = effectiveSdkUrl;
    script.async = true;
    script.dataset.akrmnaPaySdk = 'true';
    script.onload = finishCheck;
    script.onerror = () => {
      if (!cancelled) setSdkState('unavailable');
    };
    document.head.appendChild(script);

    const timeout = window.setTimeout(finishCheck, 6000);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [effectiveSdkUrl]);

  // Mount the embedded AkrmnaBankWidget button using renderButton('#...') when SDK is ready
  useEffect(() => {
    const container = buttonContainerRef.current;
    if (sdkState !== 'ready' || !container || typeof window.AkrmnaBankWidget !== 'function') {
      setSdkButtonMounted(false);
      return;
    }

    container.replaceChildren();
    try {
      const akPay = new window.AkrmnaBankWidget({
        receiverUin: effectiveReceiverUin,
        amountKaram,
        reference: txReference,
        onConfirmed: (res) => {
          const confId =
            (typeof res?.confirmationId === 'string' && res.confirmationId.trim()) ||
            `KRM-${Date.now().toString(36).toUpperCase()}`;
          const resolvedSenderUin =
            (typeof res?.senderUin === 'string' && res.senderUin.trim()) ||
            currentUserPublic?.akrmnaUin?.trim() ||
            (akrmnaPayConfig.defaultSenderUin && akrmnaPayConfig.defaultSenderUin !== 'AUTO'
              ? akrmnaPayConfig.defaultSenderUin
              : 'AKRMNA-ACCOUNT');

          void completeVerification({
            confirmationId: confId,
            senderUin: resolvedSenderUin,
            receiverUin:
              (typeof res?.receiverUin === 'string' && res.receiverUin.trim()) ||
              effectiveReceiverUin,
            amountKaram:
              typeof res?.amountKaram === 'number' && Number.isFinite(res.amountKaram)
                ? res.amountKaram
                : amountKaram,
            reference:
              (typeof res?.reference === 'string' && res.reference.trim()) || txReference,
            paymentMethod: 'akrmna_bank_widget',
          });
        },
        onCancel: () => {
          setStatusMsg('Checkout closed.');
        },
      });

      if (typeof akPay.renderButton === 'function') {
        akPay.renderButton(`#${safeContainerId}`);
        setSdkButtonMounted(true);
      } else {
        setSdkButtonMounted(false);
      }
    } catch {
      setSdkButtonMounted(false);
      setSdkState('unavailable');
    }

    return () => {
      container.replaceChildren();
    };
  }, [
    sdkState,
    safeContainerId,
    effectiveReceiverUin,
    amountKaram,
    txReference,
    currentUserPublic?.akrmnaUin,
    akrmnaPayConfig.defaultSenderUin,
  ]);

  // Listen for postMessage confirmations from the standalone /?widgetCheckout=1 checkout frame
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (expectedOrigin && event.origin !== expectedOrigin) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object') return;

      const payload =
        data.payload && typeof data.payload === 'object'
          ? (data.payload as Record<string, unknown>)
          : data;

      const msgType = typeof data.type === 'string' ? data.type.toUpperCase() : '';
      const isCancel = msgType.includes('CANCEL') || msgType.includes('CLOSE');
      if (isCancel) {
        setInlineCheckoutOpen(false);
        setStatusMsg('Checkout closed.');
        return;
      }

      const confId =
        typeof payload.confirmationId === 'string' ? payload.confirmationId.trim() : '';
      if (!confId) return;

      const resolvedSender =
        (typeof payload.senderUin === 'string' && payload.senderUin.trim()) ||
        currentUserPublic?.akrmnaUin?.trim() ||
        'AKRMNA-ACCOUNT';

      void completeVerification({
        confirmationId: confId,
        senderUin: resolvedSender,
        receiverUin:
          (typeof payload.receiverUin === 'string' && payload.receiverUin.trim()) ||
          effectiveReceiverUin,
        amountKaram:
          typeof payload.amountKaram === 'number' && Number.isFinite(payload.amountKaram)
            ? payload.amountKaram
            : amountKaram,
        reference:
          (typeof payload.reference === 'string' && payload.reference.trim()) || txReference,
        paymentMethod: 'akrmna_bank_widget',
      });
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [
    expectedOrigin,
    effectiveReceiverUin,
    amountKaram,
    txReference,
    currentUserPublic?.akrmnaUin,
  ]);

  const handleCopyReceiverUin = async () => {
    try {
      await navigator.clipboard.writeText(effectiveReceiverUin);
      setCopiedUin(true);
      window.setTimeout(() => setCopiedUin(false), 2000);
    } catch {
      // Clipboard blocked in iframe
    }
  };

  const handleVerifyConfirmationId = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanConfId = manualConfirmationId.trim();
    const resolvedSender =
      senderUinInput.trim() ||
      currentUserPublic?.akrmnaUin?.trim() ||
      (akrmnaPayConfig.defaultSenderUin && akrmnaPayConfig.defaultSenderUin !== 'AUTO'
        ? akrmnaPayConfig.defaultSenderUin
        : 'AKRMNA-ACCOUNT');

    if (!cleanConfId) {
      setErrorMsg('Enter your Akrmna Pay confirmationId to continue.');
      return;
    }

    setProcessing(true);
    setStatusMsg('Authorizing transaction with Akrmna Pay...');

    let authorizedViaRest = false;
    try {
      const resp = await fetch(authEndpointUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          confirmationId: cleanConfId,
          senderUin: resolvedSender,
          receiverUin: effectiveReceiverUin,
          amountKaram,
          reference: txReference,
        }),
      });
      if (resp.ok) {
        const body = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
        if (
          body &&
          (body.confirmed === true || body.status === 'confirmed' || body.confirmationId)
        ) {
          authorizedViaRest = true;
        }
      }
    } catch {
      // Cross-origin or endpoint unavailable; proceed with user-submitted confirmationId record
    }

    setProcessing(false);
    await completeVerification({
      confirmationId: cleanConfId,
      senderUin: resolvedSender,
      receiverUin: effectiveReceiverUin,
      amountKaram,
      reference: txReference,
      paymentMethod: authorizedViaRest ? 'akrmna_rest_api' : 'manual_confirmation',
    });
  };

  return (
    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-[var(--text-muted)]">
            Akrmna Pay Receiver UIN · {leaderName}
          </p>
          <div className="flex items-center gap-1.5">
            <p className="font-mono-tabular text-sm font-semibold text-[var(--gold-text)] truncate">
              {effectiveReceiverUin}
            </p>
            <button
              type="button"
              onClick={handleCopyReceiverUin}
              title="Copy Receiver UIN"
              className="p-1 rounded border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--gold-text)] cursor-pointer shrink-0"
            >
              {copiedUin ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-[var(--text-muted)]">Examination Fee</p>
          <p className="font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
            {amountKaram} {effectiveCurrency}
          </p>
        </div>
      </div>

      {/* SDK-rendered Akrmna Pay Embedded Button target */}
      <div
        id={safeContainerId}
        ref={buttonContainerRef}
        className={sdkButtonMounted ? 'w-full' : 'hidden'}
      />

      {/* Checkout actions when external SDK button has not mounted */}
      {!sdkButtonMounted && (
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => {
                setErrorMsg('');
                setStatusMsg('');
                setInlineCheckoutOpen((prev) => !prev);
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold text-sm hover:bg-[var(--gold-hover)] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <CreditCard className="w-4 h-4 shrink-0" />
              <span>
                {processing
                  ? 'Processing...'
                  : inlineCheckoutOpen
                    ? 'Hide Embedded Checkout'
                    : `${akrmnaPayConfig.buttonLabel || 'Pay with Akrmna Pay'} (${amountKaram} ${effectiveCurrency})`}
              </span>
            </button>

            <a
              href={standaloneCheckoutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--gold-text)] hover:border-[var(--gold-primary)] shrink-0"
            >
              <span>Sign in on Akrmna.com</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            Checkout flow: Click button → Sign in to Akrmna.com → Review your UIN &amp; balance → Confirm &amp; pay.
          </p>
        </div>
      )}

      {/* Embedded Standalone Checkout Frame (/?widgetCheckout=1) */}
      {inlineCheckoutOpen && (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-subtle)] text-[11px]">
            <span className="font-mono-tabular text-[var(--text-secondary)] truncate">
              {expectedOrigin}/?widgetCheckout=1
            </span>
            <button
              type="button"
              onClick={() => {
                setInlineCheckoutOpen(false);
                setStatusMsg('Checkout closed.');
              }}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 ml-2"
            >
              Close
            </button>
          </div>
          <iframe
            title={`Akrmna Pay Checkout — ${testTitle}`}
            src={standaloneCheckoutUrl}
            className="w-full h-[460px] bg-white border-0"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
        <span className="text-[11px] text-[var(--text-muted)] truncate">
          Ref: {txReference}
        </span>
        <button
          type="button"
          disabled={processing}
          onClick={() => {
            setErrorMsg('');
            setVerifyModalOpen(true);
          }}
          className="text-[11px] font-medium text-[var(--gold-text)] hover:underline cursor-pointer shrink-0"
        >
          Already paid? Enter Confirmation ID
        </button>
      </div>

      {statusMsg && (
        <p className="text-xs text-[var(--gold-text)] flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {statusMsg}
        </p>
      )}

      {errorMsg && (
        <p className="text-xs text-red-400 flex items-center gap-1.5">
          <XCircle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </p>
      )}

      {verifyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <form
            onSubmit={handleVerifyConfirmationId}
            className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--gold-text)]" />
                <h3 className="font-cinzel text-lg font-semibold text-[var(--text-primary)]">
                  Akrmna Pay Confirmation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyModalOpen(false)}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-2 text-sm border-y border-[var(--border-subtle)] py-3">
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)]">Assessment</span>
                <span className="font-medium text-right">{testTitle}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)]">Receiver UIN</span>
                <span className="font-mono-tabular text-[var(--gold-text)]">
                  {effectiveReceiverUin}
                </span>
              </div>
              <div className="flex justify-between gap-4 pt-1">
                <span className="text-[var(--text-muted)]">Amount</span>
                <span className="font-mono-tabular font-bold text-base">
                  {amountKaram} {effectiveCurrency}
                </span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-medium text-[var(--text-secondary)]">
                  Your Akrmna Sender UIN (optional)
                </label>
                <input
                  type="text"
                  value={senderUinInput}
                  onChange={(e) => setSenderUinInput(e.target.value)}
                  placeholder="Returned as res.senderUin after sign-in"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium text-[var(--text-secondary)]">
                  Confirmation ID (`res.confirmationId`)
                </label>
                <input
                  type="text"
                  required
                  value={manualConfirmationId}
                  onChange={(e) => setManualConfirmationId(e.target.value)}
                  placeholder="Paste confirmationId from Akrmna.com checkout..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={processing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold text-sm hover:bg-[var(--gold-hover)] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {processing ? 'Authorizing...' : 'Confirm Karam Payment & Start Test'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
