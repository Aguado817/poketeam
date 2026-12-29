import { SHOP_ITEMS, RARITY_WEIGHTS } from '../data/items.js';
import {
  getNeededEvoItems, applyEvoItemToTeam, getLevelCap,
  recalcStats, learnMovesForLevelRange, checkAndApplyLevelEvolution
} from './progression.js';
import { state, persist, savePokemonProgress } from '../state.js';

export function getRerollCost(run) {
  const base = 100 + Math.floor(run.wave / 10) * 80;
  return base * Math.pow(2, run.rerollsThisShop || 0);
}

function rollRarity(shinyCount) {
  const bonus = Math.min(20, shinyCount * 4);
  const weights = {
    common: Math.max(30, RARITY_WEIGHTS.common - bonus),
    rare: RARITY_WEIGHTS.rare + bonus * 0.5,
    epic: RARITY_WEIGHTS.epic + bonus * 0.35,
    legendary: RARITY_WEIGHTS.legendary + bonus * 0.15
  };
  const total = weights.common + weights.rare + weights.epic + weights.legendary;
  let r = Math.random() * total;
  for (const [k, w] of Object.entries(weights)) {
    r -= w;
    if (r <= 0) return k;
  }
  return 'common';
}

export function generateShopRewards(run) {
  const neededEvos = getNeededEvoItems(run.team);
  const shinyCount = run.team.filter(p => p.shiny).length;

  const pool = SHOP_ITEMS.filter(item => {
    if (item.unique && item.type === 'map' && run.hasMap) return false;
    if (item.type === 'shiny_charm' && run.shinyCharms >= item.maxStack) return false;
    if (item.type === 'evo_item' && !neededEvos.has(item.evoKey)) return false;
    return true;
  });

  const rewards = [];
  const usedIds = new Set();

  while (rewards.length < 3) {
    const targetRarity = rollRarity(shinyCount);
    const candidates = pool.filter(i => i.rarity === targetRarity && !usedIds.has(i.id));
    const fallback = pool.filter(i => !usedIds.has(i.id));
    const list = candidates.length ? candidates : fallback;
    if (!list.length) break;
    const picked = list[Math.floor(Math.random() * list.length)];
    usedIds.add(picked.id);
    rewards.push(picked);
  }
  return rewards;
}

export async function applyShopItem(run, item, targetIndex = null) {
  const active = run.team[run.activeIndex];
  const cap = getLevelCap(run.wave, run.mode);

  switch (item.type) {
    case 'ball':
      run.balls[item.ballType] = (run.balls[item.ballType] || 0) + item.qty;
      return `Recibiste ${item.name}.`;
    case 'heal_team':
      for (const p of run.team) if (p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * item.pct));
      return 'Tu equipo recuperó PS.';
    case 'heal_active': {
      const target = targetIndex !== null ? run.team[targetIndex] : active;
      if (target && target.hp > 0) {
        target.hp = Math.min(target.maxHp, target.hp + Math.ceil(target.maxHp * item.pct));
        return `${target.name} recuperó PS.`;
      }
      return 'No se pudo curar a ese Pokémon.';
    }
    case 'revive_one': {
      const target = targetIndex !== null ? run.team[targetIndex] : run.team.find(p => p.hp <= 0);
      if (target && target.hp <= 0) {
        target.hp = Math.max(1, Math.ceil(target.maxHp * item.pct));
        target.status = null;
        return `${target.name} fue revivido.`;
      }
      return 'No había ningún Pokémon debilitado.';
    }
    case 'cure_status':
      for (const p of run.team) p.status = null;
      return 'Estados alterados curados.';
    case 'full_restore_team':
      for (const p of run.team) { p.hp = p.maxHp; p.status = null; }
      return '¡Todo el equipo restaurado al 100%!';
    case 'money': {
      const gain = Math.floor((150 + run.wave * 25) * item.mult);
      run.money += gain;
      return `Ganaste ${gain} ₽.`;
    }
    case 'candy': {
      const target = targetIndex !== null ? run.team[targetIndex] : active;
      if (target && target.level < cap) {
        const prevLevel = target.level;
        target.level = Math.min(cap, target.level + item.levels);
        recalcStats(target);
        savePokemonProgress(target);
        await learnMovesForLevelRange(target, prevLevel + 1, target.level);
        const evoLogs = await checkAndApplyLevelEvolution(target, { fromLevelUp: true });
        savePokemonProgress(target);
        return evoLogs.length
          ? `${target.name} subió a Nv. ${target.level}. ${evoLogs.join(' ')}`
          : `${target.name} subió a Nv. ${target.level}.`;
      }
      if (target) {
        const evoLogs = await checkAndApplyLevelEvolution(target, { fromLevelUp: true });
        if (evoLogs.length) return evoLogs.join(' ');
      }
      return `${target?.name || 'Tu Pokémon'} ya está en el tope de nivel (${cap}).`;
    }
    case 'candy_team': {
      const evoMsgs = [];
      for (const p of run.team) {
        if (p.level < cap) {
          const prevLevel = p.level;
          p.level = Math.min(cap, p.level + item.levels);
          recalcStats(p);
          savePokemonProgress(p);
          await learnMovesForLevelRange(p, prevLevel + 1, p.level);
          const evoLogs = await checkAndApplyLevelEvolution(p, { fromLevelUp: true });
          evoMsgs.push(...evoLogs);
          savePokemonProgress(p);
        } else {
          const evoLogs = await checkAndApplyLevelEvolution(p, { fromLevelUp: true });
          evoMsgs.push(...evoLogs);
        }
      }
      return evoMsgs.length ? `Tu equipo ganó niveles. ${evoMsgs.join(' ')}` : 'Tu equipo ganó niveles.';
    }
    case 'map':
      run.hasMap = true;
      return '¡Conseguiste el Mapa! Ahora eliges el siguiente bioma.';
    case 'shiny_charm':
      run.shinyCharms = Math.min(3, (run.shinyCharms || 0) + 1);
      return `¡Amuleto Iris activado! (${run.shinyCharms}/3)`;
    case 'voucher':
      state.profile.vouchers[item.tier] = (state.profile.vouchers[item.tier] || 0) + item.qty;
      persist();
      return `Guardaste ${item.name} en tu perfil.`;
    case 'evo_item': {
      const msg = await applyEvoItemToTeam(run.team, item.evoKey);
      return msg || 'Ningún Pokémon pudo usar el objeto.';
    }
    default:
      return 'Objeto aplicado.';
  }
}
