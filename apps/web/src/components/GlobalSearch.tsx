import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { type SearchKind, type SearchResult, searchService } from '@/services/searchService';

const GROUPS: { kind: SearchKind; label: string }[] = [
  { kind: 'member', label: 'Members' },
  { kind: 'school', label: 'Schools' },
  { kind: 'unit', label: 'Units' },
  { kind: 'leader', label: 'Leaders' },
  { kind: 'certificate', label: 'Certificates' },
];

/**
 * Header search (PRD §32): schools, units, members, leaders and certificate
 * numbers. "/" focuses it; arrows move, Enter opens, Escape closes.
 */
export function GlobalSearch() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  // Debounced; a slower earlier answer never replaces a newer one.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    let current = true;
    const timer = setTimeout(() => {
      searchService
        .search(q)
        .then((rows) => {
          if (!current) return;
          setResults(rows);
          setSearched(q);
          setError('');
          setActive(0);
        })
        .catch((err: unknown) => {
          if (current) setError(err instanceof Error ? err.message : 'Search is not available right now.');
        });
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      if (event.key === '/' && !typing) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const linkFor = (r: SearchResult): string | null => {
    switch (r.kind) {
      case 'member':
        return `/members/${r.id}`;
      case 'school':
        return `/schools/${r.id}`;
      case 'unit':
        return r.targetId ? `/schools/${r.targetId}` : null;
      case 'certificate':
        return `/certificates/${r.id}`;
      case 'leader':
        if (can('users.manage')) return `/users?q=${encodeURIComponent(r.title)}`;
        return r.targetId ? `/schools/${r.targetId}` : null;
    }
  };

  const shown = query.trim().length >= 2 && searched === query.trim();
  const ordered = shown
    ? GROUPS.flatMap((g) => results.filter((r) => r.kind === g.kind)).filter((r) => linkFor(r) !== null)
    : [];

  const go = (r: SearchResult) => {
    const link = linkFor(r);
    if (!link) return;
    setOpen(false);
    setQuery('');
    setResults([]);
    inputRef.current?.blur();
    navigate(link);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    } else if (event.key === 'ArrowDown' && ordered.length) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % ordered.length);
    } else if (event.key === 'ArrowUp' && ordered.length) {
      event.preventDefault();
      setActive((i) => (i - 1 + ordered.length) % ordered.length);
    } else if (event.key === 'Enter' && ordered[active]) {
      event.preventDefault();
      go(ordered[active]);
    }
  };

  const showPanel = open && query.trim().length >= 2;

  return (
    <div className="global-search" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <input
        ref={inputRef}
        type="search"
        className="global-search-input"
        placeholder="Search members, schools, certificates…  ( / )"
        aria-label="Search members, schools, units, leaders and certificate numbers"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-activedescendant={showPanel && ordered[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        maxLength={80}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {showPanel ? (
        <div className="global-search-panel" id={listId} role="listbox" aria-label="Search results">
          {error ? (
            <div className="global-search-empty">{error}</div>
          ) : !shown ? (
            <div className="global-search-empty">Searching…</div>
          ) : ordered.length === 0 ? (
            <div className="global-search-empty">Nothing found for “{searched}” in your area.</div>
          ) : (
            GROUPS.map((g) => {
              const rows = ordered.filter((r) => r.kind === g.kind);
              if (rows.length === 0) return null;
              return (
                <div key={g.kind} role="group" aria-label={g.label}>
                  <div className="global-search-group">{g.label}</div>
                  {rows.map((r) => {
                    const index = ordered.indexOf(r);
                    return (
                      <button
                        type="button"
                        key={`${r.kind}-${r.id}`}
                        id={`${listId}-${index}`}
                        role="option"
                        aria-selected={index === active}
                        className={`global-search-item${index === active ? ' active' : ''}`}
                        onMouseEnter={() => setActive(index)}
                        onClick={() => go(r)}>
                        <strong>{r.title}</strong>
                        {r.subtitle ? <span>{r.subtitle}</span> : null}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
