import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { CLUB_TEAM_ID, PLAYED_ROUNDS, SEASON, TOTAL_ROUNDS } from '@app/core/data/mock';
import { playerById, roundFixtures, standings, teamById, topScorers } from '@app/core/data/query';
import type { Player, ScorerRow, Team } from '@app/core/data/types';
import { formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { StandingsTableComponent } from '@app/components/sc/standings-table.component';
import { TeamCrestComponent } from '@app/components/sc/team-crest.component';
import { PlayerChipComponent } from '@app/components/sc/player-chip.component';

interface ScorerView {
  row: ScorerRow;
  player: Player;
  rank: number;
  average: string;
}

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
  selector: 'app-championship-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    IconComponent,
    StandingsTableComponent,
    TeamCrestComponent,
    PlayerChipComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('championship.title')"
        [subtitle]="t('championship.subtitle', { season: season })"
      />

      <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
        @switch (tab()) {
          @case (0) {
            <sc-standings-table [rows]="rows()" [teams]="store.teams()" />
          }
          @case (1) {
            @if (scorers().length) {
              <div class="surface-card overflow-hidden rounded-2xl border">
                <div class="overflow-x-auto">
                  <table class="w-full min-w-[560px] text-left text-sm">
                    <thead>
                      <tr class="border-b border-themed text-xs uppercase tracking-wide text-muted">
                        <th class="px-4 py-3 text-center font-medium">#</th>
                        <th class="px-4 py-3 font-medium">{{ t('championship.scorers.player') }}</th>
                        <th class="px-3 py-3 text-center font-medium">{{ t('championship.scorers.goals') }}</th>
                        <th class="px-3 py-3 text-center font-medium">{{ t('championship.scorers.assists') }}</th>
                        <th class="px-3 py-3 text-center font-medium">{{ t('championship.scorers.matches') }}</th>
                        <th class="px-3 py-3 text-center font-medium">{{ t('championship.scorers.average') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (view of scorers(); track view.player.id) {
                        <tr class="border-b border-themed last:border-0">
                          <td class="px-4 py-2 text-center text-xs font-semibold text-muted">{{ view.rank }}</td>
                          <td class="px-2 py-2">
                            <a [routerLink]="['/jogador', view.player.slug]" class="block">
                              <sc-player-chip [player]="view.player" [photo]="true" />
                            </a>
                          </td>
                          <td class="px-3 py-2 text-center text-base font-bold text-heading">{{ view.row.goals }}</td>
                          <td class="px-3 py-2 text-center text-muted">{{ view.row.assists }}</td>
                          <td class="px-3 py-2 text-center text-muted">{{ view.row.matches }}</td>
                          <td class="px-3 py-2 text-center text-muted">{{ view.average }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            } @else {
              <p class="surface-card rounded-2xl border px-5 py-10 text-center text-sm text-muted">
                {{ t('championship.scorers.empty') }}
              </p>
            }
          }
          @default {
            <div class="space-y-5">
              <label class="flex items-center gap-2 text-sm text-muted">
                <span class="whitespace-nowrap">{{ t('championship.roundSelect') }}</span>
                <select
                  [ngModel]="round()"
                  (ngModelChange)="round.set(+$event)"
                  class="focus-ring rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
                >
                  @for (item of allRounds; track item) {
                    <option [value]="item">{{ t('standings.roundLabel', { round: item }) }}</option>
                  }
                </select>
              </label>

              <div class="surface-card divide-y divide-themed overflow-hidden rounded-2xl border">
                @for (fixture of fixtures(); track fixture.key) {
                  <div
                    [class]="
                      'flex items-center gap-3 px-5 py-3 ' + (fixture.isClub ? 'bg-brand-50/60 dark:bg-brand-500/10' : '')
                    "
                  >
                    <div class="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
                      <span class="min-w-0 truncate text-sm font-medium text-body">{{ fixture.home?.name ?? '—' }}</span>
                      <sc-team-crest [team]="fixture.home" [size]="26" />
                    </div>
                    <div class="w-24 shrink-0 text-center">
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
                    @if (fixture.matchId) {
                      <a
                        [routerLink]="['/app/sumula', fixture.matchId]"
                        [title]="t('matches.openSheet')"
                        class="shrink-0 rounded-lg p-1.5 text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-white/10"
                      >
                        <app-icon name="clipboard" [size]="16" />
                      </a>
                    }
                  </div>
                }
              </div>
            </div>
          }
        }
      </app-tabs>
    </div>
  `,
})
export class ChampionshipComponent {
  protected store = inject(ClubService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected season = SEASON;
  protected allRounds = Array.from({ length: TOTAL_ROUNDS }, (_, i) => i + 1);

  protected tab = signal(0);
  protected round = signal(PLAYED_ROUNDS);

  constructor() {
    usePageTitle('championship.title');
  }

  protected tabs = computed<TabItem[]>(() => [
    { label: this.transloco.translate('championship.tabTable'), icon: 'list' },
    { label: this.transloco.translate('championship.tabScorers'), icon: 'ball' },
    { label: this.transloco.translate('championship.tabRounds'), icon: 'calendar' },
  ]);

  protected rows = computed(() =>
    standings(this.store.teams(), this.store.matches(), this.store.leagueMatches(), PLAYED_ROUNDS)
  );

  protected scorers = computed<ScorerView[]>(() => {
    const lang = this.lang();
    const players = this.store.players();
    return topScorers(this.store.events(), this.store.matches(), this.store.lineups(), PLAYED_ROUNDS, 20)
      .map((row, index) => {
        const player = playerById(players, row.playerId);
        if (!player) return null;
        return {
          row,
          player,
          rank: index + 1,
          average: formatNumber(row.matches ? Math.round((row.goals / row.matches) * 100) / 100 : 0, lang),
        };
      })
      .filter((v): v is ScorerView => v !== null);
  });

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
