import { CLUB_TEAM_ID } from './mock'
import type {
  Booking,
  CardTally,
  ClubEvent,
  Court,
  Dues,
  FinanceEntry,
  LeagueMatch,
  Lineup,
  Match,
  MatchEvent,
  Member,
  Player,
  PlayerSeason,
  Position,
  Rules,
  ScorerRow,
  SeriesPoint,
  SlotResult,
  StandingRow,
  SuspensionCause,
  Team,
  TieBreak,
  Unavailable,
} from './types'

const DAY = 86_400_000

// ---- Lookups ------------------------------------------------------------

export const teamById = (list: Team[], id: number) => list.find((t) => t.id === id)
export const teamBySlug = (list: Team[], slug: string) => list.find((t) => t.slug === slug)
export const playerById = (list: Player[], id: number) => list.find((p) => p.id === id)
export const playerBySlug = (list: Player[], slug: string) => list.find((p) => p.slug === slug)
export const matchById = (list: Match[], id: number) => list.find((m) => m.id === id)
export const matchByRound = (list: Match[], round: number) => list.find((m) => m.round === round)
export const courtById = (list: Court[], id: number) => list.find((c) => c.id === id)
export const memberById = (list: Member[], id: number) => list.find((m) => m.id === id)
export const lineupOf = (list: Lineup[], matchId: number) => list.find((l) => l.matchId === matchId)

export const POSITIONS: Position[] = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA']

/** Elenco agrupado por posição, na ordem em que o campo se lê. */
export function squadByPosition(players: Player[]): { position: Position; players: Player[] }[] {
  return POSITIONS.map((position) => ({
    position,
    players: players.filter((p) => p.position === position).sort((a, b) => a.number - b.number),
  })).filter((group) => group.players.length > 0)
}

export function ageOf(birthAt: string, now = Date.now()): number {
  return Math.floor((now - new Date(birthAt).getTime()) / (365.25 * DAY))
}

// ---- Súmula -------------------------------------------------------------

export function eventsOfMatch(events: MatchEvent[], matchId: number): MatchEvent[] {
  return events.filter((e) => e.matchId === matchId).sort((a, b) => a.minute - b.minute || a.id - b.id)
}

export function eventsOfPlayer(events: MatchEvent[], playerId: number): MatchEvent[] {
  return events.filter((e) => e.playerId === playerId)
}

/**
 * Placar derivado da súmula. Gol do Arena é `gol` com jogador; gol do
 * adversário é `gol` sem jogador — e o gol contra conta para o outro lado.
 */
export function derivedScore(events: MatchEvent[], matchId: number): { for: number; against: number } {
  const list = events.filter((e) => e.matchId === matchId)
  return {
    for: list.filter((e) => e.kind === 'gol' && e.playerId !== null).length,
    against:
      list.filter((e) => e.kind === 'gol' && e.playerId === null).length +
      list.filter((e) => e.kind === 'gol-contra').length,
  }
}

/** Partidas já encerradas, da mais antiga para a mais recente. */
export function playedMatches(matches: Match[], untilRound = Infinity): Match[] {
  return matches
    .filter((m) => m.status === 'encerrada' && m.round <= untilRound)
    .sort((a, b) => a.round - b.round)
}

// ---- Cartões e suspensão ------------------------------------------------

/**
 * Percorre as súmulas **em ordem de rodada** somando amarelos. A cada
 * `yellowsForSuspension` o jogador pega um jogo de gancho e o contador zera —
 * é por isso que a suspensão nunca é um campo gravado no jogador.
 */
export function cardTally(
  events: MatchEvent[],
  matches: Match[],
  rules: Rules,
  playerId: number,
  untilRound = Infinity
): CardTally {
  const tally: CardTally = { yellows: 0, pendingYellows: 0, reds: 0, directReds: 0, suspendedRounds: [] }
  let nextFree = 0

  const serve = (round: number, games: number) => {
    const start = Math.max(round + 1, nextFree)
    for (let g = 0; g < games; g++) tally.suspendedRounds.push(start + g)
    nextFree = start + games
  }

  for (const match of playedMatches(matches, untilRound)) {
    for (const event of eventsOfMatch(events, match.id)) {
      if (event.playerId !== playerId) continue
      if (event.kind === 'amarelo') {
        tally.yellows += 1
        tally.pendingYellows += 1
        if (tally.pendingYellows >= rules.yellowsForSuspension) {
          tally.pendingYellows = 0
          serve(match.round, 1)
        }
      } else if (event.kind === 'vermelho') {
        tally.reds += 1
        serve(match.round, rules.suspensionForRed)
      } else if (event.kind === 'vermelho-direto') {
        tally.directReds += 1
        serve(match.round, rules.suspensionForDirectRed)
      }
    }
  }

  return tally
}

export function isSuspended(
  events: MatchEvent[],
  matches: Match[],
  rules: Rules,
  playerId: number,
  round: number
): boolean {
  return cardTally(events, matches, rules, playerId, round - 1).suspendedRounds.includes(round)
}

/** O cartão que originou o gancho vigente na rodada, com a anotação do árbitro. */
function suspensionSource(
  events: MatchEvent[],
  matches: Match[],
  rules: Rules,
  playerId: number,
  round: number
): { cause: Unavailable['cause']; detail: string } {
  const previous = playedMatches(matches, round - 1)
  for (let i = previous.length - 1; i >= 0; i--) {
    const match = previous[i]
    const own = eventsOfMatch(events, match.id).filter((e) => e.playerId === playerId)
    const direct = own.find((e) => e.kind === 'vermelho-direto')
    if (direct) return { cause: 'vermelho-direto', detail: direct.note ?? '' }
    const red = own.find((e) => e.kind === 'vermelho')
    if (red) return { cause: 'vermelho', detail: red.note ?? '' }
    const yellow = own.find((e) => e.kind === 'amarelo')
    if (yellow) return { cause: 'amarelos', detail: yellow.note ?? '' }
  }
  return { cause: 'amarelos', detail: '' }
}

/**
 * Quem não pode ser escalado na rodada: suspensos pelas súmulas e quem não
 * está apto. Cada linha carrega o motivo — é o que a escalação mostra.
 */
export function unavailable(
  players: Player[],
  events: MatchEvent[],
  matches: Match[],
  rules: Rules,
  round: number
): Unavailable[] {
  const out: Unavailable[] = []

  for (const player of players) {
    const tally = cardTally(events, matches, rules, player.id, round - 1)
    const rounds = tally.suspendedRounds.filter((r) => r >= round)
    if (rounds.includes(round)) {
      const source = suspensionSource(events, matches, rules, player.id, round)
      out.push({ playerId: player.id, reason: 'suspenso', detail: source.detail, cause: source.cause, rounds })
      continue
    }
    if (player.fitness === 'lesionado' || player.fitness === 'transicao') {
      out.push({ playerId: player.id, reason: player.fitness, detail: player.fitnessNote ?? '' })
    }
  }

  return out
}

// ---- Escalação ----------------------------------------------------------

/** A vaga da formação aceita a posição natural do jogador? */
export function slotAccepts(rules: Rules, formation: string, slot: string, position: Position): boolean {
  const slots = rules.formations[formation]
  if (!slots) return false
  const found = slots.find((s) => s.slot === slot)
  return found ? found.positions.includes(position) : false
}

export function formationSlots(rules: Rules, formation: string) {
  return rules.formations[formation] ?? []
}

/**
 * Avaliação de uma vaga: avisa quando o jogador está fora da posição natural
 * e **impede** quando ele está indisponível na rodada.
 */
export function checkSlot(
  players: Player[],
  events: MatchEvent[],
  matches: Match[],
  rules: Rules,
  formation: string,
  slot: string,
  playerId: number,
  round: number
): SlotResult {
  const player = playerById(players, playerId)
  if (!player) return { check: 'indisponivel' }

  const blocked = unavailable([player], events, matches, rules, round)[0]
  if (blocked) return { check: 'indisponivel', reason: blocked }

  if (!slotAccepts(rules, formation, slot, player.position)) return { check: 'fora-de-posicao' }
  return { check: 'ok' }
}

/** Estatística de temporada de um jogador — tudo sai das súmulas. */
export function playerSeason(
  events: MatchEvent[],
  matches: Match[],
  lineups: Lineup[],
  playerId: number,
  untilRound = Infinity
): PlayerSeason {
  const season: PlayerSeason = { matches: 0, minutes: 0, goals: 0, assists: 0, yellows: 0, reds: 0 }

  for (const match of playedMatches(matches, untilRound)) {
    const lineup = lineupOf(lineups, match.id)
    const own = eventsOfMatch(events, match.id).filter((e) => e.playerId === playerId)
    const started = lineup?.starters.some((s) => s.playerId === playerId) ?? false
    const cameIn = own.find((e) => e.kind === 'entra')
    if (!started && !cameIn) continue

    season.matches += 1
    const wentOut = own.find((e) => e.kind === 'sai')
    if (started) season.minutes += wentOut ? wentOut.minute : 90
    else if (cameIn) season.minutes += Math.max(0, 90 - cameIn.minute)

    season.goals += own.filter((e) => e.kind === 'gol').length
    season.assists += own.filter((e) => e.kind === 'assistencia').length
    season.yellows += own.filter((e) => e.kind === 'amarelo').length
    season.reds += own.filter((e) => e.kind === 'vermelho' || e.kind === 'vermelho-direto').length
  }

  return season
}

/** Gols, cartões e substituições de uma partida — os números da súmula. */
export function matchStats(
  events: MatchEvent[],
  matchId: number
): { goals: MatchEvent[]; cards: MatchEvent[]; substitutions: MatchEvent[] } {
  const list = eventsOfMatch(events, matchId)
  return {
    goals: list.filter((e) => e.kind === 'gol' || e.kind === 'gol-contra'),
    cards: list.filter((e) => e.kind === 'amarelo' || e.kind === 'vermelho' || e.kind === 'vermelho-direto'),
    substitutions: list.filter((e) => e.kind === 'entra'),
  }
}

/** Cartões do elenco inteiro na temporada. */
export function seasonCards(events: MatchEvent[]): { yellows: number; reds: number } {
  return {
    yellows: events.filter((e) => e.playerId !== null && e.kind === 'amarelo').length,
    reds: events.filter((e) => e.playerId !== null && (e.kind === 'vermelho' || e.kind === 'vermelho-direto')).length,
  }
}

/** As vagas ocupadas por alguém fora da posição natural — o aviso do campo. */
export function lineupWarnings(
  players: Player[],
  rules: Rules,
  formation: string,
  starters: { slot: string; playerId: number }[]
): string[] {
  return starters
    .filter((entry) => {
      const player = playerById(players, entry.playerId)
      return player ? !slotAccepts(rules, formation, entry.slot, player.position) : false
    })
    .map((entry) => entry.slot)
}

export interface SheetSuspension {
  playerId: number
  cause: SuspensionCause
  /** Rodadas que o atleta cumpre por causa desta súmula. */
  rounds: number[]
}

/**
 * As suspensões que nascem de uma súmula: quem levou cartão nela e, pela
 * contabilidade até aquela rodada, fica de fora das rodadas seguintes.
 */
export function suspensionsFromSheet(
  players: Player[],
  events: MatchEvent[],
  matches: Match[],
  rules: Rules,
  matchId: number
): SheetSuspension[] {
  const match = matchById(matches, matchId)
  if (!match) return []
  const own = eventsOfMatch(events, matchId)

  return players
    .map((player) => {
      const mine = own.filter((event) => event.playerId === player.id)
      const cause: SuspensionCause | null = mine.some((event) => event.kind === 'vermelho-direto')
        ? 'vermelho-direto'
        : mine.some((event) => event.kind === 'vermelho')
          ? 'vermelho'
          : mine.some((event) => event.kind === 'amarelo')
            ? 'amarelos'
            : null
      if (!cause) return null
      const rounds = cardTally(events, matches, rules, player.id, match.round).suspendedRounds.filter(
        (round) => round > match.round
      )
      if (!rounds.length) return null
      return { playerId: player.id, cause, rounds }
    })
    .filter((row): row is SheetSuspension => row !== null)
}

/** Artilharia derivada dos eventos `gol`. */
export function topScorers(
  events: MatchEvent[],
  matches: Match[],
  lineups: Lineup[],
  untilRound = Infinity,
  limit = 10
): ScorerRow[] {
  const rounds = new Set(playedMatches(matches, untilRound).map((m) => m.id))
  const goals = new Map<number, number>()
  const assists = new Map<number, number>()

  for (const event of events) {
    if (!rounds.has(event.matchId) || event.playerId === null) continue
    if (event.kind === 'gol') goals.set(event.playerId, (goals.get(event.playerId) ?? 0) + 1)
    if (event.kind === 'assistencia') assists.set(event.playerId, (assists.get(event.playerId) ?? 0) + 1)
  }

  const ids = new Set<number>([...goals.keys(), ...assists.keys()])
  return [...ids]
    .map((playerId) => ({
      playerId,
      goals: goals.get(playerId) ?? 0,
      assists: assists.get(playerId) ?? 0,
      matches: playerSeason(events, matches, lineups, playerId, untilRound).matches,
    }))
    .filter((row) => row.goals > 0 || row.assists > 0)
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.playerId - b.playerId)
    .slice(0, limit)
}

// ---- Classificação ------------------------------------------------------

export interface Result {
  round: number
  homeId: number
  awayId: number
  homeGoals: number
  awayGoals: number
}

/**
 * Todos os resultados da competição até a rodada pedida — os jogos do Arena
 * convertidos para mandante/visitante mais os confrontos entre os adversários.
 */
export function seasonResults(matches: Match[], leagueMatches: LeagueMatch[], untilRound = Infinity): Result[] {
  const out: Result[] = []

  for (const match of matches) {
    if (match.status !== 'encerrada' || match.round > untilRound) continue
    if (match.goalsFor === null || match.goalsAgainst === null) continue
    const home = match.venue === 'casa'
    out.push({
      round: match.round,
      homeId: home ? CLUB_TEAM_ID : match.opponentId,
      awayId: home ? match.opponentId : CLUB_TEAM_ID,
      homeGoals: home ? match.goalsFor : match.goalsAgainst,
      awayGoals: home ? match.goalsAgainst : match.goalsFor,
    })
  }

  for (const league of leagueMatches) {
    if (league.round > untilRound) continue
    if (league.homeGoals === null || league.awayGoals === null) continue
    out.push({
      round: league.round,
      homeId: league.homeId,
      awayId: league.awayId,
      homeGoals: league.homeGoals,
      awayGoals: league.awayGoals,
    })
  }

  return out.sort((a, b) => a.round - b.round || a.homeId - b.homeId)
}

/** Saldo do confronto direto entre dois clubes: negativo = `a` na frente. */
export function headToHead(results: Result[], aId: number, bId: number): number {
  let aPoints = 0
  let bPoints = 0
  let aGoals = 0
  let bGoals = 0

  for (const r of results) {
    const involves = (r.homeId === aId && r.awayId === bId) || (r.homeId === bId && r.awayId === aId)
    if (!involves) continue
    const aHome = r.homeId === aId
    const gA = aHome ? r.homeGoals : r.awayGoals
    const gB = aHome ? r.awayGoals : r.homeGoals
    aGoals += gA
    bGoals += gB
    if (gA > gB) aPoints += 3
    else if (gA < gB) bPoints += 3
    else {
      aPoints += 1
      bPoints += 1
    }
  }

  return bPoints - aPoints || bGoals - aGoals
}

interface Aggregate {
  teamId: number
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  points: number
  form: ('V' | 'E' | 'D')[]
}

/**
 * Tabela derivada dos resultados. O desempate aplica, em ordem, pontos →
 * vitórias → saldo → gols pró → **confronto direto**, e cada linha guarda o
 * critério que a separou da linha de cima.
 */
export function standings(
  teams: Team[],
  matches: Match[],
  leagueMatches: LeagueMatch[],
  untilRound = Infinity
): StandingRow[] {
  const results = seasonResults(matches, leagueMatches, untilRound)
  const table = new Map<number, Aggregate>()

  for (const team of teams) {
    table.set(team.id, {
      teamId: team.id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
      form: [],
    })
  }

  for (const r of results) {
    const home = table.get(r.homeId)
    const away = table.get(r.awayId)
    if (!home || !away) continue

    home.played += 1
    away.played += 1
    home.goalsFor += r.homeGoals
    home.goalsAgainst += r.awayGoals
    away.goalsFor += r.awayGoals
    away.goalsAgainst += r.homeGoals

    if (r.homeGoals > r.awayGoals) {
      home.won += 1
      home.points += 3
      away.lost += 1
      home.form.push('V')
      away.form.push('D')
    } else if (r.homeGoals < r.awayGoals) {
      away.won += 1
      away.points += 3
      home.lost += 1
      home.form.push('D')
      away.form.push('V')
    } else {
      home.drawn += 1
      away.drawn += 1
      home.points += 1
      away.points += 1
      home.form.push('E')
      away.form.push('E')
    }
  }

  const ordered = [...table.values()].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points
    if (b.won !== a.won) return b.won - a.won
    const diffA = a.goalsFor - a.goalsAgainst
    const diffB = b.goalsFor - b.goalsAgainst
    if (diffB !== diffA) return diffB - diffA
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor
    const h2h = headToHead(results, a.teamId, b.teamId)
    if (h2h !== 0) return h2h
    return a.teamId - b.teamId
  })

  return ordered.map((agg, index) => {
    const previous = index > 0 ? ordered[index - 1] : null
    let tieBreak: TieBreak | null = null
    if (previous) {
      const diff = agg.goalsFor - agg.goalsAgainst
      const previousDiff = previous.goalsFor - previous.goalsAgainst
      if (previous.points !== agg.points) tieBreak = 'pontos'
      else if (previous.won !== agg.won) tieBreak = 'vitorias'
      else if (previousDiff !== diff) tieBreak = 'saldo'
      else if (previous.goalsFor !== agg.goalsFor) tieBreak = 'golsPro'
      else tieBreak = 'confronto'
    }

    return {
      position: index + 1,
      teamId: agg.teamId,
      played: agg.played,
      won: agg.won,
      drawn: agg.drawn,
      lost: agg.lost,
      goalsFor: agg.goalsFor,
      goalsAgainst: agg.goalsAgainst,
      diff: agg.goalsFor - agg.goalsAgainst,
      points: agg.points,
      form: agg.form.slice(-5),
      tieBreak,
      tieWith: previous ? previous.teamId : null,
    }
  })
}

/** Só os pares que precisaram de mais do que pontos — o rodapé da tabela. */
export function decidedTies(rows: StandingRow[]): StandingRow[] {
  return rows.filter((row) => row.tieBreak !== null && row.tieBreak !== 'pontos')
}

/** Confrontos de uma rodada, incluindo o jogo do Arena. */
export function roundFixtures(
  matches: Match[],
  leagueMatches: LeagueMatch[],
  round: number
): { homeId: number; awayId: number; homeGoals: number | null; awayGoals: number | null; matchId?: number }[] {
  const out: { homeId: number; awayId: number; homeGoals: number | null; awayGoals: number | null; matchId?: number }[] =
    []

  for (const match of matches) {
    if (match.round !== round) continue
    const home = match.venue === 'casa'
    out.push({
      homeId: home ? CLUB_TEAM_ID : match.opponentId,
      awayId: home ? match.opponentId : CLUB_TEAM_ID,
      homeGoals: home ? match.goalsFor : match.goalsAgainst,
      awayGoals: home ? match.goalsAgainst : match.goalsFor,
      matchId: match.id,
    })
  }

  for (const league of leagueMatches) {
    if (league.round !== round) continue
    out.push({
      homeId: league.homeId,
      awayId: league.awayId,
      homeGoals: league.homeGoals,
      awayGoals: league.awayGoals,
    })
  }

  return out
}

// ---- Desempenho do clube ------------------------------------------------

/** Aproveitamento: `(V×3 + E) / (jogos×3)`. */
export function winRate(matches: Match[], untilRound = Infinity): number {
  const played = playedMatches(matches, untilRound)
  if (!played.length) return 0
  let points = 0
  for (const match of played) {
    if (match.goalsFor === null || match.goalsAgainst === null) continue
    if (match.goalsFor > match.goalsAgainst) points += 3
    else if (match.goalsFor === match.goalsAgainst) points += 1
  }
  return points / (played.length * 3)
}

export function record(matches: Match[], untilRound = Infinity): { won: number; drawn: number; lost: number } {
  const out = { won: 0, drawn: 0, lost: 0 }
  for (const match of playedMatches(matches, untilRound)) {
    if (match.goalsFor === null || match.goalsAgainst === null) continue
    if (match.goalsFor > match.goalsAgainst) out.won += 1
    else if (match.goalsFor === match.goalsAgainst) out.drawn += 1
    else out.lost += 1
  }
  return out
}

/** Pontos acumulados rodada a rodada — a série do gráfico do painel. */
export function pointsByRound(matches: Match[], untilRound = Infinity): SeriesPoint[] {
  let total = 0
  return playedMatches(matches, untilRound).map((match) => {
    if (match.goalsFor !== null && match.goalsAgainst !== null) {
      if (match.goalsFor > match.goalsAgainst) total += 3
      else if (match.goalsFor === match.goalsAgainst) total += 1
    }
    return { label: String(match.round), value: total }
  })
}

/** Próxima partida a disputar (a adiada não conta). */
export function nextMatch(matches: Match[]): Match | undefined {
  return matches.filter((m) => m.status === 'agendada').sort((a, b) => a.round - b.round)[0]
}

export function lastResult(matches: Match[]): Match | undefined {
  return playedMatches(matches).slice(-1)[0]
}

export function upcomingMatches(matches: Match[], limit = 5): Match[] {
  return matches.filter((m) => m.status !== 'encerrada').sort((a, b) => a.round - b.round).slice(0, limit)
}

// ---- Quadras ------------------------------------------------------------

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

export function bookingHours(booking: { from: string; to: string }): number {
  return (toMinutes(booking.to) - toMinutes(booking.from)) / 60
}

export interface BookingCandidate {
  id?: number
  courtId: number
  date: string
  from: string
  to: string
}

/** A reserva confirmada da mesma quadra cujo intervalo cruza o da candidata. */
export function bookingConflict(bookings: Booking[], candidate: BookingCandidate): Booking | undefined {
  const from = toMinutes(candidate.from)
  const to = toMinutes(candidate.to)
  return bookings.find(
    (b) =>
      b.id !== candidate.id &&
      b.status === 'confirmada' &&
      b.courtId === candidate.courtId &&
      b.date === candidate.date &&
      from < toMinutes(b.to) &&
      to > toMinutes(b.from)
  )
}

/** Segunda-feira da semana de uma data "YYYY-MM-DD". */
export function weekStart(date: string): string {
  const d = new Date(`${date}T12:00:00`)
  const monday = new Date(d.getTime() - ((d.getDay() + 6) % 7) * DAY)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`
}

/** Os sete dias da semana que começa em `weekOf`. */
export function weekDays(weekOf: string): string[] {
  const start = new Date(`${weekOf}T12:00:00`)
  const pad = (n: number) => String(n).padStart(2, '0')
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getTime() + i * DAY)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  })
}

/** Horas confirmadas que o sócio já reservou na semana. */
export function weeklyHours(bookings: Booking[], memberId: number, weekOf: string, ignoreId?: number): number {
  const days = new Set(weekDays(weekOf))
  return bookings
    .filter((b) => b.memberId === memberId && b.status === 'confirmada' && days.has(b.date) && b.id !== ignoreId)
    .reduce((sum, b) => sum + bookingHours(b), 0)
}

export function bookingsOfCourt(bookings: Booking[], courtId: number, weekOf: string): Booking[] {
  const days = new Set(weekDays(weekOf))
  return bookings
    .filter((b) => b.courtId === courtId && days.has(b.date))
    .sort((a, b) => a.date.localeCompare(b.date) || a.from.localeCompare(b.from))
}

export interface Occupancy {
  /** Horas confirmadas na semana. */
  hours: number
  /** Horas disponíveis: janela de funcionamento × 7 dias. */
  capacity: number
  /** Ocupação de 0 a 1. */
  rate: number
}

/** Ocupação semanal de uma quadra — só as reservas confirmadas contam. */
export function courtOccupancy(bookings: Booking[], court: Court, weekOf: string): Occupancy {
  const hours = bookingsOfCourt(bookings, court.id, weekOf)
    .filter((b) => b.status === 'confirmada')
    .reduce((sum, b) => sum + bookingHours(b), 0)
  const capacity = ((toMinutes(court.openTo) - toMinutes(court.openFrom)) / 60) * 7
  return { hours, capacity, rate: capacity ? hours / capacity : 0 }
}

export function bookingsOfMember(bookings: Booking[], memberId: number): Booking[] {
  return bookings
    .filter((b) => b.memberId === memberId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.from.localeCompare(a.from))
}

// ---- Mensalidade e inadimplência ---------------------------------------

export function duesOfMember(dues: Dues[], memberId: number): Dues[] {
  return dues.filter((d) => d.memberId === memberId).sort((a, b) => b.month.localeCompare(a.month))
}

/** Vencimento da competência: dia 10. */
export function dueDateOf(month: string): number {
  return new Date(`${month}-10T12:00:00`).getTime()
}

export interface BlockInfo {
  blocked: boolean
  /** Dias de atraso da mensalidade mais antiga em aberto. */
  daysLate: number
  month: string | null
  amount: number
}

/**
 * Existe mensalidade em aberto vencida há mais de `blockAfterDaysLate` dias?
 * É o que tira do sócio o direito de reservar — e aparece na área dele.
 */
export function memberBlocked(dues: Dues[], memberId: number, at: number, blockAfterDaysLate: number): BlockInfo {
  const open = duesOfMember(dues, memberId)
    .filter((d) => d.paidAt === null)
    .sort((a, b) => a.month.localeCompare(b.month))

  for (const due of open) {
    const late = Math.floor((at - dueDateOf(due.month)) / DAY)
    if (late > blockAfterDaysLate) {
      return { blocked: true, daysLate: late, month: due.month, amount: due.amount }
    }
  }

  const first = open[0]
  return {
    blocked: false,
    daysLate: first ? Math.max(0, Math.floor((at - dueDateOf(first.month)) / DAY)) : 0,
    month: first ? first.month : null,
    amount: first ? first.amount : 0,
  }
}

export function duesOfMonth(dues: Dues[], month: string): Dues[] {
  return dues.filter((d) => d.month === month)
}

export interface DuesSummary {
  billed: number
  received: number
  open: number
  paidCount: number
  openCount: number
  /** Percentual de inadimplência do mês, de 0 a 1. */
  rate: number
}

export function duesSummary(dues: Dues[], month: string): DuesSummary {
  const list = duesOfMonth(dues, month)
  const paid = list.filter((d) => d.paidAt !== null)
  const billed = list.reduce((s, d) => s + d.amount, 0)
  const received = paid.reduce((s, d) => s + d.amount, 0)
  return {
    billed,
    received,
    open: billed - received,
    paidCount: paid.length,
    openCount: list.length - paid.length,
    rate: list.length ? (list.length - paid.length) / list.length : 0,
  }
}

/** Sócios bloqueados por atraso — a inadimplência que muda o acesso. */
export function delinquentMembers(members: Member[], dues: Dues[], at: number, blockAfterDaysLate: number): Member[] {
  return members.filter(
    (m) => m.status !== 'cancelado' && memberBlocked(dues, m.id, at, blockAfterDaysLate).blocked
  )
}

export function membersByPlan(members: Member[]): Record<string, number> {
  const out: Record<string, number> = { torcedor: 0, prata: 0, ouro: 0 }
  for (const member of members) {
    if (member.status === 'cancelado') continue
    out[member.plan] += 1
  }
  return out
}

export function activeMembers(members: Member[]): Member[] {
  return members.filter((m) => m.status === 'ativo')
}

// ---- Caixa --------------------------------------------------------------

export interface CashRow {
  month: string
  revenue: number
  expense: number
  balance: number
}

/** Caixa mês a mês: mensalidades recebidas + receitas avulsas − despesas. */
export function cashByMonth(finance: FinanceEntry[], dues: Dues[], months: string[]): CashRow[] {
  return months.map((month) => {
    const entries = finance.filter((f) => f.date.slice(0, 7) === month)
    const revenue =
      entries.filter((f) => f.kind === 'receita').reduce((s, f) => s + f.amount, 0) + duesSummary(dues, month).received
    const expense = entries.filter((f) => f.kind === 'despesa').reduce((s, f) => s + f.amount, 0)
    return { month, revenue, expense, balance: revenue - expense }
  })
}

export function financeOfMonth(finance: FinanceEntry[], month: string): FinanceEntry[] {
  return finance.filter((f) => f.date.slice(0, 7) === month).sort((a, b) => b.date.localeCompare(a.date))
}

/** As competências disponíveis, da mais recente para a mais antiga. */
export function financeMonths(dues: Dues[], finance: FinanceEntry[]): string[] {
  const set = new Set<string>()
  for (const d of dues) set.add(d.month)
  for (const f of finance) set.add(f.date.slice(0, 7))
  return [...set].sort((a, b) => b.localeCompare(a))
}

// ---- Agenda -------------------------------------------------------------

export function eventsOfDay(events: ClubEvent[], date: string): ClubEvent[] {
  return events.filter((e) => e.date === date).sort((a, b) => a.from.localeCompare(b.from))
}

export function upcomingEvents(events: ClubEvent[], from: string, limit = 8): ClubEvent[] {
  return events
    .filter((e) => e.date >= from)
    .sort((a, b) => a.date.localeCompare(b.date) || a.from.localeCompare(b.from))
    .slice(0, limit)
}

// ---- Utilidades ---------------------------------------------------------

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export interface TimeLeft {
  total: number
  days: number
  hours: number
  minutes: number
  seconds: number
  urgent: boolean
  expired: boolean
}

/** Tempo restante até `iso`, calculado a partir do relógio da página. */
export function timeLeft(iso: string, now: number): TimeLeft {
  const total = Math.max(0, new Date(iso).getTime() - now)
  const seconds = Math.floor(total / 1000) % 60
  const minutes = Math.floor(total / 60_000) % 60
  const hours = Math.floor(total / 3_600_000) % 24
  const days = Math.floor(total / DAY)
  return { total, days, hours, minutes, seconds, urgent: total > 0 && total < 3 * 3_600_000, expired: total === 0 }
}
