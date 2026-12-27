import { BIOMES } from '../data/biomes.js';
import { getTypeEffectiveness } from '../data/types.js';
import { createPokemonInstance, getLevelCap } from './progression.js';
import { rollWildShiny } from './capture.js';

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export async function generateWaveBattle(run) {
  const biome = BIOMES[run.biomeId] || BIOMES.meadow;
  const wave = run.wave;
  const cap = getLevelCap(wave, run.mode);
  const baseLvl = Math.max(3, cap - (10 - ((wave - 1) % 10)));

  if (run.mode === 'classic' && wave === 200) {
    const finalId = Math.random() < 0.5 ? 150 : 384;
    const boss = await createPokemonInstance(finalId, 100, { shiny: rollWildShiny(run), shields: 4 });
    return { isTrainer: false, isBoss: true, trainerName: 'Jefe Final', enemies: [boss], enemyIndex: 0 };
  }

  if (run.mode === 'classic' && [182, 184, 186, 188, 190].includes(wave)) {
    const isChamp = wave === 190;
    const count = isChamp ? 4 : 3;
    const enemies = [];
    for (let i = 0; i < count; i++) {
      const id = pickRandom(biome.bosses);
      enemies.push(await createPokemonInstance(id, cap, { shiny: false }));
    }
    return {
      isTrainer: true,
      isBoss: true,
      trainerName: isChamp ? 'Campeón de la Liga' : 'Alto Mando',
      enemies,
      enemyIndex: 0
    };
  }

  if (wave % 10 === 0) {
    if (wave % 20 === 0 && wave <= 160) {
      const enemies = [];
      for (let i = 0; i < 2; i++) {
        enemies.push(await createPokemonInstance(pickRandom(biome.bosses), cap, { shiny: false }));
      }
      return {
        isTrainer: true,
        isBoss: true,
        trainerName: `Líder de Gimnasio (${biome.name})`,
        enemies,
        enemyIndex: 0
      };
    }
    const isLeg = biome.legendaries.length && Math.random() < 0.18;
    const bossId = isLeg ? pickRandom(biome.legendaries) : pickRandom(biome.bosses);
    const shields = isLeg ? 3 : 2;
    const boss = await createPokemonInstance(bossId, cap, { shiny: rollWildShiny(run), shields });
    return { isTrainer: false, isBoss: true, trainerName: isLeg ? '¡Jefe Legendario!' : 'Jefe de Bioma', enemies: [boss], enemyIndex: 0 };
  }

  const isTrainer = wave > 1 && Math.random() < 0.3;
  if (isTrainer) {
    const count = wave > 30 ? 2 : 1;
    const enemies = [];
    for (let i = 0; i < count; i++) {
      enemies.push(await createPokemonInstance(pickRandom(biome.wild), baseLvl, { shiny: false }));
    }
    return { isTrainer: true, isBoss: false, trainerName: 'Entrenador', enemies, enemyIndex: 0 };
  }

  const wild = await createPokemonInstance(pickRandom(biome.wild), baseLvl, { shiny: rollWildShiny(run) });
  return { isTrainer: false, isBoss: false, trainerName: null, enemies: [wild], enemyIndex: 0 };
}

export function executeMove(attacker, defender, move) {
  const logs = [];
  if (attacker.status === 'slp') {
    if (Math.random() < 0.45) {
      attacker.status = null;
      logs.push(`${attacker.name} se despertó!`);
    } else {
      logs.push(`${attacker.name} sigue dormido.`);
      return { damage: 0, logs };
    }
  }
  if (attacker.status === 'par' && Math.random() < 0.25) {
    logs.push(`${attacker.name} está paralizado y no puede moverse.`);
    return { damage: 0, logs };
  }

  logs.push(`${attacker.name} usó ${move.name}!`);

  if (Math.random() * 100 > (move.accuracy || 100)) {
    logs.push('¡El ataque falló!');
    return { damage: 0, logs };
  }

  if (move.category === 'status' || move.power === 0) {
    if (!defender.status && ['burn', 'paralysis', 'poison', 'sleep'].includes(move.ailment)) {
      const map = { burn: 'brn', paralysis: 'par', poison: 'psn', sleep: 'slp' };
      defender.status = map[move.ailment];
      logs.push(`¡${defender.name} sufrió un estado alterado!`);
    } else {
      logs.push('No tuvo un efecto directo.');
    }
    return { damage: 0, logs };
  }

  const isPhys = move.category === 'physical';
  const atkStat = isPhys ? attacker.atk * (attacker.status === 'brn' ? 0.5 : 1) : attacker.spa;
  const defStat = isPhys ? defender.def : defender.spd;

  const eff = getTypeEffectiveness(move.type, defender.types);
  if (eff === 0) {
    logs.push(`No afecta a ${defender.name}...`);
    return { damage: 0, logs };
  }

  const stab = attacker.types.includes(move.type) ? 1.5 : 1.0;
  const crit = Math.random() < 0.0625 ? 1.5 : 1.0;
  const rand = 0.85 + Math.random() * 0.15;

  let dmg = Math.floor((((2 * attacker.level) / 5 + 2) * move.power * (atkStat / Math.max(1, defStat))) / 50 + 2);
  dmg = Math.max(1, Math.floor(dmg * stab * eff * crit * rand));

  if (defender.shields > 1 && defender.hp > 0) {
    const segSize = defender.maxHp / defender.shields;
    const currentSeg = Math.ceil(defender.hp / segSize);
    const segFloor = Math.floor((currentSeg - 1) * segSize);
    if (defender.hp - dmg < segFloor && segFloor > 0) {
      dmg = defender.hp - segFloor;
      logs.push('¡El escudo del jefe absorbió el daño sobrante!');
    }
  }

  defender.hp = Math.max(0, defender.hp - dmg);

  if (crit > 1) logs.push('¡Golpe crítico!');
  if (eff >= 2) logs.push('¡Es muy eficaz!');
  else if (eff <= 0.5) logs.push('No es muy eficaz...');

  if (defender.hp > 0 && !defender.status && move.ailmentChance > 0 && Math.random() * 100 < move.ailmentChance) {
    const map = { burn: 'brn', paralysis: 'par', poison: 'psn', sleep: 'slp' };
    if (map[move.ailment]) {
      defender.status = map[move.ailment];
      logs.push(`¡${defender.name} sufrió ${map[move.ailment].toUpperCase()}!`);
    }
  }

  return { damage: dmg, logs };
}

export function applyEndOfTurnStatus(poke) {
  if (poke.hp <= 0) return null;
  if (poke.status === 'brn' || poke.status === 'psn') {
    const dot = Math.max(1, Math.floor(poke.maxHp / 8));
    poke.hp = Math.max(0, poke.hp - dot);
    return `${poke.name} perdió PS por ${poke.status === 'brn' ? 'quemadura' : 'veneno'}.`;
  }
  return null;
}

export function pickEnemyMove(enemy, player) {
  let best = enemy.moves[0];
  let bestScore = -1;
  for (const m of enemy.moves) {
    const eff = m.power > 0 ? getTypeEffectiveness(m.type, player.types) : 0.4;
    const score = (m.power || 20) * eff * (0.8 + Math.random() * 0.4);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}
