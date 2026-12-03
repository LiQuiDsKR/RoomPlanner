export interface Vec {
  x: number
  y: number
}

/**
 * Which side of the a->b line the wall body extends to.
 * 0 = centered on the line, 1 = toward perp(b - a), -1 = the opposite side.
 */
export type WallSide = -1 | 0 | 1

export interface Wall {
  id: string
  a: Vec
  b: Vec
  thickness: number
  side: WallSide
}

export type OpeningKind = 'door' | 'window'

export interface Opening {
  id: string
  wallId: string
  kind: OpeningKind
  /** Distance from wall.a to the opening center, in cm. */
  offset: number
  width: number
  /** Door swings to the other side of the wall. */
  flipSide: boolean
  /** Door hinge sits on the other jamb. */
  flipHinge: boolean
}

export interface Furniture {
  id: string
  type: string
  name: string
  /** Center position, in cm. */
  x: number
  y: number
  /** Width along the local x axis, in cm. */
  w: number
  /** Depth along the local y axis, in cm. */
  d: number
  /** Degrees, clockwise on screen. */
  rotation: number
  color: string
}

/** Free text on the plan, such as a room name. */
export interface Label {
  id: string
  text: string
  x: number
  y: number
}

export interface Plan {
  version: 1
  name: string
  walls: Wall[]
  openings: Opening[]
  furniture: Furniture[]
  labels: Label[]
}

export type Tool = 'select' | 'wall' | 'room' | 'door' | 'window' | 'measure'

export type Selection =
  | { kind: 'wall'; id: string }
  | { kind: 'furniture'; id: string }
  | { kind: 'opening'; id: string }
  | { kind: 'label'; id: string }
  | null

/** screen = world * s + t */
export interface View {
  tx: number
  ty: number
  s: number
}

export interface WallDraft {
  start: Vec
  last: Vec
  wallIds: string[]
}
