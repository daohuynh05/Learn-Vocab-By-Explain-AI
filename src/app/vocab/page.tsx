'use client';

import { useSearchParams } from 'next/navigation';
import { ChevronDown, ChevronUp, Download, FolderPlus, Plus, Search, Trash2 } from 'lucide-react';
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
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 ts-enter">
        <div>
          <p className="font-mono-code text-[13px] text-[var(--p-muted)]">
            {words.length} từ đang hiển thị · {lists.length} bộ từ
          </p>
          <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.03em] mt-1">
            Kho từ vựng.{' '}
            <span className="text-[var(--p-muted)] font-normal">
              Đồng bộ từ iPhone và trình duyệt.
            </span>
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowNewList((v) => !v)}
          className="ts-btn ts-btn-secondary self-start"
        >
          <FolderPlus className="w-4 h-4" aria-hidden="true" />
          <span>Tạo bộ từ mới</span>
        </button>
      </div>

      {toast ? (
        <p
          role="status"
          className="px-4 py-3 rounded-[var(--r-md)] bg-[var(--s-ok-bg)] border border-[var(--s-ok-border)] text-[var(--s-ok)] text-[14px] font-medium"
        >
          {toast}
        </p>
      ) : null}

      {showNewList ? (
        <form onSubmit={handleCreateList} className="ts-card p-6 flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1 w-full space-y-1.5">
            <label htmlFor="new-list-name" className="block text-[13px] font-medium text-[var(--p-muted)]">
              Tên bộ từ mới
            </label>
            <input
              id="new-list-name"
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="VD: IELTS Reading, Sách Atomic Habits..."
              className="ts-input w-full px-3.5"
            />
          </div>
          <button type="submit" className="ts-btn ts-btn-primary min-h-[48px]">
            Tạo bộ từ
          </button>
        </form>
      ) : null}

      {/* Quick Add Word */}
      <form onSubmit={handleAddWord} className="ts-card p-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-5 space-y-1.5">
          <label htmlFor="vault-term" className="block text-[13px] font-medium text-[var(--p-muted)]">
            Thêm từ mới (AI tự điền IPA, nghĩa và collocations)
          </label>
          <input
            id="vault-term"
            type="text"
            value={newTerm}
            onChange={(e) => setNewTerm(e.target.value)}
            placeholder="Nhập từ tiếng Anh..."
            className="ts-input w-full px-3.5"
          />
        </div>
        <div className="md:col-span-5 space-y-1.5">
          <label htmlFor="vault-context" className="block text-[13px] font-medium text-[var(--p-muted)]">
            Ngữ cảnh gốc (tùy chọn)
          </label>
          <input
            id="vault-context"
            type="text"
            value={newContext}
            onChange={(e) => setNewContext(e.target.value)}
            placeholder="Câu chứa từ bạn vừa gặp..."
            className="ts-input w-full px-3.5"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={addingWord || !newTerm.trim()}
            className="ts-btn ts-btn-primary w-full min-h-[48px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{addingWord ? 'Đang lưu' : 'Thêm từ'}</span>
          </button>
        </div>
      </form>

      {/* Filters + Hairline Word Directory */}
      <section className="ts-card p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="relative sm:col-span-6">
            <Search
              className="w-4 h-4 text-[var(--p-muted)] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Tìm kiếm từ vựng"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm từ tiếng Anh, nghĩa tiếng Việt, tag..."
              className="ts-input w-full pl-10 pr-3.5"
            />
          </div>

          <select
            value={selectedListId}
            onChange={(e) => setSelectedListId(e.target.value)}
            className="ts-input sm:col-span-3 px-3"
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
            className="ts-input sm:col-span-3 px-3"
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

        {/* Hairline Directory Rows (taste-skill system.md: .rows with 1px rules) */}
        {loading ? (
          <div className="h-44 rounded-[var(--r-md)] bg-[var(--p-surface)] animate-pulse" />
        ) : words.length === 0 ? (
          <div className="py-12 text-center text-[15px] text-[var(--p-muted)]">
            Chưa có từ nào khớp bộ lọc hiện tại. Hãy thêm từ mới hoặc nạp bộ mẫu bên dưới.
          </div>
        ) : (
          <div className="border-t border-[var(--p-hairline)]">
            {words.map((w) => {
              const expanded = expandedId === w.id;
              return (
                <article key={w.id} className="ts-row py-4">
                  <div
                    className="flex items-start justify-between gap-4 cursor-pointer"
                    onClick={() => setExpandedId(expanded ? null : w.id)}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <span className="font-semibold text-[18px] text-[var(--p-ink)]">
                          {w.term}
                        </span>
                        {w.ipa ? (
                          <span className="font-mono-code text-[13px] text-[var(--p-muted)]">
                            {w.ipa}
                          </span>
                        ) : null}
                        {w.pos.map((p) => (
                          <span key={p} className="font-mono-code text-[12px] text-[var(--p-muted)]">
                            ({p})
                          </span>
                        ))}
                        <span className="font-mono-code text-[12px] font-medium px-2 py-0.5 rounded bg-[var(--p-surface-soft)] text-[var(--p-ink)]">
                          Cấp {w.masteryLevel}/5
                        </span>
                        {w.encounterCount > 1 ? (
                          <span className="font-mono-code text-[12px] text-[var(--p-accent)] font-medium">
                            ×{w.encounterCount}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[15px] text-[var(--c-text)]">
                        {w.meaningVi || w.meaningEn || 'Chưa có nghĩa'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <PronounceButton text={w.term} />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedId(expanded ? null : w.id);
                        }}
                        className="w-9 h-9 rounded-[var(--r-sm)] flex items-center justify-center text-[var(--p-muted)] hover:bg-[var(--p-surface-soft)] hover:text-[var(--p-ink)] cursor-pointer"
                        aria-label={expanded ? 'Thu gọn chi tiết' : 'Mở chi tiết'}
                      >
                        {expanded ? (
                          <ChevronUp className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {expanded ? (
                    <div className="mt-4 ts-panel p-5 space-y-3 text-[14px]">
                      {w.meaningEn ? (
                        <p className="text-[var(--c-text)]">
                          <strong className="text-[var(--p-ink)]">Định nghĩa EN:</strong>{' '}
                          {w.meaningEn}
                        </p>
                      ) : null}
                      {w.nuance ? (
                        <p className="text-[var(--p-ink)] border-l-2 border-[var(--p-accent)] pl-3">
                          <strong>Sắc thái:</strong> {w.nuance}
                        </p>
                      ) : null}
                      {w.contextSentence ? (
                        <p className="italic text-[var(--c-text)]">
                          <strong className="not-italic text-[var(--p-ink)]">Ngữ cảnh gốc:</strong>{' '}
                          “{w.contextSentence}”
                        </p>
                      ) : null}
                      {w.collocations.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {w.collocations.map((c) => (
                            <span
                              key={c}
                              className="px-2.5 py-1 rounded-[var(--r-sm)] bg-[var(--p-card)] border border-[var(--p-hairline)] text-[13px] font-medium text-[var(--p-ink)]"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {w.examples.length > 0 ? (
                        <ul className="space-y-1 text-[var(--c-text)]">
                          {w.examples.map((ex, idx) => (
                            <li key={idx}>— {ex}</li>
                          ))}
                        </ul>
                      ) : null}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--p-hairline)] text-[13px] text-[var(--p-muted)]">
                        <span className="font-mono-code">
                          {SOURCE_LABELS[w.source] || w.source}
                          {w.listName ? ` · ${w.listName}` : ''} · Ôn lại:{' '}
                          {new Date(w.nextReviewAt).toLocaleDateString('vi-VN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteWord(w.id, w.term)}
                          className="text-[var(--s-err)] hover:underline inline-flex items-center gap-1 cursor-pointer font-medium"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Xóa từ</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Equal-Height Starter Packs Row */}
      <section className="space-y-4">
        <h2 className="text-[20px] font-medium text-[var(--p-ink)]">
          Bộ từ mẫu khởi động nhanh
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {packs.map((pack) => (
            <div key={pack.id} className="ts-card p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-[18px] font-medium text-[var(--p-ink)]">{pack.name}</h3>
                  <span className="font-mono-code text-[13px] text-[var(--p-muted)] shrink-0">
                    {pack.level} · {pack.wordCount} từ
                  </span>
                </div>
                <p className="text-[15px] text-[var(--c-text)] leading-relaxed">
                  {pack.description}
                </p>
              </div>
              <button
                type="button"
                disabled={importingPack === pack.id}
                onClick={() => void handleImportPack(pack.id)}
                className="ts-btn ts-btn-secondary self-start"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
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
      fallback={<div className="h-64 rounded-[20px] bg-[var(--p-surface)] animate-pulse" />}
    >
      <VocabVaultContent />
    </Suspense>
  );
}
