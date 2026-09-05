import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { CLUB_TEAM_ID, PLAYED_ROUNDS, SEASON, TOTAL_ROUNDS } from '@app/core/data/mock';
import { roundFixtures, standings, teamById } from '@app/core/data/query';
import type { Team } from '@app/core/data/types';
import { usePlural } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { StandingsTableComponent } from '@app/components/sc/standings-table.component';
import { TeamCrestComponent } from '@app/components/sc/team-crest.component';

interface FixtureView {
  key: string;
  home?: Team;
  away?: Team;
  homeGoals: number | null;
  awayGoals: number | null;
  played: boolean;
  isClub: boolean;
  matchId?: number;
}

@Component({
  selector: 'app-standings-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, TabsComponent, StandingsTableComponent, TeamCrestComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-8">
        <h1 class="text-title-sm font-bold text-heading">{{ t('standings.title') }}</h1>
        <p class="mt-1 text-sm text-muted">
          {{ pl('standings.subtitle', playedRounds) | transloco: { season: season, count: playedRounds } }}
        </p>
      </header>

      <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
        @if (tab() === 0) {
          <div class="space-y-4">
            <sc-standings-table [rows]="rows()" [teams]="store.teams()" />
          </div>
        } @else {
          <div class="space-y-5">
            <div class="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              @for (item of rounds; track item) {
                <button
                  type="button"
                  (click)="round.set(item)"
                  [class]="
                    'h-9 w-9 shrink-0 rounded-lg border text-sm font-medium transition ' +
                    (item === round()
                      ? 'border-brand-500 bg-brand-500 text-white'
                      : item <= playedRounds
                        ? 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800'
                        : 'border-dashed border-themed text-muted')
                  "
                >
                  {{ item }}
                </button>
              }
            </div>

            <div class="surface-card divide-y divide-themed overflow-hidden rounded-2xl border">
              <p class="px-5 py-3 text-sm font-semibold text-heading">
                {{ t('standings.roundLabel', { round: round() }) }}
              </p>
              @for (fixture of fixtures(); track fixture.key) {
                @if (fixture.matchId) {
                  <a
                    [routerLink]="['/jogo', fixture.matchId]"
                    class="block transition hover:bg-gray-50 dark:hover:bg-white/5"
                  >
                    <div
                      [class]="
                        'flex items-center gap-3 px-5 py-3 ' + (fixture.isClub ? 'bg-brand-50/60 dark:bg-brand-500/10' : '')
                      "
                    >
                      <div class="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
                        <span class="min-w-0 truncate text-sm font-medium text-body">{{ fixture.home?.name ?? '—' }}</span>
                        <sc-team-crest [team]="fixture.home" [size]="26" />
                      </div>
                      <div class="w-20 shrink-0 text-center">
                        @if (fixture.played) {
                          <span class="text-base font-bold text-heading">
                            {{ fixture.homeGoals }} × {{ fixture.awayGoals }}
                          </span>
                        } @else {
                          <span class="text-xs text-muted">{{ t('standings.notPlayed') }}</span>
                        }
                      </div>
                      <div class="flex min-w-0 flex-1 items-center gap-2">
                        <sc-team-crest [team]="fixture.away" [size]="26" />
                        <span class="min-w-0 truncate text-sm font-medium text-body">{{ fixture.away?.name ?? '—' }}</span>
                      </div>
                    </div>
                  </a>
                } @else {
                  <div
                    [class]="
                      'flex items-center gap-3 px-5 py-3 ' + (fixture.isClub ? 'bg-brand-50/60 dark:bg-brand-500/10' : '')
                    "
                  >
                    <div class="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
                      <span class="min-w-0 truncate text-sm font-medium text-body">{{ fixture.home?.name ?? '—' }}</span>
                      <sc-team-crest [team]="fixture.home" [size]="26" />
                    </div>
                    <div class="w-20 shrink-0 text-center">
                      @if (fixture.played) {
                        <span class="text-base font-bold text-heading">
                          {{ fixture.homeGoals }} × {{ fixture.awayGoals }}
                        </span>
                      } @else {
                        <span class="text-xs text-muted">{{ t('standings.notPlayed') }}</span>
                      }
                    </div>
                    <div class="flex min-w-0 flex-1 items-center gap-2">
                      <sc-team-crest [team]="fixture.away" [size]="26" />
                      <span class="min-w-0 truncate text-sm font-medium text-body">{{ fixture.away?.name ?? '—' }}</span>
                    </div>
                  </div>
                }
              }
            </div>

            <div class="surface-card rounded-2xl border p-4">
              <p class="text-sm font-semibold text-heading">{{ t('standings.legendTitle') }}</p>
              <p class="mt-1 text-xs text-muted">{{ t('standings.legend') }}</p>
            </div>
          </div>
        }
      </app-tabs>

      <div class="mt-8 flex flex-wrap items-center gap-3">
        <a
          routerLink="/calendario"
          class="inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          <app-icon name="calendar" [size]="16" />
          {{ t('calendar.title') }}
        </a>
        <a
          routerLink="/elenco"
          class="inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          <app-icon name="shirt" [size]="16" />
          {{ t('squad.title') }}
        </a>
      </div>
    </div>
  `,
})
export class StandingsComponent {
  protected store = inject(ClubService);
  private transloco = inject(TranslocoService);

  protected pl = usePlural();
  protected playedRounds = PLAYED_ROUNDS;
  protected season = SEASON;
  protected rounds = Array.from({ length: TOTAL_ROUNDS }, (_, i) => i + 1);

  protected tab = signal(0);
  protected round = signal(PLAYED_ROUNDS);

  constructor() {
    usePageTitle('standings.title');
  }

  protected tabs = computed<TabItem[]>(() => [
    { label: this.transloco.translate('standings.tabTable'), icon: 'list' },
    { label: this.transloco.translate('standings.tabRounds'), icon: 'calendar' },
  ]);

  protected rows = computed(() =>
    standings(this.store.teams(), this.store.matches(), this.store.leagueMatches(), PLAYED_ROUNDS)
  );

  protected fixtures = computed<FixtureView[]>(() => {
    const teams = this.store.teams();
    return roundFixtures(this.store.matches(), this.store.leagueMatches(), this.round()).map((fixture, index) => ({
      key: `${fixture.homeId}-${fixture.awayId}-${index}`,
      home: teamById(teams, fixture.homeId),
      away: teamById(teams, fixture.awayId),
      homeGoals: fixture.homeGoals,
      awayGoals: fixture.awayGoals,
      played: fixture.homeGoals !== null && fixture.awayGoals !== null,
      isClub: fixture.homeId === CLUB_TEAM_ID || fixture.awayId === CLUB_TEAM_ID,
      matchId: fixture.matchId,
    }));
  });
}
