import { getSpriteUrl } from '../data/pokedex.js';

const API_BASE = 'https://pokeapi.co/api/v2';
const memCache = new Map();

async function fetchCached(cacheKey, url) {
  if (memCache.has(cacheKey)) return memCache.get(cacheKey);
  try {
    const saved = localStorage.getItem(cacheKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      memCache.set(cacheKey, parsed);
      return parsed;
    }
  } catch { /* ignorar cuota llena */ }

  const res = await fetch(url);
  if (!res.ok) throw new Error(`PokéAPI error ${res.status}: ${url}`);
  const data = await res.json();
  memCache.set(cacheKey, data);
  try { localStorage.setItem(cacheKey, JSON.stringify(data)); } catch { /* cuota llena */ }
  return data;
}

function getEsName(namesArr, fallback) {
  const es = namesArr?.find(n => n.language.name === 'es');
  return es ? es.name : fallback;
}

export async function getPokemonSpeciesData(id) {
  const cacheKey = `pt_poke_v2_${id}`;
  if (memCache.has(cacheKey)) return memCache.get(cacheKey);
  try {
    const saved = localStorage.getItem(cacheKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      memCache.set(cacheKey, parsed);
      return parsed;
    }
  } catch { /* ignorar */ }

  const [poke, species] = await Promise.all([
    fetch(`${API_BASE}/pokemon/${id}`).then(r => r.json()),
    fetch(`${API_BASE}/pokemon-species/${id}`).then(r => r.json())
  ]);

  const stats = {};
  for (const s of poke.stats) stats[s.stat.name] = s.base_stat;

  // Seleccionar hasta 24 movimientos aprendibles por nivel (ordenados)
  const levelMoves = poke.moves
    .map(m => {
      const d = m.version_group_details.find(v => v.move_learn_method.name === 'level-up');
      return d ? { name: m.move.name, level: d.level_learned_at } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.level - b.level)
    .slice(0, 24);

  const compact = {
    id: poke.id,
    name: getEsName(species.names, poke.name.charAt(0).toUpperCase() + poke.name.slice(1)),
    types: poke.types.map(t => t.type.name),
    stats: {
      hp: stats.hp,
      atk: stats.attack,
      def: stats.defense,
      spa: stats['special-attack'],
      spd: stats['special-defense'],
      spe: stats.speed
    },
    baseExp: poke.base_experience || 64,
    captureRate: species.capture_rate || 45,
    evoChainUrl: species.evolution_chain?.url || null,
    levelMoves,
    sprites: {
      front: getSpriteUrl(id),
      back: getSpriteUrl(id, { back: true }),
      frontShiny: getSpriteUrl(id, { shiny: true }),
      backShiny: getSpriteUrl(id, { back: true, shiny: true })
    }
  };

  memCache.set(cacheKey, compact);
  try { localStorage.setItem(cacheKey, JSON.stringify(compact)); } catch { /* cuota llena */ }
  return compact;
}

export async function getMoveData(moveName) {
  const cacheKey = `pt_move_v1_${moveName}`;
  if (memCache.has(cacheKey)) return memCache.get(cacheKey);
  try {
    const saved = localStorage.getItem(cacheKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      memCache.set(cacheKey, parsed);
      return parsed;
    }
  } catch { /* ignorar */ }

  const raw = await fetch(`${API_BASE}/move/${moveName}`).then(r => r.json());
  const compact = {
    id: raw.name,
    name: getEsName(raw.names, raw.name),
    type: raw.type.name,
    power: raw.power || 0,
    accuracy: raw.accuracy || 100,
    pp: raw.pp || 15,
    category: raw.damage_class.name, // physical | special | status
    ailment: raw.meta?.ailment?.name || 'none',
    ailmentChance: raw.meta?.ailment_chance || 0
  };

  memCache.set(cacheKey, compact);
  try { localStorage.setItem(cacheKey, JSON.stringify(compact)); } catch { /* cuota llena */ }
  return compact;
}

export async function getLevelEvolution(currentId, currentLevel, evoChainUrl) {
  if (!evoChainUrl) return null;
  const chainId = evoChainUrl.split('/').filter(Boolean).pop();
  const chainData = await fetchCached(`pt_evo_v1_${chainId}`, evoChainUrl);

  function findNode(node) {
    const nodeId = Number(node.species.url.split('/').filter(Boolean).pop());
    if (nodeId === currentId) return node;
    for (const child of node.evolves_to) {
      const found = findNode(child);
      if (found) return found;
    }
    return null;
  }

  const node = findNode(chainData.chain);
  if (!node || !node.evolves_to.length) return null;

  for (const next of node.evolves_to) {
    const nextId = Number(next.species.url.split('/').filter(Boolean).pop());
    if (nextId > 386) continue; // Limitar a Gen 1-3
    const detail = next.evolution_details?.[0];
    if (detail && detail.min_level && currentLevel >= detail.min_level) {
      return nextId;
    }
  }
  return null;
}

export async function getAllPokemonNames() {
  const cacheKey = 'pt_names_v1';
  if (memCache.has(cacheKey)) return memCache.get(cacheKey);
  try {
    const saved = localStorage.getItem(cacheKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      memCache.set(cacheKey, parsed);
      return parsed;
    }
  } catch { /* ignorar */ }

  const res = await fetch(`${API_BASE}/pokemon?limit=386`);
  const data = await res.json();
  const special = {
    'nidoran-f': 'Nidoran♀', 'nidoran-m': 'Nidoran♂', 'farfetchd': "Farfetch'd",
    'mr-mime': 'Mr. Mime', 'ho-oh': 'Ho-Oh', 'deoxys-normal': 'Deoxys'
  };
  const map = {};
  data.results.forEach((p, idx) => {
    const id = idx + 1;
    map[id] = special[p.name] || (p.name.charAt(0).toUpperCase() + p.name.slice(1));
  });

  memCache.set(cacheKey, map);
  try { localStorage.setItem(cacheKey, JSON.stringify(map)); } catch { /* ignorar */ }
  return map;
}
