import {useCallback, useEffect, useRef, useState} from 'react';
import {
  commitWorkspace,
  initializeWorkspace,
  openWorkspace,
  readWorkspace,
  watchWorkspace,
  workspaceVersion,
} from '../../demo/store.mjs';
import {
  firstRunWorkspace,
  normalizeWorkspace,
  saveWorkspace,
  workspaceSaveNotice,
  type AppWorkspace,
  type WorkspaceChange,
} from '../workspace.ts';

export function useWorkspaceSession() {
  const [state, setState] = useState<AppWorkspace | null>(null);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [externalChange, setExternalChange] = useState(false);
  const db = useRef<IDBDatabase | null>(null);
  const busy = useRef(false);
  const savedVersion = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    let opened: IDBDatabase | null = null;
    let unwatch: (() => void) | undefined;

    async function connect() {
      try {
        opened = await openWorkspace();
        if (!active) {
          opened.close();
          return;
        }

        const raw = await readWorkspace(opened);
        const initial = raw ?? (await initializeWorkspace(opened, firstRunWorkspace));
        if (!active) return;

        const snapshot = normalizeWorkspace(initial);
        savedVersion.current = workspaceVersion(snapshot);
        db.current = opened;
        setState(snapshot);
        unwatch = watchWorkspace(
          opened,
          () => savedVersion.current,
          () => setExternalChange(true),
        );
      } catch (error) {
        if (!active) return;
        setFailed(true);
        setMessage(error instanceof Error ? error.message : 'Local storage unavailable.');
      }
    }

    void connect();
    return () => {
      active = false;
      unwatch?.();
      opened?.close();
      db.current = null;
    };
  }, []);

  const change: WorkspaceChange = async (transform, onFailure) => {
    const connection = db.current;
    const expected = savedVersion.current;
    const result = await saveWorkspace(
      busy,
      connection ? (update) => commitWorkspace(connection, expected, update) : null,
      transform,
    );

    if (result.kind === 'saved') {
      savedVersion.current = workspaceVersion(result.value);
      setState(result.value);
    }
    if (result.kind === 'stale') setExternalChange(true);

    const notice = workspaceSaveNotice(result);
    if (result.kind !== 'saved' && onFailure) {
      setMessage('');
      onFailure(notice);
    } else {
      setMessage(notice);
    }
    return result.kind === 'saved';
  };

  const clearIdleMessage = useCallback(() => {
    if (!busy.current) setMessage('');
  }, []);

  return {state, message, failed, externalChange, change, setMessage, clearIdleMessage};
}
