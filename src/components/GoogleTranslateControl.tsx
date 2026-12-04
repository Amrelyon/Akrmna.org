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
          };
        };
      };
    };
  }
}

export const GoogleTranslateControl: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const initWidget = () => {
      const el = document.getElementById('google_translate_element');
      if (el && el.childElementCount === 0 && window.google?.translate?.TranslateElement) {
        new window.google.translate.TranslateElement(
          {
            pageLanguage: 'en',
            autoDisplay: false,
            layout: window.google.translate.TranslateElement.InlineLayout.HORIZONTAL,
          },
          'google_translate_element'
        );
        setMounted(true);
      }
    };

    initWidget();
    const timer = window.setInterval(() => {
      const el = document.getElementById('google_translate_element');
      if (el && el.childElementCount === 0 && window.google?.translate?.TranslateElement) {
        initWidget();
      }
      // Continuously enforce zero top-bar displacement when Google Translate adds inline styles
      if (document.body.style.top && document.body.style.top !== '0px') {
        document.body.style.top = '0px';
      }
      const banners = document.querySelectorAll<HTMLElement>(
        '.goog-te-banner-frame, iframe.skiptranslate, .VIpgJd-ZVi9od-ORHb-OEVmcd'
      );
      banners.forEach((b) => {
        b.style.display = 'none';
      });
    }, 800);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 py-1 ${
        compact ? 'max-w-[140px]' : ''
      }`}
      title="Translate Page"
    >
      <Globe className="w-3.5 h-3.5 text-[var(--gold-text)] shrink-0" />
      <div id="google_translate_element" className="min-w-[90px] text-xs overflow-hidden" />
      {!mounted && (
        <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap hidden sm:inline">
          Translate
        </span>
      )}
    </div>
  );
};
