import { BASE_STARTER_IDS, getGen, getSpriteUrl } from '../data/pokedex.js';
import {
  state, getEffectiveCost, getStartingLevel, hasNormalForm,
  getUnlockedForms, getFormEvoStage, getFormSavedLevel, isVariantOwned,
  createNewRun, persist, resetPokemonProgress
} from '../state.js';
import { createPokemonInstance, getLevelCap } from '../engine/progression.js';
import { getAllPokemonNames } from '../api/pokeapi.js';

const CLASSIC_START_WAVES = [1, 21, 41, 61, 81, 101, 121, 141, 161, 181];

// Cada elemento es { baseId, formId } para permitir varias evoluciones de la misma línea
let selectedPicks = [];
let targetMode = 'classic';
let selectedStartWave = 1;
let pokemonNames = {};

export async function openStarterSelect(mode, onRunStarted) {
  targetMode = mode;
  selectedPicks = [];
  selectedStartWave = 1;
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

function getChosenForm(id) {
  const entry = state.profile.unlocked[id];
  if (!entry) return { formId: id, forms: [id], stage: 0 };
  const forms = getUnlockedForms(id);
  const preferred = Number(entry.selectedFormId || entry.formId || id);
  const formId = forms.includes(preferred) ? preferred : forms[forms.length - 1];
  const stage = getFormEvoStage(id, formId, forms);
  return { formId, forms, stage };
}

function getPickCost(baseId, formId) {
  const forms = getUnlockedForms(baseId);
  const stage = getFormEvoStage(baseId, formId, forms);
  return getEffectiveCost(baseId, stage);
}

function getTotalCost() {
  return selectedPicks.reduce((sum, p) => sum + getPickCost(p.baseId, p.formId), 0);
}

function getFormVariantFlags(entry, id, formId) {
  if (!entry) return { hasNormal: false, hasShiny: false };
  const hasNormal = isVariantOwned(formId, false) || (formId === id && hasNormalForm(entry, id));
  const hasShiny = isVariantOwned(formId, true) || (formId === id && Boolean(entry.shiny));
  return { hasNormal, hasShiny };
}

function shouldUseShiny(entry, id, formId) {
  const { hasNormal, hasShiny } = getFormVariantFlags(entry, id, formId);
  if (hasShiny && !hasNormal) return true;
  if (!hasShiny) return false;
  if (entry.useShinyByForm && entry.useShinyByForm[formId] !== undefined) {
    return Boolean(entry.useShinyByForm[formId]);
  }
  return entry.useShiny !== false;
}

function ensureWaveSelector(selectedBar) {
  let wrap = document.getElementById('starter-wave-wrap');
  if (!wrap && selectedBar?.parentNode) {
    wrap = document.createElement('div');
    wrap.id = 'starter-wave-wrap';
    wrap.className = 'starter-filters';
    wrap.style.alignItems = 'center';
    wrap.innerHTML = `
      <label for="starter-start-wave" class="muted" style="font-size:0.84rem;font-weight:700;white-space:nowrap">🌊 Oleada inicial:</label>
      <select id="starter-start-wave"></select>
    `;
    selectedBar.parentNode.insertBefore(wrap, selectedBar);
  }
  if (!wrap) return;

  if (targetMode !== 'classic') {
    wrap.classList.add('hidden');
    selectedStartWave = 1;
    return;
  }

  wrap.classList.remove('hidden');
  const select = document.getElementById('starter-start-wave');
  const maxUnlockedWave = state.profile.classicCleared ? 200 : (state.profile.bestWave || 1);
  const availableWaves = CLASSIC_START_WAVES.filter(w => w === 1 || maxUnlockedWave >= w);

  if (!availableWaves.includes(selectedStartWave)) {
    selectedStartWave = 1;
  }

  select.innerHTML = CLASSIC_START_WAVES.map(w => {
    const unlocked = w === 1 || maxUnlockedWave >= w;
    const cap = getLevelCap(w, 'classic');
    const tag = w === 181 ? ' · Liga' : '';
    return `<option value="${w}" ${!unlocked ? 'disabled' : ''} ${w === selectedStartWave ? 'selected' : ''}>
      Oleada ${w} (Cap Nv. ${cap}${tag})${!unlocked ? ' 🔒' : ''}
    </option>`;
  }).join('');

  select.onchange = () => {
    selectedStartWave = Number(select.value) || 1;
  };
}

function renderStarterView(onRunStarted) {
  const budgetEl = document.getElementById('starter-budget');
  const startBtn = document.getElementById('btn-start-run');
  const selectedBar = document.getElementById('starter-selected-bar');
  const grid = document.getElementById('starter-grid');
  const searchInput = document.getElementById('starter-search');
  const genFilter = document.getElementById('starter-gen-filter');
  const onlyUnlocked = document.getElementById('starter-only-unlocked');

  ensureWaveSelector(selectedBar);

  const updateHeader = () => {
    const total = getTotalCost();
    const maxBudget = getMaxBudget();
    budgetEl.textContent = `${total} / ${maxBudget}`;
    startBtn.disabled = selectedPicks.length === 0;

    selectedBar.innerHTML = selectedPicks.length
      ? selectedPicks.map(pick => {
          const entry = state.profile.unlocked[pick.baseId];
          const savedLevel = getFormSavedLevel(pick.baseId, pick.formId);
          const useShiny = shouldUseShiny(entry, pick.baseId, pick.formId);
          const src = getSpriteUrl(pick.formId, { shiny: useShiny });
          return `<button class="badge" data-remove-form="${pick.formId}" title="Quitar">
            <img src="${src}" width="26" height="26" style="image-rendering:pixelated;object-fit:contain" />
            ${useShiny ? '✨ ' : ''}${getPokeLabel(pick.formId)} Nv.${savedLevel} (${getPickCost(pick.baseId, pick.formId)}p) ✕
          </button>`;
        }).join('')
      : `<span class="muted">Toca tus Pokémon desbloqueados para añadirlos (máx. ${maxBudget} pts)</span>`;

    selectedBar.querySelectorAll('[data-remove-form]').forEach(btn => {
      btn.onclick = () => {
        const fId = Number(btn.dataset.removeForm);
        selectedPicks = selectedPicks.filter(p => p.formId !== fId);
        renderGrid();
        updateHeader();
      };
    });
  };

  const renderGrid = () => {
    const q = (searchInput.value || '').trim().toLowerCase();
    const gen = genFilter.value;
    const unlockedOnly = onlyUnlocked.checked;

    const baseSet = new Set(BASE_STARTER_IDS);
    const coveredByBase = new Set();
    for (const id of BASE_STARTER_IDS) {
      if (state.profile.unlocked[id]) {
        for (const f of getUnlockedForms(id)) coveredByBase.add(f);
      }
    }
    const extraUnlocked = Object.keys(state.profile.unlocked || {})
      .map(Number)
      .filter(id => id >= 1 && id <= 386 && !baseSet.has(id) && !coveredByBase.has(id))
      .sort((a, b) => a - b);

    const allIds = [...BASE_STARTER_IDS, ...extraUnlocked];

    const list = allIds.filter(id => {
      const entry = state.profile.unlocked[id];
      const isUnlocked = Boolean(entry);
      if (unlockedOnly && !isUnlocked) return false;
      if (gen !== 'all' && String(getGen(id)) !== gen) return false;
      if (q) {
        const forms = isUnlocked ? getUnlockedForms(id) : [id];
        const matches = forms.some(fId =>
          getPokeLabel(fId).toLowerCase().includes(q) || String(fId).includes(q)
        );
        if (!matches) return false;
      }
      return true;
    });

    grid.innerHTML = list.map(id => {
      const entry = state.profile.unlocked[id];
      const isUnlocked = Boolean(entry);
      let { formId, forms, stage } = getChosenForm(id);

      // Si buscas el nombre de una evolución concreta (ej. "Charmeleon"), muéstrala directamente
      if (q && isUnlocked && forms.length > 1) {
        const currentMatches = getPokeLabel(formId).toLowerCase().includes(q) || String(formId).includes(q);
        if (!currentMatches) {
          const matchedForm = forms.find(fId =>
            getPokeLabel(fId).toLowerCase().includes(q) || String(fId).includes(q)
          );
          if (matchedForm) {
            formId = matchedForm;
            stage = getFormEvoStage(id, formId, forms);
          }
        }
      }

      const formIdx = forms.indexOf(formId);
      const isSelected = selectedPicks.some(p => p.formId === formId);
      const lineSelectedCount = selectedPicks.filter(p => p.baseId === id).length;
      const minLevel = getStartingLevel(id);
      const savedLevel = getFormSavedLevel(id, formId);
      const hasProgress = isUnlocked && savedLevel > minLevel;
      const { hasNormal, hasShiny } = getFormVariantFlags(entry, id, formId);
      const hasBoth = hasNormal && hasShiny;
      const useShiny = shouldUseShiny(entry, id, formId);
      const cost = getEffectiveCost(id, stage);
      const src = getSpriteUrl(formId, { shiny: useShiny });
      const canReduce = isUnlocked && cost > 1 && (entry.candies || 0) >= 10 && (entry.costReduction || 0) < 2;

      let shinyBadge = '';
      if (hasBoth) {
        shinyBadge = `<button class="starter-shiny-toggle ${useShiny ? 'starter-shiny-toggle--on' : ''}" data-toggle-shiny="${id}" data-form-id="${formId}" title="${useShiny ? 'Cambiar a Normal' : 'Cambiar a Shiny'}">✨</button>`;
      } else if (hasShiny) {
        shinyBadge = '<span class="starter-shiny-star" title="Solo tienes la versión Shiny">✨</span>';
      }

      return `
        <div class="starter-card ${!isUnlocked ? 'starter-card--locked' : ''} ${isSelected ? 'starter-card--selected' : ''}" data-id="${id}" data-form-id="${formId}">
          <span class="starter-cost">${cost}p</span>
          ${shinyBadge}
          <img src="${src}" loading="lazy" alt="${getPokeLabel(formId)}" />
          <strong style="font-size:0.86rem">${getPokeLabel(formId)}</strong>
          ${isUnlocked
            ? `<span class="muted" style="font-size:0.72rem">Nv.${savedLevel} · 🍬${entry.candies || 0}${lineSelectedCount > 0 ? ` · ✓${lineSelectedCount}` : ''}</span>`
            : `<span class="muted" style="font-size:0.72rem">Bloqueado (Nv.${minLevel})</span>`}
          <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap">
            ${isUnlocked && forms.length > 1
              ? `<button class="btn btn--secondary" style="padding:2px 6px;font-size:0.68rem" data-cycle-form="${id}" title="Cambiar forma evolutiva">🔄 ${formIdx + 1}/${forms.length}</button>`
              : ''}
            ${canReduce ? `<button class="btn btn--secondary" style="padding:2px 6px;font-size:0.68rem" data-reduce="${id}">-1p (10🍬)</button>` : ''}
            ${hasProgress ? `<button class="btn btn--ghost" style="padding:2px 6px;font-size:0.68rem" data-reset="${id}" data-form-id="${formId}" title="Reiniciar nivel de ${getPokeLabel(formId)} a Nv. ${minLevel}">↺</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.starter-card').forEach(card => {
      card.onclick = (e) => {
        if (e.target.closest('[data-reduce], [data-reset], [data-toggle-shiny], [data-cycle-form]')) return;
        const id = Number(card.dataset.id);
        const formId = Number(card.dataset.formId || id);
        if (!state.profile.unlocked[id]) return;

        if (selectedPicks.some(p => p.formId === formId)) {
          selectedPicks = selectedPicks.filter(p => p.formId !== formId);
        } else {
          if (selectedPicks.length >= 6) return;
          if (getTotalCost() + getPickCost(id, formId) > getMaxBudget()) return;
          selectedPicks.push({ baseId: id, formId });
        }
        renderGrid();
        updateHeader();
      };
    });

    grid.querySelectorAll('[data-cycle-form]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.cycleForm);
        const entry = state.profile.unlocked[id];
        if (!entry) return;
        const { formId, forms } = getChosenForm(id);
        if (forms.length <= 1) return;
        const nextIdx = (forms.indexOf(formId) + 1) % forms.length;
        entry.selectedFormId = forms[nextIdx];
        persist();
        renderGrid();
        updateHeader();
      };
    });

    grid.querySelectorAll('[data-toggle-shiny]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.toggleShiny);
        const formId = Number(btn.dataset.formId || id);
        const entry = state.profile.unlocked[id];
        const { hasNormal, hasShiny } = getFormVariantFlags(entry, id, formId);
        if (!hasNormal || !hasShiny) return;
        if (!entry.useShinyByForm || typeof entry.useShinyByForm !== 'object') {
          entry.useShinyByForm = {};
        }
        entry.useShinyByForm[formId] = !shouldUseShiny(entry, id, formId);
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
        const formId = Number(btn.dataset.formId || id);
        const minLevel = getStartingLevel(id);
        const label = getPokeLabel(formId);
        if (!confirm(`¿Reiniciar el nivel de ${label} a Nv. ${minLevel}? (Las demás evoluciones mantendrán su nivel)`)) return;
        resetPokemonProgress(id, formId);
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
      for (const pick of selectedPicks) {
        const entry = state.profile.unlocked[pick.baseId];
        const forms = getUnlockedForms(pick.baseId);
        const stage = getFormEvoStage(pick.baseId, pick.formId, forms);
        const startLevel = getFormSavedLevel(pick.baseId, pick.formId);
        const poke = await createPokemonInstance(pick.formId, startLevel, {
          shiny: shouldUseShiny(entry, pick.baseId, pick.formId),
          iv: entry?.bestIv || 15,
          originId: pick.baseId,
          evoStage: stage
        });
        team.push(poke);
      }
      createNewRun({
        mode: targetMode,
        team,
        startWave: targetMode === 'classic' ? selectedStartWave : 1
      });
      onRunStarted();
    } catch (err) {
      alert('Error cargando Pokémon desde PokéAPI. Revisa tu conexión.');
      console.error(err);
    } finally {
      startBtn.textContent = '¡A combatir!';
      startBtn.disabled = selectedPicks.length === 0;
    }
  };

  updateHeader();
  renderGrid();
}
