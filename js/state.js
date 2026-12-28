import { DEFAULT_STARTERS, getBaseCost } from './data/pokedex.js';
import { loadAll, saveAll } from './storage.js';
import { scheduleCloudSync, pushSaveToCloud, pullSaveFromCloud } from './cloud.js';

export function getStartingLevel(speciesId) {
  const base = getBaseCost(speciesId);
  if (base >= 9) return 25; // Legendarios mayores
  if (base >= 7) return 15; // Sub-legendarios y singulares
  return 5;
}

function createDefaultProfile() {
  const unlocked = {};
  for (const id of DEFAULT_STARTERS) {
    unlocked[id] = {
      shiny: false,
      candies: 0,
      costReduction: 0,
      bestIv: 15,
      savedLevel: getStartingLevel(id),
      formId: id,
      evoStage: 0,
      forms: [id]
    };
  }
  return {
    unlocked,
    vouchers: { common: 2, plus: 0, premium: 0 },
    eggs: [],
    bestWave: 0,
    classicCleared: false,
    settings: {
      shinyDenominator: 10, // 1/10 (10%) base
      casualMode: true,
      fastText: false
    }
  };
}

export const state = {
  profile: createDefaultProfile(),
  run: null,
  updatedAt: 0,
  currentView: 'home'
};

export function hydrateFromPayload(saved) {
  if (!saved?.profile) return;
  const def = createDefaultProfile();
  state.profile = {
    ...def,
    ...saved.profile,
    settings: { ...def.settings, ...(saved.profile.settings || {}) },
    vouchers: { ...def.vouchers, ...(saved.profile.vouchers || {}) }
  };
  state.run = saved.run || null;
  state.updatedAt = saved.updatedAt || Date.now();
}

export function initState() {
  const saved = loadAll();
  if (saved) hydrateFromPayload(saved);
}

export function persist() {
  state.updatedAt = Date.now();
  const payload = saveAll(state);
  scheduleCloudSync(payload);
}

// Sincronización inteligente al iniciar sesión: compara fecha local vs nube
export async function syncOnLogin() {
  const cloudData = await pullSaveFromCloud();
  if (!cloudData) {
    const payload = saveAll(state);
    await pushSaveToCloud(payload);
    return { action: 'uploaded' };
  }
  if ((cloudData.updatedAt || 0) > (state.updatedAt || 0)) {
    hydrateFromPayload(cloudData);
    saveAll(state);
    return { action: 'downloaded' };
  }
  if ((state.updatedAt || 0) > (cloudData.updatedAt || 0)) {
    const payload = saveAll(state);
    await pushSaveToCloud(payload);
    return { action: 'uploaded' };
  }
  return { action: 'synced' };
}

export function getEffectiveCost(speciesId) {
  const base = getBaseCost(speciesId);
  const entry = state.profile.unlocked[speciesId];
  const stage = entry ? (entry.evoStage || 0) : 0;
  const evoBonus = stage >= 2 ? 5 : stage === 1 ? 2 : 0;
  const red = entry ? (entry.costReduction || 0) : 0;
  return Math.max(1, Math.min(10, base + evoBonus) - red);
}

export function unlockSpecies(speciesId, { shiny = false, iv = 15, candies = 2 } = {}) {
  const current = state.profile.unlocked[speciesId];
  const minLevel = getStartingLevel(speciesId);
  if (!current) {
    state.profile.unlocked[speciesId] = {
      shiny,
      candies,
      costReduction: 0,
      bestIv: iv,
      savedLevel: minLevel,
      formId: speciesId,
      evoStage: 0,
      forms: [speciesId]
    };
  } else {
    if (shiny) current.shiny = true;
    if (iv > (current.bestIv || 0)) current.bestIv = iv;
    current.candies = (current.candies || 0) + candies;
    if ((current.savedLevel || 0) < minLevel) current.savedLevel = minLevel;
    if (!Array.isArray(current.forms)) current.forms = [speciesId];
    if (!current.forms.includes(speciesId)) current.forms.push(speciesId);
  }
  persist();
}

export function savePokemonProgress(poke) {
  if (!poke) return;
  const key = poke.originId || poke.speciesId;
  const entry = state.profile.unlocked[key];
  if (!entry) return;

  const minLevel = getStartingLevel(key);
  const currentSaved = Math.max(minLevel, entry.savedLevel || minLevel);
  const clampedLevel = Math.min(100, Math.max(minLevel, poke.level || minLevel));
  let changed = false;

  if (!Array.isArray(entry.forms)) {
    entry.forms = [Number(key)];
    if (entry.formId && !entry.forms.includes(Number(entry.formId))) {
      entry.forms.push(Number(entry.formId));
    }
    changed = true;
  }
  if (poke.speciesId && !entry.forms.includes(poke.speciesId)) {
    entry.forms.push(poke.speciesId);
    changed = true;
  }

  if (clampedLevel > currentSaved) {
    entry.savedLevel = clampedLevel;
    changed = true;
  }
  if ((poke.evoStage || 0) > (entry.evoStage || 0)) {
    entry.evoStage = poke.evoStage;
    entry.formId = poke.speciesId;
    changed = true;
  } else if (poke.speciesId !== key && !entry.formId) {
    entry.formId = poke.speciesId;
    changed = true;
  }

  if (changed) persist();
}

export function resetPokemonProgress(speciesId) {
  const entry = state.profile.unlocked[speciesId];
  if (!entry) return;
  // Conserva entry.forms para no perder registros de la Pokédex al reiniciar
  if (!Array.isArray(entry.forms)) {
    entry.forms = [speciesId];
    if (entry.formId && !entry.forms.includes(entry.formId)) {
      entry.forms.push(entry.formId);
    }
  }
  entry.savedLevel = getStartingLevel(speciesId);
  entry.formId = speciesId;
  entry.evoStage = 0;
  persist();
}

// Índice completo de la Pokédex (1–386) incluyendo toda la cadena evolutiva registrada
export function getPokedexEntries() {
  const map = new Map();
  const addId = (id, entry) => {
    const num = Number(id);
    if (!num || num < 1 || num > 386) return;
    const prev = map.get(num);
    map.set(num, {
      shiny: Boolean(prev?.shiny || entry?.shiny),
      level: Math.max(prev?.level || 0, entry?.savedLevel || 0) || null
    });
  };

  for (const [key, entry] of Object.entries(state.profile.unlocked || {})) {
    const baseId = Number(key);
    addId(baseId, entry);

    if (Array.isArray(entry?.forms)) {
      for (const fId of entry.forms) addId(fId, entry);
    }
    if (entry?.formId) {
      addId(entry.formId, entry);
      // Recupera automáticamente la fase intermedia si ya había evolucionado a fase final antes del parche
      if ((entry.evoStage || 0) >= 2 && Number(entry.formId) === baseId + 2) {
        addId(baseId + 1, entry);
      }
    }
  }
  return map;
}

export function createNewRun({ mode = 'classic', team }) {
  state.run = {
    mode,
    wave: 1,
    biomeId: 'meadow',
    money: 500,
    rerollsThisShop: 0,
    hasMap: false,
    shinyCharms: 0,
    balls: { poke: 5, great: 0, ultra: 0, master: 0 },
    team,
    activeIndex: 0,
    battle: null,
    pendingShop: null
  };
  persist();
  return state.run;
}
