/**
 * 牛客娘挂机游戏 - 卡片 UI
 */

const CardsUi = {
  selectedDefId: null,
  pendingSlot: null,
  slotSignature: '',
  dragging: false,
  gridSignature: '',
  refreshUI: null,
  getActivePanel: null,

  init({ refreshUI, getActivePanel }) {
    this.refreshUI = refreshUI;
    this.getActivePanel = getActivePanel;
  },

  resetSelection() {
    this.dialog?.close();
    this.pendingSlot = null;
    this.slotSignature = '';
    this.selectedDefId = null;
    this.gridSignature = '';
  },

  invalidate() {
    this.gridSignature = '';
  },

  updatePanel() {
    if (this.dragging) return;
    const signature = JSON.stringify([Cards.slots, Cards.owned, this.pendingSlot]);
    if (signature === this.slotSignature) return;
    this.slotSignature = signature;
    const slotsEl = document.getElementById('cards-slots');
    if (!slotsEl) return;

    slotsEl.innerHTML = '';
    for (let i = 0; i < Cards.SLOT_COUNT; i++) {
      const defId = Cards.slots[i];
      const def = defId ? CardDefs[defId] : null;
      const level = defId ? Cards.getHighestLevel(defId) : 0;
      const slotDiv = document.createElement('button');
      slotDiv.type = 'button';
      slotDiv.title = '点击后选卡，或拖入卡片';
      slotDiv.className = 'cards-slot' + (def ? ' filled' : '');
      slotDiv.classList.toggle('choosing', this.pendingSlot === i);
      slotDiv.addEventListener('click', () => { this.pendingSlot = this.pendingSlot === i ? null : i; this.updatePanel(); });
      slotDiv.addEventListener('dragover', e => { e.preventDefault(); slotDiv.classList.add('choosing'); });
      slotDiv.addEventListener('dragleave', () => slotDiv.classList.toggle('choosing', this.pendingSlot === i));
      slotDiv.addEventListener('drop', e => { e.preventDefault(); this.dragging = false; Cards.equip(e.dataTransfer.getData('text/plain'), i); this.pendingSlot = null; this.slotSignature = ''; Save.saveToCache(); this.refreshUI?.(); });
      if (def) {
        slotDiv.dataset.rarity = def.rarity;
        slotDiv.innerHTML = `
          <img class="cards-slot-art" src="${def.art}" alt="" draggable="false" />
          <span class="cards-slot-name">${def.name}</span>
          <span class="cards-slot-level">Lv.${level}</span>`;
      } else {
        slotDiv.innerHTML = `
          <span class="cards-slot-icon" style="opacity:0.2;font-size:1.8rem">□</span>
          <span class="cards-slot-empty-label">空槽</span>`;
      }
      slotsEl.appendChild(slotDiv);
    }

    const attrsEl = document.getElementById('cards-attrs-zone');
    if (attrsEl) {
      const bonusLines = Cards.formatBonusLines(Cards.getBonuses());
      attrsEl.innerHTML = `
        <div class="cards-section-label">卡片加成</div>
        ${bonusLines.length
          ? bonusLines.map(line => `<div class="cards-attr-row"><span>${line}</span></div>`).join('')
          : '<div class="cards-attr-row"><span>暂无加成</span></div>'}`;
    }
  },

  renderDetail() {
    if (!this.dialog?.open) return;
    const emptyEl  = document.getElementById('cards-detail-empty');
    const contentEl = document.getElementById('cards-detail-content');
    if (!emptyEl || !contentEl) return;

    const defId = this.selectedDefId;
    const def = defId ? CardDefs[defId] : null;
    const entry = defId ? Cards.getEntry(defId) : null;

    const paneEl = document.getElementById('cards-detail-pane');
    if (!def || !entry) {
      if (paneEl) paneEl.classList.add('hidden');
      contentEl.classList.add('hidden');
      return;
    }
    if (paneEl) paneEl.classList.remove('hidden');
    emptyEl.classList.add('hidden');
    contentEl.classList.remove('hidden');

    const level = Cards.getHighestLevel(defId);
    this.dialog.dataset.rarity = def.rarity;
    const index = Math.max(0, MathCardData.findIndex(row => row[0] === defId));
    const artwork = this.dialog.querySelector('.collectible-art img');
    if (artwork.getAttribute('src') !== def.art) artwork.src = def.art;
    artwork.alt = `${def.name}立绘`;
    this.dialog.querySelector('blockquote').textContent = [
      '今天多算对一道，明天就少挨一下。', '笔尖很短，通往答案的路很长。',
      '脑子转起来的时候，世界也会让路。', '把走神夹在这一页，下一页再说。',
      '横看是草稿，竖看是胜算。', '时间不会停，但可以多借我十秒。',
      '绕了一圈，不等于回到原点。', '灵感没有排队，它们只是同时到了。',
      '原来那个等号，两边都是可能。', '退一步不是认输，是为了助跑。',
      '把小小的勇气，乘上再试一次。', '草稿上的每一个点，都曾是不肯放弃的夜晚。',
      '越是无解，越要把笔握稳。', '数字也有节拍，听懂的人不用打拍子。',
      '世界一直在变，我的答案是坚持。', '一个人的心算，也能响成一支乐队。',
      '王冠藏在那些划掉又重写的地方。', '今天只进步一点点。明天，把它乘起来。'
    ][index];
    document.getElementById('cards-detail-icon').textContent = def.icon;
    document.getElementById('cards-detail-name').textContent = def.name;
    const typeEl = document.getElementById('cards-detail-type');
    if (typeEl) typeEl.textContent = def.type || '';
    const rarityEl = document.getElementById('cards-detail-rarity');
    if (rarityEl) {
      rarityEl.textContent = RARITY_LABELS[def.rarity] || def.rarity;
      rarityEl.dataset.rarity = def.rarity;
    }
    const descEl = document.getElementById('cards-detail-desc');
    if (descEl) descEl.textContent = def.description || '';

    const levelsEl = document.getElementById('cards-detail-levels');
    if (levelsEl) {
      levelsEl.innerHTML = '';
      for (const lv of [level]) {
        const bonus = Cards.getLevelBonus(defId, lv);
        const row = document.createElement('div');
        row.className = 'cards-level-row' + (lv === level ? ' active-level' : '');
        const effectParts = Object.entries(def.baseBonus).map(([key, base]) => {
          const reduction = CardEffects.isReduction(key);
          const meta = CARD_BONUS_FIELDS[key];
          const label = meta?.label || CardEffects.defs[key]?.[0];
          const suffix = meta?.suffix || CardEffects.defs[key]?.[1] || '';
          const formula = reduction ? `(1 − ${+(1 - base / 100).toFixed(4)}^lv) × 100` : CardEffects.defs[key] ? `${base} × lv` : `${base} × 1.5^(lv − 1)`;
          const value = reduction ? -Math.expm1(-bonus[key]) * 100 : bonus[key];
          const kind = reduction ? 'guard' : /atk|Damage|battleSpeed/.test(key) ? 'attack' : /hp|Heal|shield|lifeSteal/.test(key) ? 'vital' : 'resource';
          return `<span class="trait ${kind}"><span>${label}</span><strong>${reduction ? '−' : '+'}${Utils.formatNumber(value)}${suffix}</strong><code>${formula}${suffix}</code></span>`;
        });
        row.innerHTML = `
          <span class="cards-level-badge">Lv.${lv}</span>
          <span class="cards-level-effect">${effectParts.map(text => `<span>${text}</span>`).join('') || '—'}</span>
          <span class="cards-level-stacks">×${entry.stacks[lv - 1] || 0}</span>`;
        levelsEl.appendChild(row);
      }
    }

    const btnEquip   = document.getElementById('btn-card-equip');
    const btnUnequip = document.getElementById('btn-card-unequip');
    const btnMerge   = document.getElementById('btn-card-merge');
    if (btnEquip)   btnEquip.disabled   = Cards.isSlotted(defId);
    if (btnUnequip) btnUnequip.disabled = !Cards.isSlotted(defId);
    if (btnMerge)   btnMerge.disabled   = !Cards.canMerge(defId);
  },

  updateDisplay() {
    if (this.getActivePanel?.() !== 'cards' || this.dragging) return;

    const grid = document.getElementById('cards-grid');
    if (!grid) return;

    const sig = JSON.stringify(Cards.owned.map(c => ({ d: c.defId, s: c.stacks })))
      + '|' + JSON.stringify(Cards.slots) + '|' + this.selectedDefId;
    if (sig !== this.gridSignature) {
      this.gridSignature = sig;
      grid.innerHTML = '';
      Cards.owned.forEach(({ defId }) => {
        const def = CardDefs[defId];
        if (!def) return;
        const level = Cards.getHighestLevel(defId);
        const total = Cards.getTotalCount(defId);
        const slotted = Cards.isSlotted(defId);
        const item = document.createElement('button');
        item.type = 'button';
        item.draggable = true;
        item.addEventListener('dragstart', e => { this.dragging = true; e.dataTransfer.setData('text/plain', defId); e.dataTransfer.effectAllowed = 'move'; });
        item.addEventListener('dragend', () => { this.dragging = false; this.slotSignature = ''; this.refreshUI?.(); });
        item.title = Cards.formatBonusLines(Cards.getLevelBonus(defId, level)).join('\n');
        item.className = 'card-item' +
          (defId === this.selectedDefId ? ' selected' : '') +
          (slotted ? ' slotted' : '');
        item.dataset.rarity = def.rarity;
        item.dataset.defId = defId;
        item.innerHTML = `
          <img class="card-item-art" src="${def.art}" alt="" loading="lazy" draggable="false" />
          <span class="card-item-name">${def.name}</span>
          <span class="card-item-level">Lv.${level}</span>
          <span class="card-item-count">×${Utils.formatNumber(total)}</span>`;
        item.addEventListener('click', () => {
          if (this.pendingSlot !== null) {
            Cards.equip(defId, this.pendingSlot);
            this.pendingSlot = null;
            Save.saveToCache();
            this.refreshUI?.();
            return;
          }
          this.selectedDefId = defId;
          this.dialog.showModal();
          this.invalidate();
          this.renderDetail();
          this.updateDisplay();
        });
        grid.appendChild(item);
      });
    }

    this.renderDetail();
    this.updatePanel();
  },

  bindEvents() {
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'collectible-dialog';
    this.dialog.setAttribute('aria-labelledby', 'cards-detail-name');
    const pane = document.getElementById('cards-detail-pane');
    this.dialog.appendChild(pane);
    document.body.appendChild(this.dialog);
    const close = document.createElement('button');
    close.className = 'collectible-close'; close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', '关闭');
    close.addEventListener('click', () => this.dialog.close());
    this.dialog.prepend(close);
    const art = document.createElement('div'); art.className = 'collectible-art'; art.innerHTML = '<img alt="" />';
    document.getElementById('cards-detail-levels').before(art);
    document.getElementById('cards-detail-content').appendChild(document.createElement('blockquote'));
    this.dialog.addEventListener('close', () => { this.selectedDefId = null; });
    this.dialog.addEventListener('click', e => { if (e.target !== this.dialog) return; const r = this.dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.dialog.close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { this.pendingSlot = null; this.updatePanel(); } });
    const mergeAll = document.createElement('button'); mergeAll.type = 'button'; mergeAll.className = 'cards-action-btn collection-merge'; mergeAll.textContent = '自动合成全部';
    mergeAll.addEventListener('click', () => { Cards.owned.forEach(({ defId }) => Cards.mergeAll(defId)); Save.saveToCache(); this.refreshUI?.(); });
    document.querySelector('.cards-collection-pane').prepend(mergeAll);
    document.querySelector('.cards-detail-actions').remove();
    const btnEquip = document.getElementById('btn-card-equip');
    const btnUnequip = document.getElementById('btn-card-unequip');
    const btnMerge = document.getElementById('btn-card-merge');
    if (btnMerge) btnMerge.textContent = '合成全部';
    if (btnEquip) {
      btnEquip.addEventListener('click', () => {
        if (this.selectedDefId && Cards.equip(this.selectedDefId, 0)) {
          this.refreshUI?.();
        }
      });
    }
    if (btnUnequip) {
      btnUnequip.addEventListener('click', () => {
        if (this.selectedDefId) {
          const slotIdx = Cards.slots.indexOf(this.selectedDefId);
          if (slotIdx !== -1) Cards.unequip(slotIdx);
          this.refreshUI?.();
        }
      });
    }
    if (btnMerge) {
      btnMerge.addEventListener('click', () => {
        if (this.selectedDefId && Cards.mergeAll(this.selectedDefId)) {
          this.refreshUI?.();
        }
      });
    }
  }
};
