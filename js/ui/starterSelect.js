import { BASE_STARTER_IDS, getGen, getSpriteUrl } from '../data/pokedex.js';
import {
  state, getEffectiveCost, getStartingLevel,
  hasNormalForm, createNewRun, persist, resetPokemonProgress
} from '../state.js';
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

function shouldUseShiny(entry, id) {
  const hasShiny = Boolean(entry?.shiny);
  const hasNormal = hasNormalForm(entry, id);
  if (hasShiny && !hasNormal) return true;  // Solo tiene Shiny
  if (!hasShiny) return false;              // Solo tiene Normal
  return entry.useShiny !== false;          // Tiene ambos: respeta su elección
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
          const displayId = entry?.formId || id;
          const minLevel = getStartingLevel(id);
          const savedLevel = Math.min(100, Math.max(minLevel, entry?.savedLevel || minLevel));
          const useShiny = shouldUseShiny(entry, id);
          const src = getSpriteUrl(displayId, { shiny: useShiny });
          return `<button class="badge" data-remove="${id}" title="Quitar">
            <img src="${src}" width="26" height="26" style="image-rendering:pixelated;object-fit:contain" />
            ${useShiny ? '✨ ' : ''}${getPokeLabel(displayId)} Nv.${savedLevel} (${getEffectiveCost(id)}p) ✕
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
      const entry = state.profile.unlocked[id];
      const isUnlocked = Boolean(entry);
      if (unlockedOnly && !isUnlocked) return false;
      if (gen !== 'all' && String(getGen(id)) !== gen) return false;
      if (q) {
        const baseName = getPokeLabel(id).toLowerCase();
        const formName = getPokeLabel(entry?.formId || id).toLowerCase();
        if (!baseName.includes(q) && !formName.includes(q) && !String(id).includes(q)) return false;
      }
      return true;
    });

    grid.innerHTML = list.map(id => {
      const entry = state.profile.unlocked[id];
      const isUnlocked = Boolean(entry);
      const isSelected = selectedIds.includes(id);
      const displayId = entry?.formId || id;
      const minLevel = getStartingLevel(id);
      const savedLevel = Math.min(100, Math.max(minLevel, entry?.savedLevel || minLevel));
      const hasProgress = isUnlocked && (savedLevel > minLevel || (entry.evoStage || 0) > 0);
      const hasNormal = hasNormalForm(entry, id);
      const hasShiny = Boolean(entry?.shiny);
      const hasBoth = hasNormal && hasShiny;
      const useShiny = shouldUseShiny(entry, id);
      const cost = getEffectiveCost(id);
      const src = getSpriteUrl(displayId, { shiny: useShiny });
      const canReduce = isUnlocked && cost > 1 && (entry.candies || 0) >= 10 && (entry.costReduction || 0) < 2;

      let shinyBadge = '';
      if (hasBoth) {
        shinyBadge = `<button class="starter-shiny-toggle ${useShiny ? 'starter-shiny-toggle--on' : ''}" data-toggle-shiny="${id}" title="${useShiny ? 'Cambiar a Normal' : 'Cambiar a Shiny'}">✨</button>`;
      } else if (hasShiny) {
        shinyBadge = '<span class="starter-shiny-star" title="Solo tienes la versión Shiny">✨</span>';
      }

      return `
        <div class="starter-card ${!isUnlocked ? 'starter-card--locked' : ''} ${isSelected ? 'starter-card--selected' : ''}" data-id="${id}">
          <span class="starter-cost">${cost}p</span>
          ${shinyBadge}
          <img src="${src}" loading="lazy" alt="${getPokeLabel(displayId)}" />
          <strong style="font-size:0.86rem">${getPokeLabel(displayId)}</strong>
          ${isUnlocked
            ? `<span class="muted" style="font-size:0.72rem">Nv.${savedLevel} · 🍬${entry.candies || 0}</span>`
            : `<span class="muted" style="font-size:0.72rem">Bloqueado (Nv.${minLevel})</span>`}
          <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap">
            ${canReduce ? `<button class="btn btn--secondary" style="padding:2px 6px;font-size:0.68rem" data-reduce="${id}">-1p (10🍬)</button>` : ''}
            ${hasProgress ? `<button class="btn btn--ghost" style="padding:2px 6px;font-size:0.68rem" data-reset="${id}" title="Reiniciar a forma base Nv. ${minLevel}">↺</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.starter-card').forEach(card => {
      card.onclick = (e) => {
        if (e.target.closest('[data-reduce], [data-reset], [data-toggle-shiny]')) return;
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

    grid.querySelectorAll('[data-toggle-shiny]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.toggleShiny);
        const entry = state.profile.unlocked[id];
        if (!entry?.shiny || !hasNormalForm(entry, id)) return;
        entry.useShiny = !shouldUseShiny(entry, id);
        persist();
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

    grid.querySelectorAll('[data-reset]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.reset);
        const entry = state.profile.unlocked[id];
        const minLevel = getStartingLevel(id);
        const label = getPokeLabel(entry?.formId || id);
        if (!confirm(`¿Reiniciar a ${label} a su forma base (${getPokeLabel(id)} Nv. ${minLevel})?`)) return;
        resetPokemonProgress(id);
        selectedIds = selectedIds.filter(x => x !== id);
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
        const formId = entry?.formId || id;
        const minLevel = getStartingLevel(id);
        const startLevel = Math.min(100, Math.max(minLevel, entry?.savedLevel || minLevel));
        const poke = await createPokemonInstance(formId, startLevel, {
          shiny: shouldUseShiny(entry, id),
          iv: entry?.bestIv || 15,
          originId: id,
          evoStage: entry?.evoStage || 0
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
