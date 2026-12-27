import { state, unlockSpecies } from '../state.js';

export const BALL_MULTIPLIERS = {
  poke: 1.0,
  great: 1.5,
  ultra: 2.0,
  master: 255
};

export function rollWildShiny(run) {
  const baseDenom = state.profile.settings.shinyDenominator || 10;
  const charms = run?.shinyCharms || 0;
  const chance = Math.min(0.85, (1 / baseDenom) * Math.pow(2, charms));
  return Math.random() < chance;
}

export function attemptCapture(run, enemy, ballType) {
  if (run.battle?.isTrainer) {
    return { success: false, blocked: true, message: '¡El entrenador desvió la Poké Ball! (Regla clásica)' };
  }
  if ((run.balls[ballType] || 0) <= 0) {
    return { success: false, message: 'No te quedan Poké Balls de este tipo.' };
  }

  run.balls[ballType] -= 1;

  if (ballType === 'master') {
    unlockSpecies(enemy.speciesId, { shiny: enemy.shiny, iv: enemy.iv, candies: 3 });
    return { success: true, message: `¡Capturaste a ${enemy.name} con la Master Ball!` };
  }

  const mult = BALL_MULTIPLIERS[ballType] || 1;
  const hpFactor = (3 * enemy.maxHp - 2 * enemy.hp) / (3 * enemy.maxHp);
  const statusBonus = enemy.status ? 1.5 : 1.0;
  const catchProb = Math.min(0.95, Math.max(0.05, (enemy.captureRate / 255) * mult * hpFactor * statusBonus * 1.35));

  if (Math.random() < catchProb) {
    unlockSpecies(enemy.speciesId, { shiny: enemy.shiny, iv: enemy.iv, candies: 2 });
    return { success: true, message: `¡Atrapaste a ${enemy.name}! Se añadió a tus iniciales.` };
  }
  return { success: false, message: `¡Oh no! ${enemy.name} se escapó de la Ball.` };
}
