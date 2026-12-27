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

  // Tienda rápida de curación con validación de objetivos
  const mult = 1 + Math.floor(run.wave / 15) * 0.4;
  const hasInjured = run.team.some(p => p.hp > 0 && p.hp < p.maxHp);
  const hasFainted = run.team.some(p => p.hp <= 0);

  quickEl.innerHTML = QUICK_BUY_ITEMS.map((item, idx) => {
    const cost = Math.floor(item.baseCost * mult);
    const noTarget = (item.type === 'heal_active' && !hasInjured) || (item.type === 'revive_one' && !hasFainted);
    const disabled = run.money < cost || noTarget;
    return `
      <button class="btn btn--secondary" data-qb="${idx}" ${disabled ? 'disabled' : ''}>
        ${item.name} (${cost} ₽)
      </button>
    `;
  }).join('');

  quickEl.querySelectorAll('[data-qb]').forEach(btn => {
    btn.onclick = async () => {
      const item = QUICK_BUY_ITEMS[Number(btn.dataset.qb)];
      const cost = Math.floor(item.baseCost * mult);
      if (run.money < cost) return;

      if (item.type === 'heal_active' || item.type === 'revive_one') {
        openTargetPicker(run, item, cost, () => {
          persist();
          onHudUpdate();
          renderShopView(onContinueNextWave, onHudUpdate);
        });
        return;
      }

      run.money -= cost;
      await applyShopItem(run, item);
      persist();
      onHudUpdate();
      renderShopView(onContinueNextWave, onHudUpdate);
    };
  });

  biomeBox.classList.add('hidden');
}

function openTargetPicker(run, item, cost, onApplied) {
  const overlay = document.getElementById('modal-overlay');
  const card = document.getElementById('modal-card');
  const isRevive = item.type === 'revive_one';

  card.innerHTML = `
    <h3>${item.name} (${cost} ₽)</h3>
    <p class="muted" style="font-size:0.84rem">${isRevive ? 'Elige el Pokémon a revivir' : 'Elige el Pokémon a curar'}</p>
    <div style="display:flex;flex-direction:column;gap:8px;max-height:55vh;overflow-y:auto">
      ${run.team.map((p, idx) => {
        const valid = isRevive ? p.hp <= 0 : (p.hp > 0 && p.hp < p.maxHp);
        const sprite = p.shiny ? (p.sprites?.frontShiny || p.sprites?.front || '') : (p.sprites?.front || '');
        const hpLabel = p.hp <= 0 ? 'Debilitado' : `${p.hp}/${p.maxHp} PS`;
        return `
          <button class="btn btn--secondary" data-target="${idx}" ${valid ? '' : 'disabled'} style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px">
            <span style="display:flex;align-items:center;gap:8px">
              ${sprite ? `<img src="${sprite}" width="32" height="32" style="image-rendering:pixelated;object-fit:contain" />` : ''}
              <strong>${p.shiny ? '✨ ' : ''}${p.name}</strong>
              <span class="muted" style="font-size:0.78rem">Nv.${p.level}</span>
            </span>
            <span style="font-size:0.82rem;font-weight:700;color:${p.hp <= 0 ? '#f87171' : '#4ade80'}">${hpLabel}</span>
          </button>
        `;
      }).join('')}
    </div>
    <button class="btn btn--ghost" id="modal-target-cancel">Cancelar</button>
  `;

  overlay.classList.remove('hidden');

  card.querySelectorAll('[data-target]').forEach(btn => {
    btn.onclick = async () => {
      const idx = Number(btn.dataset.target);
      run.money -= cost;
      await applyShopItem(run, item, idx);
      overlay.classList.add('hidden');
      onApplied();
    };
  });

  document.getElementById('modal-target-cancel').onclick = () => {
    overlay.classList.add('hidden');
  };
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
