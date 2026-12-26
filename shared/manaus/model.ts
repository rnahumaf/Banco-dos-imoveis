import type { Project } from './projects'

/** Índices persistidos. Não reutilizar o número de um lugar em partidas salvas. */
export type Point = { x: number; z: number }
export type Sector = 'comércio' | 'moradia' | 'hotelaria' | 'turismo' | 'logística' | 'transporte'
export type Experience = 'teatro' | 'botos' | 'igapó' | 'encontro' | 'pesquisa' | 'arena' | 'feira' | 'orla'
export type Place = Point & {
  id: number
  key: string
  name: string
  district: string
  lat: number
  lon: number
  landmark?: string
  port?: boolean
  protected?: boolean
  sector?: Sector
  price?: number
  experiences: Experience[]
}
export type Link = {
  a: number
  b: number
  name: string
  mode: 'rua' | 'barco'
  cost: number
  fare: number
  floodOnly?: boolean
  /** Coordenadas intermediárias, sem incluir os destinos. */
  via?: Point[]
}
export type Route = {
  path: number[]
  cost: number
  fare: number
  express?: boolean
}
export type Journey = Route & { actor: string; sequence: number }
export type Journal = {
  reputation: number
  discoveries: Experience[]
  contract?: { target: number; due: number; reward: number }
}
export type Manaus = {
  version: 2
  remaining: number
  actions: number
  worked: boolean
  active?: boolean
  visited?: Experience
  journey?: Journey
  journals: Record<string, Journal>
  projects: Project[]
  population: Record<string, number>
  winners?: string[]
}
export type CityAction =
  | { type: 'move'; path: number[]; express?: boolean }
  | { type: 'project'; project: string; owner?: string }
  | { type: 'invest'; tile: number; operation: 'buy' | 'upgrade' | 'work' | 'sell' }
  | { type: 'experience'; activity: Experience; choice: number }
  | { type: 'end' }
