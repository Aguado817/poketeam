import { BIOMES } from '../data/biomes.js';
import { QUICK_BUY_ITEMS } from '../data/items.js';
import { state, persist } from '../state.js';
import { generateShopRewards, applyShopItem, getRerollCost } from '../engine/shop.js';

export function renderShopView(onContinueNextWave, onHudUpdate) {
  const run = state.run;
  if (!run.pendingShop) {
    run.pendingShop = generateShopRewards(run);
    persist();
  }

  const rewardsEl = document.getElementById('shop-rewards');
  const quickEl = document.getElementById('shop-quick-buy');
  const rerollBtn = document.getElementById('btn-shop-reroll');
  const rerollCostEl = document.getElementById('shop-reroll-cost');
  const biomeBox = document.getElementById('shop-biome-choice');

  const rerollCost = getRerollCost(run);
  rerollCostEl.textContent = rerollCost;
  rerollBtn.disabled = run.money < rerollCost;
  rerollBtn.onclick = () => {
    if (run.money < rerollCost) return;
    run.money -= rerollCost;
    run.rerollsThisShop = (run.rerollsThisShop || 0) + 1;
    run.pendingShop = generateShopRewards(run);
    persist();
    onHudUpdate();
    renderShopView(onContinueNextWave, onHudUpdate);
  };

  rewardsEl.innerHTML = run.pendingShop.map((item, idx) => `
    <button class="item-card item-card--${item.rarity}" data-reward="${idx}">
      <span style="font-size:1.6rem">${item.icon}</span>
      <strong style="font-size:0.86rem">${item.name}</strong>
      <span class="muted" style="font-size:0.74rem">${item.desc}</span>
    </button>
  `).join('');

  rewardsEl.querySelectorAll('[data-reward]').forEach(btn => {
    btn.onclick = async () => {
      const item = run.pendingShop[Number(btn.dataset.reward)];
      await applyShopItem(run, item);
      run.pendingShop = null;
      advanceWaveOrChooseBiome(run, biomeBox, onContinueNextWave, onHudUpdate);
    };
  });

  // Tienda rápida de curación
  const mult = 1 + Math.floor(run.wave / 15) * 0.4;
  quickEl.innerHTML = QUICK_BUY_ITEMS.map((item, idx) => {
    const cost = Math.floor(item.baseCost * mult);
    return `
      <button class="btn btn--secondary" data-qb="${idx}" ${run.money < cost ? 'disabled' : ''}>
        ${item.name} (${cost} ₽)
      </button>
    `;
  }).join('');

  quickEl.querySelectorAll('[data-qb]').forEach(btn => {
    btn.onclick = async () => {
      const item = QUICK_BUY_ITEMS[Number(btn.dataset.qb)];
      const cost = Math.floor(item.baseCost * mult);
      if (run.money < cost) return;
      run.money -= cost;
      await applyShopItem(run, item);
      persist();
      onHudUpdate();
      renderShopView(onContinueNextWave, onHudUpdate);
    };
  });

  biomeBox.classList.add('hidden');
}

function advanceWaveOrChooseBiome(run, biomeBox, onContinueNextWave, onHudUpdate) {
  const changingBiome = run.wave % 10 === 0;
  const currentBiome = BIOMES[run.biomeId] || BIOMES.meadow;

  if (changingBiome && run.hasMap && currentBiome.next?.length) {
    biomeBox.classList.remove('hidden');
    biomeBox.innerHTML = `
      <h3 class="section-label">🗺️ Elige el siguiente bioma</h3>
      <div class="quick-buy-grid">
        ${currentBiome.next.map(id => `
          <button class="btn btn--primary" data-biome="${id}">${BIOMES[id].name}</button>
        `).join('')}
      </div>
    `;
    biomeBox.querySelectorAll('[data-biome]').forEach(btn => {
      btn.onclick = () => {
        run.biomeId = btn.dataset.biome;
        run.wave += 1;
        persist();
        onHudUpdate();
        onContinueNextWave();
      };
    });
    return;
  }

  if (changingBiome && currentBiome.next?.length) {
    run.biomeId = currentBiome.next[Math.floor(Math.random() * currentBiome.next.length)];
  }
  run.wave += 1;
  persist();
  onHudUpdate();
  onContinueNextWave();
}
