import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import type { ApexOptions } from 'apexcharts';
import { ClubService } from '@app/core/services/club.service';
import { PLAYED_ROUNDS } from '@app/core/data/mock';
import {
  activeMembers,
  delinquentMembers,
  nextMatch,
  playerById,
  pointsByRound,
  record,
  seasonCards,
  teamById,
  topScorers,
  unavailable,
  upcomingEvents,
  winRate,
} from '@app/core/data/query';
import type { Player, ScorerRow, Unavailable } from '@app/core/data/types';
import { formatDate, formatNumber, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { ApexChartComponent } from '@app/components/ui/apex-chart.component';
import { KpiCardComponent } from '@app/components/sc/kpi-card.component';
import { PlayerChipComponent } from '@app/components/sc/player-chip.component';
import { CardIconComponent } from '@app/components/sc/card-icon.component';

interface MissingView {
  row: Unavailable;
  player: Player;
  note: string;
}

interface ScorerView {
  row: ScorerRow;
  player: Player;
}

/** "YYYY-MM-DD" de um instante — o "agora" chega resolvido de fora. */
function dayKey(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    IconComponent,
    ApexChartComponent,
    KpiCardComponent,
    PlayerChipComponent,
    CardIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('dashboard.title')" [subtitle]="t('dashboard.subtitle')" />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <sc-kpi-card
          icon="trending-up"
          accent="brand"
          [title]="t('dashboard.kpi.winRate')"
          [value]="rateLabel()"
          [hint]="
            t('dashboard.kpi.winRateHint', {
              won: results().won,
              drawn: results().drawn,
              lost: results().lost,
              played: played()
            })
          "
        />
        <sc-kpi-card
          icon="users"
          accent="success"
          [title]="t('dashboard.kpi.members')"
          [value]="activeLabel()"
          [hint]="t('dashboard.kpi.membersHint', { total: store.members().length })"
        />
        <sc-kpi-card
          icon="wallet"
          accent="error"
          [title]="t('dashboard.kpi.delinquency')"
          [value]="delinquencyLabel()"
          [hint]="pl('dashboard.kpi.delinquencyHint', late().length) | transloco: { count: late().length }"
        />
        <sc-kpi-card
          icon="calendar"
          accent="warning"
          [title]="t('dashboard.kpi.nextMatch')"
          [value]="opponent()?.shortName ?? '—'"
          [hint]="nextMatchHint()"
        />
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <!-- ---- Pontos por rodada ---- -->
        <div class="surface-card rounded-2xl border p-5 lg:p-6">
          <div class="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 class="text-base font-semibold text-heading">{{ t('dashboard.chart.title') }}</h2>
              <p class="mt-0.5 text-xs text-muted">
                {{ pl('dashboard.chart.hint', played()) | transloco: { count: played() } }}
              </p>
            </div>
          </div>
          <div class="mt-4">
            <app-apex-chart type="area" [height]="300" [series]="chartSeries()" [options]="chartOptions()" />
          </div>
        </div>

        <!-- ---- Desfalques ---- -->
        <div class="surface-card flex flex-col rounded-2xl border p-5 lg:p-6">
          <div>
            <h2 class="text-base font-semibold text-heading">
              {{ t('dashboard.missing.title', { round: upcoming()?.round ?? 0 }) }}
            </h2>
            <p class="mt-0.5 text-xs text-muted">{{ t('dashboard.missing.subtitle') }}</p>
          </div>

          @if (missing().length) {
            <ul class="mt-4 flex-1 space-y-1">
              @for (view of missing(); track view.player.id) {
                <li class="rounded-lg border border-themed p-2">
                  <sc-player-chip [player]="view.player" [note]="view.note" />
                  @if (view.row.rounds?.length) {
                    <p class="px-2 pb-1 text-[11px] text-error-500">
                      {{
                        pl('lineup.roundsLeft', view.row.rounds!.length)
                          | transloco: { count: view.row.rounds!.length }
                      }}
                    </p>
                  } @else if (view.row.detail) {
                    <p class="truncate px-2 pb-1 text-[11px] text-muted">{{ view.row.detail }}</p>
                  }
                </li>
              }
            </ul>
          } @else {
            <p class="mt-4 flex-1 text-sm text-muted">{{ t('dashboard.missing.empty') }}</p>
          }

          <a
            routerLink="/app/escalacao"
            class="focus-ring mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            <app-icon name="field" [size]="16" />
            {{ t('dashboard.missing.open') }}
          </a>
        </div>
      </div>

      <div class="mt-6 grid gap-6 lg:grid-cols-2">
        <!-- ---- Artilharia ---- -->
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="flex items-center justify-between gap-3 border-b border-themed px-5 py-4">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.scorers.title') }}</h2>
            <a
              routerLink="/app/campeonato"
              class="inline-flex items-center gap-1 text-xs font-medium text-brand-500 hover:text-brand-600"
            >
              {{ t('common.viewAll') }}
              <app-icon name="arrow-right" [size]="13" />
            </a>
          </div>

          @if (scorers().length) {
            <ul class="divide-y divide-themed">
              @for (view of scorers(); track view.player.id) {
                <li class="flex items-center gap-3 px-4 py-2">
                  <div class="min-w-0 flex-1">
                    <sc-player-chip [player]="view.player" [photo]="true" />
                  </div>
                  <div class="shrink-0 text-right">
                    <p class="text-sm font-bold text-heading">{{ view.row.goals }}</p>
                    <p class="text-[11px] text-muted">{{ t('championship.scorers.goals') }}</p>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <p class="px-5 py-8 text-center text-sm text-muted">{{ t('dashboard.scorers.empty') }}</p>
          }
        </div>

        <!-- ---- Próximos compromissos ---- -->
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="flex items-center justify-between gap-3 border-b border-themed px-5 py-4">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.upcoming.title') }}</h2>
            <a
              routerLink="/app/partidas"
              class="inline-flex items-center gap-1 text-xs font-medium text-brand-500 hover:text-brand-600"
            >
              {{ t('common.viewAll') }}
              <app-icon name="arrow-right" [size]="13" />
            </a>
          </div>

          @if (agenda().length) {
            <ul class="divide-y divide-themed">
              @for (event of agenda(); track event.id) {
                <li class="flex items-center gap-3 px-5 py-3">
                  <span
                    class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/15"
                  >
                    <app-icon [name]="event.kind === 'jogo' ? 'ball' : 'calendar'" [size]="16" />
                  </span>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium text-heading">{{ event.title }}</p>
                    <p class="truncate text-xs text-muted">
                      {{ dayLabel(event.date) }} · {{ event.from }} · {{ event.place }}
                    </p>
                  </div>
                  <span class="shrink-0 text-[11px] uppercase tracking-wide text-muted">
                    {{ t('clubEvent.' + event.kind) }}
                  </span>
                </li>
              }
            </ul>
          } @else {
            <p class="px-5 py-8 text-center text-sm text-muted">{{ t('dashboard.upcoming.empty') }}</p>
          }
        </div>
      </div>

      <!-- ---- Disciplina do elenco ---- -->
      <div class="surface-card mt-6 flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl border p-5">
        <span class="inline-flex items-center gap-2 text-sm text-muted">
          <sc-card-icon kind="amarelo" [size]="16" />
          {{ t('squad.cards') }}:
          <strong class="text-heading">{{ cards().yellows }}</strong>
        </span>
        <span class="inline-flex items-center gap-2 text-sm text-muted">
          <sc-card-icon kind="vermelho" [size]="16" />
          <strong class="text-heading">{{ cards().reds }}</strong>
        </span>
        <span class="inline-flex items-center gap-2 text-sm text-muted">
          <app-icon name="shirt" [size]="16" />
          {{ pl('common.playersCount', squadSize()) | transloco: { count: squadSize() } }}
        </span>
        <span class="inline-flex items-center gap-2 text-sm text-muted">
          <app-icon name="ball" [size]="16" />
          {{ pl('common.matchesCount', played()) | transloco: { count: played() } }}
        </span>
      </div>
    </div>
  `,
})
export class DashboardComponent {
  protected store = inject(ClubService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected pl = usePlural();
  /** "Agora" resolvido uma vez e repassado: inadimplência e agenda usam o mesmo instante. */
  private now = Date.now();

  constructor() {
    usePageTitle('dashboard.title');
  }

  protected upcoming = computed(() => nextMatch(this.store.matches()));
  protected opponent = computed(() => {
    const match = this.upcoming();
    return match ? teamById(this.store.teams(), match.opponentId) : undefined;
  });

  protected results = computed(() => record(this.store.matches(), PLAYED_ROUNDS));
  protected played = computed(() => this.results().won + this.results().drawn + this.results().lost);
  protected squadSize = computed(() => this.store.players().length);

  private active = computed(() => activeMembers(this.store.members()));
  protected late = computed(() =>
    delinquentMembers(this.store.members(), this.store.dues(), this.now, this.store.rules().blockAfterDaysLate)
  );

  protected rateLabel = computed(() => formatPercent(winRate(this.store.matches(), PLAYED_ROUNDS), this.lang()));
  protected activeLabel = computed(() => formatNumber(this.active().length, this.lang()));
  protected delinquencyLabel = computed(() =>
    formatPercent(this.active().length ? this.late().length / this.active().length : 0, this.lang())
  );
  protected nextMatchHint = computed(() => {
    const match = this.upcoming();
    if (!match) return undefined;
    return this.transloco.translate('dashboard.kpi.nextMatchHint', {
      round: match.round,
      date: formatDate(match.date, this.lang()),
    });
  });

  protected missing = computed<MissingView[]>(() => {
    const upcoming = this.upcoming();
    if (!upcoming) return [];
    const players = this.store.players();
    return unavailable(players, this.store.events(), this.store.matches(), this.store.rules(), upcoming.round)
      .map((row) => {
        const player = playerById(players, row.playerId);
        if (!player) return null;
        const reason = this.transloco.translate(`lineup.reason.${row.reason}`);
        const cause = row.cause ? ` · ${this.transloco.translate(`lineup.cause.${row.cause}`)}` : '';
        return { row, player, note: `${reason}${cause}` };
      })
      .filter((v): v is MissingView => v !== null);
  });

  protected scorers = computed<ScorerView[]>(() => {
    const players = this.store.players();
    return topScorers(this.store.events(), this.store.matches(), this.store.lineups(), PLAYED_ROUNDS, 5)
      .map((row) => {
        const player = playerById(players, row.playerId);
        return player ? { row, player } : null;
      })
      .filter((v): v is ScorerView => v !== null);
  });

  protected agenda = computed(() => upcomingEvents(this.store.clubEvents(), dayKey(this.now), 5));
  protected cards = computed(() => seasonCards(this.store.events()));

  private series = computed(() => pointsByRound(this.store.matches(), PLAYED_ROUNDS));

  protected chartSeries = computed(() => [
    { name: this.transloco.translate('dashboard.chart.series'), data: this.series().map((point) => point.value) },
  ]);

  protected chartOptions = computed<ApexOptions>(() => ({
    chart: { type: 'area', sparkline: { enabled: false } },
    colors: ['#0f9d58'],
    fill: { type: 'gradient', gradient: { opacityFrom: 0.35, opacityTo: 0.02 } },
    xaxis: {
      categories: this.series().map((point) => point.label),
      title: { text: this.transloco.translate('common.round') },
    },
    yaxis: { labels: { formatter: (value: number) => String(Math.round(value)) } },
    markers: { size: 3 },
  }));

  protected dayLabel = (date: string) => formatDate(`${date}T12:00:00`, this.lang());
}
