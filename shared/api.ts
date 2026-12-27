import type { Action, Person, Game, Rules } from './game'
export const buildHeader = 'X-BDI-Build'
export type ActionRequest = { code: string; version: number; action: Action; requestId?: string }
export type Summary = Pick<
  Game,
  'name' | 'code' | 'status' | 'deadline' | 'round' | 'rounds' | 'hours' | 'admin'
> & {
  world?: 'circuit'
  laps?: number
  updated: number
  players: Person[]
  current: Person
  winner: Person | null
  winners?: Person[]
  pendingProposals?: number
}
export type Contact = Person & { games: number; friend: boolean }
export type Invite = { code: string; name: string; sender: string; world?: 'circuit' }
export type Account = Person & { email: string; verified: boolean }
export type Home = { user: Account; rooms: Summary[]; invites: Invite[]; contacts: Contact[] }
export const ruleText = (r: Rules) =>
  (r.way === 1 ? 'Atalho' : 'Via principal') + ' · ' + (r.buy ? 'Comprar' : 'Passar')
export const codePattern = /^[2-9A-HJ-NP-Z]{12}$/
export function cleanCode(s: string) {
  return s.toUpperCase().replace(/[\s-]/g, '')
}
export function prettyCode(s: string) {
  return s.match(/.{1,4}/g)?.join('-') ?? s
}
export function link(code: string) {
  return '/sala/' + code
}
export const site = 'https://bancodosimoveis.pages.dev'
