export const BIOMES = {
  meadow: {
    id: 'meadow',
    name: 'Pradera',
    bg: 'linear-gradient(180deg, #1d4e89 0%, #2a6f97 55%, #2d6a4f 100%)',
    next: ['forest', 'lake'],
    wild: [16, 19, 21, 29, 32, 39, 43, 52, 83, 133, 161, 179, 187, 263, 276, 280, 300, 311, 312],
    bosses: [18, 34, 45, 115, 128, 143, 181, 241, 277, 282],
    legendaries: [243] // Raikou
  },
  forest: {
    id: 'forest',
    name: 'Bosque Antiguo',
    bg: 'linear-gradient(180deg, #1b4332 0%, #2d6a4f 55%, #143601 100%)',
    next: ['cave', 'ruins'],
    wild: [1, 10, 13, 25, 46, 48, 69, 102, 123, 127, 152, 163, 165, 167, 193, 204, 214, 252, 265, 273, 285, 287, 290, 331],
    bosses: [3, 12, 15, 71, 103, 123, 212, 214, 254, 286, 289],
    legendaries: [251] // Celebi
  },
  lake: {
    id: 'lake',
    name: 'Lago y Mar Profundo',
    bg: 'linear-gradient(180deg, #023e8a 0%, #0077b6 55%, #03045e 100%)',
    next: ['mountain', 'powerplant'],
    wild: [7, 54, 60, 72, 79, 86, 90, 98, 116, 118, 120, 129, 131, 147, 158, 170, 183, 194, 222, 223, 226, 258, 270, 278, 318, 320, 341, 349, 363, 366],
    bosses: [9, 62, 121, 130, 131, 160, 230, 260, 272, 321, 350, 365],
    legendaries: [245, 249, 382] // Suicune, Lugia, Kyogre
  },
  cave: {
    id: 'cave',
    name: 'Caverna',
    bg: 'linear-gradient(180deg, #2b2d42 0%, #3d405b 55%, #1b1b2f 100%)',
    next: ['mountain', 'volcano'],
    wild: [41, 50, 74, 95, 104, 138, 140, 206, 207, 215, 220, 246, 293, 299, 302, 303, 304, 337, 338, 345, 347],
    bosses: [76, 169, 208, 248, 295, 306, 346, 348],
    legendaries: [377] // Regirock
  },
  mountain: {
    id: 'mountain',
    name: 'Cueva Helada y Montaña',
    bg: 'linear-gradient(180deg, #3a506b 0%, #5bc0be 55%, #1c2541 100%)',
    next: ['sky', 'volcano'],
    wild: [27, 56, 66, 111, 124, 142, 216, 225, 227, 231, 296, 307, 328, 359, 361, 371],
    bosses: [68, 112, 142, 217, 221, 232, 297, 308, 330, 362, 373],
    legendaries: [144, 378] // Articuno, Regice
  },
  volcano: {
    id: 'volcano',
    name: 'Volcán',
    bg: 'linear-gradient(180deg, #6a040f 0%, #9d0208 55%, #370617 100%)',
    next: ['ruins', 'lab'],
    wild: [4, 37, 58, 77, 109, 126, 155, 218, 228, 255, 322, 324],
    bosses: [6, 38, 59, 78, 126, 157, 229, 257, 323, 324],
    legendaries: [146, 244, 383] // Moltres, Entei, Groudon
  },
  powerplant: {
    id: 'powerplant',
    name: 'Central Eléctrica',
    bg: 'linear-gradient(180deg, #334155 0%, #ca8a04 55%, #1e293b 100%)',
    next: ['lab', 'meadow'],
    wild: [25, 81, 88, 100, 125, 137, 179, 309, 311, 312],
    bosses: [26, 82, 89, 101, 125, 181, 233, 310],
    legendaries: [145, 243] // Zapdos, Raikou
  },
  ruins: {
    id: 'ruins',
    name: 'Ruinas Antiguas',
    bg: 'linear-gradient(180deg, #3c096c 0%, #5a189a 55%, #240046 100%)',
    next: ['sky', 'lab'],
    wild: [63, 92, 96, 177, 200, 201, 202, 203, 343, 353, 355, 358, 374],
    bosses: [65, 94, 178, 344, 354, 356, 376],
    legendaries: [379, 385] // Registeel, Jirachi
  },
  sky: {
    id: 'sky',
    name: 'Torre Celeste',
    bg: 'linear-gradient(180deg, #0369a1 0%, #38bdf8 55%, #0f172a 100%)',
    next: ['meadow', 'lab'],
    wild: [17, 22, 84, 147, 164, 176, 227, 277, 333, 357, 371],
    bosses: [18, 85, 149, 279, 334, 373],
    legendaries: [250, 380, 381, 384] // Ho-Oh, Latias, Latios, Rayquaza
  },
  lab: {
    id: 'lab',
    name: 'Laboratorio Espacial',
    bg: 'linear-gradient(180deg, #0f172a 0%, #312e81 55%, #020617 100%)',
    next: ['meadow', 'sky'],
    wild: [81, 100, 122, 132, 133, 137, 233, 351, 374],
    bosses: [65, 94, 143, 149, 248, 373, 376],
    legendaries: [150, 151, 386] // Mewtwo, Mew, Deoxys
  }
};

export const BIOME_LIST = Object.values(BIOMES);
