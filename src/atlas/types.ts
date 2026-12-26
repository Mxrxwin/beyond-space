import type { morphologies } from '../data/messier.js'
export type Vec3 = [number, number, number]
export type Point = [number, number]
export type Language = 0 | 1
export type TextPair = [string, string]
export type Kind =
  | 'planet'
  | 'exoplanet'
  | 'dwarf'
  | 'moon'
  | 'star'
  | 'galaxy'
  | 'black'
  | 'quasar'
  | 'nebula'
  | 'group'
  | 'cluster'
  | 'shell'
  | 'cmb'
export type Morphology = keyof typeof morphologies
export type StarRow = [
  hip: number,
  lightYears: number,
  raE5: number,
  decE5: number,
  magnitudeE2: number,
  spectral: string,
  constellationIndex: number,
]
export interface Scene {
  /** Vertical field of view in kilometres. */
  span: number
  origin: Vec3
}
export interface Body {
  id: string
  type: Kind
  names: TextPair
  /** Heliocentric position in kilometres. */
  pos: Vec3
  /** Physical diameter in kilometres, or zero for an uncalibrated view. */
  d: number
  color: string
  note?: TextPair
  extra?: string
  children?: string[]
  parent?: string
  satelliteGroup?: string
  planetarySystem?: string
  /** Host identifier in the NASA Exoplanet Archive. */
  archive?: string
  /** Earth units. Mass is M sin i for radial velocity measurements. */
  planetData?: { method: 'transit' | 'rv'; mass: number; error: number; radius?: number }
  texture?: string | null
  a?: number
  period?: number
  path?: Vec3[]
  /** Local coordinates after a signed fraction of one orbital period. */
  orbitAt?: (turns: number) => Vec3
  hip?: number
  constellation?: string
  ly?: number
  ra?: number
  dec?: number
  mag?: number
  neighbours?: string[]
  morph?: Morphology
  number?: number
  low?: number
  high?: number
  arcmin?: number
  wiki?: string
}
export type Catalog = Record<string, Body>
export type Measurement = string[] & { active?: boolean }
export interface PaintState extends Scene {
  opacity?: number
  lang: Language
  focus: string | null
  hyp: boolean
  p: number
  shift: number
  verticalOffset?: number
  time: number
  orbitDays?: number
  film: boolean
  mouse: Point
  measure: Measurement
  reduce: boolean
}
declare global {
  interface Window {
    embedded?: Record<string, string>
  }
}
