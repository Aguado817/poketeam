import { BASE_STARTER_IDS, getGen, getSpriteUrl } from '../data/pokedex.js';
import { state, getEffectiveCost, createNewRun, persist } from '../state.js';
import { createPokemonInstance } from '../engine/progression.js';
import { getAllPokemonNames } from '../api/pokeapi.js';

let selectedIds = [];
let targetMode = 'classic';
let pokemonNames = {};

export async function openStarterSelect(mode, onRunStarted) {
  targetMode = mode;
  selectedIds = [];
  renderStarterView(onRunStarted);
  if (!Object.keys(pokemonNames).length) {
    try {
      pokemonNames = await getAllPokemonNames();
      renderStarterView(onRunStarted);
    } catch { /* si falla red, mantiene #id */ }
  }
}

function getPokeLabel(id) {
  return pokemonNames[id] || `#${id}`;
}

function getMaxBudget() {
  const bestWave = state.profile.bestWave || 0;
  return Math.min(30, 10 + Math.floor(bestWave / 10) * 2);
}

function getTotalCost() {
  return selectedIds.reduce((sum, id) => sum + getEffectiveCost(id), 0);
}

function renderStarterView(onRunStarted) {
  const budgetEl = document.getElementById('starter-budget');
  const startBtn = document.getElementById('btn-start-run');
  const selectedBar = document.getElementById('starter-selected-bar');
  const grid = document.getElementById('starter-grid');
  const searchInput = document.getElementById('starter-search');
  const genFilter = document.getElementById('starter-gen-filter');
  const onlyUnlocked = document.getElementById('starter-only-unlocked');

  const updateHeader = () => {
    const total = getTotalCost();
    const maxBudget = getMaxBudget();
    budgetEl.textContent = `${total} / ${maxBudget}`;
    startBtn.disabled = selectedIds.length === 0;

    selectedBar.innerHTML = selectedIds.length
      ? selectedIds.map(id => {
          const entry = state.profile.unlocked[id];
          const src = getSpriteUrl(id, { shiny: entry?.shiny });
          return `<button class="badge" data-remove="${id}" title="Quitar">
            <img src="${src}" width="26" height="26" style="image-rendering:pixelated;object-fit:contain" />
            ${getPokeLabel(id)} (${getEffectiveCost(id)}p) ✕
          </button>`;
        }).join('')
      : `<span class="muted">Toca tus Pokémon desbloqueados para añadirlos (máx. ${maxBudget} pts)</span>`;

    selectedBar.querySelectorAll('[data-remove]').forEach(btn => {
      btn.onclick = () => {
        const id = Number(btn.dataset.remove);
        selectedIds = selectedIds.filter(x => x !== id);
        renderGrid();
        updateHeader();
      };
    });
  };

  const renderGrid = () => {
    const q = (searchInput.value || '').trim().toLowerCase();
    const gen = genFilter.value;
    const unlockedOnly = onlyUnlocked.checked;

    const list = BASE_STARTER_IDS.filter(id => {
      const isUnlocked = Boolean(state.profile.unlocked[id]);
      if (unlockedOnly && !isUnlocked) return false;
      if (gen !== 'all' && String(getGen(id)) !== gen) return false;
      if (q) {
        const name = getPokeLabel(id).toLowerCase();
        if (!name.includes(q) && !String(id).includes(q)) return false;
      }
      return true;
    });

    grid.innerHTML = list.map(id => {
      const entry = state.profile.unlocked[id];
      const isUnlocked = Boolean(entry);
      const isSelected = selectedIds.includes(id);
      const cost = getEffectiveCost(id);
      const src = getSpriteUrl(id, { shiny: entry?.shiny });
      const canReduce = isUnlocked && cost > 1 && (entry.candies || 0) >= 10 && (entry.costReduction || 0) < 2;

      return `
        <div class="starter-card ${!isUnlocked ? 'starter-card--locked' : ''} ${isSelected ? 'starter-card--selected' : ''}" data-id="${id}">
          <span class="starter-cost">${cost}p</span>
          ${entry?.shiny ? '<span class="starter-shiny-star" title="Shiny desbloqueado">✨</span>' : ''}
          <img src="${src}" loading="lazy" alt="${getPokeLabel(id)}" />
          <strong style="font-size:0.86rem">${getPokeLabel(id)}</strong>
          ${isUnlocked ? `<span class="muted" style="font-size:0.72rem">🍬 ${entry.candies || 0}</span>` : '<span class="muted" style="font-size:0.72rem">Bloqueado</span>'}
          ${canReduce ? `<button class="btn btn--secondary" style="padding:2px 6px;font-size:0.7rem" data-reduce="${id}">-1p (10🍬)</button>` : ''}
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.starter-card').forEach(card => {
      card.onclick = (e) => {
        if (e.target.dataset.reduce) return;
        const id = Number(card.dataset.id);
        if (!state.profile.unlocked[id]) return;

        if (selectedIds.includes(id)) {
          selectedIds = selectedIds.filter(x => x !== id);
        } else {
          if (selectedIds.length >= 6) return;
          if (getTotalCost() + getEffectiveCost(id) > getMaxBudget()) return;
          selectedIds.push(id);
        }
        renderGrid();
        updateHeader();
      };
    });

    grid.querySelectorAll('[data-reduce]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.reduce);
        const entry = state.profile.unlocked[id];
        if (!entry || (entry.candies || 0) < 10) return;
        entry.candies -= 10;
        entry.costReduction = (entry.costReduction || 0) + 1;
        persist();
        renderGrid();
        updateHeader();
      };
    });
  };

  searchInput.oninput = renderGrid;
  genFilter.onchange = renderGrid;
  onlyUnlocked.onchange = renderGrid;

  startBtn.onclick = async () => {
    startBtn.disabled = true;
    startBtn.textContent = 'Cargando...';
    try {
      const team = [];
      for (const id of selectedIds) {
        const entry = state.profile.unlocked[id];
        const poke = await createPokemonInstance(id, 5, {
          shiny: Boolean(entry?.shiny),
          iv: entry?.bestIv || 15
        });
        team.push(poke);
      }
      createNewRun({ mode: targetMode, team });
      onRunStarted();
    } catch (err) {
      alert('Error cargando Pokémon desde PokéAPI. Revisa tu conexión.');
      console.error(err);
    } finally {
      startBtn.textContent = '¡A combatir!';
      startBtn.disabled = selectedIds.length === 0;
    }
  };

  updateHeader();
  renderGrid();
}
