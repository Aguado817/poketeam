import { getPokemonSpeciesData, getMoveData, getLevelEvolution } from '../api/pokeapi.js';
import { SPECIAL_EVOS } from '../data/pokedex.js';
import { TYPE_COLORS, TYPE_NAMES_ES } from '../data/types.js';
import { savePokemonProgress } from '../state.js';

const CATEGORY_ES = {
  physical: 'Físico',
  special: 'Especial',
  status: 'Estado'
};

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
      if (!moves.some(existing => existing.id === md.id)) {
        moves.push({ ...md, currentPp: md.pp });
      }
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

function promptReplaceMove(poke, newMove) {
  const overlay = document.getElementById('modal-overlay');
  const card = document.getElementById('modal-card');
  if (!overlay || !card) return Promise.resolve(-1);

  const newColor = TYPE_COLORS[newMove.type] || '#94a3b8';
  const newTypeEs = TYPE_NAMES_ES[newMove.type] || newMove.type;
  const newCatEs = CATEGORY_ES[newMove.category] || '';

  return new Promise(resolve => {
    card.innerHTML = `
      <h3 style="margin:0">✨ ${poke.name} quiere aprender</h3>
      <div class="move-btn" style="border-left:5px solid ${newColor};width:100%;cursor:default">
        <span class="move-btn__name">${newMove.name}</span>
        <span class="move-btn__meta">
          <span>${newTypeEs}${newCatEs ? ` · ${newCatEs}` : ''}</span>
          <span>Pot: ${newMove.power || '—'}</span>
        </span>
      </div>
      <p class="muted" style="font-size:0.84rem;margin:0">Elige qué ataque olvidar para aprenderlo:</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        ${poke.moves.map((m, idx) => `
          <button class="move-btn" data-replace-move="${idx}" style="border-left:4px solid ${TYPE_COLORS[m.type] || '#94a3b8'}">
            <span class="move-btn__name">${m.name}</span>
            <span class="move-btn__meta">
              <span>${TYPE_NAMES_ES[m.type] || m.type}</span>
              <span>Pot: ${m.power || '—'}</span>
            </span>
          </button>
        `).join('')}
      </div>
      <button class="btn btn--ghost" id="modal-skip-move">No aprender ${newMove.name}</button>
    `;

    overlay.classList.remove('hidden');

    card.querySelectorAll('[data-replace-move]').forEach(btn => {
      btn.onclick = () => {
        overlay.classList.add('hidden');
        resolve(Number(btn.dataset.replaceMove));
      };
    });

    document.getElementById('modal-skip-move').onclick = () => {
      overlay.classList.add('hidden');
      resolve(-1);
    };
  });
}

function promptEvolution(poke, targetData) {
  const overlay = document.getElementById('modal-overlay');
  const card = document.getElementById('modal-card');
  if (!overlay || !card) return Promise.resolve('evolve');

  const fromSprite = poke.shiny ? poke.sprites.frontShiny : poke.sprites.front;
  const toSprite = poke.shiny ? targetData.sprites.frontShiny : targetData.sprites.front;

  return new Promise(resolve => {
    card.innerHTML = `
      <h3 style="margin:0">✨ ¡${poke.name} está evolucionando!</h3>
      <div style="display:flex;align-items:center;justify-content:center;gap:14px;padding:6px 0">
        <div style="display:flex;flex-direction:column;align-items:center;gap:4px">
          <img src="${fromSprite}" width="72" height="72" style="image-rendering:pixelated;object-fit:contain" />
          <span style="font-size:0.82rem;font-weight:700">${poke.name}</span>
        </div>
        <span style="font-size:1.5rem;font-weight:900;color:#fbbf24">➜</span>
        <div style="display:flex;flex-direction:column;align-items:center;gap:4px">
          <img src="${toSprite}" width="72" height="72" style="image-rendering:pixelated;object-fit:contain" />
          <span style="font-size:0.82rem;font-weight:700;color:#4ade80">${targetData.name}</span>
        </div>
      </div>
      <p class="muted" style="font-size:0.84rem;margin:0">¿Quieres que evolucione a <strong>${targetData.name}</strong>?</p>
      <div style="display:flex;flex-direction:column;gap:8px">
        <button class="btn btn--primary" id="modal-evo-yes">✨ Evolucionar a ${targetData.name}</button>
        <button class="btn btn--secondary" id="modal-evo-skip">⏸️ Ahora no</button>
        <button class="btn btn--ghost" id="modal-evo-never">🪨 No evolucionar nunca (Piedra Eterna)</button>
      </div>
    `;

    overlay.classList.remove('hidden');

    document.getElementById('modal-evo-yes').onclick = () => {
      overlay.classList.add('hidden');
      resolve('evolve');
    };
    document.getElementById('modal-evo-skip').onclick = () => {
      overlay.classList.add('hidden');
      resolve('skip');
    };
    document.getElementById('modal-evo-never').onclick = () => {
      overlay.classList.add('hidden');
      resolve('never');
    };
  });
}

async function tryLearnMove(poke, moveName) {
  if (poke.moves.some(m => m.id === moveName)) return null;
  let md;
  try {
    md = await getMoveData(moveName);
  } catch {
    return null;
  }
  const newMove = { ...md, currentPp: md.pp };

  if (poke.moves.length < 4) {
    poke.moves.push(newMove);
    return `¡${poke.name} aprendió ${newMove.name}!`;
  }

  const replaceIdx = await promptReplaceMove(poke, newMove);
  if (replaceIdx >= 0 && replaceIdx < poke.moves.length) {
    const oldName = poke.moves[replaceIdx].name;
    poke.moves[replaceIdx] = newMove;
    return `¡${poke.name} olvidó ${oldName} y aprendió ${newMove.name}!`;
  }
  return `${poke.name} no aprendió ${newMove.name}.`;
}

export async function learnMovesForLevelRange(poke, fromLevel, toLevel) {
  const logs = [];
  if (toLevel < fromLevel) return logs;
  try {
    const speciesData = await getPokemonSpeciesData(poke.speciesId);
    const candidates = speciesData.levelMoves.filter(
      m => m.level >= fromLevel && m.level <= toLevel && !poke.moves.some(k => k.id === m.name)
    );
    const seen = new Set();
    for (const m of candidates) {
      if (seen.has(m.name)) continue;
      seen.add(m.name);
      const msg = await tryLearnMove(poke, m.name);
      if (msg) logs.push(msg);
    }
  } catch { /* ignorar error de red */ }
  return logs;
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
    preventEvo: false,
    skipEvoAtLevel: null,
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
  // Guarda primero el nivel alcanzado por la forma anterior
  savePokemonProgress(poke);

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
  poke.skipEvoAtLevel = null;
  recalcStats(poke);

  const eligible = newData.levelMoves.filter(
    m => m.level <= poke.level && !poke.moves.some(k => k.id === m.name)
  );
  const evoMove = eligible.find(m => m.level === poke.level) || eligible[eligible.length - 1];
  if (evoMove) {
    await tryLearnMove(poke, evoMove.name);
  }

  savePokemonProgress(poke);
  return `${oldName} evolucionó a ${poke.name}!`;
}

export async function checkAndApplyLevelEvolution(poke, { fromLevelUp = false } = {}) {
  const logs = [];
  if (poke.preventEvo) return logs;
  if (fromLevelUp) poke.skipEvoAtLevel = null;
  if (!fromLevelUp && poke.skipEvoAtLevel === poke.level) return logs;

  try {
    let guard = 0;
    while (guard < 3) {
      if (poke.preventEvo) break;
      const evoId = await getLevelEvolution(poke.speciesId, poke.level, poke.evoChainUrl);
      if (!evoId) break;

      const targetData = await getPokemonSpeciesData(evoId);
      const choice = await promptEvolution(poke, targetData);

      if (choice === 'evolve') {
        const evoMsg = await evolvePokemon(poke, evoId);
        logs.push(evoMsg);
        guard += 1;
      } else if (choice === 'never') {
        poke.preventEvo = true;
        logs.push(`${poke.name} mantendrá su forma actual (Piedra Eterna).`);
        break;
      } else {
        poke.skipEvoAtLevel = poke.level;
        logs.push(`Se canceló la evolución de ${poke.name}.`);
        break;
      }
    }
  } catch { /* ignorar error de red */ }
  return logs;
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

      const moveLogs = await learnMovesForLevelRange(p, p.level, p.level);
      logs.push(...moveLogs);

      const evoLogs = await checkAndApplyLevelEvolution(p, { fromLevelUp: true });
      logs.push(...evoLogs);
    }

    if (!leveledUp) {
      const pendingEvoLogs = await checkAndApplyLevelEvolution(p, { fromLevelUp: false });
      logs.push(...pendingEvoLogs);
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
    if (p.preventEvo) continue;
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
    if (p.preventEvo) continue;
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
