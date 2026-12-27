import { BASE_STARTER_IDS, getBaseCost } from '../data/pokedex.js';
import { state, unlockSpecies, persist } from '../state.js';
import { getPokemonSpeciesData } from '../api/pokeapi.js';

const EGG_WAVES = { common: 5, rare: 10, epic: 15, legendary: 20 };

function rollEggRarity() {
  const r = Math.random() * 100;
  if (r < 55) return 'common';
  if (r < 83) return 'rare';
  if (r < 95) return 'epic';
  return 'legendary';
}

function pickSpeciesForEgg(rarity) {
  const ranges = {
    common: [1, 3],
    rare: [4, 5],
    epic: [6, 7],
    legendary: [8, 10]
  };
  const [min, max] = ranges[rarity];
  const pool = BASE_STARTER_IDS.filter(id => {
    const c = getBaseCost(id);
    return c >= min && c <= max;
  });
  return pool[Math.floor(Math.random() * pool.length)] || 1;
}

export function pullEggs(tier) {
  const pullsMap = { common: 1, plus: 5, premium: 10 };
  const count = pullsMap[tier] || 1;
  if ((state.profile.vouchers[tier] || 0) <= 0) return [];

  state.profile.vouchers[tier] -= 1;
  const created = [];

  for (let i = 0; i < count; i++) {
    const rarity = rollEggRarity();
    const totalWaves = EGG_WAVES[rarity];
    const egg = {
      id: `egg_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
      rarity,
      wavesLeft: totalWaves,
      totalWaves
    };
    state.profile.eggs.push(egg);
    created.push(egg);
  }
  persist();
  return created;
}

export async function tickEggsAfterWave() {
  const hatched = [];
  const remaining = [];

  for (const egg of state.profile.eggs) {
    egg.wavesLeft -= 1;
    if (egg.wavesLeft <= 0) {
      const speciesId = pickSpeciesForEgg(egg.rarity);
      const baseDenom = state.profile.settings.shinyDenominator || 10;
      const shiny = Math.random() < Math.min(0.9, 2 / baseDenom);
      const iv = 20 + Math.floor(Math.random() * 12);
      unlockSpecies(speciesId, { shiny, iv, candies: 4 });
      const data = await getPokemonSpeciesData(speciesId);
      hatched.push({
        speciesId,
        name: data.name,
        shiny,
        rarity: egg.rarity,
        sprite: shiny ? data.sprites.frontShiny : data.sprites.front
      });
    } else {
      remaining.push(egg);
    }
  }

  state.profile.eggs = remaining;
  persist();
  return hatched;
}
