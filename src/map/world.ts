import type { Point } from './geometry'

/**
 * Meridian Bay: the authored geography. All coordinates are world units on a
 * 3200 x 2200 sheet and know nothing about the screen.
 */
export const WORLD = { width: 3200, height: 2200 } as const

export const coastline: readonly Point[] = [
  [420, 430], [560, 300], [760, 262], [960, 205], [1180, 236], [1400, 176], [1640, 150],
  [1900, 190], [2130, 212], [2360, 250], [2590, 306], [2790, 450], [2868, 650], [2806, 860],
  [2838, 1060], [2786, 1260], [2640, 1400], [2470, 1452], [2300, 1478], [2160, 1462],
  [2060, 1500], [1960, 1486], [1890, 1590], [1860, 1740], [1760, 1880], [1590, 1910],
  [1450, 1850], [1392, 1740], [1310, 1668], [1180, 1690], [1060, 1790], [880, 1842],
  [700, 1800], [580, 1690], [548, 1540], [470, 1410], [408, 1240], [440, 1060], [392, 880],
  [430, 700], [368, 560],
]

export const cipherPoint: readonly Point[] = [
  [2430, 1700], [2540, 1616], [2690, 1626], [2820, 1700], [2850, 1820], [2760, 1930],
  [2590, 1950], [2450, 1890], [2390, 1790],
]

export const islets: readonly (readonly Point[])[] = [
  [[180, 1690], [250, 1650], [330, 1690], [320, 1770], [230, 1800], [165, 1760]],
  [[2130, 1800], [2185, 1775], [2230, 1815], [2205, 1865], [2140, 1860]],
  [[2990, 1330], [3040, 1310], [3070, 1370], [3030, 1430], [2985, 1400]],
]

export const lake: readonly Point[] = [
  [1930, 440], [2010, 412], [2080, 480], [2070, 560], [1990, 590], [1920, 540],
]
export const reservoir: readonly Point[] = [
  [1040, 700], [1110, 672], [1170, 716], [1150, 790], [1070, 806], [1018, 760],
]
export const parkPond: readonly Point[] = [
  [1340, 930], [1400, 912], [1450, 945], [1430, 990], [1360, 994],
]

/** River centrelines with their widths. */
export const rivers: readonly { points: readonly Point[]; width: number }[] = [
  { points: [[1995, 560], [1985, 680], [2030, 800], [1990, 930], [2015, 1060], [2070, 1180], [2030, 1310], [2070, 1420], [2055, 1540]], width: 46 },
  { points: [[2050, 500], [2190, 560], [2330, 610], [2500, 640], [2640, 610], [2900, 640]], width: 26 },
  { points: [[1060, 420], [1090, 520], [1070, 620], [1095, 700]], width: 11 },
]

export interface District {
  name?: string
  label?: { at: Point; size: number }
  area: readonly Point[]
  /** Street grid angle and block size. */
  grid: { angle: number; width: number; height: number; street: number }
  style: 'towers' | 'homes' | 'works' | 'campus' | 'fields'
}

export const districts: readonly District[] = [
  {
    name: 'Midtown',
    label: { at: [1745, 985], size: 40 },
    area: [[1250, 1070], [1500, 1066], [1500, 848], [1880, 878], [1945, 900], [1960, 1120], [1995, 1290], [1800, 1390], [1610, 1410], [1215, 1440], [1215, 1270]],
    grid: { angle: 0.5, width: 62, height: 52, street: 9 },
    style: 'towers',
  },
  {
    name: 'Folio Quarter',
    label: { at: [1640, 1800], size: 32 },
    area: [[1440, 1445], [1830, 1420], [1900, 1520], [1850, 1740], [1750, 1850], [1590, 1880], [1460, 1810], [1420, 1700], [1470, 1600]],
    grid: { angle: 9, width: 72, height: 50, street: 9 },
    style: 'campus',
  },
  {
    name: 'The Narrows',
    label: { at: [2625, 398], size: 32 },
    area: [[2150, 330], [2370, 300], [2590, 360], [2750, 490], [2800, 660], [2600, 590], [2440, 600], [2250, 560], [2140, 500]],
    grid: { angle: 14, width: 94, height: 58, street: 11 },
    style: 'works',
  },
  {
    name: 'Papermill',
    label: { at: [2410, 1172], size: 34 },
    area: [[2210, 960], [2330, 840], [2590, 940], [2620, 1190], [2380, 1350], [2230, 1230], [2130, 1130]],
    grid: { angle: -6, width: 104, height: 64, street: 11 },
    style: 'works',
  },
  {
    name: 'Pipeworks',
    label: { at: [790, 860], size: 34 },
    area: [[620, 760], [720, 680], [900, 640], [1000, 830], [1010, 1000], [870, 1080], [620, 1080]],
    grid: { angle: -17, width: 98, height: 60, street: 11 },
    style: 'works',
  },
  {
    name: 'Twin Piers',
    label: { at: [860, 1600], size: 34 },
    area: [[600, 1430], [740, 1370], [1080, 1490], [1190, 1570], [1040, 1740], [880, 1800], [710, 1760], [610, 1670]],
    grid: { angle: 21, width: 60, height: 44, street: 8 },
    style: 'homes',
  },
  {
    name: 'Cipher Point',
    label: { at: [2650, 1890], size: 30 },
    area: [[2450, 1720], [2550, 1650], [2690, 1650], [2800, 1720], [2820, 1810], [2740, 1900], [2600, 1920], [2470, 1870], [2420, 1790]],
    grid: { angle: 33, width: 74, height: 54, street: 9 },
    style: 'campus',
  },
  {
    name: 'Larkfield',
    label: { at: [975, 1230], size: 32 },
    area: [[780, 1090], [1010, 1060], [1230, 1080], [1200, 1270], [1130, 1440], [870, 1410], [700, 1260], [620, 1120]],
    grid: { angle: 5, width: 58, height: 42, street: 7 },
    style: 'homes',
  },
  {
    name: 'Ashgrove',
    label: { at: [1420, 740], size: 30 },
    area: [[1010, 860], [1230, 820], [1250, 620], [1620, 670], [1590, 835], [1240, 850], [1220, 1040], [1030, 1020]],
    grid: { angle: 4, width: 60, height: 44, street: 7 },
    style: 'homes',
  },
  {
    name: 'Eastbank',
    label: { at: [2165, 890], size: 28 },
    area: [[2060, 700], [2200, 780], [2310, 820], [2200, 960], [2110, 1090], [2070, 1050], [2050, 920], [2085, 800]],
    grid: { angle: 24, width: 56, height: 42, street: 7 },
    style: 'homes',
  },
  {
    name: 'Gull Shore',
    label: { at: [2190, 1395], size: 26 },
    area: [[2110, 1160], [2200, 1240], [2350, 1390], [2280, 1450], [2130, 1440], [2100, 1330]],
    grid: { angle: -28, width: 56, height: 42, street: 7 },
    style: 'homes',
  },
  {
    name: 'Kiln Row',
    label: { at: [1765, 755], size: 26 },
    area: [[1615, 660], [1770, 640], [1900, 650], [1975, 680], [1965, 780], [1890, 862], [1740, 842], [1600, 835]],
    grid: { angle: -5, width: 58, height: 42, street: 7 },
    style: 'homes',
  },
  {
    name: 'Tidewater',
    label: { at: [2735, 1200], size: 24 },
    area: [[2680, 1130], [2810, 1060], [2800, 1240], [2660, 1385], [2510, 1430], [2590, 1330], [2680, 1230]],
    grid: { angle: -52, width: 54, height: 40, street: 7 },
    style: 'homes',
  },
  ...(
    [
      { angle: -24, area: [[430, 700], [540, 670], [640, 640], [600, 760], [570, 900], [560, 1080], [440, 1100], [400, 880]] },
      { angle: 12, area: [[1730, 170], [1900, 200], [2130, 220], [2200, 320], [2110, 400], [1910, 420], [1880, 320], [1900, 260], [1720, 205]] },
      { angle: 8, area: [[2080, 590], [2200, 590], [2330, 640], [2500, 670], [2640, 640], [2690, 700], [2690, 850], [2600, 900], [2440, 790], [2300, 770], [2150, 690]] },
      { angle: -36, area: [[580, 320], [760, 268], [940, 220], [1150, 245], [960, 300], [880, 340], [830, 320], [690, 330], [560, 440]] },
      { angle: 18, area: [[560, 1420], [610, 1440], [600, 1540], [565, 1540]] },
      { angle: -8, area: [[1130, 1480], [1420, 1450], [1440, 1590], [1330, 1580], [1190, 1550]] },
      { angle: 70, area: [[2140, 330], [2180, 260], [2360, 256], [2560, 306], [2360, 300], [2170, 400]] },
    ] as const
  ).map(({ angle, area }) => ({
    area,
    grid: { angle, width: 84, height: 52, street: 5 },
    style: 'fields' as const,
  })),
]

export interface GreenSpace {
  name?: string
  label?: Point
  area: readonly Point[]
  trees: number
}

export const parks: readonly GreenSpace[] = [
  { name: 'Halfmoon Park', label: [1375, 890], area: [[1262, 862], [1484, 850], [1486, 1048], [1262, 1042]], trees: 130 },
  { name: 'Observatory Hill', label: [1300, 455], area: [[900, 330], [1180, 262], [1450, 210], [1700, 200], [1900, 260], [1870, 420], [1700, 560], [1580, 600], [1240, 545], [1010, 500], [880, 470]], trees: 620 },
  { area: [[1450, 1500], [1560, 1470], [1570, 1610], [1470, 1650]], trees: 40 },
  { area: [[2650, 760], [2790, 740], [2790, 1040], [2690, 1110], [2670, 930]], trees: 90 },
  { area: [[450, 1130], [560, 1150], [650, 1330], [590, 1430], [490, 1380], [430, 1250]], trees: 90 },
  { area: [[1200, 1600], [1330, 1600], [1410, 1690], [1370, 1700], [1290, 1650], [1190, 1670]], trees: 40 },
  { area: [[2480, 1880], [2560, 1920], [2740, 1905], [2800, 1830], [2830, 1840], [2750, 1920], [2590, 1940], [2460, 1890]], trees: 50 },
  { area: [[1000, 660], [1100, 630], [1220, 690], [1200, 800], [1080, 840], [980, 790]], trees: 90 },
]

/** Sum of these bumps gives the terrain height used for contour lines. */
export const peaks: readonly { at: Point; radius: number; height: number }[] = [
  { at: [1440, 345], radius: 170, height: 1 },
  { at: [1200, 330], radius: 130, height: 0.62 },
  { at: [1690, 330], radius: 140, height: 0.7 },
  { at: [1010, 390], radius: 100, height: 0.42 },
  { at: [1850, 300], radius: 95, height: 0.4 },
]

export const beaches: readonly (readonly Point[])[] = [
  [[1300, 1668], [1180, 1690], [1060, 1790], [960, 1828]],
  [[2470, 1452], [2300, 1478], [2160, 1462]],
  [[408, 1240], [440, 1060], [392, 880]],
]

/** Airfield on the north-west shoulder: runway ends plus apron. */
export const airfield = {
  area: [[420, 600], [545, 470], [700, 350], [800, 330], [838, 420], [740, 540], [610, 660], [470, 690]] as readonly Point[],
  runways: [
    [[452, 640], [772, 366]],
    [[545, 612], [806, 402]],
  ] as readonly (readonly [Point, Point])[],
  apron: [[660, 545], [742, 478], [772, 512], [690, 582]] as readonly Point[],
  label: [560, 460] as Point,
}

export const railway: readonly Point[] = [
  [560, 1000], [700, 1050], [860, 1130], [1080, 1190], [1330, 1180], [1520, 1190], [1760, 1185],
  [1960, 1205], [2140, 1185], [2300, 1160], [2480, 1190], [2560, 1130], [2550, 980], [2590, 830],
  [2680, 700],
]

/** Parallel tracks and sheds in the Pipeworks yard. */
export const railYard = { from: [560, 1000] as Point, to: [860, 1128] as Point, tracks: 5 }

export const piers: readonly { from: Point; to: Point; width: number }[] = [
  { from: [600, 1560], to: [372, 1606], width: 26 },
  { from: [618, 1650], to: [392, 1712], width: 26 },
  { from: [2830, 560], to: [2960, 528], width: 20 },
  { from: [2852, 700], to: [2985, 708], width: 20 },
  { from: [2815, 850], to: [2950, 880], width: 20 },
  { from: [1700, 1880], to: [1722, 2000], width: 14 },
  { from: [2700, 1925], to: [2726, 2030], width: 12 },
]

export const ferryRoutes: readonly (readonly Point[])[] = [
  [[1722, 2010], [1840, 2080], [2300, 2090], [2600, 2080], [2726, 2040]],
  [[372, 1606], [230, 1500], [210, 1300], [180, 900], [260, 500], [520, 200], [900, 90]],
]

export const waterLabels: readonly { text: string; at: Point; size: number; rotate?: number }[] = [
  { text: 'Meridian Bay', at: [2150, 1660], size: 46 },
  { text: 'Western Reach', at: [190, 1110], size: 40, rotate: -90 },
  { text: 'Lantern Sea', at: [1060, 1945], size: 46 },
  { text: 'Cold Harbour', at: [3010, 940], size: 34, rotate: 90 },
]
