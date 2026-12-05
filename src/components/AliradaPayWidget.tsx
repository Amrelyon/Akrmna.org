import React, { useEffect, useRef, useState } from 'react';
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
import { AliradaWidgetTriggerPayload } from '../types/akrmna';

declare global {
  interface Window {
    AliradaPayWidget?: {
      open?: (options: {
        widgetCode: string;
        previewToken: string;
        autoRedirect?: boolean;
        onSuccess?: (tx: Record<string, unknown>) => void;
        onTrigger?: (trg: AliradaWidgetTriggerPayload) => void;
      }) => void;
    };
    AliradaPay?: {
      renderButton?: (
        container: HTMLElement,
        options: {
          recipientUid: string;
          amount: number;
          currency: string;
          referenceId: string;
          buyerId: string;
          onSuccess: (payload: {
            transactionId: string;
            amount: number;
            recipientUid: string;
          }) => void;
        }
      ) => void;
      openCheckout?: (options: {
        recipientUid: string;
        amount: number;
        currency: string;
        referenceId: string;
        buyerId: string;
        onSuccess?: (payload: { transactionId: string; recipientUid: string }) => void;
      }) => void;
    };
  }
}

interface AliradaPayWidgetProps {
  leaderName: string;
  leaderAliradaUid: string;
  testId: string;
  testTitle: string;
  amount: number;
  currency: string;
  buyerUid: string;
  onPaymentVerified: (
    txId: string,
    triggerPayload?: AliradaWidgetTriggerPayload
  ) => Promise<void>;
}

export const AliradaPayWidget: React.FC<AliradaPayWidgetProps> = ({
  leaderName,
  leaderAliradaUid,
  testId,
  testTitle,
  amount,
  currency,
  buyerUid,
  onPaymentVerified,
}) => {
  const { aliradaConfig } = useApp();
  const sdkContainerRef = useRef<HTMLDivElement | null>(null);
  const verifiedOnceRef = useRef(false);

  const [sdkReady, setSdkReady] = useState(
    () => typeof window !== 'undefined' && Boolean(window.AliradaPayWidget?.open)
  );
  const [processing, setProcessing] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [payerAliradaUid, setPayerAliradaUid] = useState('');
  const [manualTxRef, setManualTxRef] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);

  useEffect(() => {
    verifiedOnceRef.current = false;
  }, [testId]);

  // Ensure configured Alirada C2P SDK script is injected dynamically if admin updated URL
  useEffect(() => {
    const scriptUrl = (aliradaConfig.sdkScriptUrl || 'https://alirada.com/c2p-sdk.js').trim();
    if (!scriptUrl) return;

    const existing = Array.from(document.querySelectorAll('script')).find(
      (el) => el.src === scriptUrl || el.getAttribute('src') === scriptUrl
    );
    if (existing) {
      if (window.AliradaPayWidget?.open) {
        setSdkReady(true);
      } else {
        const onExistingLoad = () => setSdkReady(Boolean(window.AliradaPayWidget?.open));
        existing.addEventListener('load', onExistingLoad);
        return () => existing.removeEventListener('load', onExistingLoad);
      }
      return;
    }

    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.dataset.aliradaC2pSdk = 'true';
    script.onload = () => setSdkReady(Boolean(window.AliradaPayWidget?.open));
    script.onerror = () => setSdkReady(false);
    document.head.appendChild(script);
  }, [aliradaConfig.sdkScriptUrl]);

  // Alirada Payment Listener for Trigger (ALIRADA_WIDGET_TRIGGER + legacy custom/message listeners)
  useEffect(() => {
    const completeVerification = async (
      txId: string,
      triggerPayload?: AliradaWidgetTriggerPayload
    ) => {
      if (verifiedOnceRef.current) return;
      verifiedOnceRef.current = true;
      setProcessing(true);
      setErrorMsg('');
      setStatusMsg('Alirada trigger received. Recording transaction and unlocking test...');
      try {
        await onPaymentVerified(txId, triggerPayload);
        setCheckoutOpen(false);

        const redirectTarget =
          (aliradaConfig.customRedirectUrl || '').trim() ||
          (triggerPayload?.redirect_url || '').trim();
        if (
          aliradaConfig.autoRedirect !== false &&
          redirectTarget &&
          /^https?:\/\//i.test(redirectTarget) &&
          redirectTarget !== window.location.href
        ) {
          window.location.href = redirectTarget;
        }
      } catch (err) {
        verifiedOnceRef.current = false;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to record Alirada payment verification. Please try again.'
        );
        setStatusMsg('');
      } finally {
        setProcessing(false);
      }
    };

    const handleAliradaMessage = async (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      // Official Alirada C2P Trigger Listener: event.data.type === 'ALIRADA_WIDGET_TRIGGER'
      if (data.type === 'ALIRADA_WIDGET_TRIGGER') {
        const p: AliradaWidgetTriggerPayload = data.payload || {};
        const resolvedTx =
          (p.tx_id && String(p.tx_id).trim()) ||
          `ALR-${Date.now().toString(36).toUpperCase()}`;
        await completeVerification(resolvedTx, {
          tx_id: resolvedTx,
          service_type: p.service_type,
          client_uid: p.client_uid,
          target_uid: p.target_uid || leaderAliradaUid,
          points: typeof p.points === 'number' ? p.points : Number(p.points) || undefined,
          trigger_mode: p.trigger_mode,
          redirect_url: p.redirect_url,
          client_info: p.client_info,
        });
        return;
      }

      if (
        (data.type === 'ALIRADA_PAYMENT_SUCCESS' || data.event === 'alirada.payment.success') &&
        (!data.testId || data.testId === testId) &&
        (!data.recipientUid || data.recipientUid === leaderAliradaUid)
      ) {
        await completeVerification(
          data.transactionId || `ALR-${Date.now().toString(36).toUpperCase()}`,
          {
            tx_id: data.transactionId,
            client_uid: data.payerUid || buyerUid,
            target_uid: data.recipientUid || leaderAliradaUid,
            trigger_mode: 'postmessage_legacy',
          }
        );
      }
    };

    const handleAliradaCustomEvent = async (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (
        detail &&
        (!detail.testId || detail.testId === testId) &&
        (!detail.recipientUid || detail.recipientUid === leaderAliradaUid)
      ) {
        const tx = detail.transactionId || `ALR-${Date.now().toString(36).toUpperCase()}`;
        await completeVerification(tx, {
          tx_id: tx,
          client_uid: detail.payerUid || buyerUid,
          target_uid: detail.recipientUid || leaderAliradaUid,
          trigger_mode: detail.triggerMode || 'custom_event',
        });
      }
    };

    window.addEventListener('message', handleAliradaMessage);
    window.addEventListener('alirada:payment:success', handleAliradaCustomEvent);
    document.addEventListener('aliradaPaymentSuccess', handleAliradaCustomEvent);

    const params = new URLSearchParams(window.location.search);
    const urlTx = params.get('alirada_tx');
    const urlTestId = params.get('testId');
    if (urlTx && urlTestId === testId) {
      void completeVerification(urlTx, {
        tx_id: urlTx,
        client_uid: buyerUid,
        target_uid: leaderAliradaUid,
        trigger_mode: 'url_callback',
      });
    }

    if (sdkContainerRef.current && window.AliradaPay?.renderButton) {
      sdkContainerRef.current.innerHTML = '';
      window.AliradaPay.renderButton(sdkContainerRef.current, {
        recipientUid: leaderAliradaUid,
        amount,
        currency,
        referenceId: testId,
        buyerId: buyerUid,
        onSuccess: (payload) => {
          window.dispatchEvent(
            new CustomEvent('alirada:payment:success', {
              detail: {
                testId,
                recipientUid: payload.recipientUid || leaderAliradaUid,
                transactionId: payload.transactionId,
              },
            })
          );
        },
      });
    }

    return () => {
      window.removeEventListener('message', handleAliradaMessage);
      window.removeEventListener('alirada:payment:success', handleAliradaCustomEvent);
      document.removeEventListener('aliradaPaymentSuccess', handleAliradaCustomEvent);
    };
  }, [
    testId,
    leaderAliradaUid,
    amount,
    currency,
    buyerUid,
    aliradaConfig.autoRedirect,
    aliradaConfig.customRedirectUrl,
    onPaymentVerified,
  ]);

  const handleCopyRecipientUid = async () => {
    try {
      await navigator.clipboard.writeText(leaderAliradaUid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Clipboard blocked in iframe
    }
  };

  const openProgrammaticAliradaWidget = () => {
    setErrorMsg('');
    setStatusMsg('');

    if (window.AliradaPayWidget?.open) {
      window.AliradaPayWidget.open({
        widgetCode: aliradaConfig.widgetCode,
        previewToken: aliradaConfig.dataGwp,
        autoRedirect: aliradaConfig.autoRedirect ?? true,
        onSuccess: (tx) => {
          const txId =
            (typeof tx?.tx_id === 'string' && tx.tx_id) ||
            (typeof tx?.transactionId === 'string' && tx.transactionId) ||
            `ALR-${Date.now().toString(36).toUpperCase()}`;
          window.postMessage(
            {
              type: 'ALIRADA_WIDGET_TRIGGER',
              payload: {
                tx_id: txId,
                service_type: typeof tx?.service_type === 'string' ? tx.service_type : 'p2p_transfer',
                client_uid: typeof tx?.client_uid === 'string' ? tx.client_uid : buyerUid,
                target_uid: typeof tx?.target_uid === 'string' ? tx.target_uid : leaderAliradaUid,
                points: typeof tx?.points === 'number' ? tx.points : undefined,
                trigger_mode: 'sdk_onSuccess',
                redirect_url: typeof tx?.redirect_url === 'string' ? tx.redirect_url : undefined,
                client_info: tx,
              },
            },
            '*'
          );
        },
        onTrigger: (trg) => {
          window.postMessage(
            {
              type: 'ALIRADA_WIDGET_TRIGGER',
              payload: {
                ...trg,
                target_uid: trg?.target_uid || leaderAliradaUid,
                trigger_mode: trg?.trigger_mode || 'sdk_onTrigger',
              },
            },
            '*'
          );
        },
      });
      return;
    }

    if (window.AliradaPay?.openCheckout) {
      window.AliradaPay.openCheckout({
        recipientUid: leaderAliradaUid,
        amount,
        currency,
        referenceId: testId,
        buyerId: buyerUid,
        onSuccess: (payload) => {
          window.dispatchEvent(
            new CustomEvent('alirada:payment:success', {
              detail: {
                testId,
                recipientUid: payload.recipientUid || leaderAliradaUid,
                transactionId: payload.transactionId,
              },
            })
          );
        },
      });
      return;
    }

    setCheckoutOpen(true);
  };

  const confirmFallbackAuthorization = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setProcessing(true);
    setStatusMsg('Recording Alirada transfer authorization...');

    const cleanRef = manualTxRef.trim();
    const txId =
      cleanRef ||
      `ALR-${leaderAliradaUid.replace(/[^A-Z0-9]/gi, '').slice(0, 6)}-${Date.now()
        .toString(36)
        .toUpperCase()}`;

    window.postMessage(
      {
        type: 'ALIRADA_WIDGET_TRIGGER',
        payload: {
          tx_id: txId,
          service_type: 'p2p_transfer',
          client_uid: payerAliradaUid.trim() || buyerUid,
          target_uid: leaderAliradaUid,
          trigger_mode: 'manual_reference',
        },
      },
      '*'
    );
  };

  return (
    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-[var(--text-muted)]">
            Alirada Pay Recipient UID · Widget {aliradaConfig.widgetCode}
          </p>
          <div className="flex items-center gap-1.5">
            <p className="font-mono-tabular text-sm font-semibold text-[var(--gold-text)] truncate">
              {leaderAliradaUid}
            </p>
            <button
              type="button"
              onClick={handleCopyRecipientUid}
              title="Copy Alirada UID"
              className="p-1 rounded border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--gold-text)] cursor-pointer shrink-0"
            >
              {copiedUid ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-[var(--text-muted)]">Examination Fee</p>
          <p className="font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
            {amount} {currency}
          </p>
        </div>
      </div>

      <div ref={sdkContainerRef} className="empty:hidden" />

      {/* Declarative Alirada C2P SDK Button + Programmatic / Manual Trigger */}
      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          data-alirada-widget={aliradaConfig.widgetCode}
          data-gwp={aliradaConfig.dataGwp}
          disabled={processing}
          onClick={!sdkReady ? openProgrammaticAliradaWidget : undefined}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold text-sm hover:bg-[var(--gold-hover)] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <CreditCard className="w-4 h-4 shrink-0" />
          <span>{processing ? 'Processing...' : aliradaConfig.buttonLabel || 'Quick Pay with Alirada'}</span>
        </button>

        {sdkReady && (
          <button
            type="button"
            disabled={processing}
            onClick={openProgrammaticAliradaWidget}
            title="Open Alirada Widget Programmatically"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[var(--gold-text)] hover:border-[var(--gold-primary)] disabled:opacity-50 cursor-pointer shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Widget
          </button>
        )}

        <button
          type="button"
          disabled={processing}
          onClick={() => setCheckoutOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hairline)] disabled:opacity-50 cursor-pointer shrink-0"
        >
          Enter TX Ref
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

      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <form
            onSubmit={confirmFallbackAuthorization}
            className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--gold-text)]" />
                <h3 className="font-cinzel text-lg font-semibold text-[var(--text-primary)]">
                  Alirada Pay Verification
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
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
                <span className="text-[var(--text-muted)]">Leader</span>
                <span className="font-medium text-right">{leaderName}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-muted)]">Target Alirada UID</span>
                <span className="font-mono-tabular text-[var(--gold-text)]">{leaderAliradaUid}</span>
              </div>
              <div className="flex justify-between gap-4 pt-1">
                <span className="text-[var(--text-muted)]">Fee</span>
                <span className="font-mono-tabular font-bold text-base">
                  {amount} {currency}
                </span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-medium text-[var(--text-secondary)]">
                  Your Alirada Client UID
                </label>
                <input
                  type="text"
                  value={payerAliradaUid}
                  onChange={(e) => setPayerAliradaUid(e.target.value)}
                  placeholder="Enter your Alirada wallet UID (e.g. UID-123)..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium text-[var(--text-secondary)]">
                  Alirada Transaction ID (tx_id)
                </label>
                <input
                  type="text"
                  value={manualTxRef}
                  onChange={(e) => setManualTxRef(e.target.value)}
                  placeholder="Paste Alirada tx_id or leave blank to auto-generate"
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
              {processing ? 'Unlocking Examination...' : 'Verify Alirada Payment & Start Test'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
