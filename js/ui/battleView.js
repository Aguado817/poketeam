import { BIOMES } from '../data/biomes.js';
import { TYPE_COLORS, TYPE_NAMES_ES } from '../data/types.js';
import { state, persist } from '../state.js';
import { generateWaveBattle, executeMove, applyEndOfTurnStatus, pickEnemyMove } from '../engine/battle.js';
import { attemptCapture } from '../engine/capture.js';
import { grantExpToTeam, getLevelCap } from '../engine/progression.js';
import { tickEggsAfterWave } from '../engine/eggs.js';
import { state, persist, isVariantOwned } from '../state.js';

let busy = false;
let subMenu = 'main'; // 'main' | 'moves' | 'balls' | 'team'
let callbacks = {};

export function configureBattleCallbacks(cbs) {
  callbacks = cbs;
}

function logLine(text) {
  const logEl = document.getElementById('battle-log');
  const p = document.createElement('div');
  p.textContent = text;
  logEl.appendChild(p);
  logEl.scrollTop = logEl.scrollHeight;
}

function clearLog() {
  document.getElementById('battle-log').innerHTML = '';
}

function wait(ms) {
  const factor = state.profile.settings.fastText ? 0.45 : 1;
  return new Promise(r => setTimeout(r, Math.round(ms * factor)));
}

function shakeSprite(id) {
  const el = document.getElementById(id);
  el.classList.remove('anim-hit');
  void el.offsetWidth;
  el.classList.add('anim-hit');
}

export async function startWaveBattle() {
  const run = state.run;
  busy = true;
  subMenu = 'main';
  clearLog();
  logLine(`Cargando oleada ${run.wave}...`);

  if (!run.battle) {
    run.battle = await generateWaveBattle(run);
    persist();
  }

  renderBattleState();
  const enemy = run.battle.enemies[run.battle.enemyIndex];
  clearLog();
  if (run.battle.isTrainer) {
    logLine(`¡${run.battle.trainerName} te desafía con ${enemy.name}!`);
  } else {
    logLine(`¡Apareció ${enemy.shiny ? '✨ ' : ''}${enemy.name}${run.battle.isBoss ? ' (JEFE)' : ''}!`);
  }
  busy = false;
  renderControls();
}

export function renderBattleState() {
  const run = state.run;
  if (!run || !run.battle) return;
  const biome = BIOMES[run.biomeId] || BIOMES.meadow;
  const player = run.team[run.activeIndex];
  const enemy = run.battle.enemies[run.battle.enemyIndex];

  const arenaEl = document.getElementById('battle-arena');
  arenaEl.style.background = `url('assets/biomes/${biome.id}.png') center/cover no-repeat, url('assets/biomes/${biome.id}.jpg') center/cover no-repeat, ${biome.bg}`;
  document.getElementById('arena-biome').textContent = biome.name;
  document.getElementById('arena-cap').textContent = `Cap Nv. ${getLevelCap(run.wave, run.mode)}`;

  // Etiqueta de entrenador en la placa rival
  const enemyCard = document.getElementById('enemy-name')?.closest('.status-card');
  if (enemyCard) {
    let trainerTag = document.getElementById('enemy-trainer-tag');
    if (!trainerTag) {
      trainerTag = document.createElement('div');
      trainerTag.id = 'enemy-trainer-tag';
      trainerTag.className = 'trainer-tag hidden';
      enemyCard.prepend(trainerTag);
    }
    if (run.battle.isTrainer) {
      const remaining = run.battle.enemies.length - run.battle.enemyIndex;
      const ballsLeft = '🔴'.repeat(Math.max(1, remaining));
      trainerTag.textContent = `🧢 ${run.battle.trainerName || 'Entrenador'} · ${ballsLeft}`;
      trainerTag.classList.remove('hidden');
    } else {
      trainerTag.classList.add('hidden');
    }
  }

  // Enemigo
  document.getElementById('enemy-name').textContent = `${enemy.shiny ? '✨ ' : ''}${enemy.name}`;
  document.getElementById('enemy-level').textContent = `Nv. ${enemy.level}`;
  setHpBar('enemy-hp-fill', enemy.hp, enemy.maxHp);
  const shieldsEl = document.getElementById('enemy-shields');
  shieldsEl.innerHTML = enemy.shields > 1
    ? Array.from({ length: enemy.shields }, () => '<span class="hp-shield-divider"></span>').join('')
    : '';
  setStatusPill('enemy-status', enemy.status);

  const caughtEl = document.getElementById('enemy-caught-icon');
  if (caughtEl) {
    if (run.battle.isTrainer) {
      caughtEl.classList.add('hidden');
    } else if (isVariantOwned(enemy.speciesId, Boolean(enemy.shiny))) {
      caughtEl.textContent = enemy.shiny ? '🔴✨' : '🔴';
      caughtEl.title = enemy.shiny ? 'Ya lo tienes en Shiny' : 'Ya lo tienes en Normal';
      caughtEl.classList.remove('hidden');
    } else if (enemy.shiny) {
      caughtEl.textContent = '🆕✨';
      caughtEl.title = '¡Shiny nuevo! Aún no lo tienes';
      caughtEl.classList.remove('hidden');
    } else {
      caughtEl.classList.add('hidden');
    }
  }

  const enemyImg = document.getElementById('enemy-sprite');
  enemyImg.src = enemy.shiny ? enemy.sprites.frontShiny : enemy.sprites.front;
  enemyImg.classList.toggle('poke-sprite--shiny', Boolean(enemy.shiny));

  // Jugador
  document.getElementById('player-name').textContent = `${player.shiny ? '✨ ' : ''}${player.name}`;
  document.getElementById('player-level').textContent = `Nv. ${player.level}`;
  document.getElementById('player-hp-text').textContent = `${player.hp}/${player.maxHp}`;
  setHpBar('player-hp-fill', player.hp, player.maxHp);
  setStatusPill('player-status', player.status);

  const playerImg = document.getElementById('player-sprite');
  playerImg.src = player.shiny ? player.sprites.backShiny : player.sprites.back;
  playerImg.classList.toggle('poke-sprite--shiny', Boolean(player.shiny));

  callbacks.onHudUpdate?.();
}

function setHpBar(id, hp, maxHp) {
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const el = document.getElementById(id);
  el.style.width = `${pct}%`;
  el.classList.remove('hp-fill--mid', 'hp-fill--low');
  if (pct <= 25) el.classList.add('hp-fill--low');
  else if (pct <= 50) el.classList.add('hp-fill--mid');
}

function setStatusPill(id, status) {
  const el = document.getElementById(id);
  if (!status) {
    el.classList.add('hidden');
  } else {
    el.textContent = status.toUpperCase();
    el.classList.remove('hidden');
  }
}

function renderControls() {
  const box = document.getElementById('battle-controls');
  const run = state.run;
  const player = run.team[run.activeIndex];

  if (busy) {
    box.innerHTML = '<div class="muted" style="grid-column:1/-1;text-align:center;align-self:center">Ejecutando turno...</div>';
    return;
  }

  if (subMenu === 'main') {
    const isTrainer = Boolean(run.battle?.isTrainer);
    box.innerHTML = `
      <button class="btn btn--primary" id="act-fight">⚔️ Atacar</button>
      <button class="btn btn--accent" id="act-catch" ${isTrainer ? 'disabled' : ''}>${isTrainer ? '🚫 Entrenador' : '🔴 Capturar'}</button>
      <button class="btn btn--secondary" id="act-team">👥 Equipo (${run.team.filter(p => p.hp > 0).length}/${run.team.length})</button>
      <button class="btn btn--ghost" id="act-home">🏠 Menú</button>
    `;
    document.getElementById('act-fight').onclick = () => { subMenu = 'moves'; renderControls(); };
    if (!isTrainer) {
      document.getElementById('act-catch').onclick = () => { subMenu = 'balls'; renderControls(); };
    }
    document.getElementById('act-team').onclick = () => { subMenu = 'team'; renderControls(); };
    document.getElementById('act-home').onclick = () => callbacks.onGoHome?.();
    return;
  }

  if (subMenu === 'moves') {
    box.innerHTML = player.moves.map((m, idx) => `
      <button class="move-btn" data-move="${idx}" style="border-left:4px solid ${TYPE_COLORS[m.type] || '#94a3b8'}">
        <span class="move-btn__name">${m.name}</span>
        <span class="move-btn__meta">
          <span>${TYPE_NAMES_ES[m.type] || m.type}</span>
          <span>Pot: ${m.power || '—'}</span>
        </span>
      </button>
    `).join('') + `<button class="btn btn--ghost" style="grid-column:1/-1" id="act-back">← Volver</button>`;

    box.querySelectorAll('[data-move]').forEach(btn => {
      btn.onclick = () => handlePlayerMove(Number(btn.dataset.move));
    });
    document.getElementById('act-back').onclick = () => { subMenu = 'main'; renderControls(); };
    return;
  }

  if (subMenu === 'balls') {
    const balls = [
      { key: 'poke', label: '🔴 Poké Ball', qty: run.balls.poke || 0 },
      { key: 'great', label: '🔵 Super Ball', qty: run.balls.great || 0 },
      { key: 'ultra', label: '🟡 Ultra Ball', qty: run.balls.ultra || 0 },
      { key: 'master', label: '🟣 Master Ball', qty: run.balls.master || 0 }
    ];
    box.innerHTML = balls.map(b => `
      <button class="btn btn--secondary" data-ball="${b.key}" ${b.qty <= 0 ? 'disabled' : ''}>
        ${b.label} (${b.qty})
      </button>
    `).join('') + `<button class="btn btn--ghost" style="grid-column:1/-1" id="act-back">← Volver</button>`;

    box.querySelectorAll('[data-ball]').forEach(btn => {
      btn.onclick = () => handleCapture(btn.dataset.ball);
    });
    document.getElementById('act-back').onclick = () => { subMenu = 'main'; renderControls(); };
    return;
  }

  if (subMenu === 'team') {
    box.innerHTML = run.team.map((p, idx) => `
      <button class="btn ${idx === run.activeIndex ? 'btn--primary' : 'btn--secondary'}" data-switch="${idx}" ${p.hp <= 0 || idx === run.activeIndex ? 'disabled' : ''}>
        ${p.name} (${p.hp}/${p.maxHp})
      </button>
    `).join('') + `<button class="btn btn--ghost" style="grid-column:1/-1" id="act-back">← Volver</button>`;

    box.querySelectorAll('[data-switch]').forEach(btn => {
      btn.onclick = () => handleSwitch(Number(btn.dataset.switch));
    });
    document.getElementById('act-back').onclick = () => { subMenu = 'main'; renderControls(); };
  }
}

async function handlePlayerMove(moveIdx) {
  const run = state.run;
  const player = run.team[run.activeIndex];
  const enemy = run.battle.enemies[run.battle.enemyIndex];
  const move = player.moves[moveIdx];

  busy = true;
  subMenu = 'main';
  renderControls();

  const enemyMove = pickEnemyMove(enemy, player);
  const playerFirst = (player.spe * (player.status === 'par' ? 0.5 : 1)) >= (enemy.spe * (enemy.status === 'par' ? 0.5 : 1));

  const order = playerFirst
    ? [{ side: 'player', atk: player, def: enemy, move }, { side: 'enemy', atk: enemy, def: player, move: enemyMove }]
    : [{ side: 'enemy', atk: enemy, def: player, move: enemyMove }, { side: 'player', atk: player, def: enemy, move }];

  for (const step of order) {
    if (step.atk.hp <= 0 || step.def.hp <= 0) break;
    const res = executeMove(step.atk, step.def, step.move);
    if (res.damage > 0) shakeSprite(step.side === 'player' ? 'enemy-sprite' : 'player-sprite');
    for (const l of res.logs) { logLine(l); await wait(380); }
    renderBattleState();
    await wait(260);
  }

  // Daño de estados al final del turno
  for (const p of [player, enemy]) {
    const dotMsg = applyEndOfTurnStatus(p);
    if (dotMsg) { logLine(dotMsg); renderBattleState(); await wait(350); }
  }

  await checkPostTurn();
}

async function handleCapture(ballType) {
  const run = state.run;
  const enemy = run.battle.enemies[run.battle.enemyIndex];
  busy = true;
  subMenu = 'main';
  renderControls();

  const res = attemptCapture(run, enemy, ballType);
  logLine(res.message);
  renderBattleState();
  await wait(650);

  if (res.success) {
    if (run.team.length < 6) {
      enemy.shields = 0;
      run.team.push(enemy);
      logLine(`${enemy.name} se unió a tu equipo activo.`);
      await wait(500);
    }
    await handleWaveVictory();
    return;
  }

  // Si falló (y no fue bloqueado por entrenador), el enemigo ataca
  if (!res.blocked) {
    const player = run.team[run.activeIndex];
    const enemyMove = pickEnemyMove(enemy, player);
    const atkRes = executeMove(enemy, player, enemyMove);
    if (atkRes.damage > 0) shakeSprite('player-sprite');
    for (const l of atkRes.logs) { logLine(l); await wait(380); }
    renderBattleState();
  }
  await checkPostTurn();
}

async function handleSwitch(newIdx) {
  const run = state.run;
  busy = true;
  subMenu = 'main';
  run.activeIndex = newIdx;
  logLine(`¡Adelante, ${run.team[newIdx].name}!`);
  renderBattleState();
  await wait(450);

  const enemy = run.battle.enemies[run.battle.enemyIndex];
  const player = run.team[run.activeIndex];
  const enemyMove = pickEnemyMove(enemy, player);
  const atkRes = executeMove(enemy, player, enemyMove);
  if (atkRes.damage > 0) shakeSprite('player-sprite');
  for (const l of atkRes.logs) { logLine(l); await wait(380); }
  renderBattleState();
  await checkPostTurn();
}

async function checkPostTurn() {
  const run = state.run;
  const player = run.team[run.activeIndex];
  const enemy = run.battle.enemies[run.battle.enemyIndex];

  if (enemy.hp <= 0) {
    logLine(`¡${enemy.name} enemigo se debilitó!`);
    const expLogs = await grantExpToTeam(run, enemy, run.battle.isTrainer);
    for (const l of expLogs) { logLine(l); await wait(360); }
    renderBattleState();

    // ¿Quedan más Pokémon al entrenador?
    if (run.battle.enemyIndex + 1 < run.battle.enemies.length) {
      run.battle.enemyIndex += 1;
      const nextEnemy = run.battle.enemies[run.battle.enemyIndex];
      logLine(`${run.battle.trainerName} sacó a ${nextEnemy.name}!`);
      renderBattleState();
      busy = false;
      renderControls();
      persist();
      return;
    }

    await handleWaveVictory();
    return;
  }

  if (player.hp <= 0) {
    logLine(`¡${player.name} se debilitó!`);
    const aliveIdx = run.team.findIndex(p => p.hp > 0);
    if (aliveIdx !== -1) {
      run.activeIndex = aliveIdx;
      logLine(`¡Sale ${run.team[aliveIdx].name}!`);
      renderBattleState();
      busy = false;
      renderControls();
      persist();
      return;
    }

    // Derrota total
    busy = false;
    callbacks.onDefeat?.();
    return;
  }

  busy = false;
  persist();
  renderControls();
}

async function handleWaveVictory() {
  const run = state.run;
  const rewardMoney = Math.floor((80 + run.wave * 22) * (run.battle.isTrainer ? 1.6 : 1) * (run.battle.isBoss ? 1.8 : 1));
  run.money += rewardMoney;
  logLine(`Ganaste ${rewardMoney} ₽.`);

  if (run.battle.isBoss) {
    state.profile.vouchers.common = (state.profile.vouchers.common || 0) + 1;
    logLine('🎟️ ¡El jefe soltó 1 Vale de Huevo Común!');
  }

  if (run.wave > state.profile.bestWave) state.profile.bestWave = run.wave;

  // Eclosionar huevos
  const hatched = await tickEggsAfterWave();
  if (hatched.length) {
    callbacks.onEggsHatched?.(hatched);
  }

  // Curación gratuita al terminar cada bioma (múltiplo de 10)
  if (run.wave % 10 === 0) {
    for (const p of run.team) { p.hp = p.maxHp; p.status = null; }
    logLine('✨ Bioma completado: tu equipo se curó al 100%.');
  }

  // ¿Victoria del Modo Clásico (Oleada 200)?
  if (run.mode === 'classic' && run.wave >= 200) {
    state.profile.classicCleared = true;
    state.profile.vouchers.premium = (state.profile.vouchers.premium || 0) + 1;
    state.run = null;
    persist();
    callbacks.onClassicVictory?.();
    return;
  }

  run.battle = null;
  run.rerollsThisShop = 0;
  persist();
  await wait(700);
  callbacks.onOpenShop?.();
}
