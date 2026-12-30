import { DEFAULT_STARTERS, getBaseCost } from './data/pokedex.js';
import { loadAll, saveAll } from './storage.js';
import { scheduleCloudSync, pushSaveToCloud, pullSaveFromCloud } from './cloud.js';
import { BIOME_LIST } from './data/biomes.js';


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

export function getUnlockedForms(baseId) {
  const numBase = Number(baseId);
  const entry = state.profile.unlocked[numBase];
  if (!entry) return [numBase];

  const all = new Set([numBase]);
  if (entry.formId) all.add(Number(entry.formId));
  if (Array.isArray(entry.forms)) entry.forms.forEach(id => all.add(Number(id)));
  if (Array.isArray(entry.normalForms)) entry.normalForms.forEach(id => all.add(Number(id)));
  if (Array.isArray(entry.shinyForms)) entry.shinyForms.forEach(id => all.add(Number(id)));

  return fillMissingMiddleEvo([...all], numBase).sort((a, b) => a - b);
}

export function getFormEvoStage(baseId, formId, unlockedForms = null) {
  const numBase = Number(baseId);
  const numForm = Number(formId);
  if (!numForm || numForm === numBase) return 0;
  if (!BRANCHING_STAGE1_IDS.has(numBase) && numForm === numBase + 2) return 2;
  const list = unlockedForms || getUnlockedForms(numBase);
  if (!BRANCHING_STAGE1_IDS.has(numBase) && list.length >= 3 && list.indexOf(numForm) >= 2) {
    return 2;
  }
  return 1;
}

export function getFormSavedLevel(baseId, formId = null) {
  const numBase = Number(baseId);
  const numForm = Number(formId || baseId);
  const minLevel = getStartingLevel(numBase);
  const entry = state.profile.unlocked[numBase];
  if (!entry) return minLevel;

  if (entry.formLevels && entry.formLevels[numForm] != null) {
    return Math.min(100, Math.max(minLevel, Number(entry.formLevels[numForm]) || minLevel));
  }
  // Compatibilidad con partidas anteriores: asigna el nivel antiguo a la forma que estaba guardada
  const legacyForm = Number(entry.formId || numBase);
  if (numForm === legacyForm && entry.savedLevel != null) {
    return Math.min(100, Math.max(minLevel, Number(entry.savedLevel) || minLevel));
  }
  return minLevel;
}

function createDefaultProfile() {
  const unlocked = {};
  for (const id of DEFAULT_STARTERS) {
    const startLvl = getStartingLevel(id);
    unlocked[id] = {
      normal: true,
      shiny: false,
      candies: 0,
      costReduction: 0,
      bestIv: 15,
      savedLevel: startLvl,
      formLevels: { [id]: startLvl },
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

export function getEffectiveCost(speciesId, evoStageOverride = null) {
  const base = getBaseCost(speciesId);
  const entry = state.profile.unlocked[speciesId];
  const stage = evoStageOverride !== null
    ? evoStageOverride
    : (entry ? (entry.evoStage || 0) : 0);
  const evoBonus = stage >= 2 ? 5 : stage === 1 ? 2 : 0;
  const red = entry ? (entry.costReduction || 0) : 0;
  return Math.max(1, Math.min(10, base + evoBonus) - red);
}

function ensureVariantArrays(entry, baseId) {
  const numBase = Number(baseId);
  const formId = Number(entry.formId || 0);
  const minLevel = getStartingLevel(numBase);

  if (entry.normal === undefined) {
    entry.normal = hasNormalForm(entry, numBase);
  }

  if (!entry.formLevels || typeof entry.formLevels !== 'object') {
    entry.formLevels = {};
    const legacyForm = formId || numBase;
    entry.formLevels[legacyForm] = Math.min(100, Math.max(minLevel, entry.savedLevel || minLevel));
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
      formLevels: { [id]: minLevel },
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
    if ((current.formLevels[id] || 0) < minLevel) current.formLevels[id] = minLevel;
  }
  persist();
}

export function savePokemonProgress(poke) {
  if (!poke) return;
  const key = Number(poke.originId || poke.speciesId);
  const entry = state.profile.unlocked[key];
  if (!entry) return;

  const formKey = Number(poke.speciesId || key);
  const minLevel = getStartingLevel(key);
  const clampedLevel = Math.min(100, Math.max(minLevel, poke.level || minLevel));
  let changed = false;

  const hadNormalForms = Array.isArray(entry.normalForms);
  const hadShinyForms = Array.isArray(entry.shinyForms);
  const hadFormLevels = Boolean(entry.formLevels && typeof entry.formLevels === 'object');
  ensureVariantArrays(entry, key);
  if (!hadNormalForms || !hadShinyForms || !hadFormLevels) changed = true;

  if (formKey) {
    if (!entry.forms.includes(formKey)) {
      entry.forms.push(formKey);
      entry.forms = fillMissingMiddleEvo(entry.forms, key);
      changed = true;
    }
    if (poke.shiny) {
      if (!entry.shiny) { entry.shiny = true; changed = true; }
      if (!entry.shinyForms.includes(formKey)) {
        entry.shinyForms.push(formKey);
        entry.shinyForms = fillMissingMiddleEvo(entry.shinyForms, key);
        changed = true;
      }
    } else {
      if (!entry.normal) { entry.normal = true; changed = true; }
      if (!entry.normalForms.includes(formKey)) {
        entry.normalForms.push(formKey);
        entry.normalForms = fillMissingMiddleEvo(entry.normalForms, key);
        changed = true;
      }
    }

    const prevFormLvl = Math.max(minLevel, Number(entry.formLevels[formKey]) || minLevel);
    if (clampedLevel > prevFormLvl || entry.formLevels[formKey] == null) {
      entry.formLevels[formKey] = Math.max(prevFormLvl, clampedLevel);
      changed = true;
    }
  }

  if (clampedLevel > (entry.savedLevel || minLevel)) {
    entry.savedLevel = clampedLevel;
    changed = true;
  }
  if ((poke.evoStage || 0) > (entry.evoStage || 0)) {
    entry.evoStage = poke.evoStage;
    entry.formId = formKey;
    changed = true;
  } else if (formKey !== key && !entry.formId) {
    entry.formId = formKey;
    changed = true;
  }

  if (changed) persist();
}

export function resetPokemonProgress(speciesId, formId = null) {
  const numBase = Number(speciesId);
  const entry = state.profile.unlocked[numBase];
  if (!entry) return;
  ensureVariantArrays(entry, numBase);

  const minLevel = getStartingLevel(numBase);
  if (formId !== null) {
    const numForm = Number(formId);
    entry.formLevels[numForm] = minLevel;
    if (numForm === Number(entry.formId || numBase)) {
      entry.savedLevel = minLevel;
    }
  } else {
    entry.savedLevel = minLevel;
    entry.formId = numBase;
    entry.selectedFormId = numBase;
    entry.evoStage = 0;
    entry.formLevels[numBase] = minLevel;
  }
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

    if (formId && !normalList.includes(formId) && !shinyList.includes(formId)) {
      if (baseNormal) normalList.push(formId);
      if (baseShiny) shinyList.push(formId);
    }

    normalList = fillMissingMiddleEvo(normalList, baseId);
    shinyList = fillMissingMiddleEvo(shinyList, baseId);

    for (const nId of normalList) {
      addId(nId, { normal: true, level: getFormSavedLevel(baseId, nId) });
    }
    for (const sId of shinyList) {
      addId(sId, { shiny: true, level: getFormSavedLevel(baseId, sId) });
    }
  }
  return map;
}

export function isVariantOwned(speciesId, isShiny = false) {
  const info = getPokedexEntries().get(Number(speciesId));
  if (!info) return false;
  return isShiny ? Boolean(info.shiny) : Boolean(info.normal);
}

export function createNewRun({ mode = 'classic', team, startWave = 1 }) {
  const wave = mode === 'classic'
    ? Math.max(1, Math.min(181, Math.floor(Number(startWave) || 1)))
    : 1;

  const biomeIdx = wave > 1
    ? Math.floor((wave - 1) / 10) % BIOME_LIST.length
    : 0;
  const biomeId = BIOME_LIST[biomeIdx]?.id || 'meadow';

  state.run = {
    mode,
    wave,
    biomeId,
    money: 500 + (wave - 1) * 35,
    rerollsThisShop: 0,
    hasMap: false,
    shinyCharms: 0,
    balls: {
      poke: 5,
      great: wave >= 41 ? 3 : 0,
      ultra: wave >= 101 ? 2 : 0,
      master: 0
    },
    team,
    activeIndex: 0,
    battle: null,
    pendingShop: null
  };
  persist();
  return state.run;
}

