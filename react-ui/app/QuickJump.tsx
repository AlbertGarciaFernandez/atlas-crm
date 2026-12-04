import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {Icon} from '../icons.tsx';
import {moduleArea, moduleLabels} from './navigation.ts';
import type {Page} from './route.ts';

export function QuickJump({navigate, ready}: {navigate: (p: Page) => void; ready: boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const items = Array.from(moduleArea, ([key, group]) => ({
    key,
    group,
    label: moduleLabels[key],
  })).filter((x) => (x.label + ' ' + x.group).toLowerCase().includes(query.trim().toLowerCase()));
  const open = useCallback(() => {
    if (!ready || document.querySelector('dialog:modal')) return;
    setQuery('');
    dialog.current?.showModal();
    input.current?.focus();
  }, [ready]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open]);
  function choose(page: Page) {
    dialog.current?.close();
    navigate(page);
  }
  function handleKeyDown(event: ReactKeyboardEvent<HTMLDialogElement>) {
    if (event.nativeEvent.isComposing) return;
    const results = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('.jump-item'),
    );
    const current = results.findIndex((button) => button === document.activeElement);
    const inSearch = event.target === input.current;
    if (event.key === 'ArrowDown' && (inSearch || current >= 0)) {
      event.preventDefault();
      results[Math.min(current + 1, results.length - 1)]?.focus();
    }
    if (event.key === 'ArrowUp' && current >= 0) {
      event.preventDefault();
      (current === 0 ? input.current : results[current - 1])?.focus();
    }
    if (event.key === 'Enter' && inSearch && items[0]) {
      event.preventDefault();
      choose(items[0].key);
    }
  }

  return (
    <>
      <button className="search-trigger" disabled={!ready} onClick={open}>
        <Icon name="search" />
        <span>Find a module</span>
        <kbd>⌘ / Ctrl K</kbd>
      </button>
      <dialog
        ref={dialog}
        className="jump-dialog"
        aria-labelledby="jump-title"
        onKeyDown={handleKeyDown}
      >
        <div className="dialog-head">
          <h2 id="jump-title">Go to a module</h2>
          <button
            className="secondary icon-button"
            aria-label="Close search"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <label>
          Search modules
          <input
            ref={input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Suppliers, proposals, Copilot…"
          />
        </label>
        <div className="jump-results">
          {items.map((item) => (
            <button key={item.key} className="jump-item" onClick={() => choose(item.key)}>
              <Icon name={item.key} />
              <span>
                {item.label}
                <small>{item.group}</small>
              </span>
              <Icon name="arrow" />
            </button>
          ))}
          {!items.length && <p>No matching modules.</p>}
        </div>
      </dialog>
    </>
  );
}
