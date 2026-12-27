export const DEFAULT_STARTERS = [1, 4, 7, 152, 155, 158, 252, 255, 258];

// Costes explícitos para iniciales, raros, pseudo-legendarios y todos los legendarios Gen 1-3
export const CUSTOM_COSTS = {
  // Iniciales (3 pts)
  1: 3, 4: 3, 7: 3, 152: 3, 155: 3, 158: 3, 252: 3, 255: 3, 258: 3,
  // Estándar fuertes (4 pts)
  25: 4, 58: 4, 63: 4, 92: 4, 123: 4, 133: 4, 214: 4, 280: 4, 304: 4, 359: 4,
  // Raros y Pseudo-legendarios (5-6 pts)
  131: 5, 142: 5, 143: 6, 147: 6, 246: 6, 371: 6, 374: 6,
  // Sub-legendarios y Singulares (7-8 pts)
  144: 7, 145: 7, 146: 7, // Aves
  243: 7, 244: 7, 245: 7, // Bestias
  377: 7, 378: 7, 379: 7, // Regis
  380: 8, 381: 8,         // Latias, Latios
  151: 8, 251: 8, 385: 8, // Mew, Celebi, Jirachi
  // Legendarios Mayores (9-10 pts)
  150: 9, 249: 9, 250: 9, // Mewtwo, Lugia, Ho-Oh
  382: 9, 383: 9, 384: 10, 386: 9 // Kyogre, Groudon, Rayquaza, Deoxys
};

// Fases base seleccionables en la pantalla de inicio (Gen 1–3)
export const BASE_STARTER_IDS = [
  // Gen 1
  1, 4, 7, 10, 13, 16, 19, 21, 23, 25, 27, 29, 32, 35, 37, 39, 41, 43, 46, 48,
  50, 52, 54, 56, 58, 60, 63, 66, 69, 72, 74, 77, 79, 81, 83, 84, 86, 88, 90, 92,
  95, 96, 98, 100, 102, 104, 108, 109, 111, 113, 114, 115, 116, 118, 120, 122, 123,
  124, 125, 126, 127, 128, 129, 131, 132, 133, 137, 138, 140, 142, 143, 144, 145, 146, 147, 150, 151,
  // Gen 2
  152, 155, 158, 161, 163, 165, 167, 170, 175, 177, 179, 183, 185, 187, 190, 191,
  193, 194, 198, 200, 201, 202, 203, 204, 206, 207, 209, 211, 213, 214, 215, 216,
  218, 220, 222, 223, 225, 226, 227, 228, 231, 234, 235, 236, 241, 243, 244, 245, 246, 249, 250, 251,
  // Gen 3
  252, 255, 258, 261, 263, 265, 270, 273, 276, 278, 280, 283, 285, 287, 290, 293,
  296, 299, 300, 302, 303, 304, 307, 309, 311, 312, 313, 314, 315, 316, 318, 320,
  322, 324, 325, 327, 328, 331, 333, 335, 336, 337, 338, 339, 341, 343, 345, 347,
  349, 351, 352, 353, 355, 357, 358, 359, 361, 363, 366, 369, 370, 371, 374, 377,
  378, 379, 380, 381, 382, 383, 384, 385, 386
];

// Evoluciones por Piedra o Cable Link (evita bloqueos de intercambio)
export const SPECIAL_EVOS = {
  25:  { item: 'thunder-stone', to: 26 },  // Pikachu -> Raichu
  30:  { item: 'moon-stone',    to: 31 },  // Nidorina -> Nidoqueen
  33:  { item: 'moon-stone',    to: 34 },  // Nidorino -> Nidoking
  35:  { item: 'moon-stone',    to: 36 },  // Clefairy -> Clefable
  37:  { item: 'fire-stone',    to: 38 },  // Vulpix -> Ninetales
  39:  { item: 'moon-stone',    to: 40 },  // Jigglypuff -> Wigglytuff
  44:  { item: 'leaf-stone',    to: 45 },  // Gloom -> Vileplume
  58:  { item: 'fire-stone',    to: 59 },  // Growlithe -> Arcanine
  61:  { item: 'water-stone',   to: 62 },  // Poliwhirl -> Poliwrath
  64:  { item: 'link-cable',    to: 65 },  // Kadabra -> Alakazam
  67:  { item: 'link-cable',    to: 68 },  // Machoke -> Machamp
  70:  { item: 'leaf-stone',    to: 71 },  // Weepinbell -> Victreebel
  75:  { item: 'link-cable',    to: 76 },  // Graveler -> Golem
  90:  { item: 'water-stone',   to: 91 },  // Shellder -> Cloyster
  93:  { item: 'link-cable',    to: 94 },  // Haunter -> Gengar
  95:  { item: 'link-cable',    to: 208 }, // Onix -> Steelix
  102: { item: 'leaf-stone',    to: 103 }, // Exeggcute -> Exeggutor
  117: { item: 'link-cable',    to: 230 }, // Seadra -> Kingdra
  120: { item: 'water-stone',   to: 121 }, // Staryu -> Starmie
  123: { item: 'link-cable',    to: 212 }, // Scyther -> Scizor
  133: { item: 'water-stone',   to: 134 }, // Eevee -> Vaporeon (también admite fire/thunder en engine)
  137: { item: 'link-cable',    to: 233 }, // Porygon -> Porygon2
  191: { item: 'sun-stone',     to: 192 }, // Sunkern -> Sunflora
  271: { item: 'water-stone',   to: 272 }, // Lombre -> Ludicolo
  274: { item: 'leaf-stone',    to: 275 }, // Nuzleaf -> Shiftry
  300: { item: 'moon-stone',    to: 301 }  // Skitty -> Delcatty
};

export function getGen(id) {
  if (id <= 151) return 1;
  if (id <= 251) return 2;
  return 3;
}

export function getBaseCost(id) {
  if (CUSTOM_COSTS[id] !== undefined) return CUSTOM_COSTS[id];
  return 2; // Coste estándar para rutas normales
}

export function getSpriteUrl(id, { back = false, shiny = false } = {}) {
  const base = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown';
  if (back && shiny) return `${base}/back/shiny/${id}.gif`;
  if (back) return `${base}/back/${id}.gif`;
  if (shiny) return `${base}/shiny/${id}.gif`;
  return `${base}/${id}.gif`;
}
