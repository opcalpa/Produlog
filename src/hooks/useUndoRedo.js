import { useState, useCallback, useRef, useEffect } from 'react';

const MAX_HISTORY = 50;

/**
 * Global undo/redo hook that tracks snapshots of multiple stores.
 * Call `snapshot()` before any user action to save current state.
 * Call `undo()` / `redo()` to navigate history.
 */
export default function useUndoRedo(getState, setState) {
  const history = useRef([]);
  const future = useRef([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const updateFlags = useCallback(() => {
    setCanUndo(history.current.length > 0);
    setCanRedo(future.current.length > 0);
  }, []);

  const snapshot = useCallback(() => {
    const state = getState();
    history.current.push(JSON.stringify(state));
    if (history.current.length > MAX_HISTORY) {
      history.current.shift();
    }
    future.current = [];
    updateFlags();
  }, [getState, updateFlags]);

  const undo = useCallback(() => {
    if (history.current.length === 0) return;
    const current = JSON.stringify(getState());
    future.current.push(current);
    const prev = history.current.pop();
    setState(JSON.parse(prev));
    updateFlags();
  }, [getState, setState, updateFlags]);

  const redo = useCallback(() => {
    if (future.current.length === 0) return;
    const current = JSON.stringify(getState());
    history.current.push(current);
    const next = future.current.pop();
    setState(JSON.parse(next));
    updateFlags();
  }, [getState, setState, updateFlags]);

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Shift+Z
  useEffect(() => {
    function handleKey(e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      // Don't hijack the OS text-undo while editing a field / free text object —
      // otherwise Cmd+Z in a contentEditable or input nukes the whole catalog
      // instead of the user's keystrokes.
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      if (e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.key === 'z' && e.shiftKey) || e.key === 'y') {
        e.preventDefault();
        redo();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [undo, redo]);

  return { snapshot, undo, redo, canUndo, canRedo };
}
