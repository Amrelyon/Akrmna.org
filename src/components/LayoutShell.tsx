import React, { useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Crown,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Newspaper,
  Palette,
  Scale,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AKRMNA_LOGO_URL } from '../firebase';
import { useApp } from '../contexts/AppContext';
import { AppView, ThemeMode } from '../types/akrmna';
import { GoogleTranslateControl } from './GoogleTranslateControl';

interface NavItem {
  view: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  leaderOnly?: boolean;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { view: 'constitution', label: 'Constitution', icon: Scale },
  { view: 'book-texts', label: 'Book Texts', icon: BookOpen },
  { view: 'news', label: 'News Videos', icon: Newspaper },
  { view: 'leaders', label: 'Leaders & Votes', icon: Crown },
  { view: 'tests', label: 'Tests & Pay', icon: Award },
  { view: 'graduates', label: 'Graduates', icon: GraduationCap },
  { view: 'advisory-chat', label: 'Advisory Chat', icon: MessageSquare, leaderOnly: true },
  { view: 'dashboard', label: 'Leader Studio', icon: LayoutDashboard, leaderOnly: true },
  { view: 'admin', label: 'Admin Panel', icon: Shield, adminOnly: true },
  { view: 'profile', label: 'Profile & Draft', icon: UserIcon },
];

export const LayoutShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    theme,
    setTheme,
    firebaseUser,
    currentUserPublic,
    isPlatformAdmin,
    isElectedLeader,
    activeView,
    navigate,
    signIn,
    signOut,
    notifications,
    markNotificationRead,
    toastMessage,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const visibleNav = NAV_ITEMS.filter(
    (item) => (!item.leaderOnly || isElectedLeader) && (!item.adminOnly || isPlatformAdmin)
  );

  const pageTitle =
    NAV_ITEMS.find((n) => n.view === activeView)?.label ||
    (activeView === 'law-detail'
      ? 'Constitutional Article'
      : activeView === 'leader-page'
      ? 'Leader Constitution'
      : activeView === 'draft-view'
      ? 'Draft Constitution'
      : activeView === 'certificate-view'
      ? 'Official Certificate'
      : 'Akrmna');

  const BrandLogo = ({ size = 'md' }: { size?: 'sm' | 'md' }) => (
    <button
      type="button"
      onClick={() => navigate('constitution')}
      className="flex items-center gap-2.5 text-left cursor-pointer shrink-0 group"
    >
      {!logoError ? (
        <img
          src={AKRMNA_LOGO_URL}
          alt="Akrmna Logo"
          referrerPolicy="no-referrer"
          onError={() => setLogoError(true)}
          className={`${
            size === 'sm' ? 'w-8 h-8' : 'w-10 h-10'
          } object-contain bg-transparent border-0 p-0 shrink-0`}
        />
      ) : (
        <Scale
          className={`${
            size === 'sm' ? 'w-7 h-7' : 'w-9 h-9'
          } text-[var(--gold-text)] shrink-0`}
        />
      )}
      {(!collapsed || size === 'sm') && (
        <div className="min-w-0">
          <div className="font-cinzel text-lg sm:text-xl font-bold tracking-wider text-[var(--gold-text)] leading-none whitespace-nowrap">
            Akrmna
          </div>
          {size === 'md' && (
            <div className="text-[11px] text-[var(--text-muted)] tracking-wide mt-0.5 whitespace-nowrap">
              Holy Constitution Platform
            </div>
          )}
        </div>
      )}
    </button>
  );

  const ThemeSelector = ({ compact = false }: { compact?: boolean }) => {
    const options: { id: ThemeMode; label: string; dot: string }[] = [
      { id: 'green', label: 'Dark Green', dot: '#133a27' },
      { id: 'gray', label: 'Dark Gray', dot: '#262a32' },
      { id: 'white', label: 'White', dot: '#f3f1eb' },
    ];

    if (compact) {
      const nextTheme: ThemeMode =
        theme === 'green' ? 'gray' : theme === 'gray' ? 'white' : 'green';
      return (
        <button
          type="button"
          title={`Theme: ${theme} (click to switch)`}
          onClick={() => setTheme(nextTheme)}
          className="w-10 h-10 mx-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--gold-text)] hover:bg-[var(--gold-soft)] cursor-pointer"
        >
          <Palette className="w-4 h-4" />
        </button>
      );
    }

    return (
      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-[var(--gold-text)]" />
          Platform Theme
        </span>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                theme === opt.id
                  ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: opt.dot }}
              />
              <span className="truncate">{opt.label.split(' ')[1] || opt.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* DESKTOP COLLAPSIBLE SIDEBAR */}
      <aside
        className={`hidden md:flex flex-col shrink-0 sticky top-0 h-screen border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-all duration-200 z-30 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-4 border-b border-[var(--border-subtle)]">
          <BrandLogo />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-7 h-7 rounded-md border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--gold-text)] hover:border-[var(--border-hairline)] cursor-pointer shrink-0"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Scrollable Nav Items */}
        <nav className="flex-1 overflow-y-auto akrmna-scroll px-2.5 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeView === item.view ||
              (item.view === 'constitution' && activeView === 'law-detail') ||
              (item.view === 'leaders' && activeView === 'leader-page');
            return (
              <button
                key={item.view}
                type="button"
                title={item.label}
                onClick={() =>
                  navigate(
                    item.view,
                    item.view === 'profile' && firebaseUser
                      ? { profileUid: firebaseUser.uid }
                      : undefined
                  )
                }
                className={`w-full flex items-center ${
                  collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                } py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Theme & Account */}
        <div className="p-3 border-t border-[var(--border-subtle)] space-y-3 shrink-0">
          <ThemeSelector compact={collapsed} />

          {firebaseUser ? (
            <div
              className={`flex items-center ${
                collapsed ? 'justify-center' : 'justify-between gap-2'
              }`}
            >
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => navigate('profile', { profileUid: firebaseUser.uid })}
                  className="min-w-0 text-left hover:underline cursor-pointer"
                >
                  <p className="text-xs font-semibold truncate">
                    {currentUserPublic?.displayName || firebaseUser.displayName || 'Citizen'}
                  </p>
                  <p className="text-[11px] text-[var(--gold-text)] capitalize truncate">
                    {currentUserPublic?.role || 'user'}
                  </p>
                </button>
              )}
              <button
                type="button"
                title="Sign Out"
                onClick={signOut}
                className="p-2 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-red-400 hover:border-red-400/30 cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={signIn}
              title="Sign In with Google"
              className={`w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold text-xs hover:bg-[var(--gold-hover)] cursor-pointer ${
                collapsed ? 'px-0' : ''
              }`}
            >
              <LogIn className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Sign In</span>}
            </button>
          )}
        </div>
      </aside>

      {/* MAIN VIEWPORT COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 md:pb-0">
        {/* TOP BAR CONTRACT */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md no-print">
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden">
              <BrandLogo size="sm" />
            </div>
            <h1 className="hidden md:block font-cinzel text-lg font-semibold text-[var(--text-primary)] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <GoogleTranslateControl compact />

            {firebaseUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--gold-text)] cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--gold-primary)] text-[var(--gold-ink)] text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] max-h-96 overflow-y-auto akrmna-scroll rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl p-3 space-y-2 z-40">
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                      <span className="text-xs font-semibold text-[var(--gold-text)]">
                        Notifications &amp; Tags
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-[var(--text-muted)] cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications
                        .slice()
                        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                        .map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={async () => {
                              if (!n.isRead) await markNotificationRead(n.id);
                              setNotifOpen(false);
                              if (n.linkView === 'law-detail' && n.linkId) {
                                navigate('law-detail', { lawId: n.linkId });
                              } else if (n.linkView === 'news') {
                                navigate('news');
                              }
                            }}
                            className={`w-full text-left p-2.5 rounded-lg border text-xs space-y-1 cursor-pointer ${
                              n.isRead
                                ? 'border-[var(--border-subtle)] opacity-70'
                                : 'border-[var(--border-hairline)] bg-[var(--gold-soft)]'
                            }`}
                          >
                            <p className="text-[var(--text-primary)]">{n.message}</p>
                            <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                              {new Date(n.createdAt).toLocaleString()}
                            </p>
                          </button>
                        ))
                    )}
                  </div>
                )}
              </div>
            )}

            {firebaseUser ? (
              <button
                type="button"
                onClick={() => navigate('profile', { profileUid: firebaseUser.uid })}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-medium hover:border-[var(--gold-primary)] cursor-pointer whitespace-nowrap"
              >
                <UserIcon className="w-3.5 h-3.5 text-[var(--gold-text)]" />
                <span className="hidden sm:inline max-w-[130px] truncate">
                  {currentUserPublic?.displayName || 'My Profile'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={signIn}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}
          </div>
        </header>

        {/* MAIN CONTENT AREA */}
        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* MOBILE NAVIGATION BAR (Compact, < 15% VH) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md grid grid-cols-5 no-print">
        {[
          { view: 'constitution' as AppView, label: 'Laws', icon: Scale },
          { view: 'book-texts' as AppView, label: 'Books', icon: BookOpen },
          { view: 'news' as AppView, label: 'News', icon: Newspaper },
          { view: 'leaders' as AppView, label: 'Leaders', icon: Crown },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeView === item.view;
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => navigate(item.view)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[var(--gold-text)] font-semibold' : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[var(--text-muted)] cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {/* MOBILE DRAWER SHEET */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/70 flex justify-end">
          <div className="w-72 max-w-[85vw] h-full bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] p-4 flex flex-col justify-between overflow-y-auto akrmna-scroll">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                <BrandLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.view}
                      type="button"
                      onClick={() => {
                        navigate(
                          item.view,
                          item.view === 'profile' && firebaseUser
                            ? { profileUid: firebaseUser.uid }
                            : undefined
                        );
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                        activeView === item.view
                          ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
              <ThemeSelector />
              {firebaseUser && (
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2 rounded-lg border border-red-400/30 text-red-400 text-xs font-semibold cursor-pointer"
                >
                  Sign Out
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-16 md:bottom-6 right-4 sm:right-6 z-50 max-w-sm rounded-lg border border-[var(--gold-primary)] bg-[var(--bg-surface)] px-4 py-3 text-xs font-medium text-[var(--text-primary)] shadow-2xl no-print">
          {toastMessage}
        </div>
      )}
    </div>
  );
};
