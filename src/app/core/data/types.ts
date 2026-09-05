// ===== Arena — Clube esportivo: domínio =====

export type Position = 'GOL' | 'ZAG' | 'LAT' | 'VOL' | 'MEI' | 'PON' | 'ATA'
export type Foot = 'destro' | 'canhoto' | 'ambidestro'
export type Fitness = 'apto' | 'lesionado' | 'transicao'
export type MatchStatus = 'agendada' | 'encerrada' | 'adiada'
export type Venue = 'casa' | 'fora'
export type EventKind =
  | 'gol'
  | 'gol-contra'
  | 'assistencia'
  | 'amarelo'
  | 'vermelho'
  | 'vermelho-direto'
  | 'entra'
  | 'sai'
export type MemberStatus = 'ativo' | 'suspenso' | 'cancelado'
export type BookingStatus = 'confirmada' | 'cancelada'
export type MemberPlan = 'torcedor' | 'prata' | 'ouro'
export type CourtKind = 'campo' | 'society' | 'quadra' | 'areia'

export interface Team {
  id: number
  slug: string
  name: string
  shortName: string
  /** Semente do escudo — vira cor e iniciais, sem imagem externa. */
  crestSeed: string
  city: string
  /** Campo mandante — preenchido só para o clube da casa. */
  field?: string
  /** Ano de fundação — preenchido só para o clube da casa. */
  founded?: number
}

export interface Player {
  id: number
  slug: string
  name: string
  nickname: string
  number: number
  position: Position
  foot: Foot
  birthAt: string
  /** Data de entrada no clube. */
  since: string
  fitness: Fitness
  /** Diagnóstico / previsão de retorno, quando não está apto. */
  fitnessNote?: string
  photoSeed: string
  /** Altura em centímetros. */
  height: number
  /** Peso em quilos. */
  weight: number
}

export interface Match {
  id: number
  round: number
  date: string
  opponentId: number
  venue: Venue
  field: string
  status: MatchStatus
  /** `null` enquanto a partida não terminou. */
  goalsFor: number | null
  goalsAgainst: number | null
  formation: string | null
}

/**
 * Confronto entre dois adversários. A tabela precisa dos resultados de toda a
 * rodada, não só dos jogos do Arena — sem isso a classificação seria fictícia.
 */
export interface LeagueMatch {
  id: number
  round: number
  homeId: number
  awayId: number
  homeGoals: number | null
  awayGoals: number | null
}

/** A súmula é a fonte de tudo: gols, cartões e suspensão saem daqui. */
export interface MatchEvent {
  id: number
  matchId: number
  minute: number
  kind: EventKind
  /** `null` quando o lance é do adversário (gol tomado, por exemplo). */
  playerId: number | null
  note?: string
}

export interface Lineup {
  matchId: number
  formation: string
  starters: { slot: string; playerId: number }[]
  bench: number[]
  /** Escalação do adversário, para a página pública da partida. */
  opponentFormation: string
  opponentStarters: { slot: string; name: string }[]
}

export interface Court {
  id: number
  name: string
  kind: CourtKind
  /** Hora de abertura no formato "HH:mm". */
  openFrom: string
  openTo: string
  hourlyRate: number
}

export interface Booking {
  id: number
  courtId: number
  memberId: number
  /** "YYYY-MM-DD". */
  date: string
  /** "HH:mm". */
  from: string
  to: string
  status: BookingStatus
  createdAt: string
  /** Motivo do cancelamento, quando houve (conflito, chuva, desistência). */
  note?: string
}

export interface Member {
  id: number
  name: string
  email: string
  avatar: string
  document: string
  plan: MemberPlan
  joinedAt: string
  status: MemberStatus
}

export interface Dues {
  id: number
  memberId: number
  /** Competência no formato "YYYY-MM". */
  month: string
  amount: number
  paidAt: string | null
}

/** Lançamento avulso do caixa do clube — o que não é mensalidade. */
export interface FinanceEntry {
  id: number
  kind: 'receita' | 'despesa'
  category: string
  description: string
  amount: number
  date: string
}

/** Agenda do clube: treinos, jogos e eventos sociais. */
export interface ClubEvent {
  id: number
  kind: 'treino' | 'jogo' | 'evento' | 'assembleia'
  title: string
  date: string
  from: string
  to: string
  place: string
  /** Preenchido quando o evento é um jogo do calendário oficial. */
  matchId?: number
}

/** Vaga da formação: o rótulo e as posições naturais que a ocupam. */
export interface FormationSlot {
  slot: string
  positions: Position[]
}

export interface Rules {
  yellowsForSuspension: number
  suspensionForRed: number
  suspensionForDirectRed: number
  /** Teto de horas de reserva por sócio por semana. */
  weeklyBookingHours: number
  /** Dias de atraso a partir dos quais o sócio perde a reserva. */
  blockAfterDaysLate: number
  /** Valor da mensalidade por plano. */
  planPrice: Record<MemberPlan, number>
  formations: Record<string, FormationSlot[]>
}

// ---- Resultados derivados ------------------------------------------------

/** Saldo de cartões de um jogador até uma rodada. */
export interface CardTally {
  /** Amarelos somados no período. */
  yellows: number
  /** Amarelos pendentes desde o último gancho (o contador que zera). */
  pendingYellows: number
  reds: number
  directReds: number
  /** Rodadas em que o jogador cumpre suspensão. */
  suspendedRounds: number[]
}

export type UnavailableReason = 'suspenso' | 'lesionado' | 'transicao'

/** Cartão que originou a suspensão — vira rótulo traduzido na tela. */
export type SuspensionCause = 'amarelos' | 'vermelho' | 'vermelho-direto'

export interface Unavailable {
  playerId: number
  reason: UnavailableReason
  /** Observação vinda dos dados: laudo médico ou anotação do árbitro. */
  detail: string
  /** Preenchido quando o motivo é disciplinar. */
  cause?: SuspensionCause
  /** Rodadas restantes de suspensão. */
  rounds?: number[]
}

export type TieBreak = 'pontos' | 'vitorias' | 'saldo' | 'golsPro' | 'confronto'

export interface StandingRow {
  position: number
  teamId: number
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  diff: number
  points: number
  /** Últimos cinco resultados, do mais antigo para o mais recente. */
  form: ('V' | 'E' | 'D')[]
  /** Critério que separou esta linha da linha imediatamente acima. */
  tieBreak: TieBreak | null
  /** Time com quem o desempate foi comparado. */
  tieWith: number | null
}

export interface ScorerRow {
  playerId: number
  goals: number
  assists: number
  matches: number
}

/** Estatística de temporada de um jogador, tudo derivado das súmulas. */
export interface PlayerSeason {
  matches: number
  minutes: number
  goals: number
  assists: number
  yellows: number
  reds: number
}

export type SlotCheck = 'ok' | 'fora-de-posicao' | 'indisponivel'

export interface SlotResult {
  check: SlotCheck
  /** Motivo estruturado quando o jogador está indisponível. */
  reason?: Unavailable
}

export type BookingError = 'conflito' | 'teto' | 'bloqueado' | 'horario' | 'fechado'

export interface BookingResult {
  ok: boolean
  error?: BookingError
  /** Reserva com que a candidata bateu, quando o erro é `conflito`. */
  conflict?: Booking
  /** Horas já usadas na semana, quando o erro é `teto`. */
  used?: number
  limit?: number
  /** Dias de atraso da mensalidade, quando o erro é `bloqueado`. */
  daysLate?: number
  booking?: Booking
}

/** Ponto de uma série temporal (pontos por rodada, caixa por mês). */
export interface SeriesPoint {
  label: string
  value: number
}
