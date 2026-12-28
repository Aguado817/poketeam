import { DEFAULT_STARTERS, getBaseCost } from './data/pokedex.js';
import { loadAll, saveAll } from './storage.js';
import { scheduleCloudSync, pushSaveToCloud, pullSaveFromCloud } from './cloud.js';

const BRANCHING_STAGE1_IDS = new Set([133, 290, 366]); // Eevee, Nincada, Clamperl

function fillMissingMiddleEvo(ids, baseId) {
  const set = new Set((ids || []).map(Number).filter(Boolean));
  if (!BRANCHING_STAGE1_IDS.has(baseId) && set.has(baseId + 2)) {
    set.add(baseId + 1);
  }
  return [...set];
}

export function getStartingLevel(speciesId) {
  const base = getBaseCost(speciesId);
  if (base >= 9) return 25; // Legendarios mayores
  if (base >= 7) return 15; // Sub-legendarios y singulares
  return 5;
}

export function hasNormalForm(entry, speciesId = null) {
  if (!entry) return false;
  if (entry.normal !== undefined) return Boolean(entry.normal);
  if (speciesId !== null && DEFAULT_STARTERS.includes(Number(speciesId))) return true;
  return !Boolean(entry.shiny);
}

function createDefaultProfile() {
  const unlocked = {};
  for (const id of DEFAULT_STARTERS) {
    unlocked[id] = {
      normal: true,
      shiny: false,
      candies: 0,
      costReduction: 0,
      bestIv: 15,
      savedLevel: getStartingLevel(id),
      formId: id,
      evoStage: 0,
      forms: [id],
      normalForms: [id],
      shinyForms: []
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

function ensureVariantArrays(entry, baseId) {
  const numBase = Number(baseId);
  const formId = Number(entry.formId || 0);

  if (entry.normal === undefined) {
    entry.normal = hasNormalForm(entry, numBase);
  }

  if (!Array.isArray(entry.forms)) entry.forms = [numBase];
  if (!entry.forms.includes(numBase)) entry.forms.push(numBase);
  if (formId && !entry.forms.includes(formId)) entry.forms.push(formId);
  entry.forms = fillMissingMiddleEvo(entry.forms, numBase);

  if (!Array.isArray(entry.normalForms)) {
    entry.normalForms = entry.normal ? [...entry.forms] : [];
  }
  if (!Array.isArray(entry.shinyForms)) {
    entry.shinyForms = entry.shiny ? [...entry.forms] : [];
  }

  // Si formId ya estaba guardado pero faltaba en ambas listas (ej. Charizard), recuperarlo
  if (formId && !entry.normalForms.includes(formId) && !entry.shinyForms.includes(formId)) {
    if (entry.normal) entry.normalForms.push(formId);
    if (entry.shiny) entry.shinyForms.push(formId);
  }

  entry.normalForms = fillMissingMiddleEvo(entry.normalForms, numBase);
  entry.shinyForms = fillMissingMiddleEvo(entry.shinyForms, numBase);
}

export function unlockSpecies(speciesId, { shiny = false, iv = 15, candies = 2 } = {}) {
  const id = Number(speciesId);
  const current = state.profile.unlocked[id];
  const minLevel = getStartingLevel(id);
  const isShiny = Boolean(shiny);

  if (!current) {
    state.profile.unlocked[id] = {
      normal: !isShiny,
      shiny: isShiny,
      candies,
      costReduction: 0,
      bestIv: iv,
      savedLevel: minLevel,
      formId: id,
      evoStage: 0,
      forms: [id],
      normalForms: !isShiny ? [id] : [],
      shinyForms: isShiny ? [id] : []
    };
  } else {
    ensureVariantArrays(current, id);
    if (isShiny) {
      current.shiny = true;
      if (!current.shinyForms.includes(id)) current.shinyForms.push(id);
    } else {
      current.normal = true;
      if (!current.normalForms.includes(id)) current.normalForms.push(id);
    }
    if (!current.forms.includes(id)) current.forms.push(id);
    if (iv > (current.bestIv || 0)) current.bestIv = iv;
    current.candies = (current.candies || 0) + candies;
    if ((current.savedLevel || 0) < minLevel) current.savedLevel = minLevel;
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

  const hadNormalForms = Array.isArray(entry.normalForms);
  const hadShinyForms = Array.isArray(entry.shinyForms);
  ensureVariantArrays(entry, key);
  if (!hadNormalForms || !hadShinyForms) changed = true;

  if (poke.speciesId) {
    if (!entry.forms.includes(poke.speciesId)) {
      entry.forms.push(poke.speciesId);
      entry.forms = fillMissingMiddleEvo(entry.forms, Number(key));
      changed = true;
    }
    if (poke.shiny) {
      if (!entry.shiny) { entry.shiny = true; changed = true; }
      if (!entry.shinyForms.includes(poke.speciesId)) {
        entry.shinyForms.push(poke.speciesId);
        entry.shinyForms = fillMissingMiddleEvo(entry.shinyForms, Number(key));
        changed = true;
      }
    } else {
      if (!entry.normal) { entry.normal = true; changed = true; }
      if (!entry.normalForms.includes(poke.speciesId)) {
        entry.normalForms.push(poke.speciesId);
        entry.normalForms = fillMissingMiddleEvo(entry.normalForms, Number(key));
        changed = true;
      }
    }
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
  ensureVariantArrays(entry, speciesId);
  entry.savedLevel = getStartingLevel(speciesId);
  entry.formId = speciesId;
  entry.evoStage = 0;
  persist();
}

// Índice completo de la Pokédex (1–386) diferenciando Normal y Shiny por separado
export function getPokedexEntries() {
  const map = new Map();
  const addId = (id, { normal = false, shiny = false, level = null }) => {
    const num = Number(id);
    if (!num || num < 1 || num > 386) return;
    const prev = map.get(num);
    map.set(num, {
      normal: Boolean(prev?.normal || normal),
      shiny: Boolean(prev?.shiny || shiny),
      level: Math.max(prev?.level || 0, level || 0) || null
    });
  };

  for (const [key, entry] of Object.entries(state.profile.unlocked || {})) {
    const baseId = Number(key);
    const formId = Number(entry?.formId || 0);
    const level = entry?.savedLevel || null;
    const baseNormal = hasNormalForm(entry, baseId);
    const baseShiny = Boolean(entry?.shiny);

    const fallbackForms = new Set([baseId]);
    if (Array.isArray(entry?.forms)) {
      for (const fId of entry.forms) fallbackForms.add(Number(fId));
    }
    if (formId) fallbackForms.add(formId);

    let normalList = Array.isArray(entry?.normalForms)
      ? [...entry.normalForms].map(Number)
      : (baseNormal ? [...fallbackForms] : []);
    let shinyList = Array.isArray(entry?.shinyForms)
      ? [...entry.shinyForms].map(Number)
      : (baseShiny ? [...fallbackForms] : []);

    // Recuperar formId (y su evolución intermedia) si faltaba en ambas listas
    if (formId && !normalList.includes(formId) && !shinyList.includes(formId)) {
      if (baseNormal) normalList.push(formId);
      if (baseShiny) shinyList.push(formId);
    }

    normalList = fillMissingMiddleEvo(normalList, baseId);
    shinyList = fillMissingMiddleEvo(shinyList, baseId);

    for (const nId of normalList) addId(nId, { normal: true, level });
    for (const sId of shinyList) addId(sId, { shiny: true, level });
  }
  return map;
}

export function isVariantOwned(speciesId, isShiny = false) {
  const info = getPokedexEntries().get(Number(speciesId));
  if (!info) return false;
  return isShiny ? Boolean(info.shiny) : Boolean(info.normal);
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
