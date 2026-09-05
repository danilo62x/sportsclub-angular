import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { PLAYED_ROUNDS, SEASON, scImage } from '@app/core/data/mock';
import {
  ageOf,
  cardTally,
  eventsOfMatch,
  lineupOf,
  nextMatch,
  playedMatches,
  playerBySlug,
  playerSeason,
  teamById,
  unavailable,
} from '@app/core/data/query';
import type { Match, MatchEvent, Team } from '@app/core/data/types';
import { formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { setLiteralTitle } from '@app/core/page-title';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { PositionBadgeComponent } from '@app/components/sc/position-badge.component';
import { CardIconComponent } from '@app/components/sc/card-icon.component';
import { TeamCrestComponent } from '@app/components/sc/team-crest.component';
import { FitnessPillComponent } from '@app/components/sc/status-pill.component';

interface HistoryRow {
  match: Match;
  opponent?: Team;
  started: boolean;
  cameOnMinute: number;
  goals: number;
  assists: number;
  yellows: number[];
  reds: number[];
  noCards: boolean;
}

interface CardRow {
  event: MatchEvent;
  round: number;
  kind: 'amarelo' | 'vermelho' | 'vermelho-direto';
}

@Component({
  selector: 'app-player-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    IconComponent,
    EmptyStateComponent,
    PositionBadgeComponent,
    CardIconComponent,
    TeamCrestComponent,
    FitnessPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (player(); as player) {
        <div>
          <!-- ---- Cabeçalho do atleta ---- -->
          <section class="relative isolate overflow-hidden border-b border-themed">
            <img [src]="cover()" alt="" class="absolute inset-0 h-full w-full object-cover" />
            <div class="absolute inset-0 bg-gray-900/85"></div>

            <div class="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
              <a routerLink="/elenco" class="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white">
                <app-icon name="chevron-left" [size]="16" />
                {{ t('player.back') }}
              </a>

              <div class="mt-6 flex flex-col gap-6 sm:flex-row sm:items-end">
                <img
                  [src]="portrait()"
                  [alt]="player.name"
                  class="h-28 w-28 shrink-0 rounded-2xl object-cover ring-4 ring-white/20"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <sc-position-badge [position]="player.position" size="md" [full]="true" />
                    <span class="rounded bg-white/10 px-2 py-1 text-xs font-medium text-white/80">
                      {{ t('squad.number') }} {{ player.number }}
                    </span>
                  </div>
                  <h1 class="mt-3 text-title-sm font-bold text-white">{{ player.name }}</h1>
                  <p class="text-sm text-white/70">
                    {{ player.nickname }} · {{ pl('squad.age', age()) | transloco: { count: age() } }} ·
                    {{ t('player.season', { season: season }) }}
                  </p>
                </div>
                <div class="shrink-0">
                  <sc-fitness-pill [fitness]="player.fitness" />
                </div>
              </div>
            </div>
          </section>

          <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            @if (blocked(); as blocked) {
              <div
                class="mb-8 flex items-start gap-3 rounded-2xl border border-error-200 bg-error-50 p-4 dark:border-error-500/30 dark:bg-error-500/10"
              >
                <app-icon name="ban" [size]="20" class="mt-0.5 shrink-0 text-error-500" />
                <div class="min-w-0">
                  <p class="text-sm font-semibold text-error-700 dark:text-error-400">
                    {{ t('lineup.reason.' + blocked.reason)
                    }}{{ blocked.cause ? ' · ' + t('lineup.cause.' + blocked.cause) : '' }}
                  </p>
                  @if (blocked.rounds?.length) {
                    <p class="mt-0.5 text-xs text-error-600 dark:text-error-400">
                      {{ t('player.suspendedRounds', { rounds: blocked.rounds!.join(', ') }) }}
                    </p>
                  }
                  @if (blocked.detail) {
                    <p class="mt-0.5 text-xs text-error-600 dark:text-error-400">{{ blocked.detail }}</p>
                  }
                </div>
              </div>
            }

            <div class="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
              <!-- ---- Ficha ---- -->
              <div class="space-y-6">
                <div class="surface-card rounded-2xl border p-6">
                  <h2 class="text-base font-semibold text-heading">{{ t('player.profile') }}</h2>
                  <dl class="mt-4 space-y-3 text-sm">
                    @for (row of profile(); track row.label) {
                      <div
                        class="flex items-center justify-between gap-3 border-b border-themed pb-3 last:border-0 last:pb-0"
                      >
                        <dt class="text-muted">{{ row.label }}</dt>
                        <dd class="font-medium text-heading">{{ row.value }}</dd>
                      </div>
                    }
                  </dl>
                  @if (player.fitnessNote) {
                    <p
                      class="mt-4 rounded-lg bg-warning-50 p-3 text-xs text-warning-700 dark:bg-warning-500/10 dark:text-warning-400"
                    >
                      {{ player.fitnessNote }}
                    </p>
                  }
                </div>

                <div class="surface-card rounded-2xl border p-6">
                  <h2 class="text-base font-semibold text-heading">{{ t('player.cardsTitle') }}</h2>

                  <div class="mt-4 flex items-center gap-6">
                    <div class="flex items-center gap-2">
                      <sc-card-icon kind="amarelo" [size]="20" />
                      <span class="text-xl font-bold text-heading">{{ tally()!.yellows }}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <sc-card-icon kind="vermelho" [size]="20" />
                      <span class="text-xl font-bold text-heading">{{ tally()!.reds + tally()!.directReds }}</span>
                    </div>
                  </div>

                  <div class="mt-4 rounded-lg bg-gray-50 p-3 dark:bg-white/5">
                    <p class="text-xs font-medium text-body">
                      {{ t('player.pending') }}: {{ tally()!.pendingYellows }} /
                      {{ store.rules().yellowsForSuspension }}
                    </p>
                    <p class="mt-1 text-xs text-muted">
                      {{
                        pl('player.pendingHint', store.rules().yellowsForSuspension)
                          | transloco: { count: store.rules().yellowsForSuspension }
                      }}
                    </p>
                  </div>

                  @if (cardEvents().length) {
                    <ul class="mt-4 space-y-2 text-xs">
                      @for (row of cardEvents(); track row.event.id) {
                        <li class="flex items-center gap-2 border-b border-themed pb-2 last:border-0">
                          <sc-card-icon [kind]="row.kind" [size]="14" />
                          <span class="text-body">
                            {{ t('standings.roundLabel', { round: row.round }) }} · {{ row.event.minute }}&rsquo;
                          </span>
                          @if (row.event.note) {
                            <span class="truncate text-muted">{{ row.event.note }}</span>
                          }
                        </li>
                      }
                    </ul>
                  } @else {
                    <p class="mt-4 text-xs text-muted">{{ t('player.cardsEmpty') }}</p>
                  }
                </div>
              </div>

              <!-- ---- Estatísticas e histórico ---- -->
              <div class="space-y-6">
                <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  @for (stat of stats(); track stat.label) {
                    <div class="surface-card rounded-2xl border p-4 text-center">
                      <p class="text-2xl font-bold text-heading">{{ stat.value }}</p>
                      <p class="mt-1 text-xs text-muted">{{ stat.label }}</p>
                    </div>
                  }
                </div>

                <div class="surface-card overflow-hidden rounded-2xl border">
                  <h2 class="border-b border-themed px-6 py-4 text-base font-semibold text-heading">
                    {{ t('player.history') }}
                  </h2>

                  @if (history().length) {
                    <div class="overflow-x-auto">
                      <table class="w-full min-w-[520px] text-left text-sm">
                        <thead>
                          <tr class="border-b border-themed text-xs uppercase tracking-wide text-muted">
                            <th class="px-4 py-3 font-medium">{{ t('common.round') }}</th>
                            <th class="px-4 py-3 font-medium">{{ t('common.opponent') }}</th>
                            <th class="px-3 py-3 text-center font-medium">{{ t('squad.goals') }}</th>
                            <th class="px-3 py-3 text-center font-medium">{{ t('squad.assists') }}</th>
                            <th class="px-3 py-3 text-center font-medium">{{ t('squad.cards') }}</th>
                            <th class="px-4 py-3 font-medium">{{ t('common.status') }}</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (row of history(); track row.match.id) {
                            <tr class="border-b border-themed last:border-0">
                              <td class="px-4 py-3 text-muted">{{ row.match.round }}</td>
                              <td class="px-4 py-3">
                                <a
                                  [routerLink]="['/jogo', row.match.id]"
                                  class="flex items-center gap-2 font-medium text-heading hover:text-brand-600 dark:hover:text-brand-400"
                                >
                                  <sc-team-crest [team]="row.opponent" [size]="22" />
                                  <span class="min-w-0 truncate">{{ row.opponent?.name ?? '—' }}</span>
                                </a>
                              </td>
                              <td class="px-3 py-3 text-center font-medium text-body">{{ row.goals }}</td>
                              <td class="px-3 py-3 text-center font-medium text-body">{{ row.assists }}</td>
                              <td class="px-3 py-3">
                                <div class="flex items-center justify-center gap-1">
                                  @for (i of row.yellows; track $index) {
                                    <sc-card-icon kind="amarelo" [size]="13" />
                                  }
                                  @for (i of row.reds; track $index) {
                                    <sc-card-icon kind="vermelho" [size]="13" />
                                  }
                                  @if (row.noCards) {
                                    <span class="text-xs text-muted">—</span>
                                  }
                                </div>
                              </td>
                              <td class="px-4 py-3 text-xs text-muted">
                                {{
                                  row.started
                                    ? t('player.started')
                                    : t('player.cameOn', { minute: row.cameOnMinute })
                                }}
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  } @else {
                    <app-empty-state icon="calendar" [title]="t('player.historyEmpty')" />
                  }
                </div>
              </div>
            </div>
          </div>
        </div>
      } @else {
        <div class="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
          <app-empty-state
            icon="shirt"
            [title]="t('player.notFound')"
            [description]="t('player.notFoundText')"
          >
            <a
              routerLink="/elenco"
              class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('player.back') }}
            </a>
          </app-empty-state>
        </div>
      }
    </ng-container>
  `,
})
export class PlayerComponent {
  readonly slug = input('');

  protected store = inject(ClubService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected pl = usePlural();
  protected season = SEASON;
  private now = Date.now();

  protected player = computed(() => playerBySlug(this.store.players(), this.slug()));

  constructor() {
    // O título usa o nome do atleta, que só existe depois de a rota ligar o input.
    effect(() => {
      const player = this.player();
      setLiteralTitle(player ? player.name : this.transloco.translate('player.notFound'));
    });
  }

  protected cover = computed(() => scImage(this.player()?.photoSeed ?? '', 1600, 700));
  protected portrait = computed(() => scImage(this.player()?.photoSeed ?? '', 320, 320));
  protected age = computed(() => (this.player() ? ageOf(this.player()!.birthAt, this.now) : 0));

  protected seasonStats = computed(() => {
    const player = this.player();
    if (!player) return null;
    return playerSeason(this.store.events(), this.store.matches(), this.store.lineups(), player.id, PLAYED_ROUNDS);
  });

  protected tally = computed(() => {
    const player = this.player();
    if (!player) return null;
    return cardTally(this.store.events(), this.store.matches(), this.store.rules(), player.id, PLAYED_ROUNDS);
  });

  protected blocked = computed(() => {
    const player = this.player();
    const upcoming = nextMatch(this.store.matches());
    if (!player || !upcoming) return undefined;
    return unavailable([player], this.store.events(), this.store.matches(), this.store.rules(), upcoming.round)[0];
  });

  protected profile = computed(() => {
    const player = this.player();
    const lang = this.lang();
    if (!player) return [];
    return [
      { label: this.transloco.translate('player.born'), value: formatDate(player.birthAt, lang) },
      { label: this.transloco.translate('player.since'), value: formatDate(player.since, lang) },
      { label: this.transloco.translate('player.foot'), value: this.transloco.translate(`foot.${player.foot}`) },
      { label: this.transloco.translate('player.height'), value: `${player.height} cm` },
      { label: this.transloco.translate('player.weight'), value: `${player.weight} kg` },
    ];
  });

  protected stats = computed(() => {
    const season = this.seasonStats();
    if (!season) return [];
    return [
      { label: this.transloco.translate('squad.matches'), value: season.matches },
      { label: this.transloco.translate('squad.goals'), value: season.goals },
      { label: this.transloco.translate('squad.assists'), value: season.assists },
      { label: this.transloco.translate('player.minutes'), value: season.minutes },
    ];
  });

  protected history = computed<HistoryRow[]>(() => {
    const player = this.player();
    if (!player) return [];
    const teams = this.store.teams();
    const events = this.store.events();
    const lineups = this.store.lineups();

    return playedMatches(this.store.matches(), PLAYED_ROUNDS)
      .map((match): HistoryRow | null => {
        const lineup = lineupOf(lineups, match.id);
        const own = eventsOfMatch(events, match.id).filter((event) => event.playerId === player.id);
        const started = lineup?.starters.some((slot) => slot.playerId === player.id) ?? false;
        const cameOn = own.find((event) => event.kind === 'entra');
        if (!started && !cameOn) return null;
        const yellow = own.filter((event) => event.kind === 'amarelo').length;
        const red = own.filter((event) => event.kind === 'vermelho' || event.kind === 'vermelho-direto').length;
        return {
          match,
          opponent: teamById(teams, match.opponentId),
          started,
          cameOnMinute: cameOn?.minute ?? 0,
          goals: own.filter((event) => event.kind === 'gol').length,
          assists: own.filter((event) => event.kind === 'assistencia').length,
          yellows: Array.from({ length: yellow }, (_, i) => i),
          reds: Array.from({ length: red }, (_, i) => i),
          noCards: yellow + red === 0,
        };
      })
      .filter((row): row is HistoryRow => row !== null)
      .reverse();
  });

  protected cardEvents = computed<CardRow[]>(() => {
    const player = this.player();
    if (!player) return [];
    const events = this.store.events();
    return playedMatches(this.store.matches(), PLAYED_ROUNDS)
      .flatMap((match) =>
        eventsOfMatch(events, match.id)
          .filter(
            (event) =>
              event.playerId === player.id &&
              (event.kind === 'amarelo' || event.kind === 'vermelho' || event.kind === 'vermelho-direto')
          )
          .map((event) => ({
            event,
            round: match.round,
            kind: event.kind as 'amarelo' | 'vermelho' | 'vermelho-direto',
          }))
      )
      .reverse();
  });
}
