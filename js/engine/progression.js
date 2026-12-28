import { getPokemonSpeciesData, getMoveData, getLevelEvolution } from '../api/pokeapi.js';
import { SPECIAL_EVOS } from '../data/pokedex.js';
import { savePokemonProgress } from '../state.js';

export function getLevelCap(wave, mode = 'classic') {
  const block = Math.ceil(wave / 10);
  const cap = block * 10;
  return mode === 'classic' ? Math.min(100, cap) : cap;
}

export function calcStat(base, level, iv = 15, isHp = false) {
  if (isHp) {
    return Math.floor(((2 * base + iv) * level) / 100) + level + 10;
  }
  return Math.floor(((2 * base + iv) * level) / 100) + 5;
}

export function expForLevel(level) {
  return Math.floor(Math.pow(level, 3) * 0.8);
}

async function pickInitialMoves(speciesData, level) {
  const eligible = speciesData.levelMoves.filter(m => m.level <= level);
  const chosen = eligible.length ? eligible.slice(-4) : speciesData.levelMoves.slice(0, 2);
  const moves = [];

  for (const m of chosen) {
    try {
      const md = await getMoveData(m.name);
      moves.push({ ...md, currentPp: md.pp });
    } catch { /* ignorar movimiento fallido */ }
  }

  if (!moves.some(m => m.power > 0)) {
    moves.unshift({
      id: 'tackle', name: 'Placaje', type: 'normal',
      power: 40, accuracy: 100, pp: 35, currentPp: 35,
      category: 'physical', ailment: 'none', ailmentChance: 0
    });
  }
  return moves.slice(0, 4);
}

export async function createPokemonInstance(
  speciesId,
  level,
  { shiny = false, iv = null, shields = 0, originId = null, evoStage = 0 } = {}
) {
  const data = await getPokemonSpeciesData(speciesId);
  const finalIv = iv ?? Math.floor(Math.random() * 32);
  const maxHp = calcStat(data.stats.hp, level, finalIv, true);
  const moves = await pickInitialMoves(data, level);

  return {
    uid: `${speciesId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    originId: originId ?? data.id,
    evoStage: evoStage || 0,
    speciesId: data.id,
    name: data.name,
    types: data.types,
    level,
    exp: expForLevel(level),
    iv: finalIv,
    shiny,
    baseStats: data.stats,
    baseExp: data.baseExp,
    captureRate: data.captureRate,
    evoChainUrl: data.evoChainUrl,
    maxHp,
    hp: maxHp,
    atk: calcStat(data.stats.atk, level, finalIv),
    def: calcStat(data.stats.def, level, finalIv),
    spa: calcStat(data.stats.spa, level, finalIv),
    spd: calcStat(data.stats.spd, level, finalIv),
    spe: calcStat(data.stats.spe, level, finalIv),
    status: null,
    shields,
    moves,
    sprites: data.sprites
  };
}

export function recalcStats(poke) {
  const prevMax = poke.maxHp;
  poke.maxHp = calcStat(poke.baseStats.hp, poke.level, poke.iv, true);
  poke.hp = Math.min(poke.maxHp, poke.hp + Math.max(0, poke.maxHp - prevMax));
  poke.atk = calcStat(poke.baseStats.atk, poke.level, poke.iv);
  poke.def = calcStat(poke.baseStats.def, poke.level, poke.iv);
  poke.spa = calcStat(poke.baseStats.spa, poke.level, poke.iv);
  poke.spd = calcStat(poke.baseStats.spd, poke.level, poke.iv);
  poke.spe = calcStat(poke.baseStats.spe, poke.level, poke.iv);
}

export async function evolvePokemon(poke, targetSpeciesId) {
  const newData = await getPokemonSpeciesData(targetSpeciesId);
  const oldName = poke.name;
  poke.speciesId = newData.id;
  poke.evoStage = (poke.evoStage || 0) + 1;
  poke.name = newData.name;
  poke.types = newData.types;
  poke.baseStats = newData.stats;
  poke.baseExp = newData.baseExp;
  poke.captureRate = newData.captureRate;
  poke.evoChainUrl = newData.evoChainUrl;
  poke.sprites = newData.sprites;
  recalcStats(poke);

  const newMoves = await pickInitialMoves(newData, poke.level);
  const newest = newMoves[newMoves.length - 1];
  if (newest && !poke.moves.some(m => m.id === newest.id)) {
    if (poke.moves.length < 4) poke.moves.push(newest);
    else poke.moves[0] = newest;
  }

  savePokemonProgress(poke);
  return `${oldName} evolucionó a ${poke.name}!`;
}

export async function grantExpToTeam(run, defeatedEnemy, isTrainer) {
  const logs = [];
  const cap = getLevelCap(run.wave, run.mode);
  const baseGain = Math.floor((defeatedEnemy.baseExp * defeatedEnemy.level) / 4.2) * (isTrainer ? 1.5 : 1);

  for (let i = 0; i < run.team.length; i++) {
    const p = run.team[i];
    if (p.hp <= 0) continue;
    const share = i === run.activeIndex ? 1 : 0.5;
    const gain = Math.max(10, Math.floor(baseGain * share));
    p.exp += gain;

    let leveledUp = false;
    while (p.level < cap && p.exp >= expForLevel(p.level + 1)) {
      p.level += 1;
      leveledUp = true;
      recalcStats(p);
      logs.push(`${p.name} subió al nivel ${p.level}!`);

      const evoId = await getLevelEvolution(p.speciesId, p.level, p.evoChainUrl);
      if (evoId) {
        const evoMsg = await evolvePokemon(p, evoId);
        logs.push(evoMsg);
      }
    }

    if (leveledUp) {
      savePokemonProgress(p);
    }
  }
  return logs;
}

export function getNeededEvoItems(team) {
  const needed = new Set();
  for (const p of team) {
    if (p.speciesId === 133) {
      needed.add('water-stone');
      needed.add('fire-stone');
      needed.add('thunder-stone');
    } else if (SPECIAL_EVOS[p.speciesId]) {
      needed.add(SPECIAL_EVOS[p.speciesId].item);
    }
  }
  return needed;
}

export async function applyEvoItemToTeam(team, evoKey) {
  for (const p of team) {
    if (p.speciesId === 133 && ['water-stone', 'fire-stone', 'thunder-stone'].includes(evoKey)) {
      const map = { 'water-stone': 134, 'thunder-stone': 135, 'fire-stone': 136 };
      return await evolvePokemon(p, map[evoKey]);
    }
    const spec = SPECIAL_EVOS[p.speciesId];
    if (spec && spec.item === evoKey) {
      return await evolvePokemon(p, spec.to);
    }
  }
  return null;
}
