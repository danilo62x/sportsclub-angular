import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { UiService } from '@app/core/services/ui.service';
import {
  checkSlot,
  formationSlots,
  lineupOf,
  lineupWarnings,
  matchById,
  nextMatch,
  playerById,
  teamById,
  unavailable,
} from '@app/core/data/query';
import type { Match, Player, Unavailable } from '@app/core/data/types';
import { formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { pluralKey, usePlural } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { PitchLineupComponent } from '@app/components/sc/pitch-lineup.component';
import { PlayerChipComponent } from '@app/components/sc/player-chip.component';
import { MatchStatusPillComponent } from '@app/components/sc/status-pill.component';

interface MissingView {
  row: Unavailable;
  player: Player;
  note: string;
}

interface PickRow {
  player: Player;
  note?: string;
  warn: boolean;
  disabled: boolean;
}

interface PickGroup {
  key: 'ok' | 'fora-de-posicao' | 'indisponivel';
  label: string;
  tone: string;
  rows: PickRow[];
}

interface MatchOption {
  match: Match;
  label: string;
}

@Component({
  selector: 'app-lineup-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    IconComponent,
    ModalComponent,
    PitchLineupComponent,
    PlayerChipComponent,
    MatchStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (match(); as match) {
      <div *transloco="let t">
        <app-page-header
          [title]="t('lineup.title')"
          [subtitle]="
            t('lineup.subtitle', {
              round: match.round,
              opponent: opponent()?.name ?? '—',
              venue: t('venue.' + match.venue)
            })
          "
        >
          <button
            type="button"
            (click)="save()"
            class="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            <app-icon name="check-circle" [size]="16" />
            {{ t('common.save') }}
          </button>
        </app-page-header>

        <!-- ---- Partida e formação ---- -->
        <div class="surface-card mb-6 flex flex-col gap-4 rounded-2xl border p-4 lg:flex-row lg:items-center">
          <label class="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted">
            <span class="whitespace-nowrap">{{ t('lineup.match') }}</span>
            <select
              [ngModel]="match.id"
              (ngModelChange)="matchId.set(+$event)"
              class="focus-ring min-w-0 flex-1 rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
            >
              @for (option of options(); track option.match.id) {
                <option [value]="option.match.id">{{ option.label }}</option>
              }
            </select>
          </label>

          <label class="flex items-center gap-2 text-sm text-muted">
            <span class="whitespace-nowrap">{{ t('lineup.formation') }}</span>
            <select
              [ngModel]="formation()"
              (ngModelChange)="changeFormation($event)"
              class="focus-ring rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
            >
              @for (name of formationNames(); track name) {
                <option [value]="name">{{ name }}</option>
              }
            </select>
          </label>

          <div class="flex items-center gap-3 lg:ml-auto">
            <sc-match-status-pill [status]="match.status" />
            <span
              [class]="
                'text-sm font-medium ' + (filled() === total() ? 'text-success-600' : 'text-warning-600')
              "
            >
              {{ fillLabel() }}
            </span>
          </div>
        </div>

        <div class="grid gap-6 xl:grid-cols-[1.05fr_1fr]">
          <!-- ---- Campo ---- -->
          <div class="surface-card rounded-2xl border p-5">
            <div class="mx-auto max-w-md">
              <sc-pitch-lineup
                [formation]="formation()"
                [slots]="slots()"
                [starters]="starters()"
                [players]="store.players()"
                [warnings]="warnings()"
                [selectedSlot]="slot()"
                (slotClick)="slot.set($event)"
              />
            </div>
            @if (warnings().length > 0) {
              <p
                class="mt-4 flex items-start gap-2 rounded-lg bg-warning-50 p-3 text-xs text-warning-700 dark:bg-warning-500/10 dark:text-warning-400"
              >
                <app-icon name="alert-triangle" [size]="14" class="mt-0.5 shrink-0" />
                {{ t('lineup.outOfPosition') }}: {{ warnings().join(', ') }}
              </p>
            }
          </div>

          <div class="space-y-6">
            <!-- ---- Desfalques ---- -->
            <div class="surface-card rounded-2xl border p-5">
              <h2 class="text-base font-semibold text-heading">{{ t('lineup.missing') }}</h2>
              @if (missingViews().length) {
                <ul class="mt-3 space-y-2">
                  @for (view of missingViews(); track view.player.id) {
                    <li
                      class="rounded-lg border border-error-200 bg-error-50/60 p-2 dark:border-error-500/30 dark:bg-error-500/10"
                    >
                      <sc-player-chip [player]="view.player" [note]="view.note" />
                      @if (view.row.detail) {
                        <p class="px-2 pb-1 text-[11px] text-muted">{{ view.row.detail }}</p>
                      }
                    </li>
                  }
                </ul>
              } @else {
                <p class="mt-3 text-sm text-muted">{{ t('lineup.missingEmpty') }}</p>
              }
            </div>

            <!-- ---- Banco e disponíveis ---- -->
            <div class="surface-card rounded-2xl border p-5">
              <div class="flex items-center justify-between gap-3">
                <h2 class="text-base font-semibold text-heading">{{ t('lineup.bench') }}</h2>
                <span class="text-xs text-muted">
                  {{ pl('common.playersCount', bench().length) | transloco: { count: bench().length } }}
                </span>
              </div>
              <p class="mt-1 text-xs text-muted">{{ t('lineup.benchHint') }}</p>

              @if (benchPlayers().length > 0) {
                <ul class="mt-3 grid gap-1 sm:grid-cols-2">
                  @for (player of benchPlayers(); track player.id) {
                    <li class="rounded-lg bg-gray-50 dark:bg-white/5">
                      <sc-player-chip [player]="player" [clickable]="true" (picked)="toggleBench(player)" />
                    </li>
                  }
                </ul>
              }

              <h3 class="mt-5 text-sm font-semibold text-heading">{{ t('lineup.available') }}</h3>
              <ul class="mt-2 grid gap-1 sm:grid-cols-2">
                @for (player of availablePlayers(); track player.id) {
                  <li>
                    <sc-player-chip [player]="player" [clickable]="true" (picked)="toggleBench(player)" />
                  </li>
                }
              </ul>
            </div>
          </div>
        </div>

        <!-- ---- Escolha para a vaga ---- -->
        <app-modal
          [open]="slot() !== null"
          (closed)="slot.set(null)"
          size="lg"
          [title]="t('lineup.pickTitle', { slot: slot() ?? '' })"
          [subtitle]="t('lineup.pickHint', { slot: slot() ?? '', positions: slotPositions() })"
        >
          @if (slot(); as slot) {
            <div class="space-y-5">
              @if (slotTaken()) {
                <button
                  type="button"
                  (click)="clear()"
                  class="focus-ring inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <app-icon name="x" [size]="15" />
                  {{ t('lineup.clear') }}
                </button>
              }

              @for (group of pickGroups(); track group.key) {
                <section>
                  <h3 [class]="'text-xs font-semibold uppercase tracking-wide ' + group.tone">{{ group.label }}</h3>
                  <ul class="mt-2 grid gap-1 sm:grid-cols-2">
                    @for (row of group.rows; track row.player.id) {
                      <li>
                        <sc-player-chip
                          [player]="row.player"
                          [warn]="row.warn"
                          [disabled]="row.disabled"
                          [note]="row.note"
                          [clickable]="true"
                          (picked)="pick(row.player)"
                        />
                      </li>
                    }
                  </ul>
                </section>
              }
            </div>
          }
        </app-modal>
      </div>
    }
  `,
})
export class LineupComponent {
  protected store = inject(ClubService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected pl = usePlural();

  protected matchId = signal<number | null>(null);
  protected slot = signal<string | null>(null);

  constructor() {
    usePageTitle('lineup.title');
  }

  private defaultMatch = computed(() => {
    const matches = this.store.matches();
    return nextMatch(matches) ?? matches[matches.length - 1];
  });

  protected match = computed(() => {
    const id = this.matchId();
    if (id === null) return this.defaultMatch();
    return matchById(this.store.matches(), id) ?? this.defaultMatch();
  });

  protected opponent = computed(() => {
    const match = this.match();
    return match ? teamById(this.store.teams(), match.opponentId) : undefined;
  });

  private lineup = computed(() => {
    const match = this.match();
    return match ? lineupOf(this.store.lineups(), match.id) : undefined;
  });

  protected formation = computed(() => this.lineup()?.formation ?? this.match()?.formation ?? '4-3-3');
  protected starters = computed(() => this.lineup()?.starters ?? []);
  protected bench = computed(() => this.lineup()?.bench ?? []);
  protected slots = computed(() => formationSlots(this.store.rules(), this.formation()));
  protected formationNames = computed(() => Object.keys(this.store.rules().formations));

  protected filled = computed(() => this.starters().length);
  protected total = computed(() => this.slots().length);

  protected fillLabel = computed(() => {
    const lang = this.lang();
    const filled = this.filled();
    const total = this.total();
    if (filled === total) {
      return this.transloco.translate(pluralKey('lineup.complete', filled, lang), { count: filled });
    }
    const left = total - filled;
    return this.transloco.translate(pluralKey('lineup.incomplete', left, lang), { count: left });
  });

  protected missing = computed<Unavailable[]>(() => {
    const match = this.match();
    if (!match) return [];
    return unavailable(
      this.store.players(),
      this.store.events(),
      this.store.matches(),
      this.store.rules(),
      match.round
    );
  });

  protected missingViews = computed<MissingView[]>(() =>
    this.missing()
      .map((row) => {
        const player = playerById(this.store.players(), row.playerId);
        return player ? { row, player, note: this.reasonText(row) } : null;
      })
      .filter((v): v is MissingView => v !== null)
  );

  private blockedIds = computed(() => new Set(this.missing().map((row) => row.playerId)));

  /** Vagas ocupadas por alguém fora da posição natural — o campo pinta em âmbar. */
  protected warnings = computed(() =>
    lineupWarnings(this.store.players(), this.store.rules(), this.formation(), this.starters())
  );

  private available = computed(() =>
    this.store
      .players()
      .filter(
        (player) =>
          !this.blockedIds().has(player.id) && !this.starters().some((entry) => entry.playerId === player.id)
      )
      .sort((a, b) => a.number - b.number)
  );

  protected benchPlayers = computed<Player[]>(() =>
    this.bench()
      .map((playerId) => playerById(this.store.players(), playerId))
      .filter((p): p is Player => !!p)
  );

  protected availablePlayers = computed(() =>
    this.available().filter((player) => !this.bench().includes(player.id))
  );

  protected options = computed<MatchOption[]>(() => {
    const matches = this.store.matches();
    const teams = this.store.teams();
    const lang = this.lang();
    const ordered = [...matches]
      .filter((item) => item.status !== 'encerrada')
      .sort((a, b) => a.round - b.round)
      .concat([...matches].filter((item) => item.status === 'encerrada').sort((a, b) => b.round - a.round));

    return ordered.map((match) => ({
      match,
      label: `${this.transloco.translate('standings.roundLabel', { round: match.round })} · ${
        teamById(teams, match.opponentId)?.name ?? '—'
      } · ${formatDate(match.date, lang)}`,
    }));
  });

  protected slotPositions = computed(() => {
    const slot = this.slot();
    const definition = this.slots().find((item) => item.slot === slot);
    return (definition?.positions ?? [])
      .map((position) => this.transloco.translate(`position.${position}`))
      .join(', ');
  });

  protected slotTaken = computed(() => this.starters().some((entry) => entry.slot === this.slot()));

  protected pickGroups = computed<PickGroup[]>(() => {
    const slot = this.slot();
    const match = this.match();
    if (!slot || !match) return [];

    const players = this.store.players();
    const events = this.store.events();
    const matches = this.store.matches();
    const rules = this.store.rules();
    const formation = this.formation();
    const starters = this.starters();

    const groups: { key: PickGroup['key']; label: string; tone: string }[] = [
      { key: 'ok', label: this.transloco.translate('lineup.natural'), tone: 'text-success-600' },
      { key: 'fora-de-posicao', label: this.transloco.translate('lineup.outOfPosition'), tone: 'text-warning-600' },
      { key: 'indisponivel', label: this.transloco.translate('lineup.unavailable'), tone: 'text-error-500' },
    ];

    return groups
      .map((group) => {
        const rows = players
          .filter(
            (player) =>
              checkSlot(players, events, matches, rules, formation, slot, player.id, match.round).check === group.key
          )
          .sort((a, b) => a.number - b.number)
          .map((player) => {
            const blocked = group.key === 'indisponivel' ? this.missingOf(player.id) : undefined;
            const current = starters.find((entry) => entry.playerId === player.id);
            return {
              player,
              warn: group.key === 'fora-de-posicao',
              disabled: group.key === 'indisponivel',
              note: blocked
                ? this.reasonText(blocked)
                : current
                  ? `${this.transloco.translate('lineup.starters')} · ${current.slot}`
                  : undefined,
            };
          });
        return { ...group, rows };
      })
      .filter((group) => group.rows.length > 0);
  });

  private missingOf(playerId: number): Unavailable | undefined {
    return this.missing().find((row) => row.playerId === playerId);
  }

  /** Motivo do bloqueio já traduzido: reason + cartão de origem + rodadas restantes. */
  private reasonText(row: Unavailable): string {
    const lang = this.lang();
    const base = this.transloco.translate(`lineup.reason.${row.reason}`);
    const cause = row.cause ? ` · ${this.transloco.translate(`lineup.cause.${row.cause}`)}` : '';
    const rounds = row.rounds?.length
      ? ` · ${this.transloco.translate(pluralKey('lineup.roundsLeft', row.rounds.length, lang), {
          count: row.rounds.length,
        })}`
      : '';
    return `${base}${cause}${rounds}`;
  }

  changeFormation(name: string) {
    const match = this.match();
    if (!match) return;
    this.store.setFormation(match.id, name);
    this.ui.notifySuccess(this.transloco.translate('lineup.formationChanged', { formation: name }));
  }

  toggleBench(player: Player) {
    const match = this.match();
    if (!match) return;
    this.store.toggleBench(match.id, player.id);
  }

  clear() {
    const match = this.match();
    const slot = this.slot();
    if (!match || !slot) return;
    this.store.clearSlot(match.id, slot);
    this.slot.set(null);
  }

  pick(player: Player) {
    const match = this.match();
    const slot = this.slot();
    if (!match || !slot) return;

    const result = this.store.assignSlot(match.id, slot, player.id);

    if (result.check === 'indisponivel') {
      const reason = result.reason
        ? this.reasonText(result.reason)
        : this.transloco.translate('lineup.unavailable');
      this.ui.notifyError(
        this.transloco.translate('lineup.blockedToast', { player: player.nickname, reason })
      );
      return;
    }
    if (result.check === 'fora-de-posicao') {
      this.ui.notifyWarning(
        this.transloco.translate('lineup.warnOutOfPosition', {
          player: player.nickname,
          position: this.transloco.translate(`position.${player.position}`),
          slot,
        })
      );
    } else {
      this.ui.notifySuccess(this.transloco.translate('lineup.assigned', { player: player.nickname, slot }));
    }
    this.slot.set(null);
  }

  save() {
    this.ui.notifySuccess(this.transloco.translate('lineup.saved'));
  }
}
