import { create } from 'zustand';

export type ToastKind = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  kind: ToastKind;
  msg: string;
}

interface ToastState {
  toasts: Toast[];
  push: (msg: string, kind?: ToastKind) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;

const MAX_TOASTS = 3;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (msg, kind = 'info') => {
    let insertedId: number | null = null;
    set((s) => {
      // Deduplicate identical active messages to avoid spam during lag/double-clicks
      if (s.toasts.some((t) => t.kind === kind && t.msg === msg)) {
        return s;
      }
      const id = nextId++;
      insertedId = id;
      const next = [...s.toasts, { id, kind, msg }];
      return { toasts: next.slice(-MAX_TOASTS) };
    });
    if (insertedId !== null) {
      const idToRemove = insertedId;
      setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== idToRemove) })), 4000);
    }
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
