const ShopUi = {
  mode: 'buy',
  signature: '',

  reset() {
    this.mode = 'buy';
    this.signature = '';
    document.getElementById('shop-result').textContent = '';
  },

  update() {
    const balance = document.getElementById('shop-balance');
    const displayBalance = '时间之砂 ' + Utils.formatNumber(Resources.timeSand);
    if (balance.textContent !== displayBalance) balance.textContent = displayBalance;

    const buying = this.mode === 'buy';
    const ids = buying ? Object.keys(ExpeditionGear.catalog) : Object.keys(Expedition.gearBag);
    const rows = ids.flatMap(id => {
      const def = ExpeditionGear.defs[id];
      const offer = buying ? Expedition.shopOffer(id) : null;
      if (buying && !offer) return [];
      const price = buying ? offer.price : ExpeditionGear.sellPrice(id);
      const stock = buying ? (offer.remaining == null ? '' : `剩余 ${offer.remaining}`) : `库存 ${Expedition.gearBag[id]}`;
      const soldOut = buying && offer.remaining === 0;
      return [`<li class="shop-row">
        <div class="shop-item"><span class="shop-rarity" data-rarity="${def.rarity}">${def.rarity}</span>
          <div><strong>${def.name}</strong><small>${ExpeditionGear.describe(id)}</small></div>
        </div>
        <span class="shop-stock">${stock}</span>
        <button type="button" data-trade="${id}" ${soldOut || (buying && Resources.timeSand < price) ? 'disabled' : ''}>
          ${soldOut ? '售罄' : `${buying ? '购买' : '出售'} · ${Utils.formatNumber(price)}`}
        </button>
      </li>`];
    });
    const core = buying ? Expedition.coreOffer() : null;
    if (core) rows.push(`<li class="shop-row">
      <div class="shop-item"><span class="shop-rarity" aria-hidden="true">◇</span>
        <div><strong>演算晶核</strong><small>突破材料</small></div>
      </div>
      <span class="shop-stock"></span>
      <button type="button" data-buy-core ${Resources.timeSand < core.price ? 'disabled' : ''}>
        购买 · ${Utils.formatNumber(core.price)}
      </button>
    </li>`);
    const content = `<div class="shop-tabs" aria-label="交易方式">
      <button type="button" data-shop-mode="buy" aria-pressed="${buying}">购买</button>
      <button type="button" data-shop-mode="sell" aria-pressed="${!buying}">出售</button>
    </div>
    ${rows.length ? `<ul class="shop-items">${rows.join('')}</ul>` :
      `<p class="shop-empty">${buying ? '暂无商品' : '没有可出售的装备'}</p>`}`;
    if (content !== this.signature) {
      this.signature = content;
      document.getElementById('expedition-shop').innerHTML = content;
    }
  },

  bindEvents(update) {
    const result = document.getElementById('shop-result');
    document.getElementById('expedition-shop').addEventListener('click', async event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.dataset.shopMode) {
        this.mode = button.dataset.shopMode;
        result.textContent = '';
      } else if (button.hasAttribute('data-buy-core')) {
        if (this.mode !== 'buy' || !Expedition.buyCore()) return;
        Save.saveToCache();
        result.textContent = '已购买 演算晶核 ×1';
      } else {
        const id = button.dataset.trade;
        const def = ExpeditionGear.defs[id];
        if (!def) return;
        const buying = this.mode === 'buy';
        if (!buying && ['SR', 'SSR', 'UR'].includes(def.rarity) && !await DialogUi.confirm(
          `出售「${def.name}」可获得 ${ExpeditionGear.sellPrice(id)} 时间之砂。`, { title: '出售装备？', accept: '出售' })) return;
        if (!(buying ? Expedition.buyGear(id) : Expedition.sellGear(id))) return;
        Save.saveToCache();
        result.textContent = `已${buying ? '购买' : '出售'} ${def.name} ×1`;
      }
      update();
    });
  }
};
