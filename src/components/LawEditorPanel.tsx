import React, { useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  ArrowDown,
  ArrowUp,
  Bold,
  Plus,
  Save,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { makeId } from '../data/foundingSeed';
import { useApp } from '../contexts/AppContext';
import {
  HolySourceReference,
  HolySourceType,
  Law,
  LawTextStyle,
} from '../types/akrmna';
import { DEFAULT_LAW_TEXT_STYLE, getLawTypographyClasses } from '../utils/lawTypography';

interface LawEditorPanelProps {
  existingLaw?: Law;
  onSaved?: (lawId: string) => void;
  onCancel?: () => void;
}

export const LawEditorPanel: React.FC<LawEditorPanelProps> = ({
  existingLaw,
  onSaved,
  onCancel,
}) => {
  const { firebaseUser, currentUserPublic, showToast } = useApp();

  const [section, setSection] = useState(existingLaw?.section || 'Foundational Governance');
  const [subject, setSubject] = useState(existingLaw?.subject || '');
  const [title, setTitle] = useState(existingLaw?.title || '');
  const [explanation, setExplanation] = useState(existingLaw?.explanation || '');
  const [textStyle, setTextStyle] = useState<Required<LawTextStyle>>({
    ...DEFAULT_LAW_TEXT_STYLE,
    ...(existingLaw?.textStyle || {}),
  });
  const [sources, setSources] = useState<HolySourceReference[]>(
    existingLaw?.sources && existingLaw.sources.length > 0
      ? existingLaw.sources
      : [
          {
            id: makeId('src'),
            type: 'Quran',
            order: 1,
            referenceTitle: '',
            exactText: '',
            description: '',
            link: '',
          },
        ]
  );
  const [saving, setSaving] = useState(false);

  const previewTypo = getLawTypographyClasses(textStyle);
  const paragraphs = explanation
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const addSourceSlot = () => {
    setSources((prev) => [
      ...prev,
      {
        id: makeId('src'),
        type: 'Quran',
        order: prev.length + 1,
        referenceTitle: '',
        exactText: '',
        description: '',
        link: '',
      },
    ]);
  };

  const moveSource = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sources.length) return;
    const copy = [...sources];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setSources(copy.map((s, i) => ({ ...s, order: i + 1 })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!title.trim() || !explanation.trim() || !section.trim() || !subject.trim()) return;

    setSaving(true);
    const now = new Date().toISOString();
    const cleanedSources = sources
      .filter((s) => s.exactText.trim() || s.referenceTitle.trim())
      .map((s, idx) => ({ ...s, order: idx + 1 }));

    try {
      if (existingLaw) {
        await updateDoc(doc(db, 'laws', existingLaw.id), {
          section: section.trim(),
          subject: subject.trim(),
          title: title.trim(),
          explanation: explanation.trim(),
          sources: cleanedSources,
          textStyle,
          authorName:
            currentUserPublic?.displayName || existingLaw.authorName || 'Elected Leader',
          updatedAt: now,
        });
        showToast('Constitutional Rule and text formatting updated.');
        onSaved?.(existingLaw.id);
      } else {
        const id = makeId('law');
        await setDoc(doc(db, 'laws', id), {
          id,
          authorId: firebaseUser.uid,
          authorName:
            currentUserPublic?.displayName || firebaseUser.displayName || 'Elected Leader',
          section: section.trim(),
          subject: subject.trim(),
          title: title.trim(),
          explanation: explanation.trim(),
          sources: cleanedSources,
          textStyle,
          createdAt: now,
          updatedAt: now,
        });
        setTitle('');
        setSubject('');
        setExplanation('');
        setSources([
          {
            id: makeId('src'),
            type: 'Quran',
            order: 1,
            referenceTitle: '',
            exactText: '',
            description: '',
            link: '',
          },
        ]);
        showToast('Constitutional Law published to Main Constitution & your Leader Page.');
        onSaved?.(id);
      }
    } catch (err) {
      handleFirestoreError(
        err,
        existingLaw ? OperationType.UPDATE : OperationType.CREATE,
        existingLaw ? `laws/${existingLaw.id}` : 'laws'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-[var(--gold-primary)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-cinzel text-lg font-bold text-[var(--gold-text)]">
            {existingLaw ? 'Edit Constitutional Law & Text Organizer' : 'Author New Constitutional Rule'}
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Customize text boldness, font size, line spacing, and paragraph spacing for your constitutional article.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--text-secondary)]">Section</label>
          <input
            type="text"
            required
            value={section}
            onChange={(e) => setSection(e.target.value)}
            placeholder="e.g. Foundational Governance"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--text-secondary)]">Subject</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Judicial Impartiality"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-[var(--text-secondary)]">Rule Title</label>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Article Title..."
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
        />
      </div>

      {/* EDITABLE TEXT ORGANIZER TOOLBAR */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--gold-text)]">
          <Type className="w-4 h-4" />
          <span>Editable Text Organizer (Boldness, Size &amp; Spacing)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {/* Font Boldness */}
          <div className="space-y-1">
            <span className="text-[var(--text-muted)] flex items-center gap-1">
              <Bold className="w-3 h-3" /> Font Boldness
            </span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'normal', label: 'Regular' },
                  { id: 'medium', label: 'Medium' },
                  { id: 'semibold', label: 'Semi' },
                  { id: 'bold', label: 'Bold' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTextStyle((p) => ({ ...p, fontWeight: opt.id }))}
                  className={`py-1 px-1.5 rounded text-[11px] cursor-pointer ${
                    textStyle.fontWeight === opt.id
                      ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Text Size */}
          <div className="space-y-1">
            <span className="text-[var(--text-muted)]">Text Size</span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'sm', label: '14px' },
                  { id: 'base', label: '16px' },
                  { id: 'lg', label: '18px' },
                  { id: 'xl', label: '20px' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTextStyle((p) => ({ ...p, fontSize: opt.id }))}
                  className={`py-1 px-1.5 rounded text-[11px] font-mono-tabular cursor-pointer ${
                    textStyle.fontSize === opt.id
                      ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Line Spacing */}
          <div className="space-y-1">
            <span className="text-[var(--text-muted)]">Line Spacing</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'normal', label: '1.5x' },
                  { id: 'relaxed', label: '1.75x' },
                  { id: 'loose', label: '2.0x' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTextStyle((p) => ({ ...p, lineHeight: opt.id }))}
                  className={`py-1 px-1.5 rounded text-[11px] font-mono-tabular cursor-pointer ${
                    textStyle.lineHeight === opt.id
                      ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Paragraph Spacing */}
          <div className="space-y-1">
            <span className="text-[var(--text-muted)]">Paragraph Spacing</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'compact', label: 'Compact' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'spacious', label: 'Spacious' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTextStyle((p) => ({ ...p, paragraphSpacing: opt.id }))}
                  className={`py-1 px-1.5 rounded text-[11px] cursor-pointer ${
                    textStyle.paragraphSpacing === opt.id
                      ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Letter Spacing */}
          <div className="space-y-1">
            <span className="text-[var(--text-muted)]">Letter Spacing</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'tight', label: 'Tight' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'wide', label: 'Wide' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTextStyle((p) => ({ ...p, letterSpacing: opt.id }))}
                  className={`py-1 px-1.5 rounded text-[11px] cursor-pointer ${
                    textStyle.letterSpacing === opt.id
                      ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Alignment */}
          <div className="space-y-1">
            <span className="text-[var(--text-muted)]">Text Alignment</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'left', icon: AlignLeft, label: 'Left' },
                  { id: 'center', icon: AlignCenter, label: 'Center' },
                  { id: 'justify', icon: AlignJustify, label: 'Justify' },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTextStyle((p) => ({ ...p, textAlign: opt.id }))}
                    className={`py-1 px-1.5 rounded text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer ${
                      textStyle.textAlign === opt.id
                        ? 'bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-[var(--text-secondary)]">
          Rule Explanation &amp; Legal Commentary (press Enter between paragraphs to organize spacing)
        </label>
        <textarea
          rows={5}
          required
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          placeholder="Explain the constitutional rule and its civic application..."
          className={`w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5 text-[var(--text-primary)] ${previewTypo.textClass}`}
        />
      </div>

      {paragraphs.length > 0 && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2">
          <p className="text-[11px] font-semibold text-[var(--gold-text)]">
            Live Constitution Formatting Preview
          </p>
          <div className={`${previewTypo.containerClass} text-[var(--text-secondary)]`}>
            {paragraphs.map((p, idx) => (
              <p key={idx} className={previewTypo.textClass}>
                {p}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Ordered Holy Text Sources */}
      <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-[var(--text-primary)]">
            Holy Text References (Quran, Hadeeth, Bible &amp; Optional Open Sources)
          </h4>
          <button
            type="button"
            onClick={addSourceSlot}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--gold-primary)] text-[var(--gold-text)] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Source
          </button>
        </div>

        {sources.map((src, idx) => (
          <div
            key={src.id}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-tabular text-xs font-bold text-[var(--gold-text)]">
                Order #{idx + 1}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => moveSource(idx, -1)}
                  disabled={idx === 0}
                  className="p-1 rounded border border-[var(--border-subtle)] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSource(idx, 1)}
                  disabled={idx === sources.length - 1}
                  className="p-1 rounded border border-[var(--border-subtle)] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                {sources.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSources((prev) =>
                        prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i + 1 }))
                      )
                    }
                    className="p-1 rounded text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={src.type}
                onChange={(e) =>
                  setSources((prev) =>
                    prev.map((s, i) =>
                      i === idx ? { ...s, type: e.target.value as HolySourceType } : s
                    )
                  )
                }
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                <option value="Quran">Quran</option>
                <option value="Hadeeth">Hadeeth</option>
                <option value="Bible">Bible</option>
                <option value="Optional">Optional Open Source</option>
              </select>
              <input
                type="text"
                value={src.referenceTitle}
                onChange={(e) =>
                  setSources((prev) =>
                    prev.map((s, i) =>
                      i === idx ? { ...s, referenceTitle: e.target.value } : s
                    )
                  )
                }
                placeholder="Reference (e.g. Surah Al-Ma'idah 5:8)"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              />
              <input
                type="url"
                value={src.link || ''}
                onChange={(e) =>
                  setSources((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, link: e.target.value } : s))
                  )
                }
                placeholder="Source Link (Optional)"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              />
            </div>

            <textarea
              rows={2}
              value={src.exactText}
              onChange={(e) =>
                setSources((prev) =>
                  prev.map((s, i) => (i === idx ? { ...s, exactText: e.target.value } : s))
                )
              }
              placeholder="Exact Holy Text or Quoted Source..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            />

            <input
              type="text"
              value={src.description}
              onChange={(e) =>
                setSources((prev) =>
                  prev.map((s, i) => (i === idx ? { ...s, description: e.target.value } : s))
                )
              }
              placeholder="Text describing this source..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            />
          </div>
        ))}
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-xs font-semibold hover:bg-[var(--gold-hover)] cursor-pointer"
      >
        <Save className="w-4 h-4" />
        {saving
          ? 'Saving...'
          : existingLaw
          ? 'Save Law & Text Formatting'
          : 'Publish Constitutional Rule'}
      </button>
    </form>
  );
};
