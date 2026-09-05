import { Injectable, effect, signal } from '@angular/core';
import { CLUB_TEAM_ID, seedData, slugify } from '../data/mock';
import { bookingConflict, checkSlot, memberBlocked, weekStart, weeklyHours } from '../data/query';
import type {
  Booking,
  BookingResult,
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
  Rules,
  SlotResult,
  Team,
} from '../data/types';

const STORAGE_KEY = 'sc-data';

/**
 * A semente nasce com datas relativas a "agora": a próxima partida, a semana
 * da agenda de quadras e o vencimento das mensalidades. Guardada por muito
 * tempo no navegador, ela envelhece — por isso é refeita depois de um dia.
 */
const SEED_TTL_MS = 24 * 3_600_000;

const nextId = (list: { id: number }[]) => (list.length ? Math.max(...list.map((i) => i.id)) + 1 : 1);

export interface BookingInput {
  id?: number;
  courtId: number;
  memberId: number;
  date: string;
  from: string;
  to: string;
}

interface Persisted {
  teams: Team[];
  players: Player[];
  matches: Match[];
  leagueMatches: LeagueMatch[];
  events: MatchEvent[];
  lineups: Lineup[];
  courts: Court[];
  bookings: Booking[];
  members: Member[];
  dues: Dues[];
  finance: FinanceEntry[];
  clubEvents: ClubEvent[];
  rules: Rules;
  seededAt: number;
}

function load(): Persisted {
  const fresh = seedData() as Persisted;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Persisted> } & Partial<Persisted>;
      const s = (parsed.state ?? parsed) as Partial<Persisted>;
      // Semente antiga = calendário todo vencido: melhor recomeçar.
      if (s.seededAt && Date.now() - s.seededAt <= SEED_TTL_MS) {
        return { ...fresh, ...s } as Persisted;
      }
    }
  } catch {}
  return fresh;
}

/** Cria a escalação da partida na primeira vez que ela é editada. */
function ensureLineup(lineups: Lineup[], matchId: number, formation: string): Lineup[] {
  if (lineups.some((l) => l.matchId === matchId)) return lineups;
  return [
    ...lineups,
    { matchId, formation, starters: [], bench: [], opponentFormation: '4-4-2', opponentStarters: [] },
  ];
}

@Injectable({ providedIn: 'root' })
export class ClubService {
  private initial = load();

  readonly teams = signal<Team[]>(this.initial.teams);
  readonly players = signal<Player[]>(this.initial.players);
  readonly matches = signal<Match[]>(this.initial.matches);
  readonly leagueMatches = signal<LeagueMatch[]>(this.initial.leagueMatches);
  readonly events = signal<MatchEvent[]>(this.initial.events);
  readonly lineups = signal<Lineup[]>(this.initial.lineups);
  readonly courts = signal<Court[]>(this.initial.courts);
  readonly bookings = signal<Booking[]>(this.initial.bookings);
  readonly members = signal<Member[]>(this.initial.members);
  readonly dues = signal<Dues[]>(this.initial.dues);
  readonly finance = signal<FinanceEntry[]>(this.initial.finance);
  readonly clubEvents = signal<ClubEvent[]>(this.initial.clubEvents);
  readonly rules = signal<Rules>(this.initial.rules);
  readonly seededAt = signal(this.initial.seededAt);

  constructor() {
    effect(() => {
      const snapshot: Persisted = {
        teams: this.teams(),
        players: this.players(),
        matches: this.matches(),
        leagueMatches: this.leagueMatches(),
        events: this.events(),
        lineups: this.lineups(),
        courts: this.courts(),
        bookings: this.bookings(),
        members: this.members(),
        dues: this.dues(),
        finance: this.finance(),
        clubEvents: this.clubEvents(),
        rules: this.rules(),
        seededAt: this.seededAt(),
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      } catch {}
    });
  }

  // ---- Elenco ---------------------------------------------------------
  savePlayer(patch: Partial<Player> & { id?: number }): Player {
    const list = this.players();
    if (patch.id) {
      const updated = list.map((p) => (p.id === patch.id ? { ...p, ...patch } : p));
      this.players.set(updated);
      return updated.find((p) => p.id === patch.id)!;
    }
    const name = patch.name ?? 'Novo jogador';
    const id = nextId(list);
    const created: Player = {
      id,
      slug: patch.slug || slugify(name) || `jogador-${id}`,
      name,
      nickname: patch.nickname ?? name.split(' ')[0],
      number: patch.number ?? 0,
      position: patch.position ?? 'MEI',
      foot: patch.foot ?? 'destro',
      birthAt: patch.birthAt ?? new Date().toISOString(),
      since: patch.since ?? new Date().toISOString(),
      fitness: patch.fitness ?? 'apto',
      fitnessNote: patch.fitnessNote,
      photoSeed: patch.photoSeed || `jogador-${slugify(name)}`,
      height: patch.height ?? 178,
      weight: patch.weight ?? 74,
    };
    this.players.set([...list, created]);
    return created;
  }

  removePlayer(id: number) {
    this.players.update((list) => list.filter((p) => p.id !== id));
    this.events.update((list) => list.filter((e) => e.playerId !== id));
    this.lineups.update((list) =>
      list.map((l) => ({
        ...l,
        starters: l.starters.filter((s) => s.playerId !== id),
        bench: l.bench.filter((b) => b !== id),
      }))
    );
  }

  // ---- Partidas -------------------------------------------------------
  saveMatch(patch: Partial<Match> & { id?: number }): Match {
    const list = this.matches();
    if (patch.id) {
      const updated = list.map((m) => (m.id === patch.id ? { ...m, ...patch } : m));
      this.matches.set(updated);
      return updated.find((m) => m.id === patch.id)!;
    }
    const created: Match = {
      id: nextId(list),
      round: patch.round ?? list.length + 1,
      date: patch.date ?? new Date().toISOString(),
      opponentId: patch.opponentId ?? this.teams()[1]?.id ?? 2,
      venue: patch.venue ?? 'casa',
      field: patch.field ?? '',
      status: patch.status ?? 'agendada',
      goalsFor: patch.goalsFor ?? null,
      goalsAgainst: patch.goalsAgainst ?? null,
      formation: patch.formation ?? null,
    };
    this.matches.set([...list, created]);
    return created;
  }

  removeMatch(id: number) {
    this.matches.update((list) => list.filter((m) => m.id !== id));
    this.events.update((list) => list.filter((e) => e.matchId !== id));
    this.lineups.update((list) => list.filter((l) => l.matchId !== id));
  }

  /**
   * A súmula é a fonte da suspensão: gravar um cartão aqui já muda quem
   * pode ser escalado na próxima rodada, sem nenhum campo "suspenso".
   */
  addEvent(event: Omit<MatchEvent, 'id'>): MatchEvent {
    const list = this.events();
    const created: MatchEvent = { ...event, id: nextId(list) };
    const events = [...list, created].sort(
      (a, b) => a.matchId - b.matchId || a.minute - b.minute || a.id - b.id
    );
    this.events.set(events);
    this.syncScore(event.matchId, events);
    return created;
  }

  removeEvent(id: number) {
    const target = this.events().find((e) => e.id === id);
    const events = this.events().filter((e) => e.id !== id);
    this.events.set(events);
    if (target) this.syncScore(target.matchId, events);
  }

  /** O placar guardado acompanha a súmula. */
  private syncScore(matchId: number, events: MatchEvent[]) {
    this.matches.update((list) =>
      list.map((m) => {
        if (m.id !== matchId || m.status !== 'encerrada') return m;
        const own = events.filter((e) => e.matchId === m.id);
        return {
          ...m,
          goalsFor: own.filter((e) => e.kind === 'gol' && e.playerId !== null).length,
          goalsAgainst:
            own.filter((e) => e.kind === 'gol' && e.playerId === null).length +
            own.filter((e) => e.kind === 'gol-contra').length,
        };
      })
    );
  }

  // ---- Escalação ------------------------------------------------------
  setFormation(matchId: number, formation: string) {
    const lineups = ensureLineup(this.lineups(), matchId, formation);
    const slots = new Set(this.rules().formations[formation]?.map((s) => s.slot) ?? []);
    this.lineups.set(
      lineups.map((l) =>
        l.matchId === matchId ? { ...l, formation, starters: l.starters.filter((s) => slots.has(s.slot)) } : l
      )
    );
    this.matches.update((list) => list.map((m) => (m.id === matchId ? { ...m, formation } : m)));
  }

  /**
   * Coloca o jogador na vaga. Fora da posição natural passa com aviso;
   * indisponível (suspenso ou não apto) é recusado com o motivo.
   */
  assignSlot(matchId: number, slot: string, playerId: number): SlotResult {
    const match = this.matches().find((m) => m.id === matchId);
    if (!match) return { check: 'indisponivel' };

    const lineups = ensureLineup(this.lineups(), matchId, match.formation ?? '4-3-3');
    const lineup = lineups.find((l) => l.matchId === matchId)!;

    const result = checkSlot(
      this.players(),
      this.events(),
      this.matches(),
      this.rules(),
      lineup.formation,
      slot,
      playerId,
      match.round
    );
    if (result.check === 'indisponivel') return result;

    const starters = lineup.starters
      .filter((s) => s.slot !== slot && s.playerId !== playerId)
      .concat({ slot, playerId });

    this.lineups.set(
      lineups.map((l) =>
        l.matchId === matchId ? { ...l, starters, bench: l.bench.filter((b) => b !== playerId) } : l
      )
    );
    return result;
  }

  clearSlot(matchId: number, slot: string) {
    this.lineups.update((list) =>
      list.map((l) => (l.matchId === matchId ? { ...l, starters: l.starters.filter((s) => s.slot !== slot) } : l))
    );
  }

  toggleBench(matchId: number, playerId: number) {
    this.lineups.update((list) =>
      list.map((l) => {
        if (l.matchId !== matchId) return l;
        const inBench = l.bench.includes(playerId);
        return {
          ...l,
          bench: inBench ? l.bench.filter((b) => b !== playerId) : [...l.bench, playerId],
          starters: inBench ? l.starters : l.starters.filter((s) => s.playerId !== playerId),
        };
      })
    );
  }

  // ---- Quadras --------------------------------------------------------
  /**
   * Uma reserva só entra quando passa por todas as regras: horário da
   * quadra, mensalidade em dia, agenda livre e teto semanal do sócio.
   */
  createBooking(input: BookingInput, now = Date.now()): BookingResult {
    const court = this.courts().find((c) => c.id === input.courtId);
    if (!court) return { ok: false, error: 'fechado' };

    const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
    const from = minutes(input.from);
    const to = minutes(input.to);
    if (to <= from) return { ok: false, error: 'horario' };
    if (from < minutes(court.openFrom) || to > minutes(court.openTo)) return { ok: false, error: 'fechado' };

    const block = memberBlocked(this.dues(), input.memberId, now, this.rules().blockAfterDaysLate);
    if (block.blocked) return { ok: false, error: 'bloqueado', daysLate: block.daysLate };

    const conflict = bookingConflict(this.bookings(), input);
    if (conflict) return { ok: false, error: 'conflito', conflict };

    const hours = (to - from) / 60;
    const used = weeklyHours(this.bookings(), input.memberId, weekStart(input.date), input.id);
    if (used + hours > this.rules().weeklyBookingHours) {
      return { ok: false, error: 'teto', used, limit: this.rules().weeklyBookingHours };
    }

    if (input.id) {
      const booking = this.bookings().find((b) => b.id === input.id);
      if (booking) {
        const updated = { ...booking, ...input, id: booking.id };
        this.bookings.update((list) => list.map((b) => (b.id === input.id ? updated : b)));
        return { ok: true, booking: updated };
      }
    }

    const created: Booking = {
      id: nextId(this.bookings()),
      courtId: input.courtId,
      memberId: input.memberId,
      date: input.date,
      from: input.from,
      to: input.to,
      status: 'confirmada',
      createdAt: new Date(now).toISOString(),
    };
    this.bookings.update((list) => [...list, created]);
    return { ok: true, booking: created };
  }

  cancelBooking(id: number, note?: string) {
    this.bookings.update((list) =>
      list.map((b) => (b.id === id ? { ...b, status: 'cancelada' as const, note: note ?? b.note } : b))
    );
  }

  // ---- Sócios e financeiro --------------------------------------------
  saveMember(patch: Partial<Member> & { id?: number }): Member {
    const list = this.members();
    if (patch.id) {
      const updated = list.map((m) => (m.id === patch.id ? { ...m, ...patch } : m));
      this.members.set(updated);
      return updated.find((m) => m.id === patch.id)!;
    }
    const created: Member = {
      id: nextId(list),
      name: patch.name ?? 'Novo sócio',
      email: patch.email ?? '',
      avatar: patch.avatar ?? '',
      document: patch.document ?? '',
      plan: patch.plan ?? 'torcedor',
      joinedAt: patch.joinedAt ?? new Date().toISOString(),
      status: patch.status ?? 'ativo',
    };
    this.members.set([...list, created]);
    return created;
  }

  removeMember(id: number) {
    this.members.update((list) => list.filter((m) => m.id !== id));
    this.dues.update((list) => list.filter((d) => d.memberId !== id));
    this.bookings.update((list) => list.filter((b) => b.memberId !== id));
  }

  setDuePaid(id: number, paid: boolean, now = Date.now()) {
    this.dues.update((list) =>
      list.map((d) => (d.id === id ? { ...d, paidAt: paid ? (d.paidAt ?? new Date(now).toISOString()) : null } : d))
    );
  }

  addFinanceEntry(entry: Omit<FinanceEntry, 'id'>): FinanceEntry {
    const list = this.finance();
    const created: FinanceEntry = { ...entry, id: nextId(list) };
    this.finance.set([created, ...list]);
    return created;
  }

  /** Dados do clube da casa — o time de id `CLUB_TEAM_ID` da tabela. */
  saveClub(patch: Partial<Team>) {
    this.teams.update((list) => list.map((team) => (team.id === CLUB_TEAM_ID ? { ...team, ...patch } : team)));
  }

  saveRules(patch: Partial<Rules>) {
    this.rules.update((rules) => ({ ...rules, ...patch }));
  }

  reset() {
    const fresh = seedData() as Persisted;
    this.teams.set(fresh.teams);
    this.players.set(fresh.players);
    this.matches.set(fresh.matches);
    this.leagueMatches.set(fresh.leagueMatches);
    this.events.set(fresh.events);
    this.lineups.set(fresh.lineups);
    this.courts.set(fresh.courts);
    this.bookings.set(fresh.bookings);
    this.members.set(fresh.members);
    this.dues.set(fresh.dues);
    this.finance.set(fresh.finance);
    this.clubEvents.set(fresh.clubEvents);
    this.rules.set(fresh.rules);
    this.seededAt.set(fresh.seededAt);
  }
}
