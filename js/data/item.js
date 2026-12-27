export const RARITY_WEIGHTS = {
  common: 65,
  rare: 25,
  epic: 8,
  legendary: 2
};

export const SHOP_ITEMS = [
  // Comunes
  { id: 'pokeball_5', name: 'Poké Ball x5', desc: 'Añade 5 Poké Balls', icon: '🔴', rarity: 'common', type: 'ball', ballType: 'poke', qty: 5 },
  { id: 'potion_free', name: 'Poción', desc: 'Cura 35% PS a todo el equipo', icon: '🧪', rarity: 'common', type: 'heal_team', pct: 0.35 },
  { id: 'nugget_sm', name: 'Pepita', desc: 'Ganas dinero extra', icon: '🪙', rarity: 'common', type: 'money', mult: 1.8 },
  { id: 'status_heal', name: 'Cura Total', desc: 'Limpia estados de todo el equipo', icon: '✨', rarity: 'common', type: 'cure_status' },

  // Raros
  { id: 'greatball_5', name: 'Super Ball x5', desc: 'Añade 5 Super Balls (x1.5 captura)', icon: '🔵', rarity: 'rare', type: 'ball', ballType: 'great', qty: 5 },
  { id: 'rare_candy', name: 'Caramelo Raro', desc: '+1 nivel a tu Pokémon activo', icon: '🍬', rarity: 'rare', type: 'candy', levels: 1 },
  { id: 'voucher_common', name: 'Vale Huevo Común', desc: '+1 Vale para la Máquina de Huevos', icon: '🎟️', rarity: 'rare', type: 'voucher', tier: 'common', qty: 1 },
  { id: 'map_item', name: 'Mapa de Biomas', desc: 'Te permite elegir el siguiente bioma', icon: '🗺️', rarity: 'rare', type: 'map', unique: true },

  // Piedras evolutivas y Cable Link (solo salen si tu equipo las necesita)
  { id: 'fire-stone', name: 'Piedra Fuego', desc: 'Evoluciona un Pokémon compatible', icon: '🔥', rarity: 'rare', type: 'evo_item', evoKey: 'fire-stone' },
  { id: 'water-stone', name: 'Piedra Agua', desc: 'Evoluciona un Pokémon compatible', icon: '💧', rarity: 'rare', type: 'evo_item', evoKey: 'water-stone' },
  { id: 'thunder-stone', name: 'Piedra Trueno', desc: 'Evoluciona un Pokémon compatible', icon: '⚡', rarity: 'rare', type: 'evo_item', evoKey: 'thunder-stone' },
  { id: 'leaf-stone', name: 'Piedra Hoja', desc: 'Evoluciona un Pokémon compatible', icon: '🍃', rarity: 'rare', type: 'evo_item', evoKey: 'leaf-stone' },
  { id: 'moon-stone', name: 'Piedra Lunar', desc: 'Evoluciona un Pokémon compatible', icon: '🌙', rarity: 'rare', type: 'evo_item', evoKey: 'moon-stone' },
  { id: 'sun-stone', name: 'Piedra Solar', desc: 'Evoluciona un Pokémon compatible', icon: '☀️', rarity: 'rare', type: 'evo_item', evoKey: 'sun-stone' },
  { id: 'link-cable', name: 'Cable Link', desc: 'Evoluciona Pokémon de intercambio', icon: '🔌', rarity: 'rare', type: 'evo_item', evoKey: 'link-cable' },

  // Épicos
  { id: 'ultraball_5', name: 'Ultra Ball x5', desc: 'Añade 5 Ultra Balls (x2.0 captura)', icon: '🟡', rarity: 'epic', type: 'ball', ballType: 'ultra', qty: 5 },
  { id: 'super_candy', name: 'Caramelo XL', desc: '+3 niveles a todo el equipo (respetando Cap)', icon: '🍭', rarity: 'epic', type: 'candy_team', levels: 3 },
  { id: 'voucher_plus', name: 'Vale Huevo Plus', desc: '+1 Vale Plus (5 tiradas)', icon: '🎫', rarity: 'epic', type: 'voucher', tier: 'plus', qty: 1 },
  { id: 'max_revive_team', name: 'Revivir Total', desc: 'Revive y cura al 100% todo el equipo', icon: '💎', rarity: 'epic', type: 'full_restore_team' },

  // Legendarios
  { id: 'masterball', name: 'Master Ball', desc: 'Captura garantizada (100%)', icon: '🟣', rarity: 'legendary', type: 'ball', ballType: 'master', qty: 1 },
  { id: 'shiny_charm', name: 'Amuleto Iris', desc: 'Duplica la prob. de Shiny (máx. 3)', icon: '🌟', rarity: 'legendary', type: 'shiny_charm', maxStack: 3 },
  { id: 'voucher_premium', name: 'Vale Huevo Premium', desc: '+1 Vale Premium (10 tiradas)', icon: '👑', rarity: 'legendary', type: 'voucher', tier: 'premium', qty: 1 }
];

export const QUICK_BUY_ITEMS = [
  { id: 'qb_potion', name: 'Poción', desc: 'Cura 35% PS al activo', baseCost: 120, type: 'heal_active', pct: 0.35 },
  { id: 'qb_super', name: 'Superpoción', desc: 'Cura 75% PS al activo', baseCost: 260, type: 'heal_active', pct: 0.75 },
  { id: 'qb_revive', name: 'Revivir', desc: 'Revive 1 Pokémon caído (50% PS)', baseCost: 450, type: 'revive_one', pct: 0.5 },
  { id: 'qb_balls', name: 'Poké Ball x3', desc: '+3 Poké Balls', baseCost: 200, type: 'ball', ballType: 'poke', qty: 3 }
];
