import React, { useMemo, useState } from 'react';
import { Award, Globe, GraduationCap, MapPin, User as UserIcon } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const GraduatesPage: React.FC = () => {
  const { certificates, navigate } = useApp();

  const [countryFilter, setCountryFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [certFilter, setCertFilter] = useState('all');

  const uniqueCountries = useMemo(
    () =>
      Array.from(
        new Set(certificates.map((c) => c.userCountry).filter(Boolean) as string[])
      ).sort(),
    [certificates]
  );

  const uniqueCities = useMemo(
    () =>
      Array.from(
        new Set(
          certificates
            .filter((c) => countryFilter === 'all' || c.userCountry === countryFilter)
            .map((c) => c.userCity)
            .filter(Boolean) as string[]
        )
      ).sort(),
    [certificates, countryFilter]
  );

  const uniqueCertTitles = useMemo(
    () => Array.from(new Set(certificates.map((c) => c.certificateTitle))).sort(),
    [certificates]
  );

  // Default displays ALL graduates first
  const filteredGraduates = useMemo(() => {
    return certificates
      .filter((c) => {
        if (countryFilter !== 'all' && (c.userCountry || '') !== countryFilter) return false;
        if (cityFilter !== 'all' && (c.userCity || '') !== cityFilter) return false;
        if (certFilter !== 'all' && c.certificateTitle !== certFilter) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [certificates, countryFilter, cityFilter, certFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-cinzel text-2xl font-bold text-[var(--text-primary)]">
          Higher Law Graduates Directory
        </h2>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Showing all certified Higher Law graduates globally by default. Filter by country, city,
          or certificate name.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[var(--gold-text)] shrink-0" />
          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setCityFilter('all');
            }}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
          >
            <option value="all">Global (All Countries)</option>
            {uniqueCountries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[var(--gold-text)] shrink-0" />
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
          >
            <option value="all">All Cities</option>
            {uniqueCities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-[var(--gold-text)] shrink-0" />
          <select
            value={certFilter}
            onChange={(e) => setCertFilter(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
          >
            <option value="all">All Certificates</option>
            {uniqueCertTitles.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Graduates Grid */}
      {filteredGraduates.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
          <GraduationCap className="w-10 h-10 text-[var(--gold-text)] mx-auto" />
          <p className="text-sm text-[var(--text-secondary)]">
            No graduates recorded yet for this filter. Take a Higher Law Test to earn the first certificate.
          </p>
          <button
            type="button"
            onClick={() => navigate('tests')}
            className="px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold cursor-pointer"
          >
            Explore Certification Tests
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGraduates.map((grad) => (
            <div
              key={grad.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span>{[grad.userCity, grad.userCountry].filter(Boolean).join(', ') || 'Global'}</span>
                  <span className="font-mono-tabular font-semibold text-[var(--gold-text)]">
                    {grad.scorePercentage}%
                  </span>
                </div>
                <h3 className="font-cinzel text-lg font-bold text-[var(--text-primary)]">
                  {grad.userFullName}
                </h3>
                <p className="text-xs font-medium text-[var(--gold-text)]">{grad.certificateTitle}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Issued by {grad.leaderName} · {grad.graduationDate}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => navigate('profile', { profileUid: grad.userId })}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs font-medium hover:border-[var(--gold-primary)] cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => navigate('certificate-view', { certificateId: grad.id })}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5" />
                  Certificate
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
