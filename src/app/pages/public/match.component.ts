import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { scImage } from '@app/core/data/mock';
import {
  derivedScore,
  eventsOfMatch,
  formationSlots,
  lineupOf,
  matchById,
  matchStats,
  playerById,
  teamById,
} from '@app/core/data/query';
import type { MatchEvent, Player } from '@app/core/data/types';
import { formatDate, formatTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { setLiteralTitle } from '@app/core/page-title';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { ScoreBoardComponent } from '@app/components/sc/score-board.component';
import { PitchLineupComponent } from '@app/components/sc/pitch-lineup.component';
import { PlayerChipComponent } from '@app/components/sc/player-chip.component';
import { MatchTimelineComponent } from '@app/components/sc/match-timeline.component';
import { CardIconComponent } from '@app/components/sc/card-icon.component';
import { MatchStatusPillComponent } from '@app/components/sc/status-pill.component';

interface CardRow {
  event: MatchEvent;
  kind: 'amarelo' | 'vermelho' | 'vermelho-direto';
  player?: Player;
}

@Component({
  selector: 'app-match-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    IconComponent,
    EmptyStateComponent,
    ScoreBoardComponent,
    PitchLineupComponent,
    PlayerChipComponent,
    MatchTimelineComponent,
    CardIconComponent,
    MatchStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (match(); as match) {
        <div>
          <!-- ---- Placar ---- -->
          <section class="relative isolate overflow-hidden border-b border-themed">
            <img [src]="cover()" alt="" class="absolute inset-0 h-full w-full object-cover" />
            <div class="absolute inset-0 bg-gray-900/85"></div>

            <div class="relative mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
              <a routerLink="/tabela" class="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white">
                <app-icon name="chevron-left" [size]="16" />
                {{ t('standings.title') }}
              </a>

              <div class="mt-8">
                <sc-score-board
                  [match]="match"
                  [teams]="store.teams()"
                  size="lg"
                  [onDark]="true"
                  [score]="shownScore()"
                />
              </div>

              <div class="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-white/70">
                <sc-match-status-pill [status]="match.status" />
                <span class="inline-flex items-center gap-1.5">
                  <app-icon name="calendar" [size]="14" />
                  {{ dateLabel() }} · {{ timeLabel() }}
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <app-icon name="map-pin" [size]="14" />
                  {{ match.field }}
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <app-icon name="home" [size]="14" />
                  {{ t('venue.' + match.venue) }}
                </span>
              </div>

              @if (match.status === 'agendada') {
                <p class="mt-4 text-center text-sm text-white/80">
                  {{ t('match.scheduledFor', { date: dateLabel() + ' · ' + timeLabel() }) }}
                </p>
              }
              @if (match.status === 'adiada') {
                <p class="mt-4 text-center text-sm text-warning-300">{{ t('match.postponed') }}</p>
              }
            </div>
          </section>

          <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div class="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
              <!-- ---- Escalações ---- -->
              <div class="space-y-6">
                <div class="surface-card rounded-2xl border p-6">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <h2 class="text-base font-semibold text-heading">{{ t('match.ourLineup') }}</h2>
                    @if (lineup(); as lineup) {
                      <span class="text-xs text-muted">{{
                        t('match.formation', { formation: lineup.formation })
                      }}</span>
                    }
                  </div>

                  @if (lineup(); as lineup) {
                    @if (lineup.starters.length) {
                      <div class="mx-auto mt-5 max-w-sm">
                        <sc-pitch-lineup
                          [formation]="lineup.formation"
                          [slots]="slots()"
                          [starters]="lineup.starters"
                          [players]="store.players()"
                          [readOnly]="true"
                        />
                      </div>
                    } @else {
                      <p class="mt-4 text-sm text-muted">{{ t('common.empty') }}</p>
                    }

                    @if (bench().length > 0) {
                      <div class="mt-6">
                        <h3 class="text-sm font-semibold text-heading">{{ t('match.bench') }}</h3>
                        <ul class="mt-2 grid gap-1 sm:grid-cols-2">
                          @for (player of bench(); track player.id) {
                            <li><sc-player-chip [player]="player" /></li>
                          }
                        </ul>
                      </div>
                    }
                  } @else {
                    <p class="mt-4 text-sm text-muted">{{ t('common.empty') }}</p>
                  }
                </div>

                @if (lineup(); as lineup) {
                  @if (lineup.opponentStarters.length > 0) {
                    <div class="surface-card rounded-2xl border p-6">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <h2 class="text-base font-semibold text-heading">
                          {{ t('match.opponentLineup', { team: opponent()?.name ?? '—' }) }}
                        </h2>
                        <span class="text-xs text-muted">
                          {{ t('match.formation', { formation: lineup.opponentFormation }) }}
                        </span>
                      </div>
                      <ul class="mt-4 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                        @for (starter of lineup.opponentStarters; track starter.slot) {
                          <li
                            class="flex items-center justify-between gap-3 border-b border-themed py-2 text-sm last:border-0"
                          >
                            <span class="min-w-0 truncate text-body">{{ starter.name }}</span>
                            <span class="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted">
                              {{ starter.slot }}
                            </span>
                          </li>
                        }
                      </ul>
                    </div>
                  }
                }
              </div>

              <!-- ---- Súmula ---- -->
              <div class="space-y-6">
                @if (match.status === 'encerrada') {
                  <div class="grid grid-cols-3 gap-4">
                    @for (item of summaryTiles(); track item.label) {
                      <div class="surface-card rounded-2xl border p-4 text-center">
                        <app-icon [name]="item.icon" [size]="18" class="mx-auto text-brand-500" />
                        <p class="mt-2 text-xl font-bold text-heading">{{ item.value }}</p>
                        <p class="text-[11px] text-muted">{{ item.label }}</p>
                      </div>
                    }
                  </div>
                }

                <div class="surface-card rounded-2xl border p-6">
                  <h2 class="text-base font-semibold text-heading">{{ t('match.timeline') }}</h2>
                  @if (timeline().length) {
                    <div class="mt-5">
                      <sc-match-timeline
                        [events]="timeline()"
                        [players]="store.players()"
                        [opponentName]="opponent()?.name ?? '—'"
                      />
                    </div>
                  } @else {
                    <p class="mt-4 text-sm text-muted">{{ t('match.timelineEmpty') }}</p>
                  }
                </div>

                @if (cards().length > 0) {
                  <div class="surface-card rounded-2xl border p-6">
                    <h2 class="text-base font-semibold text-heading">{{ t('match.cards') }}</h2>
                    <ul class="mt-4 space-y-2 text-sm">
                      @for (row of cards(); track row.event.id) {
                        <li class="flex items-center gap-2.5 border-b border-themed pb-2 last:border-0">
                          <sc-card-icon [kind]="row.kind" [size]="15" />
                          <span class="font-mono text-xs text-muted">{{ row.event.minute }}&rsquo;</span>
                          <span class="min-w-0 flex-1 truncate text-body">
                            {{ row.player ? row.player.name : t('match.opponentPlayer') }}
                          </span>
                          @if (row.event.note) {
                            <span class="shrink-0 truncate text-xs text-muted">{{ row.event.note }}</span>
                          }
                        </li>
                      }
                    </ul>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
      } @else {
        <div class="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
          <app-empty-state icon="ball" [title]="t('match.notFound')" [description]="t('match.notFoundText')">
            <a
              routerLink="/calendario"
              class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('match.back') }}
            </a>
          </app-empty-state>
        </div>
      }
    </ng-container>
  `,
})
export class MatchComponent {
  readonly id = input('');

  protected store = inject(ClubService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected match = computed(() => matchById(this.store.matches(), Number(this.id())));

  constructor() {
    effect(() => {
      const match = this.match();
      setLiteralTitle(
        match
          ? this.transloco.translate('standings.roundLabel', { round: match.round })
          : this.transloco.translate('match.notFound')
      );
    });
  }

  protected cover = computed(() => scImage(`partida-${this.match()?.id ?? 0}`, 1600, 700));
  protected opponent = computed(() => {
    const match = this.match();
    return match ? teamById(this.store.teams(), match.opponentId) : undefined;
  });
  protected lineup = computed(() => {
    const match = this.match();
    return match ? lineupOf(this.store.lineups(), match.id) : undefined;
  });
  protected slots = computed(() => {
    const lineup = this.lineup();
    return lineup ? formationSlots(this.store.rules(), lineup.formation) : [];
  });
  protected bench = computed<Player[]>(() => {
    const lineup = this.lineup();
    if (!lineup) return [];
    return lineup.bench
      .map((playerId) => playerById(this.store.players(), playerId))
      .filter((p): p is Player => !!p);
  });
  protected timeline = computed(() => {
    const match = this.match();
    return match ? eventsOfMatch(this.store.events(), match.id) : [];
  });
  protected shownScore = computed(() => {
    const match = this.match();
    if (!match || match.status !== 'encerrada') return undefined;
    return derivedScore(this.store.events(), match.id);
  });

  private summary = computed(() => {
    const match = this.match();
    return match
      ? matchStats(this.store.events(), match.id)
      : { goals: [], cards: [], substitutions: [] };
  });

  protected summaryTiles = computed(() => {
    const summary = this.summary();
    return [
      { label: this.transloco.translate('match.goals'), value: summary.goals.length, icon: 'ball' },
      { label: this.transloco.translate('match.cards'), value: summary.cards.length, icon: 'flag' },
      { label: this.transloco.translate('match.substitutions'), value: summary.substitutions.length, icon: 'swap' },
    ];
  });

  protected cards = computed<CardRow[]>(() =>
    this.summary().cards.map((event) => ({
      event,
      kind: event.kind as 'amarelo' | 'vermelho' | 'vermelho-direto',
      player: event.playerId !== null ? playerById(this.store.players(), event.playerId) : undefined,
    }))
  );

  protected dateLabel = computed(() => formatDate(this.match()?.date ?? new Date().toISOString(), this.lang()));
  protected timeLabel = computed(() => formatTime(this.match()?.date ?? new Date().toISOString(), this.lang()));
}
