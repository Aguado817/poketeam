import { getGen, getSpriteUrl } from '../data/pokedex.js';
import { state } from '../state.js';
import { getAllPokemonNames } from '../api/pokeapi.js';

let pokemonNames = {};
let statusFilter = 'all'; // 'all' | 'caught' | 'missing' | 'shiny'
let previewNormalIds = new Set();

function ensurePokedexView() {
  let section = document.getElementById('view-pokedex');
  if (section) return section;

  const stage = document.querySelector('.main-stage');
  section = document.createElement('section');
  section.id = 'view-pokedex';
  section.className = 'view';
  section.innerHTML = `
    <div class="panel-header">
      <div>
        <h2>📖 Pokédex</h2>
        <p class="muted" id="pokedex-summary" style="font-size:0.82rem">0 / 386 registrados</p>
      </div>
      <button id="btn-close-pokedex" class="btn btn--secondary">Volver</button>
    </div>

    <div class="starter-filters">
      <input id="pokedex-search" type="search" placeholder="Buscar por nombre o nº..." />
      <select id="pokedex-gen-filter">
        <option value="all">Todas (Gen 1–3)</option>
        <option value="1">Gen 1 (Kanto)</option>
        <option value="2">Gen 2 (Johto)</option>
        <option value="3">Gen 3 (Hoenn)</option>
      </select>
    </div>

    <div class="pokedex-pills" id="pokedex-status-pills">
      <button class="pokedex-pill pokedex-pill--active" data-filter="all">Todos</button>
      <button class="pokedex-pill" data-filter="caught">Capturados</button>
      <button class="pokedex-pill" data-filter="missing">Faltantes</button>
      <button class="pokedex-pill" data-filter="shiny">✨ Shinies</button>
    </div>

    <div id="pokedex-grid" class="pokedex-grid"></div>
  `;
  stage.appendChild(section);
  return section;
}

function getPokedexIndex() {
  const map = new Map();
  for (const [key, entry] of Object.entries(state.profile.unlocked || {})) {
    const baseId = Number(key);
    if (baseId >= 1 && baseId <= 386) {
      map.set(baseId, {
        shiny: Boolean(entry?.shiny),
        level: entry?.savedLevel || null
      });
    }
    const formId = Number(entry?.formId);
    if (formId >= 1 && formId <= 386 && formId !== baseId) {
      const prev = map.get(formId);
      map.set(formId, {
        shiny: Boolean(prev?.shiny || entry?.shiny),
        level: Math.max(prev?.level || 0, entry?.savedLevel || 0) || null
      });
    }
  }
  return map;
}

export async function openPokedexView(onClose) {
  ensurePokedexView();
  statusFilter = 'all';
  previewNormalIds.clear();

  const closeBtn = document.getElementById('btn-close-pokedex');
  closeBtn.onclick = () => onClose?.();

  const searchInput = document.getElementById('pokedex-search');
  const genFilter = document.getElementById('pokedex-gen-filter');
  const pillsBox = document.getElementById('pokedex-status-pills');

  searchInput.value = '';
  genFilter.value = 'all';

  const syncPills = () => {
    pillsBox.querySelectorAll('[data-filter]').forEach(btn => {
      btn.classList.toggle('pokedex-pill--active', btn.dataset.filter === statusFilter);
    });
  };

  pillsBox.querySelectorAll('[data-filter]').forEach(btn => {
    btn.onclick = () => {
      statusFilter = btn.dataset.filter;
      syncPills();
      renderPokedexGrid();
    };
  });

  searchInput.oninput = renderPokedexGrid;
  genFilter.onchange = renderPokedexGrid;

  syncPills();
  renderPokedexGrid();

  if (!Object.keys(pokemonNames).length) {
    try {
      pokemonNames = await getAllPokemonNames();
      renderPokedexGrid();
    } catch { /* si falla red, muestra #id */ }
  }
}

function renderPokedexGrid() {
  const grid = document.getElementById('pokedex-grid');
  const summaryEl = document.getElementById('pokedex-summary');
  const q = (document.getElementById('pokedex-search')?.value || '').trim().toLowerCase();
  const gen = document.getElementById('pokedex-gen-filter')?.value || 'all';

  const index = getPokedexIndex();
  let shinyTotal = 0;
  for (const v of index.values()) if (v.shiny) shinyTotal += 1;
  summaryEl.textContent = `${index.size} / 386 registrados · ✨ ${shinyTotal} shinies`;

  const ids = [];
  for (let id = 1; id <= 386; id++) {
    const info = index.get(id);
    const isCaught = Boolean(info);
    if (statusFilter === 'caught' && !isCaught) continue;
    if (statusFilter === 'missing' && isCaught) continue;
    if (statusFilter === 'shiny' && !info?.shiny) continue;
    if (gen !== 'all' && String(getGen(id)) !== gen) continue;

    const name = pokemonNames[id] || `#${id}`;
    if (q && !name.toLowerCase().includes(q) && !String(id).includes(q)) continue;
    ids.push(id);
  }

  if (!ids.length) {
    grid.innerHTML = '<p class="muted" style="grid-column:1/-1;text-align:center;padding:20px 0">No hay Pokémon que coincidan con este filtro.</p>';
    return;
  }

  grid.innerHTML = ids.map(id => {
    const info = index.get(id);
    const isCaught = Boolean(info);
    const isShiny = Boolean(info?.shiny);
    const showShiny = isShiny && !previewNormalIds.has(id);
    const name = pokemonNames[id] || `#${id}`;
    const numStr = `#${String(id).padStart(3, '0')}`;
    const src = getSpriteUrl(id, { shiny: showShiny });

    return `
      <div class="pokedex-card ${!isCaught ? 'pokedex-card--missing' : ''} ${isShiny ? 'pokedex-card--shiny' : ''}" data-dex-id="${id}">
        <span class="pokedex-num">${numStr}</span>
        ${isShiny ? `<span class="pokedex-shiny-badge" title="Toca para alternar normal/shiny">${showShiny ? '✨' : '⚪'}</span>` : ''}
        <img src="${src}" loading="lazy" alt="${name}" />
        <strong style="font-size:0.8rem">${name}</strong>
        <span class="muted" style="font-size:0.68rem">${isCaught ? (info.level ? `Nv.${info.level}` : 'Registrado') : 'Falta'}</span>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.pokedex-card--shiny').forEach(card => {
    card.onclick = () => {
      const id = Number(card.dataset.dexId);
      if (previewNormalIds.has(id)) previewNormalIds.delete(id);
      else previewNormalIds.add(id);
      renderPokedexGrid();
    };
  });
}
