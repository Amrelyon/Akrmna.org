import React, { useEffect, useMemo, useState } from 'react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import {
  Check,
  Code2,
  Copy,
  CreditCard,
  Plus,
  Receipt,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { db, FOUNDER_EMAIL, handleFirestoreError, OperationType } from '../firebase';
import { useApp } from '../contexts/AppContext';
import {
  buildAkrmnaPayCodeSnippet,
  buildAuthorizationEndpointUrl,
  buildStandaloneCheckoutUrl,
  DEFAULT_AKRMNA_PAY_AUTH_ENDPOINT,
  DEFAULT_AKRMNA_PAY_CONFIG,
  deriveRestBaseFromSdkUrl,
  parseAkrmnaPayCodeSnippet,
} from '../data/akrmnaPayDefaults';

type AdminTab = 'akrmna_pay' | 'admins' | 'payments';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AdminPanelPage: React.FC = () => {
  const {
    firebaseUser,
    isFounderAdmin,
    isPlatformAdmin,
    admins,
    akrmnaPayConfig,
    testPayments,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('akrmna_pay');

  // Akrmna Pay config form state
  const [sdkScriptUrl, setSdkScriptUrl] = useState(akrmnaPayConfig.sdkScriptUrl);
  const [restApiBaseUrl, setRestApiBaseUrl] = useState(
    akrmnaPayConfig.restApiBaseUrl || deriveRestBaseFromSdkUrl(akrmnaPayConfig.sdkScriptUrl)
  );
  const [restVerifyEndpoint, setRestVerifyEndpoint] = useState(
    akrmnaPayConfig.restVerifyEndpoint || DEFAULT_AKRMNA_PAY_AUTH_ENDPOINT
  );
  const [defaultSenderUin, setDefaultSenderUin] = useState(
    akrmnaPayConfig.defaultSenderUin || 'AUTO'
  );
  const [defaultReceiverUin, setDefaultReceiverUin] = useState(
    akrmnaPayConfig.defaultReceiverUin || 'UIN-1'
  );
  const [buttonLabel, setButtonLabel] = useState(
    akrmnaPayConfig.buttonLabel || 'Pay with Akrmna Pay'
  );
  const [currencyLabel, setCurrencyLabel] = useState(
    akrmnaPayConfig.currencyLabel || 'Karam'
  );
  const [previewAmountKaram, setPreviewAmountKaram] = useState(10);
  const [previewReference, setPreviewReference] = useState('Higher Law Certificate ');
  const [sdkCodeField, setSdkCodeField] = useState(() =>
    buildAkrmnaPayCodeSnippet(akrmnaPayConfig, {
      amountKaram: 10,
      reference: 'Higher Law Certificate ',
    })
  );
  const [savingConfig, setSavingConfig] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  // Admin email management state
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newCanConfigurePayments, setNewCanConfigurePayments] = useState(true);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [confirmRevokeEmail, setConfirmRevokeEmail] = useState<string | null>(null);

  useEffect(() => {
    setSdkScriptUrl(akrmnaPayConfig.sdkScriptUrl);
    setRestApiBaseUrl(
      akrmnaPayConfig.restApiBaseUrl || deriveRestBaseFromSdkUrl(akrmnaPayConfig.sdkScriptUrl)
    );
    setRestVerifyEndpoint(akrmnaPayConfig.restVerifyEndpoint || DEFAULT_AKRMNA_PAY_AUTH_ENDPOINT);
    setDefaultSenderUin(akrmnaPayConfig.defaultSenderUin || 'AUTO');
    setDefaultReceiverUin(akrmnaPayConfig.defaultReceiverUin || 'UIN-1');
    setButtonLabel(akrmnaPayConfig.buttonLabel || 'Pay with Akrmna Pay');
    setCurrencyLabel(akrmnaPayConfig.currencyLabel || 'Karam');
    setSdkCodeField(
      buildAkrmnaPayCodeSnippet(akrmnaPayConfig, {
        amountKaram: 10,
        reference: 'Higher Law Certificate ',
      })
    );
  }, [akrmnaPayConfig]);

  const sortedPayments = useMemo(
    () => testPayments.slice().sort((a, b) => b.paidAt.localeCompare(a.paidAt)),
    [testPayments]
  );

  const generatedLiveSnippet = useMemo(
    () =>
      buildAkrmnaPayCodeSnippet(
        {
          sdkScriptUrl,
          defaultSenderUin,
          defaultReceiverUin,
        },
        {
          amountKaram: previewAmountKaram,
          reference: previewReference,
        }
      ),
    [sdkScriptUrl, defaultSenderUin, defaultReceiverUin, previewAmountKaram, previewReference]
  );

  const liveCheckoutUrl = useMemo(
    () =>
      buildStandaloneCheckoutUrl(
        { sdkScriptUrl, restApiBaseUrl },
        {
          receiverUin: defaultReceiverUin,
          amountKaram: previewAmountKaram,
          reference: previewReference,
        }
      ),
    [sdkScriptUrl, restApiBaseUrl, defaultReceiverUin, previewAmountKaram, previewReference]
  );

  const liveAuthEndpointUrl = useMemo(
    () => buildAuthorizationEndpointUrl({ sdkScriptUrl, restApiBaseUrl, restVerifyEndpoint }),
    [sdkScriptUrl, restApiBaseUrl, restVerifyEndpoint]
  );

  if (!firebaseUser || !isPlatformAdmin) {
    return (
      <div className="max-w-xl mx-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
        <Shield className="w-10 h-10 text-[var(--gold-text)] mx-auto" />
        <h2 className="font-cinzel text-xl font-bold text-[var(--text-primary)]">
          Platform Admin Panel
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Access is restricted to Founder ({FOUNDER_EMAIL}) and authorized administrators added by email.
        </p>
      </div>
    );
  }

  const handleApplyCodeField = () => {
    const raw = sdkCodeField.trim();
    if (!raw) {
      showToast('Enter Akrmna Pay JS SDK code first.');
      return;
    }
    const parsed = parseAkrmnaPayCodeSnippet(raw);
    if (
      !parsed.sdkScriptUrl &&
      !parsed.defaultSenderUin &&
      !parsed.defaultReceiverUin &&
      parsed.amountKaram === undefined &&
      parsed.reference === undefined
    ) {
      showToast('Could not detect SDK script src, receiverUin, amountKaram, or reference in code field.');
      return;
    }
    if (parsed.sdkScriptUrl) setSdkScriptUrl(parsed.sdkScriptUrl);
    if (parsed.restApiBaseUrl) setRestApiBaseUrl(parsed.restApiBaseUrl);
    if (parsed.defaultSenderUin) setDefaultSenderUin(parsed.defaultSenderUin);
    if (parsed.defaultReceiverUin) setDefaultReceiverUin(parsed.defaultReceiverUin);
    if (parsed.amountKaram !== undefined) setPreviewAmountKaram(parsed.amountKaram);
    if (parsed.reference !== undefined) setPreviewReference(parsed.reference);
    showToast('Extracted JS SDK & Embedded Checkout parameters. Click Save to publish.');
  };

  const handleSaveAkrmnaPayConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sdkScriptUrl.trim() || !defaultReceiverUin.trim()) {
      showToast('SDK Script URL and Default Receiver UIN are required.');
      return;
    }
    setSavingConfig(true);
    try {
      await setDoc(
        doc(db, 'platform_config', 'akrmna_pay'),
        {
          id: 'akrmna_pay',
          sdkScriptUrl: sdkScriptUrl.trim(),
          restApiBaseUrl: restApiBaseUrl.trim() || deriveRestBaseFromSdkUrl(sdkScriptUrl),
          restVerifyEndpoint: restVerifyEndpoint.trim() || DEFAULT_AKRMNA_PAY_AUTH_ENDPOINT,
          defaultSenderUin: defaultSenderUin.trim() || 'AUTO',
          defaultReceiverUin: defaultReceiverUin.trim(),
          buttonLabel: buttonLabel.trim() || 'Pay with Akrmna Pay',
          currencyLabel: currencyLabel.trim() || 'Karam',
          updatedByUid: firebaseUser.uid,
          updatedByEmail: (firebaseUser.email || '').toLowerCase(),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      showToast('Akrmna Pay JavaScript SDK & Embedded Checkout configuration saved platform-wide.');
    } catch (err) {
      showToast('Permission error or invalid Akrmna Pay configuration.');
      handleFirestoreError(err, OperationType.WRITE, 'platform_config/akrmna_pay');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetDefaults = () => {
    setSdkScriptUrl(DEFAULT_AKRMNA_PAY_CONFIG.sdkScriptUrl);
    setRestApiBaseUrl(DEFAULT_AKRMNA_PAY_CONFIG.restApiBaseUrl || '');
    setRestVerifyEndpoint(
      DEFAULT_AKRMNA_PAY_CONFIG.restVerifyEndpoint || DEFAULT_AKRMNA_PAY_AUTH_ENDPOINT
    );
    setDefaultSenderUin(DEFAULT_AKRMNA_PAY_CONFIG.defaultSenderUin);
    setDefaultReceiverUin(DEFAULT_AKRMNA_PAY_CONFIG.defaultReceiverUin);
    setButtonLabel(DEFAULT_AKRMNA_PAY_CONFIG.buttonLabel || 'Pay with Akrmna Pay');
    setCurrencyLabel(DEFAULT_AKRMNA_PAY_CONFIG.currencyLabel || 'Karam');
    setPreviewAmountKaram(10);
    setPreviewReference('Higher Law Certificate ');
    setSdkCodeField(
      buildAkrmnaPayCodeSnippet(DEFAULT_AKRMNA_PAY_CONFIG, {
        amountKaram: 10,
        reference: 'Higher Law Certificate ',
      })
    );
    showToast('Loaded default Akrmna Pay Embedded Checkout settings. Click Save to apply.');
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFounderAdmin) {
      showToast(`Only the Founder (${FOUNDER_EMAIL}) can add or remove administrators.`);
      return;
    }
    const emailLower = newAdminEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(emailLower)) {
      showToast('Enter a valid email address.');
      return;
    }
    if (emailLower === FOUNDER_EMAIL.toLowerCase()) {
      showToast(`${FOUNDER_EMAIL} is already the permanent Founder Admin.`);
      return;
    }

    setSavingAdmin(true);
    try {
      const now = new Date().toISOString();
      await setDoc(doc(db, 'admins', emailLower), {
        id: emailLower,
        email: emailLower,
        displayName: newAdminName.trim() || emailLower.split('@')[0],
        addedByUid: firebaseUser.uid,
        addedByEmail: (firebaseUser.email || FOUNDER_EMAIL).toLowerCase(),
        canConfigurePayments: newCanConfigurePayments,
        createdAt: now,
        updatedAt: now,
      });
      setNewAdminEmail('');
      setNewAdminName('');
      setNewCanConfigurePayments(true);
      showToast(`Admin access granted to ${emailLower}.`);
    } catch (err) {
      showToast('Unable to save admin email.');
      handleFirestoreError(err, OperationType.WRITE, `admins/${emailLower}`);
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleRevokeAdmin = async (emailLower: string) => {
    if (!isFounderAdmin) return;
    try {
      await deleteDoc(doc(db, 'admins', emailLower));
      setConfirmRevokeEmail(null);
      showToast(`Revoked admin access for ${emailLower}.`);
    } catch (err) {
      showToast('Unable to revoke admin.');
      handleFirestoreError(err, OperationType.DELETE, `admins/${emailLower}`);
    }
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(generatedLiveSnippet);
      setCopiedSnippet(true);
      window.setTimeout(() => setCopiedSnippet(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--gold-text)]">
            {isFounderAdmin ? 'Founder Control Console' : 'Delegated Platform Admin'}
            <span aria-hidden="true"> · </span>
            <span className="lowercase font-mono-tabular">{firebaseUser.email}</span>
          </p>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Platform Administration &amp; Akrmna Pay
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Adjust the Akrmna Pay JS SDK &amp; REST integration code field, configure Karam fee parameters, and manage administrator access by email.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('akrmna_pay')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'akrmna_pay'
                ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)]'
                : 'border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Akrmna Pay
          </button>
          <button
            type="button"
            onClick={() => setTab('admins')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'admins'
                ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)]'
                : 'border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Admins by Email ({admins.length + 1})
          </button>
          <button
            type="button"
            onClick={() => setTab('payments')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'payments'
                ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)]'
                : 'border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            Transactions ({sortedPayments.length})
          </button>
        </div>
      </div>

      {/* TAB 1: AKRMNA PAY CONFIGURATION */}
      {tab === 'akrmna_pay' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveAkrmnaPayConfig}
            className="xl:col-span-7 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <h3 className="font-cinzel text-lg font-bold text-[var(--gold-text)]">
                Akrmna Pay JS SDK &amp; REST Settings
              </h3>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--gold-text)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Akrmna Pay Defaults
              </button>
            </div>

            {/* Editable JS SDK & REST Code Field */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[var(--gold-text)]">
                  Adjustable Akrmna Pay Code Field (JS SDK &amp; REST Integration)
                </label>
                <button
                  type="button"
                  onClick={() => setSdkCodeField(generatedLiveSnippet)}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--gold-text)] cursor-pointer"
                >
                  Sync From Fields Below
                </button>
              </div>
              <textarea
                rows={8}
                value={sdkCodeField}
                onChange={(e) => setSdkCodeField(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-mono-tabular leading-relaxed"
              />
              <button
                type="button"
                onClick={handleApplyCodeField}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[var(--gold-text)] hover:border-[var(--gold-primary)] cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5" />
                Apply Code Field Parameters
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  JS SDK Script URL (`&lt;script src=&quot;...&quot;&gt;`)
                </label>
                <input
                  type="url"
                  required
                  value={sdkScriptUrl}
                  onChange={(e) => setSdkScriptUrl(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  REST API Base URL
                </label>
                <input
                  type="url"
                  value={restApiBaseUrl}
                  onChange={(e) => setRestApiBaseUrl(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Authorization Endpoint (POST)
                </label>
                <input
                  type="text"
                  value={restVerifyEndpoint}
                  onChange={(e) => setRestVerifyEndpoint(e.target.value)}
                  placeholder="/api/widget/pay"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Default `senderUin` Fallback
                </label>
                <input
                  type="text"
                  value={defaultSenderUin}
                  onChange={(e) => setDefaultSenderUin(e.target.value)}
                  placeholder="AUTO (from sign-in res.senderUin)"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Default `receiverUin`
                </label>
                <input
                  type="text"
                  required
                  value={defaultReceiverUin}
                  onChange={(e) => setDefaultReceiverUin(e.target.value)}
                  placeholder="UIN-1"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Checkout Button Label
                </label>
                <input
                  type="text"
                  value={buttonLabel}
                  onChange={(e) => setButtonLabel(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Currency Label
                </label>
                <input
                  type="text"
                  value={currencyLabel}
                  onChange={(e) => setCurrencyLabel(e.target.value)}
                  placeholder="Karam"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
              <p className="text-[11px] text-[var(--text-muted)]">
                Last updated: {new Date(akrmnaPayConfig.updatedAt).toLocaleString()}
                {akrmnaPayConfig.updatedByEmail ? ` by ${akrmnaPayConfig.updatedByEmail}` : ''}
              </p>
              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savingConfig ? 'Saving...' : 'Save Akrmna Pay Config'}
              </button>
            </div>
          </form>

          {/* Live Integration Preview */}
          <div className="xl:col-span-5 space-y-5">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-cinzel text-base font-bold text-[var(--gold-text)]">
                  Active JS SDK Integration
                </h3>
                <button
                  type="button"
                  onClick={handleCopySnippet}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--gold-text)] cursor-pointer"
                >
                  {copiedSnippet ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedSnippet ? 'Copied' : 'Copy Code'}
                </button>
              </div>
              <pre className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[11px] font-mono-tabular text-[var(--text-secondary)] overflow-x-auto akrmna-scroll">
                {generatedLiveSnippet}
              </pre>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Paid certification tests instantiate{' '}
                <code className="font-mono-tabular text-[var(--gold-text)]">
                  new AkrmnaBankWidget(&#123; receiverUin, amountKaram, reference, onConfirmed, onCancel &#125;)
                </code>{' '}
                and call{' '}
                <code className="font-mono-tabular text-[var(--gold-text)]">
                  akPay.renderButton(&apos;#akrmna-pay-button&apos;)
                </code>
                .
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3 text-xs">
              <h3 className="font-cinzel text-base font-bold text-[var(--gold-text)]">
                Embedded Checkout Endpoints
              </h3>
              <div className="space-y-2">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                  <p className="text-[11px] text-[var(--text-muted)] mb-0.5">Checkout Flow</p>
                  <p className="text-[var(--text-secondary)]">
                    Click button → Sign in to Akrmna.com → Review your UIN &amp; balance → Confirm &amp; pay
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                  <p className="text-[11px] text-[var(--text-muted)] mb-0.5">SDK Script</p>
                  <p className="font-mono-tabular text-[var(--text-secondary)] break-all">
                    GET {sdkScriptUrl}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                  <p className="text-[11px] text-[var(--text-muted)] mb-0.5">Standalone Checkout URL</p>
                  <a
                    href={liveCheckoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono-tabular text-[var(--gold-text)] hover:underline break-all"
                  >
                    {restApiBaseUrl.replace(/\/$/, '')}/?widgetCheckout=1
                  </a>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                  <p className="text-[11px] text-[var(--text-muted)] mb-0.5">Authorization Endpoint</p>
                  <p className="font-mono-tabular text-[var(--text-secondary)] break-all">
                    POST {liveAuthEndpointUrl}
                  </p>
                </div>
              </div>
              <p className="text-[var(--text-muted)] leading-relaxed">
                Records confirmed transactions in Firestore with <code className="font-mono-tabular">confirmationId</code>,{' '}
                <code className="font-mono-tabular">senderUin</code>,{' '}
                <code className="font-mono-tabular">receiverUin</code>,{' '}
                <code className="font-mono-tabular">amountKaram</code>, and{' '}
                <code className="font-mono-tabular">reference</code>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ADMIN ACCESS BY EMAIL */}
      {tab === 'admins' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[var(--gold-text)]" />
              <h3 className="font-cinzel text-lg font-bold text-[var(--text-primary)]">
                Grant Admin by Email
              </h3>
            </div>

            {isFounderAdmin ? (
              <form onSubmit={handleAddAdmin} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Google Account Email
                  </label>
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="admin@example.com"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Admin Display Label
                  </label>
                  <input
                    type="text"
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="e.g. Treasury Officer"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newCanConfigurePayments}
                    onChange={(e) => setNewCanConfigurePayments(e.target.checked)}
                  />
                  Allow configuring Akrmna Pay SDK &amp; REST settings
                </label>

                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {savingAdmin ? 'Granting Access...' : 'Add Admin Email'}
                </button>
              </form>
            ) : (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Only the Founder ({FOUNDER_EMAIL}) can add or revoke delegated admin emails.
              </p>
            )}
          </div>

          <div className="lg:col-span-7 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <h3 className="font-cinzel text-lg font-bold text-[var(--text-primary)]">
              Authorized Platform Administrators
            </h3>

            {/* Founder Root */}
            <div className="rounded-lg border border-[var(--gold-primary)] bg-[var(--bg-subtle)] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Founder Root Administrator
                </p>
                <p className="text-xs font-mono-tabular text-[var(--gold-text)]">{FOUNDER_EMAIL}</p>
              </div>
              <span className="text-[11px] font-semibold text-[var(--gold-text)]">
                Permanent Founder Access
              </span>
            </div>

            {admins.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4">
                No delegated email administrators added yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {admins.map((adm) => (
                  <div
                    key={adm.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {adm.displayName || adm.email}
                      </p>
                      <p className="text-xs font-mono-tabular text-[var(--text-secondary)] truncate">
                        {adm.email}
                        <span aria-hidden="true"> · </span>
                        {(adm.canConfigurePayments ?? adm.canConfigureAlirada) !== false
                          ? 'Akrmna Pay Config Enabled'
                          : 'Read-Only Console'}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Added {new Date(adm.createdAt).toLocaleDateString()}
                      </p>
                    </div>

                    {isFounderAdmin && (
                      <div className="flex items-center gap-2 shrink-0">
                        {confirmRevokeEmail === adm.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRevokeAdmin(adm.id)}
                              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                            >
                              Confirm Revoke
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRevokeEmail(null)}
                              className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRevokeEmail(adm.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-400/30 text-red-400 text-xs font-medium hover:bg-red-950/20 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Revoke
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: AKRMNA PAY TRANSACTIONS */}
      {tab === 'payments' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-cinzel text-lg font-bold text-[var(--text-primary)]">
              Verified Akrmna Pay Transactions
            </h3>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {sortedPayments.length} records
            </span>
          </div>

          {sortedPayments.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-8 text-center">
              No Akrmna Pay certification transactions recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto akrmna-scroll">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 pr-4 font-semibold">Confirmation ID</th>
                    <th className="py-2.5 pr-4 font-semibold">Sender UIN</th>
                    <th className="py-2.5 pr-4 font-semibold">Receiver UIN</th>
                    <th className="py-2.5 pr-4 font-semibold">Amount (Karam)</th>
                    <th className="py-2.5 pr-4 font-semibold">Reference</th>
                    <th className="py-2.5 pr-4 font-semibold">Method</th>
                    <th className="py-2.5 font-semibold">Paid At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {sortedPayments.map((p) => (
                    <tr key={`${p.testId}_${p.userId}`} className="text-[var(--text-secondary)]">
                      <td className="py-3 pr-4 font-mono-tabular text-[var(--gold-text)] font-medium">
                        {p.confirmationId || p.aliradaTransactionId || 'CONFIRMED'}
                      </td>
                      <td className="py-3 pr-4 font-mono-tabular">
                        {p.senderUin || p.clientUid || p.userId.slice(0, 10)}
                      </td>
                      <td className="py-3 pr-4 font-mono-tabular">
                        {p.receiverUin || p.aliradaUid || 'UIN-1'}
                      </td>
                      <td className="py-3 pr-4 font-mono-tabular">
                        {p.amountKaram ?? p.amount} Karam
                      </td>
                      <td className="py-3 pr-4 max-w-[200px] truncate">
                        {p.reference || p.serviceType || p.testId}
                      </td>
                      <td className="py-3 pr-4">
                        {p.paymentMethod || p.triggerMode || 'akrmna_bank_widget'}
                      </td>
                      <td className="py-3 font-mono-tabular">
                        {new Date(p.paidAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
