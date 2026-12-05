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
import { decodeAliradaDataGwp, DEFAULT_ALIRADA_CONFIG } from '../data/aliradaDefaults';

type AdminTab = 'alirada' | 'admins' | 'payments';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AdminPanelPage: React.FC = () => {
  const {
    firebaseUser,
    isFounderAdmin,
    isPlatformAdmin,
    admins,
    aliradaConfig,
    testPayments,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('alirada');

  // Alirada config form state
  const [sdkScriptUrl, setSdkScriptUrl] = useState(aliradaConfig.sdkScriptUrl);
  const [widgetCode, setWidgetCode] = useState(aliradaConfig.widgetCode);
  const [dataGwp, setDataGwp] = useState(aliradaConfig.dataGwp);
  const [ownerUid, setOwnerUid] = useState(aliradaConfig.ownerUid || 'UID-1');
  const [buttonLabel, setButtonLabel] = useState(
    aliradaConfig.buttonLabel || 'Quick Pay with Alirada'
  );
  const [autoRedirect, setAutoRedirect] = useState(aliradaConfig.autoRedirect !== false);
  const [customRedirectUrl, setCustomRedirectUrl] = useState(aliradaConfig.customRedirectUrl || '');
  const [embedPaste, setEmbedPaste] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  // Admin email management state
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newCanConfigureAlirada, setNewCanConfigureAlirada] = useState(true);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [confirmRevokeEmail, setConfirmRevokeEmail] = useState<string | null>(null);

  useEffect(() => {
    setSdkScriptUrl(aliradaConfig.sdkScriptUrl);
    setWidgetCode(aliradaConfig.widgetCode);
    setDataGwp(aliradaConfig.dataGwp);
    setOwnerUid(aliradaConfig.ownerUid || 'UID-1');
    setButtonLabel(aliradaConfig.buttonLabel || 'Quick Pay with Alirada');
    setAutoRedirect(aliradaConfig.autoRedirect !== false);
    setCustomRedirectUrl(aliradaConfig.customRedirectUrl || '');
  }, [aliradaConfig]);

  const decodedToken = useMemo(() => decodeAliradaDataGwp(dataGwp), [dataGwp]);

  const sortedPayments = useMemo(
    () => testPayments.slice().sort((a, b) => b.paidAt.localeCompare(a.paidAt)),
    [testPayments]
  );

  const activeSnippet = useMemo(
    () =>
      `<script src="${sdkScriptUrl.trim()}"></script>\n<button\n  type="button"\n  data-alirada-widget="${widgetCode.trim()}"\n  data-gwp="${dataGwp.trim()}"\n>${buttonLabel.trim() || 'Quick Pay with Alirada'}</button>`,
    [sdkScriptUrl, widgetCode, dataGwp, buttonLabel]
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

  const handleExtractFromEmbed = () => {
    const raw = embedPaste.trim();
    if (!raw) {
      showToast('Paste your Alirada HTML button/script snippet first.');
      return;
    }

    const srcMatch = raw.match(/src=["']([^"']*c2p-sdk\.js[^"']*|https?:\/\/[^"']+\.js[^"']*)["']/i);
    const widgetMatch =
      raw.match(/data-alirada-widget=["']([^"']+)["']/i) ||
      raw.match(/widgetCode:\s*["']([^"']+)["']/i);
    const gwpMatch =
      raw.match(/data-gwp=["']([^"']+)["']/i) || raw.match(/previewToken:\s*["']([^"']+)["']/i);
    const labelMatch = raw.match(/<button[^>]*>([\s\S]*?)<\/button>/i);

    if (srcMatch?.[1]) setSdkScriptUrl(srcMatch[1].trim());
    if (widgetMatch?.[1]) setWidgetCode(widgetMatch[1].trim());
    if (gwpMatch?.[1]) {
      const token = gwpMatch[1].trim();
      setDataGwp(token);
      const parsed = decodeAliradaDataGwp(token);
      if (parsed && typeof parsed.owner_uid === 'string') {
        setOwnerUid(parsed.owner_uid);
      }
      if (parsed && typeof parsed.widget_code === 'string' && !widgetMatch?.[1]) {
        setWidgetCode(parsed.widget_code);
      }
    }
    if (labelMatch?.[1]) {
      const cleanedLabel = labelMatch[1].replace(/<[^>]+>/g, '').trim();
      if (cleanedLabel) setButtonLabel(cleanedLabel);
    }

    showToast('Extracted Alirada widget parameters into the configuration form.');
  };

  const handleSaveAliradaConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sdkScriptUrl.trim() || !widgetCode.trim() || !dataGwp.trim()) {
      showToast('SDK script URL, widget code, and data-gwp token are required.');
      return;
    }
    setSavingConfig(true);
    try {
      await setDoc(
        doc(db, 'platform_config', 'alirada'),
        {
          id: 'alirada',
          sdkScriptUrl: sdkScriptUrl.trim(),
          widgetCode: widgetCode.trim(),
          dataGwp: dataGwp.trim(),
          ownerUid: ownerUid.trim() || 'UID-1',
          buttonLabel: buttonLabel.trim() || 'Quick Pay with Alirada',
          autoRedirect,
          customRedirectUrl: customRedirectUrl.trim(),
          updatedByUid: firebaseUser.uid,
          updatedByEmail: (firebaseUser.email || '').toLowerCase(),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      showToast('Alirada Payment configuration saved and activated platform-wide.');
    } catch (err) {
      showToast('Permission error or invalid Alirada configuration.');
      handleFirestoreError(err, OperationType.WRITE, 'platform_config/alirada');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetDefaults = () => {
    setSdkScriptUrl(DEFAULT_ALIRADA_CONFIG.sdkScriptUrl);
    setWidgetCode(DEFAULT_ALIRADA_CONFIG.widgetCode);
    setDataGwp(DEFAULT_ALIRADA_CONFIG.dataGwp);
    setOwnerUid(DEFAULT_ALIRADA_CONFIG.ownerUid || 'UID-1');
    setButtonLabel(DEFAULT_ALIRADA_CONFIG.buttonLabel || 'Quick Pay with Alirada');
    setAutoRedirect(true);
    setCustomRedirectUrl('');
    showToast('Loaded default GPW-XD49-5377 values. Click Save to apply.');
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
        canConfigureAlirada: newCanConfigureAlirada,
        createdAt: now,
        updatedAt: now,
      });
      setNewAdminEmail('');
      setNewAdminName('');
      setNewCanConfigureAlirada(true);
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
      await navigator.clipboard.writeText(activeSnippet);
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
            Platform Administration &amp; Alirada Pay
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Configure the live Alirada C2P payment SDK, inspect trigger listener payloads, and manage administrator access by email.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('alirada')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'alirada'
                ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)]'
                : 'border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Alirada Payment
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

      {/* TAB 1: ALIRADA PAYMENT CONFIGURATION */}
      {tab === 'alirada' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveAliradaConfig}
            className="xl:col-span-7 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <h3 className="font-cinzel text-lg font-bold text-[var(--gold-text)]">
                Alirada C2P Widget Settings
              </h3>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--gold-text)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Load GPW-XD49-5377 Defaults
              </button>
            </div>

            {/* Quick HTML Embed Parser */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-2">
              <label className="block text-xs font-semibold text-[var(--gold-text)]">
                Paste Alirada Embed Code to Auto-Extract Fields (Optional)
              </label>
              <textarea
                rows={3}
                value={embedPaste}
                onChange={(e) => setEmbedPaste(e.target.value)}
                placeholder='<script src="https://alirada.com/c2p-sdk.js"></script><button data-alirada-widget="GPW-..." data-gwp="...">Quick Pay with Alirada</button>'
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-mono-tabular"
              />
              <button
                type="button"
                onClick={handleExtractFromEmbed}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[var(--gold-text)] hover:border-[var(--gold-primary)] cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5" />
                Auto-Extract Parameters
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  SDK Script URL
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
                  Widget Code (`data-alirada-widget`)
                </label>
                <input
                  type="text"
                  required
                  value={widgetCode}
                  onChange={(e) => setWidgetCode(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Owner Alirada UID (`owner_uid`)
                </label>
                <input
                  type="text"
                  value={ownerUid}
                  onChange={(e) => setOwnerUid(e.target.value)}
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
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Alirada GWP Token (`data-gwp` / `previewToken`)
              </label>
              <textarea
                rows={4}
                required
                value={dataGwp}
                onChange={(e) => setDataGwp(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular break-all"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoRedirect}
                  onChange={(e) => setAutoRedirect(e.target.checked)}
                />
                Enable `autoRedirect` after verified trigger
              </label>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Custom Redirect Override URL (Optional)
                </label>
                <input
                  type="url"
                  value={customRedirectUrl}
                  onChange={(e) => setCustomRedirectUrl(e.target.value)}
                  placeholder="Leave blank to keep user in Akrmna Test"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono-tabular"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
              <p className="text-[11px] text-[var(--text-muted)]">
                Last updated: {new Date(aliradaConfig.updatedAt).toLocaleString()}
                {aliradaConfig.updatedByEmail ? ` by ${aliradaConfig.updatedByEmail}` : ''}
              </p>
              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savingConfig ? 'Saving...' : 'Save Alirada Config'}
              </button>
            </div>
          </form>

          {/* Live Decoded Payload & Listener Reference */}
          <div className="xl:col-span-5 space-y-5">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h3 className="font-cinzel text-base font-bold text-[var(--gold-text)]">
                Decoded `data-gwp` Payload
              </h3>
              {decodedToken ? (
                <pre className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[11px] font-mono-tabular text-[var(--text-secondary)] overflow-x-auto max-h-64 akrmna-scroll">
                  {JSON.stringify(decodedToken, null, 2)}
                </pre>
              ) : (
                <p className="text-xs text-red-400">
                  Unable to decode Base64 JSON from the current `data-gwp` token.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-cinzel text-base font-bold text-[var(--gold-text)]">
                  Active SDK &amp; Trigger Listener
                </h3>
                <button
                  type="button"
                  onClick={handleCopySnippet}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--gold-text)] cursor-pointer"
                >
                  {copiedSnippet ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedSnippet ? 'Copied' : 'Copy HTML'}
                </button>
              </div>
              <pre className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-[11px] font-mono-tabular text-[var(--text-secondary)] overflow-x-auto akrmna-scroll">
                {activeSnippet}
              </pre>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Akrmna automatically mounts <code className="font-mono-tabular text-[var(--gold-text)]">window.addEventListener(&apos;message&apos;, ...)</code> for{' '}
                <code className="font-mono-tabular text-[var(--gold-text)]">ALIRADA_WIDGET_TRIGGER</code> inside certification checkouts, recording{' '}
                <code className="font-mono-tabular">tx_id</code>, <code className="font-mono-tabular">client_uid</code>,{' '}
                <code className="font-mono-tabular">target_uid</code>, <code className="font-mono-tabular">service_type</code>, and{' '}
                <code className="font-mono-tabular">points</code>.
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
                    checked={newCanConfigureAlirada}
                    onChange={(e) => setNewCanConfigureAlirada(e.target.checked)}
                  />
                  Allow configuring Alirada Payment settings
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
                        {adm.canConfigureAlirada !== false
                          ? 'Alirada Config Enabled'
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

      {/* TAB 3: ALIRADA PAYMENT TRANSACTIONS */}
      {tab === 'payments' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-cinzel text-lg font-bold text-[var(--text-primary)]">
              Verified Alirada Transactions
            </h3>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {sortedPayments.length} records
            </span>
          </div>

          {sortedPayments.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-8 text-center">
              No Alirada certification transactions recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto akrmna-scroll">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-2.5 pr-4 font-semibold">Transaction ID</th>
                    <th className="py-2.5 pr-4 font-semibold">Client UID</th>
                    <th className="py-2.5 pr-4 font-semibold">Target UID</th>
                    <th className="py-2.5 pr-4 font-semibold">Service</th>
                    <th className="py-2.5 pr-4 font-semibold">Points / Fee</th>
                    <th className="py-2.5 pr-4 font-semibold">Trigger</th>
                    <th className="py-2.5 font-semibold">Paid At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {sortedPayments.map((p) => (
                    <tr key={`${p.testId}_${p.userId}`} className="text-[var(--text-secondary)]">
                      <td className="py-3 pr-4 font-mono-tabular text-[var(--gold-text)] font-medium">
                        {p.aliradaTransactionId}
                      </td>
                      <td className="py-3 pr-4 font-mono-tabular">
                        {p.clientUid || p.userId.slice(0, 10)}
                      </td>
                      <td className="py-3 pr-4 font-mono-tabular">{p.aliradaUid}</td>
                      <td className="py-3 pr-4">{p.serviceType || 'p2p_transfer'}</td>
                      <td className="py-3 pr-4 font-mono-tabular">
                        {typeof p.points === 'number' ? `${p.points} pts · ` : ''}
                        {p.amount}
                      </td>
                      <td className="py-3 pr-4">{p.triggerMode || 'verified'}</td>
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
