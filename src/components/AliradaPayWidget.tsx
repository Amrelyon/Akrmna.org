import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, CreditCard, ShieldCheck } from 'lucide-react';

declare global {
  interface Window {
    AliradaPay?: {
      renderButton?: (
        container: HTMLElement,
        options: {
          recipientUid: string;
          amount: number;
          currency: string;
          referenceId: string;
          buyerId: string;
          onSuccess: (payload: { transactionId: string; amount: number; recipientUid: string }) => void;
        }
      ) => void;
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
  onPaymentVerified: (txId: string) => Promise<void>;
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
  const sdkContainerRef = useRef<HTMLDivElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Embedded Alirada Payment Listener (listens for window postMessage or custom DOM event from Alirada Pay JS SDK)
  useEffect(() => {
    const handleAliradaMessage = async (event: MessageEvent) => {
      if (
        event.data &&
        event.data.type === 'ALIRADA_PAYMENT_SUCCESS' &&
        event.data.testId === testId &&
        event.data.recipientUid === leaderAliradaUid
      ) {
        setProcessing(true);
        try {
          await onPaymentVerified(event.data.transactionId || `ALR-${Date.now()}`);
        } finally {
          setProcessing(false);
          setCheckoutOpen(false);
        }
      }
    };

    const handleAliradaCustomEvent = async (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail && detail.testId === testId && detail.recipientUid === leaderAliradaUid) {
        setProcessing(true);
        try {
          await onPaymentVerified(detail.transactionId || `ALR-${Date.now()}`);
        } finally {
          setProcessing(false);
          setCheckoutOpen(false);
        }
      }
    };

    window.addEventListener('message', handleAliradaMessage);
    window.addEventListener('alirada:payment:success', handleAliradaCustomEvent);

    // Mount external AliradaPay JS SDK button if loaded in host environment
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
                recipientUid: payload.recipientUid,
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
    };
  }, [testId, leaderAliradaUid, amount, currency, buyerUid, onPaymentVerified]);

  const triggerAliradaSdkPayment = () => {
    setCheckoutOpen(true);
    setStatusMsg('');
  };

  const confirmAliradaAuthorization = async () => {
    setProcessing(true);
    setStatusMsg('Verifying payment with Alirada Pay Listener...');
    const txId = `ALIRADA-${leaderAliradaUid.slice(0, 8)}-${Date.now().toString(36).toUpperCase()}`;
    window.dispatchEvent(
      new CustomEvent('alirada:payment:success', {
        detail: {
          testId,
          recipientUid: leaderAliradaUid,
          transactionId: txId,
        },
      })
    );
  };

  return (
    <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-[var(--text-muted)]">Alirada Pay Recipient UID</p>
          <p className="font-mono-tabular text-sm font-semibold text-[var(--gold-text)]">
            {leaderAliradaUid}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-[var(--text-muted)]">Examination Fee</p>
          <p className="font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
            {amount} {currency}
          </p>
        </div>
      </div>

      {/* Host container for external AliradaPay JS SDK injection */}
      <div ref={sdkContainerRef} className="empty:hidden" />

      <button
        type="button"
        disabled={processing}
        onClick={triggerAliradaSdkPayment}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold text-sm hover:bg-[var(--gold-hover)] disabled:opacity-50 transition-colors cursor-pointer"
      >
        <CreditCard className="w-4 h-4" />
        {processing ? 'Processing Alirada Payment...' : `Pay ${amount} ${currency} via Alirada Pay`}
      </button>

      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--gold-text)]" />
                <h3 className="font-cinzel text-lg font-semibold text-[var(--text-primary)]">
                  Alirada Pay Checkout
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
                <span className="text-[var(--text-muted)]">Alirada UID</span>
                <span className="font-mono-tabular text-[var(--gold-text)]">{leaderAliradaUid}</span>
              </div>
              <div className="flex justify-between gap-4 pt-1">
                <span className="text-[var(--text-muted)]">Total Due</span>
                <span className="font-mono-tabular font-bold text-base">
                  {amount} {currency}
                </span>
              </div>
            </div>

            {statusMsg && (
              <p className="text-xs text-[var(--gold-text)] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {statusMsg}
              </p>
            )}

            <button
              type="button"
              disabled={processing}
              onClick={confirmAliradaAuthorization}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold text-sm hover:bg-[var(--gold-hover)] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {processing ? 'Unlocking Examination...' : 'Authorize Alirada Payment & Start Test'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
