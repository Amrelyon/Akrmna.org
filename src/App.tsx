/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { isFirebaseConfigured } from './firebase';
import { AppProvider, useApp } from './contexts/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LayoutShell } from './components/LayoutShell';
import { ConstitutionPage } from './pages/ConstitutionPage';
import { BookTextPage } from './pages/BookTextPage';
import { NewsPage } from './pages/NewsPage';
import { LeadersAndElectionsPage } from './pages/LeadersAndElectionsPage';
import { TestsAndCertificatesPage } from './pages/TestsAndCertificatesPage';
import { GraduatesPage } from './pages/GraduatesPage';
import { AdvisoryChatPage } from './pages/AdvisoryChatPage';
import { LeaderDashboardPage } from './pages/LeaderDashboardPage';
import { AdminPanelPage } from './pages/AdminPanelPage';
import { ProfileAndDraftPage } from './pages/ProfileAndDraftPage';

const ActiveViewRouter: React.FC = () => {
  const { activeView } = useApp();

  if (!isFirebaseConfigured) {
    return (
      <div className="max-w-xl mx-auto rounded-xl border border-[var(--gold-primary)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
        <h2 className="font-cinzel text-2xl font-bold text-[var(--gold-text)]">
          Akrmna Configuration Required
        </h2>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          Firebase environment variables are not configured for this build. Ensure your{' '}
          <code className="font-mono-tabular text-[var(--gold-text)]">.env.local</code> or GitHub
          Repository Secrets define <code className="font-mono-tabular">VITE_FIREBASE_API_KEY</code>,{' '}
          <code className="font-mono-tabular">VITE_FIREBASE_PROJECT_ID</code>,{' '}
          <code className="font-mono-tabular">VITE_FIREBASE_APP_ID</code>,{' '}
          <code className="font-mono-tabular">VITE_FIREBASE_AUTH_DOMAIN</code>, and{' '}
          <code className="font-mono-tabular">VITE_FIREBASE_FIRESTORE_DATABASE_ID</code>.
        </p>
      </div>
    );
  }

  switch (activeView) {
    case 'constitution':
    case 'law-detail':
      return <ConstitutionPage />;
    case 'book-texts':
      return <BookTextPage />;
    case 'news':
      return <NewsPage />;
    case 'leaders':
    case 'leader-page':
      return <LeadersAndElectionsPage />;
    case 'tests':
    case 'certificate-view':
      return <TestsAndCertificatesPage />;
    case 'graduates':
      return <GraduatesPage />;
    case 'advisory-chat':
      return <AdvisoryChatPage />;
    case 'dashboard':
      return <LeaderDashboardPage />;
    case 'admin':
      return <AdminPanelPage />;
    case 'profile':
    case 'draft-view':
      return <ProfileAndDraftPage />;
    default:
      return <ConstitutionPage />;
  }
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <LayoutShell>
          <ActiveViewRouter />
        </LayoutShell>
      </AppProvider>
    </ErrorBoundary>
  );
}
