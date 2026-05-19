import { create } from 'zustand';
import { saveStore } from '../lib/cloudStorage';
import { wsKey, BASE_KEYS } from '../lib/workspaceKey';

// Review-mode pinned comments + threaded replies (B2). Net-new store,
// mirrors the persistence contract of the other zustand stores:
// localStorage write + cloud saveStore (cloudStorage resolves the team
// and no-ops for guests, so demo stays local-only — same as useTableStore).

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(wsKey(BASE_KEYS.review));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.comments)) return parsed;
    }
  } catch {
    // ignore parse errors
  }
  return null;
}

function persist(get) {
  const { comments } = get();
  const data = { comments };
  const key = wsKey(BASE_KEYS.review);
  localStorage.setItem(key, JSON.stringify(data));
  saveStore(key, data);
}

let nextId = Date.now();
function genId() {
  return `cmt_${nextId++}`;
}

const stored = loadFromStorage();

const useReviewStore = create((set, get) => ({
  comments: stored?.comments ?? [],

  addComment({ pageIndex, x, y, body, author }) {
    const text = (body || '').trim();
    if (!text) return null;
    const comment = {
      id: genId(),
      pageIndex,
      x,
      y,
      author: author || 'You',
      body: text,
      resolved: false,
      createdAt: Date.now(),
      replies: [],
    };
    set({ comments: [...get().comments, comment] });
    persist(get);
    return comment.id;
  },

  addReply(commentId, { author, body }) {
    const text = (body || '').trim();
    if (!text) return;
    set({
      comments: get().comments.map((c) =>
        c.id === commentId
          ? { ...c, replies: [...c.replies, { id: genId(), author: author || 'You', body: text, createdAt: Date.now() }] }
          : c
      ),
    });
    persist(get);
  },

  toggleResolved(commentId) {
    set({
      comments: get().comments.map((c) =>
        c.id === commentId ? { ...c, resolved: !c.resolved } : c
      ),
    });
    persist(get);
  },

  removeComment(commentId) {
    set({ comments: get().comments.filter((c) => c.id !== commentId) });
    persist(get);
  },

  // Cloud hydration (called by the same load path other stores use).
  setComments(comments) {
    set({ comments: Array.isArray(comments) ? comments : [] });
  },
}));

export default useReviewStore;
