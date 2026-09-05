import type {
  Booking,
  ClubEvent,
  Court,
  Dues,
  FinanceEntry,
  LeagueMatch,
  Lineup,
  Match,
  MatchEvent,
  Member,
  MemberPlan,
  Player,
  Position,
  Rules,
  Team,
} from './types'

// ---- Imagens ------------------------------------------------------------
// Conjuntos Unsplash curados (IDs já verificados no monorepo).

const IMG: Record<string, string[]> = {
  sport: [
    '1534438327276-14e5300c3a48',
    '1571019614242-c5c5dee9f50b',
    '1517836357463-d25dfeac3438',
    '1583454110551-21f2fa2afe61',
    '1605296867304-46d5465a13f1',
    '1526506118085-60ce8714f8c5',
    '1594737625785-a6cbdabd333c',
    '1574680096145-d05b474e2155',
    '1506629082955-511b1aa562c8',
    '1581009137042-c552e485697a',
    '1489944440615-453fc2b6a9a9',
    '1540497077202-7c8a3999166f',
  ],
  people: [
    '1500648767791-00dcc994a43e',
    '1494790108377-be9c29b29330',
    '1507003211169-0a1dd7228f2d',
    '1438761681033-6461ffad8d80',
    '1633332755192-727a05c4013d',
    '1573496359142-b8d87734a5a2',
  ],
  city: ['1477959858617-67f85cf4f1df', '1496568816309-51d7c20e3b21', '1480714378408-67cf0d13bc1b'],
}

function imgHash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

function imgCategory(seed: string): string {
  const s = seed.toLowerCase()
  if (/avatar|jogador|player|people|person|profile|socio|tecnico|user/.test(s)) return 'people'
  if (/arena|city|cidade|estadio|quadra|sede|stadium|urban/.test(s)) return 'city'
  return 'sport'
}

function unsplash(id: string, w: number, h: number): string {
  return `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&q=70&auto=format`
}

/** URL determinística por semente — fotos do elenco, capas e avatares. */
export function scImage(seed: string, w = 960, h = 640): string {
  const ids = IMG[imgCategory(seed)]
  return unsplash(ids[imgHash('sc-' + seed) % ids.length], w, h)
}

const av = (seed: string) => unsplash(IMG.people[imgHash('sc-av-' + seed) % IMG.people.length], 160, 160)

/** Cor do escudo derivada da semente — nenhum arquivo de imagem envolvido. */
export function crestColor(seed: string): string {
  const palette = [
    '#0f9d58',
    '#1d4ed8',
    '#b91c1c',
    '#a16207',
    '#7c3aed',
    '#0e7490',
    '#be185d',
    '#15803d',
    '#c2410c',
    '#334155',
    '#4d7c0f',
    '#7e22ce',
  ]
  return palette[imgHash(seed) % palette.length]
}

// ---- Aleatoriedade determinística ---------------------------------------

/** PRNG determinístico — os dados são sempre os mesmos entre recargas. */
function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rnd = mulberry32(20260905)
const between = (min: number, max: number) => min + rnd() * (max - min)
const intBetween = (min: number, max: number) => Math.floor(between(min, max + 1))
const pick = <T,>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]
const chance = (p: number) => rnd() < p

// ---- Datas --------------------------------------------------------------
// "Agora" é resolvido UMA única vez; todo o restante deriva dele.

const BASE = Date.now()
const DAY = 86_400_000

function atHour(ms: number, hour: number, minute = 0): string {
  const d = new Date(ms)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

/** Dia relativo a hoje, com hora cheia. */
function dayAt(offsetDays: number, hour = 10, minute = 0): string {
  return atHour(BASE + offsetDays * DAY, hour, minute)
}

/** "YYYY-MM-DD" de um dia relativo a hoje. */
function dateKey(offsetDays: number): string {
  const d = new Date(BASE + offsetDays * DAY)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** "YYYY-MM" de N meses atrás (0 = mês corrente). */
function monthKey(monthsAgo: number): string {
  const d = new Date(BASE)
  d.setDate(1)
  d.setMonth(d.getMonth() - monthsAgo)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/** Vencimento da mensalidade: dia 10 da competência. */
export function duesDueDate(month: string): string {
  return `${month}-10T12:00:00.000Z`
}

/** Segunda-feira da semana corrente, como "YYYY-MM-DD". */
export function currentMonday(now = BASE): string {
  const d = new Date(now)
  const diff = (d.getDay() + 6) % 7
  const pad = (n: number) => String(n).padStart(2, '0')
  const m = new Date(d.getTime() - diff * DAY)
  return `${m.getFullYear()}-${pad(m.getMonth() + 1)}-${pad(m.getDate())}`
}

// ---- Constantes do vertical ---------------------------------------------

export const CLUB_TEAM_ID = 1
export const TOTAL_ROUNDS = 22
export const PLAYED_ROUNDS = 14
export const NEXT_ROUND = PLAYED_ROUNDS + 1
export const SEASON = '2026'
export const COMPETITION = 'Campeonato Regional 2026 · Série A'

/** Sócio da conta de demonstração — a carteirinha pública é dele. */
export const VISITOR_MEMBER_ID = 1

/** Rodada r acontece a cada domingo; a rodada 15 é a próxima partida. */
function roundDate(round: number): string {
  return dayAt((round - NEXT_ROUND) * 7 + 4, 16)
}

// ---- Times --------------------------------------------------------------

export const TEAMS: Team[] = [
  {
    id: 1,
    slug: 'arena',
    name: 'Arena Futebol Clube',
    shortName: 'ARE',
    crestSeed: 'arena-fc',
    city: 'São Bernardo do Campo',
    field: 'Estádio Municipal do Bosque',
    founded: 1974,
  },
  { id: 2, slug: 'atletico-riacho', name: 'Atlético Riacho', shortName: 'ATR', crestSeed: 'atletico-riacho', city: 'Riacho Grande' },
  { id: 3, slug: 'esportivo-alvorada', name: 'Esportivo Alvorada', shortName: 'ALV', crestSeed: 'esportivo-alvorada', city: 'Alvorada' },
  { id: 4, slug: 'uniao-paulistana', name: 'União Paulistana', shortName: 'UNP', crestSeed: 'uniao-paulistana', city: 'São Paulo' },
  { id: 5, slug: 'sport-ipiranga', name: 'Sport Club Ipiranga', shortName: 'IPI', crestSeed: 'sport-ipiranga', city: 'Ipiranga' },
  { id: 6, slug: 'guarani-do-vale', name: 'Guarani do Vale', shortName: 'GDV', crestSeed: 'guarani-do-vale', city: 'Vale do Sol' },
  { id: 7, slug: 'nacional-cambuci', name: 'Nacional Cambuci', shortName: 'NCB', crestSeed: 'nacional-cambuci', city: 'Cambuci' },
  { id: 8, slug: 'independente-fc', name: 'Independente FC', shortName: 'IND', crestSeed: 'independente-fc', city: 'Diadema' },
  { id: 9, slug: 'rio-branco-atletico', name: 'Rio Branco Atlético', shortName: 'RBA', crestSeed: 'rio-branco', city: 'Santo André' },
  { id: 10, slug: 'juventude-do-norte', name: 'Juventude do Norte', shortName: 'JUN', crestSeed: 'juventude-norte', city: 'Mauá' },
  { id: 11, slug: 'comercial-serrano', name: 'Comercial Serrano', shortName: 'CMS', crestSeed: 'comercial-serrano', city: 'Ribeirão Pires' },
  { id: 12, slug: 'portuguesa-do-litoral', name: 'Portuguesa do Litoral', shortName: 'PTL', crestSeed: 'portuguesa-litoral', city: 'Praia Grande' },
]

const FIELDS = [
  'Estádio Municipal do Bosque',
  'Centro de Treinamento Arena',
  'Campo do Jardim Aurora',
  'Estádio Vale Verde',
  'Complexo Esportivo Cambuci',
  'Arena da Serra',
]

// ---- Regras -------------------------------------------------------------

/**
 * As vagas de cada formação e as posições naturais que as ocupam. É o que
 * `slotAccepts` consulta — a escalação avisa quando o jogador sai da posição.
 */
const FORMATIONS: Record<string, { slot: string; positions: Position[] }[]> = {
  '4-3-3': [
    { slot: 'GK', positions: ['GOL'] },
    { slot: 'LB', positions: ['LAT'] },
    { slot: 'CB1', positions: ['ZAG'] },
    { slot: 'CB2', positions: ['ZAG'] },
    { slot: 'RB', positions: ['LAT'] },
    { slot: 'CM1', positions: ['VOL'] },
    { slot: 'CM2', positions: ['VOL', 'MEI'] },
    { slot: 'CM3', positions: ['MEI'] },
    { slot: 'LW', positions: ['PON'] },
    { slot: 'ST', positions: ['ATA'] },
    { slot: 'RW', positions: ['PON'] },
  ],
  '4-4-2': [
    { slot: 'GK', positions: ['GOL'] },
    { slot: 'LB', positions: ['LAT'] },
    { slot: 'CB1', positions: ['ZAG'] },
    { slot: 'CB2', positions: ['ZAG'] },
    { slot: 'RB', positions: ['LAT'] },
    { slot: 'LM', positions: ['PON', 'MEI'] },
    { slot: 'CM1', positions: ['VOL'] },
    { slot: 'CM2', positions: ['MEI'] },
    { slot: 'RM', positions: ['PON', 'MEI'] },
    { slot: 'ST1', positions: ['ATA'] },
    { slot: 'ST2', positions: ['ATA'] },
  ],
  '3-5-2': [
    { slot: 'GK', positions: ['GOL'] },
    { slot: 'CB1', positions: ['ZAG'] },
    { slot: 'CB2', positions: ['ZAG'] },
    { slot: 'CB3', positions: ['ZAG'] },
    { slot: 'LWB', positions: ['LAT', 'PON'] },
    { slot: 'CM1', positions: ['VOL'] },
    { slot: 'CM2', positions: ['MEI', 'VOL'] },
    { slot: 'CM3', positions: ['MEI'] },
    { slot: 'RWB', positions: ['LAT', 'PON'] },
    { slot: 'ST1', positions: ['ATA'] },
    { slot: 'ST2', positions: ['ATA'] },
  ],
  '4-2-3-1': [
    { slot: 'GK', positions: ['GOL'] },
    { slot: 'LB', positions: ['LAT'] },
    { slot: 'CB1', positions: ['ZAG'] },
    { slot: 'CB2', positions: ['ZAG'] },
    { slot: 'RB', positions: ['LAT'] },
    { slot: 'DM1', positions: ['VOL'] },
    { slot: 'DM2', positions: ['VOL'] },
    { slot: 'LAM', positions: ['PON', 'MEI'] },
    { slot: 'CAM', positions: ['MEI'] },
    { slot: 'RAM', positions: ['PON', 'MEI'] },
    { slot: 'ST', positions: ['ATA'] },
  ],
}

export const FORMATION_NAMES = Object.keys(FORMATIONS)

export const RULES: Rules = {
  yellowsForSuspension: 3,
  suspensionForRed: 1,
  suspensionForDirectRed: 2,
  weeklyBookingHours: 4,
  blockAfterDaysLate: 15,
  planPrice: { torcedor: 39, prata: 79, ouro: 149 },
  formations: FORMATIONS,
}

// ---- Elenco -------------------------------------------------------------

interface PlayerSeed {
  number: number
  name: string
  nickname: string
  position: Position
  foot: Player['foot']
  age: number
  height: number
  weight: number
  years: number
}

const PLAYER_SEEDS: PlayerSeed[] = [
  { number: 1, name: 'Everton Cardim', nickname: 'Cardim', position: 'GOL', foot: 'destro', age: 31, height: 189, weight: 84, years: 4 },
  { number: 12, name: 'Wallace Prado', nickname: 'Wallace', position: 'GOL', foot: 'destro', age: 24, height: 186, weight: 79, years: 2 },
  { number: 22, name: 'Iuri Nogueira', nickname: 'Iuri', position: 'GOL', foot: 'canhoto', age: 19, height: 184, weight: 74, years: 1 },
  { number: 3, name: 'Danilo Assunção', nickname: 'Danilo', position: 'ZAG', foot: 'destro', age: 29, height: 187, weight: 82, years: 3 },
  { number: 4, name: 'Rafael Muniz', nickname: 'Muniz', position: 'ZAG', foot: 'destro', age: 27, height: 185, weight: 81, years: 5 },
  { number: 14, name: 'Bruno Tavares', nickname: 'Tavares', position: 'ZAG', foot: 'canhoto', age: 23, height: 183, weight: 78, years: 2 },
  { number: 33, name: 'Kleber Sarmento', nickname: 'Kleber', position: 'ZAG', foot: 'destro', age: 33, height: 190, weight: 86, years: 6 },
  { number: 44, name: 'Vitor Hugo Paz', nickname: 'Vitinho', position: 'ZAG', foot: 'destro', age: 21, height: 182, weight: 76, years: 1 },
  { number: 2, name: 'Adriano Belmiro', nickname: 'Belmiro', position: 'LAT', foot: 'destro', age: 28, height: 176, weight: 72, years: 4 },
  { number: 6, name: 'Fabrício Lelis', nickname: 'Lelis', position: 'LAT', foot: 'canhoto', age: 26, height: 174, weight: 70, years: 3 },
  { number: 13, name: 'Wesley Damasceno', nickname: 'Wesley', position: 'LAT', foot: 'destro', age: 22, height: 178, weight: 73, years: 2 },
  { number: 26, name: 'Otávio Cerqueira', nickname: 'Otávio', position: 'LAT', foot: 'canhoto', age: 20, height: 175, weight: 69, years: 1 },
  { number: 5, name: 'Márcio Vilhena', nickname: 'Vilhena', position: 'VOL', foot: 'destro', age: 30, height: 181, weight: 79, years: 5 },
  { number: 8, name: 'Renan Padilha', nickname: 'Padilha', position: 'VOL', foot: 'destro', age: 25, height: 179, weight: 76, years: 3 },
  { number: 15, name: 'Cauã Bittencourt', nickname: 'Cauã', position: 'VOL', foot: 'ambidestro', age: 23, height: 180, weight: 75, years: 2 },
  { number: 10, name: 'Léo Ferrari', nickname: 'Léo', position: 'MEI', foot: 'canhoto', age: 27, height: 173, weight: 68, years: 6 },
  { number: 18, name: 'Gustavo Sanches', nickname: 'Guga', position: 'MEI', foot: 'destro', age: 24, height: 175, weight: 71, years: 2 },
  { number: 20, name: 'Thiago Bandeira', nickname: 'Bandeira', position: 'MEI', foot: 'destro', age: 22, height: 177, weight: 72, years: 3 },
  { number: 28, name: 'Pedro Lacerda', nickname: 'Pedrinho', position: 'MEI', foot: 'canhoto', age: 18, height: 170, weight: 65, years: 1 },
  { number: 7, name: 'Vinícius Abreu', nickname: 'Vini', position: 'PON', foot: 'canhoto', age: 25, height: 174, weight: 70, years: 4 },
  { number: 11, name: 'Jean Rossi', nickname: 'Rossi', position: 'PON', foot: 'destro', age: 29, height: 172, weight: 69, years: 5 },
  { number: 17, name: 'Kauan Medeiros', nickname: 'Kauan', position: 'PON', foot: 'destro', age: 21, height: 176, weight: 71, years: 2 },
  { number: 21, name: 'Erick Salvador', nickname: 'Erick', position: 'PON', foot: 'canhoto', age: 26, height: 173, weight: 70, years: 3 },
  { number: 9, name: 'Rodrigo Vasques', nickname: 'Rodrigão', position: 'ATA', foot: 'destro', age: 28, height: 188, weight: 85, years: 4 },
  { number: 19, name: 'Matheus Galhardo', nickname: 'Galhardo', position: 'ATA', foot: 'destro', age: 23, height: 181, weight: 77, years: 2 },
  { number: 23, name: 'Diego Aramburu', nickname: 'Diego', position: 'ATA', foot: 'canhoto', age: 31, height: 179, weight: 78, years: 7 },
]

/** Lesionados e em transição — a escalação usa isso como motivo de bloqueio. */
const FITNESS_NOTES: Record<number, { fitness: Player['fitness']; note: string }> = {
  33: { fitness: 'lesionado', note: 'Ruptura parcial do ligamento do joelho direito — retorno previsto em 6 semanas' },
  21: { fitness: 'lesionado', note: 'Estiramento no posterior da coxa esquerda — retorno previsto em 2 semanas' },
  15: { fitness: 'transicao', note: 'Transição física após cirurgia no tornozelo — liberado só para treino com bola' },
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export const PLAYERS: Player[] = PLAYER_SEEDS.map((seed, i) => {
  const fitness = FITNESS_NOTES[seed.number]
  return {
    id: i + 1,
    slug: slugify(seed.name),
    name: seed.name,
    nickname: seed.nickname,
    number: seed.number,
    position: seed.position,
    foot: seed.foot,
    birthAt: dayAt(-(seed.age * 365 + intBetween(0, 320)), 8),
    since: dayAt(-(seed.years * 365 + intBetween(10, 200)), 8),
    fitness: fitness ? fitness.fitness : 'apto',
    fitnessNote: fitness ? fitness.note : undefined,
    photoSeed: `jogador-${slugify(seed.name)}`,
    height: seed.height,
    weight: seed.weight,
  }
})

const playerByNumber = (n: number) => PLAYERS.find((p) => p.number === n)!

/** Os três casos disciplinares roteirizados que produzem suspensos na rodada 15. */
const SCRIPT_THIRD_YELLOW = playerByNumber(2).id // Belmiro: amarelos nas rodadas 4, 9 e 14
const SCRIPT_RED = playerByNumber(5).id // Vilhena: vermelho na rodada 14
const SCRIPT_DIRECT_RED = playerByNumber(4).id // Muniz: vermelho direto na rodada 14
const SCRIPTED_IDS = [SCRIPT_THIRD_YELLOW, SCRIPT_RED, SCRIPT_DIRECT_RED]

// ---- Tabela de jogos ----------------------------------------------------

interface Fixture {
  round: number
  homeId: number
  awayId: number
  homeGoals: number | null
  awayGoals: number | null
}

/** Rodízio (método do círculo): todos contra todos em turno e returno. */
function buildFixtures(ids: number[]): Fixture[] {
  const n = ids.length
  const arr = [...ids]
  const half = n / 2
  const first: Fixture[] = []

  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < half; i++) {
      const a = arr[i]
      const b = arr[n - 1 - i]
      const swap = (r + i) % 2 === 1
      first.push({
        round: r + 1,
        homeId: swap ? b : a,
        awayId: swap ? a : b,
        homeGoals: null,
        awayGoals: null,
      })
    }
    arr.splice(1, 0, arr.pop()!)
  }

  const all = [...first]
  for (const f of first) {
    all.push({ round: f.round + (n - 1), homeId: f.awayId, awayId: f.homeId, homeGoals: null, awayGoals: null })
  }
  return all
}

/** Força de ataque de cada clube — alimenta a amostragem de Poisson. */
const STRENGTH: Record<number, number> = {
  1: 1.42,
  2: 1.2,
  3: 1.18,
  4: 0.95,
  5: 1.05,
  6: 0.9,
  7: 1.18,
  8: 0.85,
  9: 1.0,
  10: 0.8,
  11: 0.92,
  12: 0.75,
}

/** Amostra de Poisson pela CDF inversa — determinística com o `rnd`. */
function poisson(lambda: number): number {
  const u = rnd()
  let k = 0
  let p = Math.exp(-lambda)
  let acc = p
  while (u > acc && k < 6) {
    k++
    p = (p * lambda) / k
    acc += p
  }
  return k
}

const FIXTURES = buildFixtures(TEAMS.map((t) => t.id))

for (const f of FIXTURES) {
  if (f.round > PLAYED_ROUNDS) continue
  const home = STRENGTH[f.homeId]
  const away = STRENGTH[f.awayId]
  f.homeGoals = poisson(Math.max(0.4, (home * 1.18 * 1.25) / away))
  f.awayGoals = poisson(Math.max(0.35, (away * 1.05 * 1.25) / home))
}

// ---- Empate resolvido só no confronto direto ----------------------------
// Os dois clubes abaixo terminam a 14ª rodada com pontos, vitórias, saldo e
// gols pró IDÊNTICOS: só o jogo entre eles separa um do outro. Sem roteirizar
// os placares isso nunca aconteceria por acaso — e a tabela precisa mostrar
// esse caso para provar que o critério existe de verdade.

const TIE_A = 3 // Esportivo Alvorada
const TIE_B = 7 // Nacional Cambuci

/** Placares do clube A (14 jogos): 8V 2E 4D, 25 gols pró, 17 contra. */
const TIE_A_SCORES: [number, number][] = [
  [3, 0],
  [2, 0],
  [1, 0],
  [2, 1],
  [3, 1],
  [2, 1],
  [1, 0],
  [1, 1],
  [2, 2],
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
]

/** Placares do clube B (14 jogos): mesmos 8V 2E 4D, 25 pró, 17 contra. */
const TIE_B_SCORES: [number, number][] = [
  [4, 1],
  [3, 1],
  [2, 0],
  [2, 1],
  [1, 0],
  [2, 1],
  [3, 2],
  [1, 0],
  [1, 1],
  [0, 0],
  [2, 3],
  [1, 2],
  [2, 3],
]

/** O confronto direto: A vence B por 2 a 1 e fica na frente. */
const TIE_HEAD_TO_HEAD: [number, number] = [2, 1]

function applyScriptedScores(teamId: number, scores: [number, number][], skipOpponent: number) {
  const own = FIXTURES.filter(
    (f) => f.round <= PLAYED_ROUNDS && (f.homeId === teamId || f.awayId === teamId)
  ).sort((a, b) => a.round - b.round)

  let i = 0
  for (const f of own) {
    const other = f.homeId === teamId ? f.awayId : f.homeId
    if (other === skipOpponent) continue
    const [gf, ga] = scores[i++]
    if (f.homeId === teamId) {
      f.homeGoals = gf
      f.awayGoals = ga
    } else {
      f.awayGoals = gf
      f.homeGoals = ga
    }
  }
}

// O jogo entre os dois primeiro, para que ele não seja sobrescrito depois.
const headToHead = FIXTURES.find(
  (f) =>
    f.round <= PLAYED_ROUNDS &&
    ((f.homeId === TIE_A && f.awayId === TIE_B) || (f.homeId === TIE_B && f.awayId === TIE_A))
)
if (headToHead) {
  const [ga, gb] = TIE_HEAD_TO_HEAD
  if (headToHead.homeId === TIE_A) {
    headToHead.homeGoals = ga
    headToHead.awayGoals = gb
  } else {
    headToHead.homeGoals = gb
    headToHead.awayGoals = ga
  }
}
applyScriptedScores(TIE_A, TIE_A_SCORES, TIE_B)
applyScriptedScores(TIE_B, TIE_B_SCORES, TIE_A)

// ---- Partidas do Arena e do restante da rodada --------------------------

/** Uma rodada futura fica adiada, para a tela de partidas ter os três estados. */
const POSTPONED_ROUND = 16

export const MATCHES: Match[] = FIXTURES.filter((f) => f.homeId === CLUB_TEAM_ID || f.awayId === CLUB_TEAM_ID)
  .sort((a, b) => a.round - b.round)
  .map((f, i) => {
    const home = f.homeId === CLUB_TEAM_ID
    const played = f.round <= PLAYED_ROUNDS
    return {
      id: i + 1,
      round: f.round,
      date: roundDate(f.round),
      opponentId: home ? f.awayId : f.homeId,
      venue: home ? ('casa' as const) : ('fora' as const),
      field: home ? FIELDS[0] : FIELDS[1 + (f.round % (FIELDS.length - 1))],
      status: played ? ('encerrada' as const) : f.round === POSTPONED_ROUND ? ('adiada' as const) : ('agendada' as const),
      goalsFor: played ? (home ? f.homeGoals : f.awayGoals) : null,
      goalsAgainst: played ? (home ? f.awayGoals : f.homeGoals) : null,
      formation: null,
    }
  })

export const LEAGUE_MATCHES: LeagueMatch[] = FIXTURES.filter(
  (f) => f.homeId !== CLUB_TEAM_ID && f.awayId !== CLUB_TEAM_ID
).map((f, i) => ({
  id: i + 1,
  round: f.round,
  homeId: f.homeId,
  awayId: f.awayId,
  homeGoals: f.homeGoals,
  awayGoals: f.awayGoals,
}))

// ---- Escalações e súmulas ----------------------------------------------

const FORMATION_BY_ROUND = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2']

const OPPONENT_NAMES = [
  'Anderson Foguinho',
  'Caio Bragança',
  'Ednaldo Torres',
  'Fábio Sartori',
  'Gilmar Peçanha',
  'Hélio Barbosa',
  'Ivan Krause',
  'Joel Marinho',
  'Lucas Zambelli',
  'Márcio Toledo',
  'Nélson Ávila',
  'Osmar Pontes',
  'Paulo Ribas',
  'Ramon Vidal',
  'Sidnei Aguiar',
  'Tarcísio Lopes',
  'Ubirajara Neves',
  'Válter Coimbra',
  'Wagner Prestes',
  'Zeca Fontenele',
  'Alan Bordignon',
  'Breno Cavalcanti',
]

/** Peso de cada posição na hora de marcar gol. */
const GOAL_WEIGHT: Record<Position, number> = { GOL: 0, ZAG: 1, LAT: 1, VOL: 1.5, MEI: 3, PON: 4, ATA: 6 }
/** Peso de cada posição na hora de levar cartão. */
const CARD_WEIGHT: Record<Position, number> = { GOL: 0.4, ZAG: 3, LAT: 2.5, VOL: 3.5, MEI: 2, PON: 1.2, ATA: 1.4 }

function weightedPick(ids: number[], weight: Record<Position, number>): number | null {
  const pool = ids.map((id) => {
    const player = PLAYERS.find((p) => p.id === id)!
    return { id, w: weight[player.position] }
  })
  const total = pool.reduce((s, p) => s + p.w, 0)
  if (total <= 0) return null
  let u = rnd() * total
  for (const p of pool) {
    u -= p.w
    if (u <= 0) return p.id
  }
  return pool[pool.length - 1].id
}

/**
 * Preenche as vagas da formação com quem está disponível na rodada, sempre na
 * mesma ordem do elenco: a titularidade é estável e a formação da rodada é
 * quem muda o time. `forced` garante que um jogador roteirizado entre em campo
 * e `rotate` gira a preferência dentro da posição a cada bloco de rodadas, para
 * que o elenco inteiro acumule minutos ao longo da temporada.
 */
function fillFormation(
  formation: string,
  available: Player[],
  forced: number[],
  rotate = 0
): { slot: string; playerId: number }[] {
  const slots = FORMATIONS[formation]
  const used = new Set<number>()
  const out: { slot: string; playerId: number }[] = []

  for (const slot of slots) {
    const natural = available.filter((p) => !used.has(p.id) && slot.positions.includes(p.position))
    const forcedFirst = natural.find((p) => forced.includes(p.id))
    const preferred = natural.length ? natural[rotate % natural.length] : undefined
    const chosen = forcedFirst ?? preferred ?? available.find((p) => !used.has(p.id) && p.position !== 'GOL')
    if (!chosen) continue
    used.add(chosen.id)
    out.push({ slot: slot.slot, playerId: chosen.id })
  }
  return out
}

interface Discipline {
  pending: number
  bannedRounds: number[]
  nextFree: number
}

const discipline = new Map<number, Discipline>()
for (const p of PLAYERS) discipline.set(p.id, { pending: 0, bannedRounds: [], nextFree: 0 })

function suspend(playerId: number, fromRound: number, games: number) {
  const state = discipline.get(playerId)!
  let start = Math.max(fromRound + 1, state.nextFree)
  for (let g = 0; g < games; g++) {
    state.bannedRounds.push(start + g)
  }
  state.nextFree = start + games
}

export const EVENTS: MatchEvent[] = []
export const LINEUPS: Lineup[] = []

let eventId = 1
/** A rodada que registra o único gol contra da temporada. */
const OWN_GOAL_ROUND = 7

for (const match of MATCHES) {
  if (match.status !== 'encerrada') continue

  const round = match.round
  const goalsFor = match.goalsFor ?? 0
  const goalsAgainst = match.goalsAgainst ?? 0

  const injuredOut = PLAYERS.filter((p) => {
    if (p.fitness === 'lesionado') return round >= PLAYED_ROUNDS - 2
    if (p.fitness === 'transicao') return round >= PLAYED_ROUNDS - 1
    return false
  }).map((p) => p.id)

  const available = PLAYERS.filter(
    (p) => !discipline.get(p.id)!.bannedRounds.includes(round) && !injuredOut.includes(p.id)
  )

  const formation = FORMATION_BY_ROUND[(round - 1) % FORMATION_BY_ROUND.length]
  const forced = round === 4 || round === 9 ? [SCRIPT_THIRD_YELLOW] : round === PLAYED_ROUNDS ? SCRIPTED_IDS : []
  const starters = fillFormation(formation, available, forced, Math.floor((round - 1) / 5))
  const starterIds = starters.map((s) => s.playerId)

  const benchPool = available.filter((p) => !starterIds.includes(p.id))
  const bench = benchPool.slice(0, 7).map((p) => p.id)
  const squad = [...starterIds, ...bench]

  // Quem precisa aparecer na súmula desta rodada entra no banco se não começou.
  for (const id of forced) {
    if (!squad.includes(id)) {
      bench.push(id)
      squad.push(id)
    }
  }

  const push = (minute: number, kind: MatchEvent['kind'], playerId: number | null, note?: string) => {
    EVENTS.push({ id: eventId++, matchId: match.id, minute, kind, playerId, note })
  }

  // ---- Gols do Arena
  for (let g = 0; g < goalsFor; g++) {
    const minute = intBetween(3, 90)
    const scorer = weightedPick(squad, GOAL_WEIGHT)
    if (scorer === null) continue
    push(minute, 'gol', scorer)
    if (chance(0.62)) {
      const helpers = squad.filter((id) => id !== scorer)
      const assist = weightedPick(helpers, GOAL_WEIGHT)
      if (assist !== null) push(minute, 'assistencia', assist)
    }
  }

  // ---- Gols do adversário (um deles é o gol contra da temporada)
  const ownGoal = round === OWN_GOAL_ROUND && goalsAgainst > 0
  for (let g = 0; g < goalsAgainst; g++) {
    const minute = intBetween(4, 92)
    if (ownGoal && g === 0) {
      const defenders = squad.filter((id) => {
        const player = PLAYERS.find((p) => p.id === id)!
        return player.position === 'ZAG' || player.position === 'LAT'
      })
      push(minute, 'gol-contra', defenders[0] ?? squad[1] ?? null)
    } else {
      push(minute, 'gol', null, pick(OPPONENT_NAMES))
    }
  }

  // ---- Cartões sorteados (os roteirizados ficam de fora do sorteio)
  const cardPool = squad.filter((id) => !SCRIPTED_IDS.includes(id))
  const yellowCount = intBetween(1, 3)
  const givenYellow: number[] = []
  for (let c = 0; c < yellowCount; c++) {
    const target = weightedPick(
      cardPool.filter((id) => !givenYellow.includes(id)),
      CARD_WEIGHT
    )
    if (target === null) continue
    givenYellow.push(target)
    push(intBetween(12, 89), 'amarelo', target)
  }
  if (chance(0.08)) {
    const target = weightedPick(
      cardPool.filter((id) => !givenYellow.includes(id)),
      CARD_WEIGHT
    )
    if (target !== null) push(intBetween(55, 90), 'vermelho', target)
  }

  // ---- Cartões roteirizados
  if (round === 4 || round === 9) push(intBetween(20, 80), 'amarelo', SCRIPT_THIRD_YELLOW)
  if (round === PLAYED_ROUNDS) {
    push(63, 'amarelo', SCRIPT_THIRD_YELLOW, 'Reclamação')
    push(78, 'vermelho', SCRIPT_RED, 'Segundo cartão por falta tática')
    push(41, 'vermelho-direto', SCRIPT_DIRECT_RED, 'Agressão em disputa de bola')
  }

  // ---- Substituições
  const subs = Math.min(3, bench.length)
  const outPool = starterIds.filter((id) => {
    const player = PLAYERS.find((p) => p.id === id)!
    return player.position !== 'GOL'
  })
  for (let s = 0; s < subs; s++) {
    const outId = outPool[s * 2] ?? outPool[s]
    const inId = bench[s]
    if (outId === undefined || inId === undefined) continue
    const minute = 55 + s * 10 + intBetween(0, 6)
    push(minute, 'sai', outId)
    push(minute, 'entra', inId)
  }

  // ---- Escalação do adversário (nomes fixos por rodada)
  const opponentFormation = FORMATION_BY_ROUND[(round + 1) % FORMATION_BY_ROUND.length]
  const opponentStarters = FORMATIONS[opponentFormation].map((slot, i) => ({
    slot: slot.slot,
    name: OPPONENT_NAMES[(round * 3 + i) % OPPONENT_NAMES.length],
  }))

  LINEUPS.push({ matchId: match.id, formation, starters, bench, opponentFormation, opponentStarters })
  match.formation = formation

  // ---- Fecha a contabilidade disciplinar da rodada
  const roundEvents = EVENTS.filter((e) => e.matchId === match.id).sort((a, b) => a.minute - b.minute)
  for (const ev of roundEvents) {
    if (ev.playerId === null) continue
    const state = discipline.get(ev.playerId)!
    if (ev.kind === 'amarelo') {
      state.pending += 1
      if (state.pending >= RULES.yellowsForSuspension) {
        state.pending = 0
        suspend(ev.playerId, round, 1)
      }
    } else if (ev.kind === 'vermelho') {
      suspend(ev.playerId, round, RULES.suspensionForRed)
    } else if (ev.kind === 'vermelho-direto') {
      suspend(ev.playerId, round, RULES.suspensionForDirectRed)
    }
  }
}

EVENTS.sort((a, b) => a.matchId - b.matchId || a.minute - b.minute || a.id - b.id)

// ---- Escalação rascunho da próxima partida ------------------------------
// Uma vaga fica em aberto de propósito: é o convite para o usuário escalar
// alguém e esbarrar (ou não) nas regras de posição e de disponibilidade.

const nextMatch = MATCHES.find((m) => m.round === NEXT_ROUND)!
const nextBanned = PLAYERS.filter((p) => discipline.get(p.id)!.bannedRounds.includes(NEXT_ROUND)).map((p) => p.id)
const nextAvailable = PLAYERS.filter((p) => !nextBanned.includes(p.id) && p.fitness === 'apto')
const nextFormation = '4-3-3'
const nextStarters = fillFormation(nextFormation, nextAvailable, []).filter((s) => s.slot !== 'RW')
const nextBench = nextAvailable
  .filter((p) => !nextStarters.some((s) => s.playerId === p.id))
  .slice(0, 7)
  .map((p) => p.id)

LINEUPS.push({
  matchId: nextMatch.id,
  formation: nextFormation,
  starters: nextStarters,
  bench: nextBench,
  opponentFormation: '4-4-2',
  opponentStarters: [],
})
nextMatch.formation = nextFormation

// ---- Quadras ------------------------------------------------------------

export const COURTS: Court[] = [
  { id: 1, name: 'Campo Principal', kind: 'campo', openFrom: '07:00', openTo: '22:00', hourlyRate: 180 },
  { id: 2, name: 'Society Coberto', kind: 'society', openFrom: '07:00', openTo: '23:00', hourlyRate: 140 },
  { id: 3, name: 'Quadra Poliesportiva', kind: 'quadra', openFrom: '07:00', openTo: '22:00', hourlyRate: 90 },
  { id: 4, name: 'Arena de Areia', kind: 'areia', openFrom: '08:00', openTo: '21:00', hourlyRate: 70 },
]

// ---- Sócios -------------------------------------------------------------

const FIRST_NAMES = [
  'Adriana', 'Alexandre', 'Aline', 'Amanda', 'André', 'Beatriz', 'Bruno', 'Camila', 'Carlos', 'Caroline',
  'César', 'Cristiane', 'Daniel', 'Débora', 'Diego', 'Eduarda', 'Eduardo', 'Elaine', 'Fábio', 'Fernanda',
  'Fernando', 'Gabriel', 'Gabriela', 'Gustavo', 'Helena', 'Henrique', 'Isabela', 'Jaqueline', 'João', 'Joana',
  'Juliana', 'Júlio', 'Karina', 'Larissa', 'Leandro', 'Leticia', 'Lucas', 'Luciana', 'Marcelo', 'Marcos',
  'Mariana', 'Mateus', 'Michele', 'Murilo', 'Natália', 'Nelson', 'Otávio', 'Patrícia', 'Paulo', 'Rafael',
  'Raquel', 'Renata', 'Ricardo', 'Roberta', 'Rodrigo', 'Sabrina', 'Samuel', 'Sandra', 'Sérgio', 'Silvia',
  'Tatiana', 'Thiago', 'Vanessa', 'Vinícius', 'Viviane', 'Wagner', 'Yasmin',
]

const LAST_NAMES = [
  'Almeida', 'Andrade', 'Araújo', 'Barbosa', 'Barros', 'Batista', 'Bezerra', 'Cardoso', 'Carvalho', 'Castro',
  'Cavalcanti', 'Correia', 'Costa', 'Cunha', 'Dias', 'Duarte', 'Farias', 'Fernandes', 'Ferreira', 'Fogaça',
  'Fonseca', 'Freitas', 'Gomes', 'Gonçalves', 'Guimarães', 'Lima', 'Lopes', 'Machado', 'Macedo', 'Martins',
  'Melo', 'Mendes', 'Moraes', 'Moreira', 'Nascimento', 'Nogueira', 'Oliveira', 'Pacheco', 'Pereira', 'Pinto',
  'Ramos', 'Rezende', 'Ribeiro', 'Rocha', 'Rodrigues', 'Sampaio', 'Santana', 'Santos', 'Silva', 'Siqueira',
  'Soares', 'Souza', 'Tavares', 'Teixeira', 'Vieira', 'Xavier',
]

function planFor(u: number): MemberPlan {
  if (u < 0.45) return 'torcedor'
  if (u < 0.8) return 'prata'
  return 'ouro'
}

export const MEMBERS: Member[] = []
MEMBERS.push({
  id: VISITOR_MEMBER_ID,
  name: 'Bruno Salgado',
  email: 'bruno.salgado@exemplo.com',
  avatar: av('bruno-salgado'),
  document: '327.***.***-08',
  plan: 'ouro',
  joinedAt: dayAt(-980, 9),
  status: 'ativo',
})

for (let i = 2; i <= 180; i++) {
  const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`
  const statusRoll = rnd()
  MEMBERS.push({
    id: i,
    name,
    email: `${slugify(name)}${i}@exemplo.com`,
    avatar: av(`socio-${i}`),
    document: `${intBetween(100, 999)}.***.***-${String(intBetween(0, 99)).padStart(2, '0')}`,
    plan: planFor(rnd()),
    joinedAt: dayAt(-intBetween(20, 1100), 9),
    status: statusRoll < 0.92 ? 'ativo' : statusRoll < 0.965 ? 'suspenso' : 'cancelado',
  })
}

// ---- Mensalidades -------------------------------------------------------
// Seis competências. Cerca de 12% dos sócios ficam com o mês anterior em
// aberto — é essa a inadimplência que bloqueia a reserva de quadra.

export const DUES: Dues[] = []
let duesId = 1
const MONTHS = [5, 4, 3, 2, 1, 0].map(monthKey)

for (const member of MEMBERS) {
  if (member.status === 'cancelado') continue
  const late = member.id === VISITOR_MEMBER_ID ? true : chance(0.1)
  const amount = RULES.planPrice[member.plan]

  MONTHS.forEach((month, index) => {
    const joined = new Date(member.joinedAt).getTime()
    const monthStart = new Date(`${month}-01T00:00:00.000Z`).getTime()
    if (joined > monthStart + 20 * DAY) return

    const isCurrent = index === MONTHS.length - 1
    const isPrevious = index === MONTHS.length - 2
    let paidAt: string | null = duesDueDate(month)

    if (late && isPrevious) paidAt = null
    else if (isCurrent) paidAt = chance(0.72) ? duesDueDate(month) : null
    else if (!late && chance(0.004)) paidAt = null

    DUES.push({ id: duesId++, memberId: member.id, month, amount, paidAt })
  })
}

// ---- Reservas de quadra -------------------------------------------------
// Cerca de 70 reservas na semana corrente, sem sobreposição entre as
// confirmadas. Uma reserva cancelada guarda a tentativa que bateu com outra —
// é o exemplo vivo do conflito na agenda.

export const BOOKINGS: Booking[] = []
let bookingId = 1

const activeMembers = MEMBERS.filter((m) => m.status === 'ativo')
const takenSlots = new Set<string>()
const weekHours = new Map<number, number>()

const mondayOffset = -((new Date(BASE).getDay() + 6) % 7)

for (let attempt = 0; attempt < 260 && BOOKINGS.length < 70; attempt++) {
  const dayOffset = mondayOffset + intBetween(0, 6)
  const court = pick(COURTS)
  const openFrom = Number(court.openFrom.slice(0, 2))
  const openTo = Number(court.openTo.slice(0, 2))
  const duration = chance(0.35) ? 2 : 1
  const start = intBetween(openFrom, openTo - duration)
  const member = pick(activeMembers)

  const used = weekHours.get(member.id) ?? 0
  if (used + duration > RULES.weeklyBookingHours) continue

  const date = dateKey(dayOffset)
  let free = true
  for (let h = start; h < start + duration; h++) {
    if (takenSlots.has(`${court.id}|${date}|${h}`)) free = false
  }
  if (!free) continue

  for (let h = start; h < start + duration; h++) takenSlots.add(`${court.id}|${date}|${h}`)
  weekHours.set(member.id, used + duration)

  BOOKINGS.push({
    id: bookingId++,
    courtId: court.id,
    memberId: member.id,
    date,
    from: `${String(start).padStart(2, '0')}:00`,
    to: `${String(start + duration).padStart(2, '0')}:00`,
    status: 'confirmada',
    createdAt: dayAt(dayOffset - intBetween(2, 9), 11),
  })
}

// A tentativa recusada: mesma quadra, mesmo dia, horário que invade a reserva
// confirmada logo acima dela na agenda.
const clashTarget = BOOKINGS[3] ?? BOOKINGS[0]
if (clashTarget) {
  const start = Number(clashTarget.from.slice(0, 2))
  BOOKINGS.push({
    id: bookingId++,
    courtId: clashTarget.courtId,
    memberId: activeMembers.find((m) => m.id !== clashTarget.memberId)!.id,
    date: clashTarget.date,
    from: `${String(start).padStart(2, '0')}:30`,
    to: `${String(start + 1).padStart(2, '0')}:30`,
    status: 'cancelada',
    createdAt: dayAt(-3, 14),
    note: 'conflito',
  })
}

// ---- Caixa do clube -----------------------------------------------------

const REVENUE_KINDS = [
  { category: 'patrocinio', description: 'Patrocínio master — Rede Vale Supermercados', min: 4200, max: 5200 },
  { category: 'bilheteria', description: 'Bilheteria do jogo em casa', min: 1400, max: 4800 },
  { category: 'quadras', description: 'Locação de quadras a não sócios', min: 900, max: 2600 },
  { category: 'bar', description: 'Bar e lanchonete da sede', min: 700, max: 2200 },
  { category: 'eventos', description: 'Festa e eventos sociais', min: 600, max: 3100 },
]

const EXPENSE_KINDS = [
  { category: 'arbitragem', description: 'Taxa de arbitragem da rodada', min: 700, max: 1300 },
  { category: 'material', description: 'Material esportivo e uniformes', min: 900, max: 3800 },
  { category: 'manutencao', description: 'Manutenção do gramado e vestiários', min: 1100, max: 3400 },
  { category: 'comissao', description: 'Folha da comissão técnica', min: 8200, max: 9200 },
  { category: 'transporte', description: 'Ônibus para jogo fora de casa', min: 800, max: 2100 },
  { category: 'utilidades', description: 'Água, luz e internet da sede', min: 900, max: 1800 },
]

export const FINANCE: FinanceEntry[] = []
let financeId = 1
for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo--) {
  const month = monthKey(monthsAgo)
  for (const kind of REVENUE_KINDS) {
    if (monthsAgo === 0 && chance(0.35)) continue
    FINANCE.push({
      id: financeId++,
      kind: 'receita',
      category: kind.category,
      description: kind.description,
      amount: Math.round(between(kind.min, kind.max)),
      date: `${month}-${String(intBetween(3, 26)).padStart(2, '0')}T12:00:00.000Z`,
    })
  }
  for (const kind of EXPENSE_KINDS) {
    if (monthsAgo === 0 && chance(0.3)) continue
    FINANCE.push({
      id: financeId++,
      kind: 'despesa',
      category: kind.category,
      description: kind.description,
      amount: Math.round(between(kind.min, kind.max)),
      date: `${month}-${String(intBetween(2, 27)).padStart(2, '0')}T12:00:00.000Z`,
    })
  }
}
FINANCE.sort((a, b) => b.date.localeCompare(a.date))

// ---- Agenda do clube ----------------------------------------------------

export const CLUB_EVENTS: ClubEvent[] = []
let clubEventId = 1

// Treinos: terça, quinta e sábado das próximas seis semanas.
for (let week = 0; week < 6; week++) {
  const trainings: [number, string, string, string][] = [
    [1, '19:00', '21:00', 'Treino técnico com bola'],
    [3, '19:00', '21:00', 'Treino tático e bolas paradas'],
    [5, '09:00', '11:00', 'Coletivo e finalização'],
  ]
  for (const [weekday, from, to, title] of trainings) {
    const offset = mondayOffset + week * 7 + weekday
    if (offset < 0) continue
    CLUB_EVENTS.push({
      id: clubEventId++,
      kind: 'treino',
      title,
      date: dateKey(offset),
      from,
      to,
      place: 'Centro de Treinamento Arena',
    })
  }
}

// Jogos do calendário oficial ainda por disputar.
for (const match of MATCHES) {
  if (match.status === 'encerrada') continue
  const opponent = TEAMS.find((t) => t.id === match.opponentId)!
  CLUB_EVENTS.push({
    id: clubEventId++,
    kind: 'jogo',
    title: match.venue === 'casa' ? `Arena x ${opponent.shortName}` : `${opponent.shortName} x Arena`,
    date: match.date.slice(0, 10),
    from: '16:00',
    to: '18:00',
    place: match.field,
    matchId: match.id,
  })
}

CLUB_EVENTS.push(
  {
    id: clubEventId++,
    kind: 'evento',
    title: 'Churrasco do sócio — encerramento do turno',
    date: dateKey(mondayOffset + 12),
    from: '12:00',
    to: '17:00',
    place: 'Sede social',
  },
  {
    id: clubEventId++,
    kind: 'assembleia',
    title: 'Assembleia ordinária do conselho',
    date: dateKey(mondayOffset + 19),
    from: '20:00',
    to: '22:00',
    place: 'Salão nobre da sede',
  },
  {
    id: clubEventId++,
    kind: 'evento',
    title: 'Peneira das categorias de base sub-17',
    date: dateKey(mondayOffset + 26),
    from: '08:00',
    to: '12:00',
    place: 'Campo do Jardim Aurora',
  }
)

CLUB_EVENTS.sort((a, b) => a.date.localeCompare(b.date) || a.from.localeCompare(b.from))

// ---- Semente ------------------------------------------------------------

/** Cópia da semente — o store nunca muta os arrays do módulo. */
export function seedData() {
  return {
    teams: TEAMS.map((t) => ({ ...t })),
    players: PLAYERS.map((p) => ({ ...p })),
    matches: MATCHES.map((m) => ({ ...m })),
    leagueMatches: LEAGUE_MATCHES.map((m) => ({ ...m })),
    events: EVENTS.map((e) => ({ ...e })),
    lineups: LINEUPS.map((l) => ({
      ...l,
      starters: l.starters.map((s) => ({ ...s })),
      bench: [...l.bench],
      opponentStarters: l.opponentStarters.map((s) => ({ ...s })),
    })),
    courts: COURTS.map((c) => ({ ...c })),
    bookings: BOOKINGS.map((b) => ({ ...b })),
    members: MEMBERS.map((m) => ({ ...m })),
    dues: DUES.map((d) => ({ ...d })),
    finance: FINANCE.map((f) => ({ ...f })),
    clubEvents: CLUB_EVENTS.map((e) => ({ ...e })),
    rules: { ...RULES, planPrice: { ...RULES.planPrice }, formations: FORMATIONS },
    seededAt: BASE,
  }
}

export { slugify }
