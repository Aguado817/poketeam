import { state } from '../state.js';
import { pullEggs } from '../engine/eggs.js';

export function renderEggsView() {
  const vouchersEl = document.getElementById('eggs-vouchers');
  const incEl = document.getElementById('eggs-incubator');
  const v = state.profile.vouchers;

  const tiers = [
    { key: 'common', name: 'Común (x1)', icon: '🎟️', qty: v.common || 0 },
    { key: 'plus', name: 'Plus (x5)', icon: '🎫', qty: v.plus || 0 },
    { key: 'premium', name: 'Premium (x10)', icon: '👑', qty: v.premium || 0 }
  ];

  vouchersEl.innerHTML = tiers.map(t => `
    <button class="item-card" data-tier="${t.key}" ${t.qty <= 0 ? 'disabled' : ''}>
      <span style="font-size:1.6rem">${t.icon}</span>
      <strong>${t.name}</strong>
      <span class="badge">Tienes: ${t.qty}</span>
    </button>
  `).join('');

  vouchersEl.querySelectorAll('[data-tier]').forEach(btn => {
    btn.onclick = () => {
      pullEggs(btn.dataset.tier);
      renderEggsView();
    };
  });

  if (!state.profile.eggs.length) {
    incEl.innerHTML = '<div class="muted">No tienes huevos incubando. Gana vales derrotando jefes o en la tienda.</div>';
    return;
  }

  incEl.innerHTML = state.profile.eggs.map(e => `
    <div class="setting-row">
      <div>
        <strong>🥚 Huevo ${e.rarity.toUpperCase()}</strong>
        <div class="muted">Faltan ${e.wavesLeft} de ${e.totalWaves} oleadas</div>
      </div>
      <span class="badge">${Math.round(((e.totalWaves - e.wavesLeft) / e.totalWaves) * 100)}%</span>
    </div>
  `).join('');
}
