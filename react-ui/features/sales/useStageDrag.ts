// CRM-03 · Drag a card to another stage column with Pointer Events (mouse, pen and touch).
// The drop runs the same checked command as the "Move stage" selector, which stays the keyboard path.
// Nothing moves optimistically: a refused drop leaves the card where it was and explains why.
import {useEffect, useRef, useState, type PointerEvent as ReactPointerEvent} from 'react';
import type {Stage} from '../../../src/sales.ts';

const THRESHOLD = 4; // pixels before a press on the handle counts as a drag

export type StageDrag = {leadId: string; from: Stage; over?: Stage};

/** Column under the pointer, from the data-stage attribute the board puts on each column. */
function stageAt(x: number, y: number): Stage | undefined {
  const column = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-stage]');
  return (column?.dataset.stage as Stage | undefined) ?? undefined;
}

export function useStageDrag(
  onDrop: (leadId: string, stage: Stage) => Promise<boolean>,
  disabled: boolean,
) {
  const [drag, setDrag] = useState<StageDrag>();
  const start = useRef<{
    x: number;
    y: number;
    leadId: string;
    from: Stage;
    active: boolean;
  } | null>(null);
  const pending = useRef(false);

  const cancel = () => {
    start.current = null;
    setDrag(undefined);
  };

  useEffect(() => {
    if (!drag) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drag]);

  /** Props for the drag handle of one card. */
  function handleProps(leadId: string, from: Stage) {
    return {
      onPointerDown(e: ReactPointerEvent<HTMLElement>) {
        if (disabled || pending.current || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = {x: e.clientX, y: e.clientY, leadId, from, active: false};
      },
      onPointerMove(e: ReactPointerEvent<HTMLElement>) {
        const s = start.current;
        if (!s) return;
        if (!s.active && Math.hypot(e.clientX - s.x, e.clientY - s.y) < THRESHOLD) return;
        s.active = true;
        const over = stageAt(e.clientX, e.clientY);
        setDrag((d) =>
          d && d.over === over && d.leadId === s.leadId
            ? d
            : {leadId: s.leadId, from: s.from, over},
        );
      },
      async onPointerUp(e: ReactPointerEvent<HTMLElement>) {
        const s = start.current;
        if (!s) return;
        const over = s.active ? stageAt(e.clientX, e.clientY) : undefined;
        cancel();
        if (!over || over === s.from || pending.current) return;
        pending.current = true; // one drop at a time: a second drag waits for the first save
        try {
          await onDrop(s.leadId, over);
        } finally {
          pending.current = false;
        }
      },
      onPointerCancel: cancel,
      onLostPointerCapture() {
        if (start.current && !start.current.active) start.current = null;
      },
    };
  }

  return {drag, handleProps};
}
