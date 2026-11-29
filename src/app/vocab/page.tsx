'use client';

import { useSearchParams } from 'next/navigation';
import {
  ChevronDown,
  ChevronUp,
  Download,
  FolderPlus,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { PronounceButton } from '@/components/PronounceButton';
import type { VocabList, VocabWord } from '@/lib/types';

interface StarterPackSummary {
  id: string;
  name: string;
  description: string;
  color: string;
  level: string;
  wordCount: number;
}

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Nhập tay',
  extension: 'Extension',
  ios_shortcut: 'iOS Shortcut',
  starter_pack: 'Bộ mẫu',
};

function VocabVaultContent() {
  const searchParams = useSearchParams();
  const [words, setWords] = useState<VocabWord[]>([]);
  const [lists, setLists] = useState<VocabList[]>([]);
  const [packs, setPacks] = useState<StarterPackSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedListId, setSelectedListId] = useState(searchParams.get('listId') || '');
  const [selectedLevel, setSelectedLevel] = useState(searchParams.get('level') || '');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Add word / list states
  const [newTerm, setNewTerm] = useState('');
  const [newContext, setNewContext] = useState('');
  const [addingWord, setAddingWord] = useState(false);

  const [showNewList, setShowNewList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [importingPack, setImportingPack] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const loadWords = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (selectedListId) qs.set('listId', selectedListId);
      if (selectedLevel) qs.set('level', selectedLevel);
      if (search.trim()) qs.set('search', search.trim());

      const res = await fetch(`/api/words?${qs.toString()}`);
      const json = await res.json();
      if (json.ok) {
        setWords(json.words || []);
        setLists(json.lists || []);
        setPacks(json.starterPacks || []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedListId, selectedLevel, search]);

  useEffect(() => {
    void loadWords();
  }, [loadWords]);

  const handleAddWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTerm.trim()) return;
    setAddingWord(true);
    setToast('');
    try {
      const res = await fetch('/api/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term: newTerm.trim(),
          context: newContext.trim(),
          listId: selectedListId || undefined,
          source: 'manual',
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setNewTerm('');
        setNewContext('');
        setToast(`Đã lưu "${json.word.term}" vào bộ "${json.listName}".`);
        await loadWords();
      }
    } finally {
      setAddingWord(false);
    }
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const res = await fetch('/api/words', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_list', name: newListName.trim() }),
    });
    const json = await res.json();
    if (json.ok) {
      setNewListName('');
      setShowNewList(false);
      setToast(`Đã tạo bộ từ "${json.list.name}".`);
      await loadWords();
    }
  };

  const handleImportPack = async (packId: string) => {
    setImportingPack(packId);
    setToast('');
    try {
      const res = await fetch('/api/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'import_pack', packId }),
      });
      const json = await res.json();
      if (json.ok) {
        setToast(`Đã nạp ${json.addedCount} từ mới từ bộ "${json.list.name}".`);
        await loadWords();
      }
    } finally {
      setImportingPack(null);
    }
  };

  const handleDeleteWord = async (id: string, term: string) => {
    await fetch(`/api/words/${id}`, { method: 'DELETE' });
    setToast(`Đã xóa "${term}".`);
    await loadWords();
  };

  return (
    <div className="space-y-6 animate-soft-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--ink-primary)]">Kho từ vựng & Bộ từ</h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            Quản lý từ vựng đồng bộ từ iOS Shortcut, Auto_Vocab_Study4 Extension và bộ từ mẫu
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewList((v) => !v)}
          className="btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 self-start"
        >
          <FolderPlus className="w-4 h-4" />
          <span>Tạo bộ từ mới</span>
        </button>
      </div>

      {toast ? (
        <div className="px-4 py-2.5 rounded-xl bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald-dark)] text-xs font-medium">
          {toast}
        </div>
      ) : null}

      {showNewList ? (
        <form onSubmit={handleCreateList} className="surface-card p-4 flex gap-2">
          <input
            type="text"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="Tên bộ từ mới (VD: IELTS Reading, Sách Atomic Habits)..."
            className="input-clean flex-1 px-3.5 py-2 text-sm"
          />
          <button type="submit" className="btn-primary px-4 py-2 text-xs">
            Tạo bộ từ
          </button>
        </form>
      ) : null}

      {/* Quick Add Word */}
      <form onSubmit={handleAddWord} className="surface-card p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <input
          type="text"
          value={newTerm}
          onChange={(e) => setNewTerm(e.target.value)}
          placeholder="Thêm từ mới (AI tự động lấy IPA, nghĩa & collocations)..."
          className="input-clean sm:col-span-5 px-3.5 py-2.5 text-sm"
        />
        <input
          type="text"
          value={newContext}
          onChange={(e) => setNewContext(e.target.value)}
          placeholder="Ngữ cảnh gốc (tùy chọn)..."
          className="input-clean sm:col-span-5 px-3.5 py-2.5 text-sm"
        />
        <button
          type="submit"
          disabled={addingWord || !newTerm.trim()}
          className="btn-primary sm:col-span-2 px-4 py-2.5 text-sm inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>{addingWord ? 'Đang lưu...' : 'Thêm từ'}</span>
        </button>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm từ tiếng Anh, nghĩa tiếng Việt, tag..."
            className="input-clean w-full pl-9 pr-3.5 py-2 text-sm"
          />
        </div>

        <select
          value={selectedListId}
          onChange={(e) => setSelectedListId(e.target.value)}
          className="input-clean px-3 py-2 text-sm"
          aria-label="Lọc theo bộ từ"
        >
          <option value="">Tất cả bộ từ</option>
          {lists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} ({l.wordCount ?? 0})
            </option>
          ))}
        </select>

        <select
          value={selectedLevel}
          onChange={(e) => setSelectedLevel(e.target.value)}
          className="input-clean px-3 py-2 text-sm"
          aria-label="Lọc theo cấp độ"
        >
          <option value="">Mọi cấp độ (1–5)</option>
          {[1, 2, 3, 4, 5].map((lv) => (
            <option key={lv} value={String(lv)}>
              Cấp độ {lv}
            </option>
          ))}
        </select>
      </div>

      {/* Word Cards List */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="h-40 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />
        ) : words.length === 0 ? (
          <div className="surface-card p-8 text-center text-sm text-[var(--ink-muted)]">
            Chưa có từ nào khớp bộ lọc hiện tại. Hãy thêm từ mới hoặc nạp bộ từ mẫu bên dưới.
          </div>
        ) : (
          words.map((w) => {
            const expanded = expandedId === w.id;
            return (
              <article key={w.id} className="surface-card p-4 transition-colors">
                <div
                  className="flex items-start justify-between gap-3 cursor-pointer"
                  onClick={() => setExpandedId(expanded ? null : w.id)}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-base text-[var(--ink-primary)]">
                        {w.term}
                      </span>
                      {w.ipa ? (
                        <span className="font-mono-code text-xs text-[var(--ink-muted)]">
                          {w.ipa}
                        </span>
                      ) : null}
                      {w.pos.map((p) => (
                        <span
                          key={p}
                          className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--ink-secondary)]"
                        >
                          {p}
                        </span>
                      ))}
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--brand-emerald-soft)] text-[var(--brand-emerald-dark)]">
                        Cấp {w.masteryLevel}/5
                      </span>
                      {w.encounterCount > 1 ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--brand-amber-soft)] text-[var(--brand-amber)]">
                          Gặp {w.encounterCount} lần
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm text-[var(--ink-secondary)]">
                      {w.meaningVi || w.meaningEn || 'Chưa có nghĩa'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <PronounceButton text={w.term} />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedId(expanded ? null : w.id);
                      }}
                      className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
                      aria-label="Mở chi tiết"
                    >
                      {expanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {expanded ? (
                  <div className="mt-4 pt-3.5 border-t border-[var(--border-hairline)] space-y-3 text-xs animate-soft-in">
                    {w.meaningEn ? (
                      <p className="text-[var(--ink-secondary)]">
                        <strong className="text-[var(--ink-primary)]">Định nghĩa EN:</strong>{' '}
                        {w.meaningEn}
                      </p>
                    ) : null}
                    {w.nuance ? (
                      <p className="text-amber-950 bg-[var(--brand-amber-soft)] p-2.5 rounded-lg">
                        <strong>Sắc thái:</strong> {w.nuance}
                      </p>
                    ) : null}
                    {w.contextSentence ? (
                      <p className="italic text-[var(--ink-secondary)]">
                        <strong className="not-italic text-[var(--ink-primary)]">
                          Ngữ cảnh gốc:
                        </strong>{' '}
                        &ldquo;{w.contextSentence}&rdquo;
                      </p>
                    ) : null}
                    {w.collocations.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {w.collocations.map((c) => (
                          <span
                            key={c}
                            className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-medium"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {w.examples.length > 0 ? (
                      <ul className="space-y-1 text-[var(--ink-secondary)]">
                        {w.examples.map((ex, idx) => (
                          <li key={idx}>• {ex}</li>
                        ))}
                      </ul>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-[var(--ink-muted)]">
                      <span>
                        Nguồn: {SOURCE_LABELS[w.source] || w.source}
                        {w.listName ? ` · Bộ: ${w.listName}` : ''} · Ôn lại:{' '}
                        {new Date(w.nextReviewAt).toLocaleDateString('vi-VN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteWord(w.id, w.term)}
                        className="text-[var(--brand-rose)] hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa từ</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>

      {/* Starter Packs Section */}
      <section className="space-y-3 pt-2">
        <h2 className="text-sm font-bold text-[var(--ink-primary)] flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-[var(--brand-amber)]" />
          <span>Bộ từ mẫu khởi động nhanh (1 chạm nạp sẵn đầy đủ IPA & Collocations)</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {packs.map((pack) => (
            <div key={pack.id} className="surface-card p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm text-[var(--ink-primary)]">{pack.name}</h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                    {pack.level} · {pack.wordCount} từ
                  </span>
                </div>
                <p className="text-xs text-[var(--ink-muted)] mt-1">{pack.description}</p>
              </div>
              <button
                type="button"
                disabled={importingPack === pack.id}
                onClick={() => handleImportPack(pack.id)}
                className="btn-secondary px-3.5 py-2 text-xs inline-flex items-center justify-center gap-1.5 self-start"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{importingPack === pack.id ? 'Đang nạp...' : 'Nạp bộ từ này'}</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function VocabPage() {
  return (
    <Suspense
      fallback={<div className="h-64 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />}
    >
      <VocabVaultContent />
    </Suspense>
  );
}
