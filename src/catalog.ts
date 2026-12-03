export type FurnitureShape =
  | 'bed'
  | 'sofa'
  | 'armchair'
  | 'table'
  | 'roundTable'
  | 'chair'
  | 'drawer'
  | 'bookshelf'
  | 'wardrobe'
  | 'fridge'
  | 'counter'
  | 'toilet'
  | 'basin'
  | 'bathtub'
  | 'shower'
  | 'plant'
  | 'rug'
  | 'desk'
  | 'box'
  | 'washer'
  | 'tvStand'
  | 'nightstand'

export interface CatalogItem {
  type: string
  name: string
  w: number
  d: number
  shape: FurnitureShape
  color: string
  /** Lies on the floor (rug): never counted as a collision. */
  floor?: boolean
}

export interface CatalogGroup {
  id: string
  name: string
  items: CatalogItem[]
}

export const FILL = {
  sleep: '#D9D3EE',
  living: '#CBE4D4',
  kitchen: '#EEDCC0',
  work: '#CFDDF0',
  bath: '#C9E6EA',
  misc: '#E9D5D3',
  plant: '#B5D6A3',
  rug: '#EEE5D2',
} as const

export const SWATCHES = Object.values(FILL)

export const CATALOG: CatalogGroup[] = [
  {
    id: 'bedroom',
    name: '침실',
    items: [
      { type: 'bed-single', name: '싱글 침대', w: 100, d: 200, shape: 'bed', color: FILL.sleep },
      { type: 'bed-ss', name: '슈퍼싱글 침대', w: 110, d: 200, shape: 'bed', color: FILL.sleep },
      { type: 'bed-queen', name: '퀸 침대', w: 150, d: 200, shape: 'bed', color: FILL.sleep },
      { type: 'bed-king', name: '킹 침대', w: 160, d: 200, shape: 'bed', color: FILL.sleep },
      { type: 'wardrobe', name: '옷장', w: 120, d: 60, shape: 'wardrobe', color: FILL.sleep },
      { type: 'drawer', name: '서랍장', w: 80, d: 45, shape: 'drawer', color: FILL.sleep },
      { type: 'nightstand', name: '협탁', w: 45, d: 40, shape: 'nightstand', color: FILL.sleep },
      { type: 'vanity', name: '화장대', w: 80, d: 40, shape: 'desk', color: FILL.sleep },
    ],
  },
  {
    id: 'living',
    name: '거실',
    items: [
      { type: 'sofa-2', name: '2인 소파', w: 160, d: 85, shape: 'sofa', color: FILL.living },
      { type: 'sofa-3', name: '3인 소파', w: 210, d: 90, shape: 'sofa', color: FILL.living },
      { type: 'armchair', name: '1인 소파', w: 80, d: 80, shape: 'armchair', color: FILL.living },
      { type: 'coffee-table', name: '거실 테이블', w: 100, d: 50, shape: 'table', color: FILL.living },
      { type: 'tv-stand', name: 'TV장', w: 160, d: 40, shape: 'tvStand', color: FILL.living },
      { type: 'bookshelf', name: '책장', w: 80, d: 30, shape: 'bookshelf', color: FILL.living },
      { type: 'rug', name: '러그', w: 200, d: 150, shape: 'rug', color: FILL.rug, floor: true },
      { type: 'plant', name: '화분', w: 40, d: 40, shape: 'plant', color: FILL.plant },
    ],
  },
  {
    id: 'kitchen',
    name: '주방',
    items: [
      { type: 'dining-2', name: '2인 식탁', w: 80, d: 70, shape: 'table', color: FILL.kitchen },
      { type: 'dining-4', name: '4인 식탁', w: 120, d: 75, shape: 'table', color: FILL.kitchen },
      { type: 'dining-round', name: '원형 식탁', w: 90, d: 90, shape: 'roundTable', color: FILL.kitchen },
      { type: 'chair', name: '의자', w: 45, d: 45, shape: 'chair', color: FILL.kitchen },
      { type: 'fridge', name: '냉장고', w: 90, d: 75, shape: 'fridge', color: FILL.kitchen },
      { type: 'counter', name: '싱크대', w: 180, d: 60, shape: 'counter', color: FILL.kitchen },
    ],
  },
  {
    id: 'work',
    name: '작업',
    items: [
      { type: 'desk', name: '책상', w: 120, d: 60, shape: 'desk', color: FILL.work },
      { type: 'desk-wide', name: '넓은 책상', w: 160, d: 70, shape: 'desk', color: FILL.work },
      { type: 'office-chair', name: '사무용 의자', w: 60, d: 60, shape: 'chair', color: FILL.work },
      { type: 'shelf', name: '선반', w: 60, d: 35, shape: 'bookshelf', color: FILL.work },
    ],
  },
  {
    id: 'bath',
    name: '욕실',
    items: [
      { type: 'toilet', name: '변기', w: 40, d: 70, shape: 'toilet', color: FILL.bath },
      { type: 'basin', name: '세면대', w: 50, d: 45, shape: 'basin', color: FILL.bath },
      { type: 'bathtub', name: '욕조', w: 150, d: 75, shape: 'bathtub', color: FILL.bath },
      { type: 'shower', name: '샤워부스', w: 90, d: 90, shape: 'shower', color: FILL.bath },
      { type: 'washer', name: '세탁기', w: 60, d: 65, shape: 'washer', color: FILL.bath },
    ],
  },
  {
    id: 'misc',
    name: '기타',
    items: [{ type: 'box', name: '직접 만들기', w: 100, d: 60, shape: 'box', color: FILL.misc }],
  },
]

const BY_TYPE = new Map(CATALOG.flatMap((g) => g.items).map((i) => [i.type, i]))

export function catalogItem(type: string): CatalogItem | undefined {
  return BY_TYPE.get(type)
}

export function shapeOf(type: string): FurnitureShape {
  return BY_TYPE.get(type)?.shape ?? 'box'
}

export function isFloorItem(type: string) {
  return BY_TYPE.get(type)?.floor === true
}
