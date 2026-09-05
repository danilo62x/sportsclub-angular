import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { NowService } from '@app/core/services/now.service';
import { PLAYED_ROUNDS, SEASON, scImage } from '@app/core/data/mock';
import {
  activeMembers,
  lastResult,
  nextMatch,
  playerById,
  playerSeason,
  standings,
  teamById,
  timeLeft,
  topScorers,
  winRate,
} from '@app/core/data/query';
import type { Player, ScorerRow } from '@app/core/data/types';
import { formatDate, formatNumber, formatPercent, formatTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { ScoreBoardComponent } from '@app/components/sc/score-board.component';
import { StandingsTableComponent } from '@app/components/sc/standings-table.component';
import { PositionBadgeComponent } from '@app/components/sc/position-badge.component';
import { TeamCrestComponent } from '@app/components/sc/team-crest.component';

interface ScorerView {
  row: ScorerRow;
  player: Player;
  photo: string;
  matches: number;
}

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    IconComponent,
    EmptyStateComponent,
    ScoreBoardComponent,
    StandingsTableComponent,
    PositionBadgeComponent,
    TeamCrestComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <!-- ---- Hero com a próxima partida ---- -->
      <section class="relative isolate overflow-hidden border-b border-themed">
        <img [src]="heroImage" alt="" class="absolute inset-0 h-full w-full object-cover" />
        <div class="absolute inset-0 bg-gray-900/80 backdrop-blur-[2px]"></div>

        <div class="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div class="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
            <div class="min-w-0">
              <p
                class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur"
              >
                <app-icon name="trophy" [size]="13" />
                {{ t('home.hero.eyebrow') }}
              </p>
              <h1 class="mt-5 text-3xl font-bold text-white sm:text-title-md lg:text-title-lg">
                {{ t('home.hero.title') }}
              </h1>
              <p class="mt-4 max-w-2xl text-base text-white/80">{{ t('home.hero.subtitle') }}</p>

              <div class="mt-7 flex flex-wrap items-center gap-3">
                <a
                  routerLink="/socio"
                  class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <app-icon name="ticket" [size]="16" />
                  {{ t('home.hero.ctaMembership') }}
                </a>
                <a
                  routerLink="/elenco"
                  class="inline-flex h-11 items-center gap-2 rounded-lg border border-white/30 px-5 text-sm font-medium text-white transition hover:bg-white/10"
                >
                  {{ t('home.hero.ctaSquad') }}
                </a>
              </div>
            </div>

            @if (upcoming(); as match) {
              @if (countdown(); as cd) {
                <div class="min-w-0 rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur">
                  <p class="text-xs uppercase tracking-wider text-white/60">{{ t('home.hero.nextMatch') }}</p>
                  <div class="mt-4">
                    <sc-score-board [match]="match" [teams]="store.teams()" [onDark]="true" />
                  </div>

                  <div class="mt-5 grid grid-cols-4 gap-2 text-center">
                    <div class="rounded-xl bg-white/10 py-2">
                      <p class="text-xl font-bold text-white">{{ pad(cd.days) }}</p>
                      <p class="text-[10px] uppercase tracking-wide text-white/60">{{ t('home.countdown.days') }}</p>
                    </div>
                    <div class="rounded-xl bg-white/10 py-2">
                      <p class="text-xl font-bold text-white">{{ pad(cd.hours) }}</p>
                      <p class="text-[10px] uppercase tracking-wide text-white/60">{{ t('home.countdown.hours') }}</p>
                    </div>
                    <div class="rounded-xl bg-white/10 py-2">
                      <p class="text-xl font-bold text-white">{{ pad(cd.minutes) }}</p>
                      <p class="text-[10px] uppercase tracking-wide text-white/60">{{ t('home.countdown.minutes') }}</p>
                    </div>
                    <div class="rounded-xl bg-white/10 py-2">
                      <p class="text-xl font-bold text-white">{{ pad(cd.seconds) }}</p>
                      <p class="text-[10px] uppercase tracking-wide text-white/60">{{ t('home.countdown.seconds') }}</p>
                    </div>
                  </div>

                  <dl class="mt-5 space-y-2.5 text-sm">
                    <div class="flex items-center justify-between gap-3 border-t border-white/15 pt-2.5">
                      <dt class="text-white/60">{{ t('common.date') }}</dt>
                      <dd class="font-medium text-white">
                        {{ dateOf(match.date) }} · {{ timeOf(match.date) }}
                      </dd>
                    </div>
                    <div class="flex items-center justify-between gap-3 border-t border-white/15 pt-2.5">
                      <dt class="text-white/60">{{ t('home.hero.field') }}</dt>
                      <dd class="truncate font-medium text-white">{{ match.field }}</dd>
                    </div>
                    <div class="flex items-center justify-between gap-3 border-t border-white/15 pt-2.5">
                      <dt class="text-white/60">{{ t('common.opponent') }}</dt>
                      <dd class="truncate font-medium text-white">{{ opponent()?.name ?? '—' }}</dd>
                    </div>
                  </dl>
                </div>
              }
            }
          </div>
        </div>
      </section>

      <!-- ---- Último resultado + mini-tabela ---- -->
      <section class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div class="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div class="surface-card flex flex-col rounded-2xl border p-6">
            <h2 class="text-base font-semibold text-heading">{{ t('home.lastResult.title') }}</h2>
            @if (previous(); as last) {
              <p class="mt-1 text-xs text-muted">
                {{ t('home.lastResult.subtitle', { round: last.round, date: dateOf(last.date) }) }}
              </p>
              <div class="my-6 flex-1">
                <sc-score-board [match]="last" [teams]="store.teams()" size="lg" />
              </div>
              <a
                [routerLink]="['/jogo', last.id]"
                class="inline-flex items-center gap-1 text-sm font-medium text-brand-500 hover:text-brand-600"
              >
                {{ t('home.lastResult.sheet') }}
                <app-icon name="arrow-right" [size]="15" />
              </a>
            } @else {
              <app-empty-state icon="ball" [title]="t('common.empty')" />
            }
          </div>

          <div class="min-w-0">
            <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div class="min-w-0">
                <h2 class="text-title-sm font-bold text-heading">{{ t('home.table.title') }}</h2>
                <p class="mt-1 text-sm text-muted">
                  {{ pl('home.table.subtitle', playedRounds) | transloco: { count: playedRounds } }}
                </p>
              </div>
              <a
                routerLink="/tabela"
                class="inline-flex items-center gap-1 text-sm font-medium text-brand-500 hover:text-brand-600"
              >
                {{ t('home.table.full') }}
                <app-icon name="arrow-right" [size]="15" />
              </a>
            </div>
            <sc-standings-table [rows]="table()" [teams]="store.teams()" [limit]="6" [compact]="true" />
          </div>
        </div>
      </section>

      <!-- ---- Destaques do elenco ---- -->
      <section class="border-y border-themed bg-gray-50 py-14 dark:bg-gray-900/40">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div class="min-w-0">
              <h2 class="text-title-sm font-bold text-heading">{{ t('home.squad.title') }}</h2>
              <p class="mt-1 text-sm text-muted">{{ t('home.squad.subtitle') }}</p>
            </div>
            <a
              routerLink="/elenco"
              class="inline-flex items-center gap-1 text-sm font-medium text-brand-500 hover:text-brand-600"
            >
              {{ t('home.squad.all') }}
              <app-icon name="arrow-right" [size]="15" />
            </a>
          </div>

          @if (scorers().length) {
            <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              @for (view of scorers(); track view.player.id) {
                <a
                  [routerLink]="['/jogador', view.player.slug]"
                  class="surface-card group flex gap-4 rounded-2xl border p-4 transition hover:shadow-theme-md"
                >
                  <img
                    [src]="view.photo"
                    [alt]="view.player.name"
                    loading="lazy"
                    class="h-16 w-16 shrink-0 rounded-xl object-cover"
                  />
                  <div class="min-w-0 flex-1">
                    <p
                      class="truncate text-sm font-semibold text-heading transition group-hover:text-brand-600 dark:group-hover:text-brand-400"
                    >
                      {{ view.player.nickname }}
                    </p>
                    <div class="mt-1">
                      <sc-position-badge [position]="view.player.position" />
                    </div>
                    <p class="mt-1.5 truncate text-xs text-muted">
                      {{ pl('common.goalsCount', view.row.goals) | transloco: { count: view.row.goals } }} ·
                      {{ pl('common.assistsCount', view.row.assists) | transloco: { count: view.row.assists } }}
                    </p>
                    <p class="truncate text-xs text-muted">
                      {{ pl('common.matchesCount', view.matches) | transloco: { count: view.matches } }}
                    </p>
                  </div>
                </a>
              }
            </div>
          } @else {
            <div class="surface-card mt-6 rounded-2xl border">
              <app-empty-state icon="ball" [title]="t('dashboard.scorers.empty')" />
            </div>
          }

          <!-- ---- Números do clube ---- -->
          <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            @for (stat of stats(); track stat.label) {
              <div class="surface-card flex items-center gap-4 rounded-2xl border p-5">
                <span
                  class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
                >
                  <app-icon [name]="stat.icon" [size]="20" />
                </span>
                <div class="min-w-0">
                  <p class="truncate text-xl font-bold text-heading">{{ stat.value }}</p>
                  <p class="truncate text-xs text-muted">{{ stat.label }}</p>
                </div>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- ---- Chamada para sócio ---- -->
      <section class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="grid items-center gap-8 p-8 lg:grid-cols-[1.2fr_1fr] lg:p-10">
            <div class="min-w-0">
              <h2 class="text-title-sm font-bold text-heading">{{ t('home.membership.title') }}</h2>
              <p class="mt-2 max-w-xl text-sm text-muted">{{ t('home.membership.subtitle') }}</p>
              <a
                routerLink="/socio"
                class="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <app-icon name="ticket" [size]="16" />
                {{ t('home.membership.cta') }}
              </a>
            </div>
            <ul class="grid gap-3 sm:grid-cols-2">
              @for (team of rivals(); track team.id) {
                <li class="flex items-center gap-2.5 rounded-xl bg-gray-50 p-3 dark:bg-white/5">
                  <sc-team-crest [team]="team" [size]="28" />
                  <span class="min-w-0 truncate text-xs font-medium text-body">{{ team.name }}</span>
                </li>
              }
            </ul>
          </div>
          <p class="border-t border-themed px-8 py-3 text-xs text-muted lg:px-10">
            {{
              pl('standings.subtitle', playedRounds) | transloco: { season: season, count: playedRounds }
            }}
          </p>
        </div>
      </section>
    </div>
  `,
})
export class HomeComponent {
  protected store = inject(ClubService);
  private transloco = inject(TranslocoService);
  private now = inject(NowService).attach();
  private lang = activeLang();

  protected pl = usePlural();
  protected playedRounds = PLAYED_ROUNDS;
  protected season = SEASON;
  protected heroImage = scImage('arena-estadio-capa', 1600, 900);

  constructor() {
    usePageTitle();
  }

  protected upcoming = computed(() => nextMatch(this.store.matches()));
  protected previous = computed(() => lastResult(this.store.matches()));
  protected table = computed(() =>
    standings(this.store.teams(), this.store.matches(), this.store.leagueMatches(), PLAYED_ROUNDS)
  );
  protected rivals = computed(() => this.store.teams().slice(1, 7));

  protected countdown = computed(() => {
    const match = this.upcoming();
    return match ? timeLeft(match.date, this.now()) : null;
  });

  protected opponent = computed(() => {
    const match = this.upcoming();
    return match ? teamById(this.store.teams(), match.opponentId) : undefined;
  });

  protected scorers = computed<ScorerView[]>(() => {
    const events = this.store.events();
    const matches = this.store.matches();
    const lineups = this.store.lineups();
    const players = this.store.players();
    return topScorers(events, matches, lineups, PLAYED_ROUNDS, 4)
      .map((row) => {
        const player = playerById(players, row.playerId);
        if (!player) return null;
        return {
          row,
          player,
          photo: scImage(player.photoSeed, 160, 160),
          matches: playerSeason(events, matches, lineups, player.id, PLAYED_ROUNDS).matches,
        };
      })
      .filter((v): v is ScorerView => v !== null);
  });

  protected stats = computed(() => {
    const lang = this.lang();
    const clubRow = this.table().find((row) => row.teamId === 1);
    return [
      {
        icon: 'users',
        label: this.transloco.translate('home.stats.members'),
        value: formatNumber(activeMembers(this.store.members()).length, lang),
      },
      {
        icon: 'shirt',
        label: this.transloco.translate('home.stats.squad'),
        value: formatNumber(this.store.players().length, lang),
      },
      {
        icon: 'trending-up',
        label: this.transloco.translate('home.stats.winRate'),
        value: formatPercent(winRate(this.store.matches(), PLAYED_ROUNDS), lang),
      },
      {
        icon: 'ball',
        label: this.transloco.translate('home.stats.goals'),
        value: formatNumber(clubRow?.goalsFor ?? 0, lang),
      },
    ];
  });

  protected pad = (value: number) => String(value).padStart(2, '0');
  protected dateOf = (iso: string) => formatDate(iso, this.lang());
  protected timeOf = (iso: string) => formatTime(iso, this.lang());
}
