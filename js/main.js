import { state, initState, syncOnLogin, persist } from './state.js';
import { initCloud, getCloudUser } from './cloud.js';
import { getSpriteUrl } from './data/pokedex.js';
import { openStarterSelect } from './ui/starterSelect.js';
import { configureBattleCallbacks, startWaveBattle } from './ui/battleView.js';
import { renderShopView } from './ui/shopView.js';
import { renderEggsView } from './ui/eggsView.js';
import { renderSettingsView } from './ui/settingsView.js';


let prevView = 'home';

function showView(name) {
  if (name !== 'eggs' && name !== 'settings') prevView = name;
  state.currentView = name;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('view--active'));
  document.getElementById(`view-${name}`)?.classList.add('view--active');
  updateHud();
}

function updateHud() {
  const run = state.run;
  const modeEl = document.getElementById('hud-mode');
  const waveEl = document.getElementById('hud-wave');
  const moneyEl = document.getElementById('hud-money');

  if (run && (state.currentView === 'battle' || state.currentView === 'shop')) {
    modeEl.textContent = run.mode === 'classic' ? 'Clásico' : 'Infinito';
    waveEl.textContent = `Oleada ${run.wave}${run.mode === 'classic' ? '/200' : ''}`;
    moneyEl.textContent = `${run.money} ₽`;
    moneyEl.classList.remove('hidden');
  } else {
    modeEl.textContent = 'PokeTeam';
    waveEl.textContent = state.currentView === 'home' ? 'Menú Principal' : '';
    moneyEl.classList.add('hidden');
  }
}

function renderHome() {
  const p = state.profile;
  const unlockedList = Object.values(p.unlocked);
  document.getElementById('stat-unlocked').textContent = unlockedList.length;
  document.getElementById('stat-shinies').textContent = unlockedList.filter(x => x.shiny).length;
  document.getElementById('stat-best-wave').textContent = p.bestWave || 0;

  const totalVouchers = (p.vouchers.common || 0) + (p.vouchers.plus || 0) + (p.vouchers.premium || 0);
  document.getElementById('home-vouchers-count').textContent = totalVouchers;

  const contBtn = document.getElementById('btn-continue-run');
  contBtn.classList.toggle('hidden', !state.run);
  if (state.run) contBtn.textContent = `Continuar (Oleada ${state.run.wave})`;

  const endlessBtn = document.getElementById('btn-new-endless');
  endlessBtn.disabled = !p.classicCleared;
  endlessBtn.textContent = p.classicCleared ? 'Modo Infinito' : 'Modo Infinito (Completa Clásico)';

  const matchups = [[6, 9], [248, 149], [384, 382], [254, 257], [376, 373], [94, 65]];
  const [leftId, rightId] = matchups[Math.floor(Math.random() * matchups.length)];
  const leftImg = document.getElementById('home-poke-left');
  const rightImg = document.getElementById('home-poke-right');
  if (leftImg && !leftImg.src) leftImg.src = getSpriteUrl(leftId);
  if (rightImg && !rightImg.src) rightImg.src = getSpriteUrl(rightId);

  const cloudBar = document.getElementById('btn-home-cloud');
  const cloudText = document.getElementById('home-cloud-text');
  const user = getCloudUser();
  if (cloudBar && cloudText) {
    cloudBar.classList.toggle('home-cloud-bar--connected', Boolean(user));
    cloudText.textContent = user
      ? `Guardado en la nube · ${user.email}`
      : 'Inicia sesión o crea cuenta para guardar';
  }
}

function showModal(html) {
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-card').innerHTML = html;
  overlay.classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
}

function openShop() {
  showView('shop');
  renderShopView(() => {
    showView('battle');
    startWaveBattle();
  }, updateHud);
}

function initEvents() {
  document.getElementById('btn-continue-run').onclick = () => {
    if (!state.run) return;
    if (state.run.pendingShop) openShop();
    else { showView('battle'); startWaveBattle(); }
  };

  document.getElementById('btn-new-classic').onclick = () => {
    showView('starter');
    openStarterSelect('classic', () => { showView('battle'); startWaveBattle(); });
  };

  document.getElementById('btn-new-endless').onclick = () => {
    showView('starter');
    openStarterSelect('endless', () => { showView('battle'); startWaveBattle(); });
  };

  const openEggs = () => { showView('eggs'); renderEggsView(); };
  document.getElementById('btn-open-eggs').onclick = openEggs;
  document.getElementById('btn-eggs-nav').onclick = openEggs;
  document.getElementById('btn-close-eggs').onclick = () => {
    showView(prevView);
    if (prevView === 'home') renderHome();
  };

  document.getElementById('btn-settings-nav').onclick = () => {
    showView('settings');
    renderSettingsView(() => { renderHome(); updateHud(); });
  };
  document.getElementById('btn-close-settings').onclick = () => {
    showView(prevView);
    if (prevView === 'home') renderHome();
  };
  document.getElementById('btn-home-cloud').onclick = () => {
    showView('settings');
    renderSettingsView(() => { renderHome(); updateHud(); });
  };
  configureBattleCallbacks({
    onHudUpdate: updateHud,
    onGoHome: () => { renderHome(); showView('home'); },
    onOpenShop: openShop,
    onEggsHatched: (hatched) => {
      showModal(`
        <h2>🥚 ¡Huevo eclosionado!</h2>
        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center">
          ${hatched.map(h => `
            <div class="item-card" style="min-width:110px">
              <img src="${h.sprite}" width="64" height="64" style="image-rendering:pixelated" />
              <strong>${h.shiny ? '✨ ' : ''}${h.name}</strong>
            </div>
          `).join('')}
        </div>
        <button class="btn btn--primary" id="modal-ok">¡Genial!</button>
      `);
      document.getElementById('modal-ok').onclick = closeModal;
    },
    onDefeat: () => {
      const canRetry = state.profile.settings.casualMode;
      showModal(`
        <h2>💀 Equipo debilitado</h2>
        <p class="muted">Has caído en la oleada ${state.run.wave}.</p>
        ${canRetry ? '<button class="btn btn--primary" id="modal-retry">🔄 Reintentar oleada (Casual)</button>' : ''}
        <button class="btn btn--danger" id="modal-end">Terminar partida</button>
      `);
      if (canRetry) {
        document.getElementById('modal-retry').onclick = () => {
          for (const p of state.run.team) { p.hp = p.maxHp; p.status = null; }
          state.run.activeIndex = 0;
          state.run.battle = null;
          persist();
          closeModal();
          startWaveBattle();
        };
      }
      document.getElementById('modal-end').onclick = () => {
        state.run = null;
        persist();
        closeModal();
        renderHome();
        showView('home');
      };
    },
    onClassicVictory: () => {
      showModal(`
        <h2>🏆 ¡Campeón de PokeTeam!</h2>
        <p>Has completado las 200 oleadas del Modo Clásico. Se ha desbloqueado el <strong>Modo Infinito</strong> y has ganado 1 Vale Premium.</p>
        <button class="btn btn--accent" id="modal-win-ok">Volver al Menú</button>
      `);
      document.getElementById('modal-win-ok').onclick = () => {
        closeModal();
        renderHome();
        showView('home');
      };
    }
  });
}

function bootstrap() {
  initState();
  initEvents();
  renderHome();
  showView('home');

  initCloud(async (user) => {
    if (user) {
      try {
        await syncOnLogin();
        renderHome();
        updateHud();
      } catch (err) {
        console.warn('Error en sincronización inicial:', err);
      }
    }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

bootstrap();

