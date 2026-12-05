import React, { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';

declare global {
  interface Window {
    googleTranslateElementInit?: () => void;
    google?: {
      translate?: {
        TranslateElement: {
          new (
            options: {
              pageLanguage: string;
              autoDisplay?: boolean;
              layout?: unknown;
            },
            elementId: string
          ): void;
          InlineLayout: {
            SIMPLE: unknown;
            HORIZONTAL: unknown;
            VERTICAL?: unknown;
          };
        };
      };
    };
  }
}

const FALLBACK_LANGUAGES = [
  { code: '', label: 'Translate' },
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'العربية (Arabic)' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'ur', label: 'اردو (Urdu)' },
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'tr', label: 'Türkçe' },
  { code: 'de', label: 'Deutsch' },
  { code: 'pt', label: 'Português' },
  { code: 'ru', label: 'Русский' },
  { code: 'zh-CN', label: '中文 (简体)' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'ms', label: 'Bahasa Melayu' },
  { code: 'fa', label: 'فارسی' },
  { code: 'sw', label: 'Kiswahili' },
  { code: 'it', label: 'Italiano' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
];

export const GoogleTranslateControl: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [comboReady, setComboReady] = useState(false);
  const [selectedLang, setSelectedLang] = useState('');

  useEffect(() => {
    const injectScriptIfMissing = () => {
      if (!document.querySelector('script[src*="translate.google.com/translate_a/element.js"]')) {
        const s = document.createElement('script');
        s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
        s.async = true;
        document.head.appendChild(s);
      }
    };

    const mountTranslateWidget = () => {
      const el = document.getElementById('google_translate_element');
      if (!el) return;

      if (el.querySelector('select.goog-te-combo')) {
        setComboReady(true);
        return;
      }

      if (el.childElementCount === 0 && window.google?.translate?.TranslateElement) {
        new window.google.translate.TranslateElement(
          {
            pageLanguage: 'en',
            autoDisplay: false,
          },
          'google_translate_element'
        );
      }

      if (el.querySelector('select.goog-te-combo')) {
        setComboReady(true);
      }
    };

    const hideTopBannerBar = () => {
      if (document.body.style.top && document.body.style.top !== '0px') {
        document.body.style.top = '0px';
      }
      const banners = document.querySelectorAll<HTMLElement>(
        '.goog-te-banner-frame, iframe.goog-te-banner-frame, .VIpgJd-ZVi9od-ORHb-OEVmcd, .VIpgJd-ZVi9od-ORHb, .VIpgJd-ZVi9od-aZ2wEe-wOHMyf, body > .skiptranslate'
      );
      banners.forEach((b) => {
        b.style.display = 'none';
      });
    };

    window.googleTranslateElementInit = () => {
      mountTranslateWidget();
    };

    injectScriptIfMissing();
    mountTranslateWidget();
    hideTopBannerBar();

    const onReadyEvent = () => mountTranslateWidget();
    window.addEventListener('akrmna:google-translate-ready', onReadyEvent);

    const timer = window.setInterval(() => {
      mountTranslateWidget();
      hideTopBannerBar();
    }, 600);

    return () => {
      window.removeEventListener('akrmna:google-translate-ready', onReadyEvent);
      window.clearInterval(timer);
    };
  }, []);

  const handleFallbackChange = (langCode: string) => {
    setSelectedLang(langCode);
    const combo = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
    if (combo) {
      combo.value = langCode;
      combo.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }

    if (langCode) {
      document.cookie = `googtrans=/en/${langCode}; path=/`;
      document.cookie = `googtrans=/en/${langCode}; domain=${window.location.hostname}; path=/`;
      window.location.reload();
    } else {
      document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; domain=${window.location.hostname}; path=/;`;
      window.location.reload();
    }
  };

  return (
    <div
      className={`notranslate inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 py-1 ${
        compact ? 'max-w-[180px]' : ''
      }`}
      title="Translate Page"
    >
      <Globe className="w-3.5 h-3.5 text-[var(--gold-text)] shrink-0" />
      <div
        id="google_translate_element"
        className={`text-xs ${comboReady ? 'block' : 'hidden'}`}
      />
      {!comboReady && (
        <select
          aria-label="Translate Page"
          value={selectedLang}
          onChange={(e) => handleFallbackChange(e.target.value)}
          className="bg-transparent text-xs font-medium text-[var(--text-primary)] outline-none cursor-pointer max-w-[130px]"
        >
          {FALLBACK_LANGUAGES.map((l) => (
            <option
              key={l.code || 'default'}
              value={l.code}
              className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
            >
              {l.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
};
