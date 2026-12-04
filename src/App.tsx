/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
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
import { ProfileAndDraftPage } from './pages/ProfileAndDraftPage';

const ActiveViewRouter: React.FC = () => {
  const { activeView } = useApp();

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
