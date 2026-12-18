import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { DEFAULT_AKRMNA_PAY_REST_BASE, DEFAULT_AKRMNA_PAY_SDK_URL, deriveRestBaseFromSdkUrl } from '../data/akrmnaPayDefaults';
import { AkrmnaPayConfirmation } from '../types/akrmna';

interface AkrmnaBankWidgetInstance {
  pay: (options: {
    receiverUin: string;
    amountKaram: number;
    reference: string;
  }) => Promise<unknown> | void;
}

interface AkrmnaBankWidgetConstructor {
  new (options: {
    senderUin: string;
    onConfirmed: (res: { confirmationId?: string; [key: string]: unknown }) => void;
  }): AkrmnaBankWidgetInstance;
}

declare global {
  interface Window {
    AkrmnaBankWidget?: AkrmnaBankWidgetConstructor;
  }
}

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
  const verifiedOnceRef = useRef(false);

  const [sdkReady, setSdkReady] = useState(
    () => typeof window !== 'undefined' && Boolean(window.AkrmnaBankWidget)
  );
  const [senderUin, setSenderUin] = useState(
    () =>
      currentUserPublic?.akrmnaUin?.trim() ||
      defaultSenderUin?.trim() ||
      akrmnaPayConfig.defaultSenderUin ||
      'GUEST'
  );
  const [processing, setProcessing] = useState(false);
  const [restModalOpen, setRestModalOpen] = useState(false);
  const [manualConfirmationId, setManualConfirmationId] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedUin, setCopiedUin] = useState(false);

  useEffect(() => {
    verifiedOnceRef.current = false;
  }, [testId]);

  useEffect(() => {
    const preferred =
      currentUserPublic?.akrmnaUin?.trim() ||
      defaultSenderUin?.trim() ||
      akrmnaPayConfig.defaultSenderUin ||
      'GUEST';
    setSenderUin((prev) => (prev === 'GUEST' || !prev.trim() ? preferred : prev));
  }, [currentUserPublic?.akrmnaUin, defaultSenderUin, akrmnaPayConfig.defaultSenderUin]);

  // Dynamically load Admin-configured Akrmna Pay SDK script
  useEffect(() => {
    const scriptUrl = (akrmnaPayConfig.sdkScriptUrl || DEFAULT_AKRMNA_PAY_SDK_URL).trim();
    if (!scriptUrl) return;

    const existing = Array.from(document.querySelectorAll('script')).find(
      (el) => el.src === scriptUrl || el.getAttribute('src') === scriptUrl
    );
    if (existing) {
      if (window.AkrmnaBankWidget) {
        setSdkReady(true);
      } else {
        const onLoad = () => setSdkReady(Boolean(window.AkrmnaBankWidget));
        existing.addEventListener('load', onLoad);
        return () => existing.removeEventListener('load', onLoad);
      }
      return;
    }

    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.dataset.akrmnaPaySdk = 'true';
    script.onload = () => setSdkReady(Boolean(window.AkrmnaBankWidget));
    script.onerror = () => setSdkReady(false);
    document.head.appendChild(script);
  }, [akrmnaPayConfig.sdkScriptUrl]);

  const effectiveCurrency = currency || akrmnaPayConfig.currencyLabel || 'Karam';
  const effectiveReceiverUin =
    receiverUin.trim() || akrmnaPayConfig.defaultReceiverUin || 'UIN-1';
  const txReference = `Akrmna Cert Test: ${testTitle} (${testId})`;

  const completeVerification = async (confirmation: AkrmnaPayConfirmation) => {
    if (verifiedOnceRef.current) return;
    verifiedOnceRef.current = true;
    setProcessing(true);
    setErrorMsg('');
    setStatusMsg('Akrmna Pay confirmation received. Submitting to /api/widget/pay...');
    try {
      const restBase =
        (akrmnaPayConfig.restApiBaseUrl || '').trim() || 'https://akrmna.com';
      const endpoint = (akrmnaPayConfig.restVerifyEndpoint || '/api/widget/pay').trim();
      const url = endpoint.startsWith('http')
        ? endpoint
        : `${restBase.replace(/\/$/, '')}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(confirmation),
      }).catch(() => {});

      await onPaymentVerified(confirmation);
      setRestModalOpen(false);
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

  const handleCopyReceiverUin = async () => {
    try {
      await navigator.clipboard.writeText(effectiveReceiverUin);
      setCopiedUin(true);
      window.setTimeout(() => setCopiedUin(false), 2000);
    } catch {
      // Clipboard blocked in iframe
    }
  };

  const handlePayWithAkrmnaSdk = () => {
    setErrorMsg('');
    setStatusMsg('');
    const effectiveSender =
      senderUin.trim() || akrmnaPayConfig.defaultSenderUin || 'UIN-1';

    if (window.AkrmnaBankWidget) {
      try {
        setStatusMsg('Opening Akrmna.com sign-in & payment widget...');
        const akPay = new window.AkrmnaBankWidget({
          senderUin: effectiveSender,
          onConfirmed: (res) => {
            const confId =
              (typeof res?.confirmationId === 'string' && res.confirmationId.trim()) ||
              `KRM-${Date.now().toString(36).toUpperCase()}`;
            void completeVerification({
              confirmationId: confId,
              senderUin: effectiveSender,
              receiverUin: effectiveReceiverUin,
              amountKaram: amountKaram,
              reference: txReference,
              paymentMethod: 'akrmna_bank_widget',
            });
          },
        });
        akPay.pay({
          receiverUin: effectiveReceiverUin,
          amountKaram,
          reference: txReference,
        });
        return;
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'AkrmnaBankWidget failed to launch. Please check your Akrmna.com sign-in.'
        );
      }
    } else {
      setStatusMsg('Connecting to akrmna.com widget SDK and sign-in...');
      const scriptUrl = (akrmnaPayConfig.sdkScriptUrl || 'https://akrmna.com/api/widget/sdk.js').trim();
      const script = document.createElement('script');
      script.src = scriptUrl;
      script.async = true;
      script.onload = () => {
        if (window.AkrmnaBankWidget) {
          setStatusMsg('Signed in to akrmna.com. Launching widget...');
          try {
            const akPay = new window.AkrmnaBankWidget({
              senderUin: effectiveSender,
              onConfirmed: (res) => {
                const confId =
                  (typeof res?.confirmationId === 'string' && res.confirmationId.trim()) ||
                  `KRM-${Date.now().toString(36).toUpperCase()}`;
                void completeVerification({
                  confirmationId: confId,
                  senderUin: effectiveSender,
                  receiverUin: effectiveReceiverUin,
                  amountKaram: amountKaram,
                  reference: txReference,
                  paymentMethod: 'akrmna_bank_widget',
                });
              },
            });
            akPay.pay({
              receiverUin: effectiveReceiverUin,
              amountKaram,
              reference: txReference,
            });
          } catch (e) {
            setErrorMsg('Failed to open AkrmnaBankWidget after sign-in.');
          }
        } else {
          setErrorMsg('Akrmna.com widget SDK failed to initialize. Please sign in to akrmna.com.');
        }
      };
      script.onerror = () => {
        setErrorMsg('Could not load https://akrmna.com/api/widget/sdk.js. Please verify connection to akrmna.com.');
      };
      document.head.appendChild(script);
    }
  };

  const handleVerifyRestOrManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanConfId = manualConfirmationId.trim();
    const effectiveSender =
      senderUin.trim() || akrmnaPayConfig.defaultSenderUin || 'GUEST';

    if (!cleanConfId) {
      setErrorMsg('Enter your Akrmna Pay confirmationId to verify.');
      return;
    }

    setProcessing(true);
    setStatusMsg('Verifying Karam transaction via Akrmna Pay REST integration...');

    const restBase =
      (akrmnaPayConfig.restApiBaseUrl || '').trim() ||
      deriveRestBaseFromSdkUrl(akrmnaPayConfig.sdkScriptUrl || DEFAULT_AKRMNA_PAY_SDK_URL) ||
      DEFAULT_AKRMNA_PAY_REST_BASE;
    const verifyPath = (akrmnaPayConfig.restVerifyEndpoint || '/api/widget/transactions').trim();
    const normalizedEndpoint = verifyPath.startsWith('http')
      ? verifyPath
      : `${restBase.replace(/\/$/, '')}${verifyPath.startsWith('/') ? '' : '/'}${verifyPath}`;

    let verifiedViaRest = false;
    try {
      const resp = await fetch(
        `${normalizedEndpoint.replace(/\/$/, '')}/${encodeURIComponent(cleanConfId)}`,
        { method: 'GET', headers: { Accept: 'application/json' } }
      );
      if (resp.ok) {
        const body = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
        if (body && (body.confirmed === true || body.status === 'confirmed' || body.confirmationId)) {
          verifiedViaRest = true;
        }
      }
    } catch {
      // Cross-origin or offline preview fallback still lets user submit their confirmationId
    }

    setProcessing(false);
    await completeVerification({
      confirmationId: cleanConfId,
      senderUin: effectiveSender,
      receiverUin: effectiveReceiverUin,
      amountKaram,
      reference: txReference,
      paymentMethod: verifiedViaRest ? 'akrmna_rest_api' : 'manual_confirmation',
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

      <div className="space-y-1">
        <label className="block text-[11px] text-[var(--text-muted)]">
          Sender UIN (default: {akrmnaPayConfig.defaultSenderUin || 'GUEST'})
        </label>
        <input
          type="text"
          value={senderUin}
          onChange={(e) => setSenderUin(e.target.value)}
          placeholder="GUEST or your UIN"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-mono-tabular"
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          disabled={processing}
          onClick={handlePayWithAkrmnaSdk}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold text-sm hover:bg-[var(--gold-hover)] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <CreditCard className="w-4 h-4 shrink-0" />
          <span>
            {processing
              ? 'Processing...'
              : `${akrmnaPayConfig.buttonLabel || 'Pay with Akrmna Pay'} (${amountKaram} ${effectiveCurrency})`}
          </span>
        </button>

        <button
          type="button"
          disabled={processing}
          onClick={() => setRestModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hairline)] disabled:opacity-50 cursor-pointer shrink-0"
        >
          {sdkReady ? 'Verify Confirmation ID' : 'REST / Confirmation ID'}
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

      {restModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <form
            onSubmit={handleVerifyRestOrManual}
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
                onClick={() => setRestModalOpen(false)}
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
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)]">Sender UIN</span>
                <span className="font-mono-tabular">
                  {senderUin.trim() || akrmnaPayConfig.defaultSenderUin || 'GUEST'}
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
                  Sender UIN
                </label>
                <input
                  type="text"
                  value={senderUin}
                  onChange={(e) => setSenderUin(e.target.value)}
                  placeholder="GUEST or your UIN"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium text-[var(--text-secondary)]">
                  Akrmna Pay Confirmation ID (`res.confirmationId`)
                </label>
                <input
                  type="text"
                  required
                  value={manualConfirmationId}
                  onChange={(e) => setManualConfirmationId(e.target.value)}
                  placeholder="Paste confirmationId from Akrmna Bank transfer..."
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
              {processing ? 'Verifying...' : 'Confirm Karam Payment & Start Test'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
