import { useCallback, useState } from 'react';

interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

const MAX_HISTORY_ENTRIES = 100;

export function useHistory<T>(initialPresent: T) {
  const [state, setState] = useState<HistoryState<T>>({
    past: [],
    present: initialPresent,
    future: [],
  });

  const commit = useCallback((nextOrUpdater: T | ((prev: T) => T)) => {
    setState((prev) => {
      const next =
        typeof nextOrUpdater === 'function'
          ? (nextOrUpdater as (p: T) => T)(prev.present)
          : nextOrUpdater;
      if (Object.is(next, prev.present)) return prev;
      const nextPast = [...prev.past, prev.present].slice(-MAX_HISTORY_ENTRIES);
      return {
        past: nextPast,
        present: next,
        future: [],
      };
    });
  }, []);

  const replacePresent = useCallback((nextOrUpdater: T | ((prev: T) => T)) => {
    setState((prev) => {
      const next =
        typeof nextOrUpdater === 'function'
          ? (nextOrUpdater as (p: T) => T)(prev.present)
          : nextOrUpdater;
      if (Object.is(next, prev.present)) return prev;
      return {
        ...prev,
        present: next,
      };
    });
  }, []);

  const commitFromSnapshot = useCallback((snapshotBeforeEdit: T, finalValue: T) => {
    setState((prev) => {
      if (Object.is(snapshotBeforeEdit, finalValue)) return prev;
      const nextPast = [...prev.past, snapshotBeforeEdit].slice(-MAX_HISTORY_ENTRIES);
      return {
        past: nextPast,
        present: finalValue,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    setState((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      const nextPast = prev.past.slice(0, -1);
      return {
        past: nextPast,
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      const nextFuture = prev.future.slice(1);
      return {
        past: [...prev.past, prev.present].slice(-MAX_HISTORY_ENTRIES),
        present: next,
        future: nextFuture,
      };
    });
  }, []);

  const reset = useCallback((nextInitial: T) => {
    setState({
      past: [],
      present: nextInitial,
      future: [],
    });
  }, []);

  return {
    present: state.present,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    commit,
    replacePresent,
    commitFromSnapshot,
    undo,
    redo,
    reset,
  };
}
