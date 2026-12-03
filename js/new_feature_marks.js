/**
 * New feature markers.
 * Adds a small badge to newly unlocked clickable UI until the player hovers it.
 */
const NewFeatureMarks = {
  storageKey: 'nowcodergirl_seen_features_v1',
  seen: new Set(),

  init() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      this.seen = new Set(raw ? JSON.parse(raw) : []);
    } catch {
      this.seen = new Set();
    }
    this.bindEvents();
  },

  save() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify([...this.seen]));
    } catch {
      /* localStorage can be unavailable in some embedded contexts. */
    }
  },

  assign(el, featureId, available = true) {
    if (!el) return;
    if (available && featureId) {
      el.dataset.newFeatureId = featureId;
      return;
    }
    delete el.dataset.newFeatureId;
    el.classList.remove('new-feature-pending');
  },

  isVisibleFeature(el) {
    return !!el.dataset.newFeatureId &&
      !el.classList.contains('locked') &&
      !el.classList.contains('hidden') &&
      !el.classList.contains('research-done-hidden');
  },

  apply(root = document) {
    root.querySelectorAll('[data-new-feature-id]').forEach((el) => {
      const id = el.dataset.newFeatureId;
      el.classList.toggle('new-feature-pending', this.isVisibleFeature(el) && !this.seen.has(id));
    });
  },

  markSeen(el) {
    const id = el?.dataset?.newFeatureId;
    if (!id || this.seen.has(id)) return;
    this.seen.add(id);
    this.save();
    el.classList.remove('new-feature-pending');
  },

  bindEvents() {
    document.addEventListener('pointerover', (e) => {
      const el = e.target.closest('[data-new-feature-id]');
      if (el) this.markSeen(el);
    });
  }
};
