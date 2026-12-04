import {useState, useRef, useId, useLayoutEffect, type ReactNode} from 'react';
/** group: optional section name. Tabs of one group sit together after a visible group label, and each tab
 * is described by its group, so the tablist stays one keyboard sequence and every tab keeps its name. */
export type FileTab<T extends string = string> = {
  id: T;
  label: string;
  content: ReactNode;
  group?: string;
};
export function FileTabs<T extends string>({
  tabs,
  initial = 'overview',
  label,
  value,
  onValueChange,
}: {
  tabs: FileTab<T>[];
  initial?: string;
  label: string;
  value?: T;
  onValueChange?: (id: T) => void;
}) {
  const [local, setActive] = useState(initial),
    active = value ?? local,
    bar = useRef<HTMLDivElement>(null),
    prefix = useId();
  // The label element of a tab's group: the first tab of that run of tabs renders it.
  const groupId = (i: number) => {
    let first = i;
    while (first > 0 && tabs[first - 1].group === tabs[i].group) first--;
    return prefix + '-group-' + first;
  };
  function select(id: T) {
    if (onValueChange) onValueChange(id);
    else setActive(id);
  }
  useLayoutEffect(() => {
    const list = bar.current,
      tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && tab) {
      const frame = list.getBoundingClientRect(),
        item = tab.getBoundingClientRect();
      if (item.left < frame.left + 4) list.scrollLeft += item.left - frame.left - 4;
      else if (item.right > frame.right - 4) list.scrollLeft += item.right - frame.right + 4;
    }
  }, [active]);
  return (
    <>
      <div className="file-tabs" role="tablist" aria-label={label} ref={bar}>
        {tabs.map((t, i) => [
          t.group && t.group !== tabs[i - 1]?.group ? (
            <span key={'group-' + t.group} className="file-tab-group" aria-hidden="true">
              <span id={prefix + '-group-' + i}>{t.group}</span>
            </span>
          ) : null,
          <button
            type="button"
            key={t.id}
            role="tab"
            id={prefix + '-tab-' + t.id}
            aria-controls={prefix + '-pane-' + t.id}
            aria-selected={active === t.id}
            aria-describedby={t.group ? groupId(i) : undefined}
            tabIndex={active === t.id ? 0 : -1}
            className={active === t.id ? 'active' : ''}
            onClick={() => select(t.id)}
            onKeyDown={(e) => {
              let next = -1;
              if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
              if (e.key === 'ArrowLeft') next = (i + tabs.length - 1) % tabs.length;
              if (e.key === 'Home') next = 0;
              if (e.key === 'End') next = tabs.length - 1;
              if (next >= 0) {
                e.preventDefault();
                select(tabs[next].id);
                bar.current
                  ?.querySelectorAll<HTMLButtonElement>('[role=tab]')
                  [next]?.focus({preventScroll: true});
              }
            }}
          >
            {t.label}
          </button>,
        ])}
      </div>
      {tabs.map((t) => (
        <div
          role="tabpanel"
          key={t.id}
          id={prefix + '-pane-' + t.id}
          aria-labelledby={prefix + '-tab-' + t.id}
          hidden={active !== t.id}
        >
          {t.content}
        </div>
      ))}
    </>
  );
}
