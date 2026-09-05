import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { UiService } from '@app/core/services/ui.service';
import { CLUB_TEAM_ID } from '@app/core/data/mock';
import {
  derivedScore,
  eventsOfMatch,
  matchById,
  playerById,
  suspensionsFromSheet,
  teamById,
} from '@app/core/data/query';
import type { EventKind } from '@app/core/data/types';
import { formatDate, formatTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { setLiteralTitle } from '@app/core/page-title';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import type { Crumb } from '@app/components/ui/breadcrumb.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { MatchTimelineComponent } from '@app/components/sc/match-timeline.component';
import { ScoreBoardComponent } from '@app/components/sc/score-board.component';
import { CardIconComponent } from '@app/components/sc/card-icon.component';

const KINDS: EventKind[] = [
  'gol',
  'gol-contra',
  'assistencia',
  'amarelo',
  'vermelho',
  'vermelho-direto',
  'entra',
  'sai',
];

const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body';

interface SuspensionView {
  playerId: number;
  kind: 'amarelo' | 'vermelho' | 'vermelho-direto';
  text: string;
}

@Component({
  selector: 'app-match-sheet-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    ModalComponent,
    EmptyStateComponent,
    IconComponent,
    MatchTimelineComponent,
    ScoreBoardComponent,
    CardIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (match(); as match) {
        <div>
          <app-page-header
            [title]="t('sheet.title')"
            [subtitle]="
              t('sheet.subtitle', {
                round: match.round,
                home: home()?.shortName ?? '—',
                score: homeGoals() + ' × ' + awayGoals(),
                away: away()?.shortName ?? '—'
              })
            "
            [crumbs]="crumbs()"
          >
            <button
              type="button"
              (click)="open.set(true)"
              class="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              <app-icon name="plus" [size]="16" />
              {{ t('sheet.add') }}
            </button>
          </app-page-header>

          <div class="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
            <div class="space-y-6">
              <!-- ---- Placar derivado ---- -->
              <div class="surface-card rounded-2xl border p-6">
                <h2 class="text-base font-semibold text-heading">{{ t('sheet.score') }}</h2>
                <div class="my-6">
                  <sc-score-board [match]="match" [teams]="store.teams()" size="lg" [score]="score()" />
                </div>
                <p class="text-xs text-muted">{{ t('sheet.scoreHint') }}</p>
                <p
                  class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-themed pt-4 text-xs text-muted"
                >
                  <span class="inline-flex items-center gap-1.5">
                    <app-icon name="calendar" [size]="13" />
                    {{ dateLabel() }} · {{ timeLabel() }}
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <app-icon name="map-pin" [size]="13" />
                    {{ match.field }}
                  </span>
                </p>
              </div>

              <!-- ---- Suspensões geradas ---- -->
              <div class="surface-card rounded-2xl border p-6">
                <h2 class="text-base font-semibold text-heading">{{ t('sheet.suspensionsTitle') }}</h2>
                @if (suspensions().length) {
                  <ul class="mt-4 space-y-2 text-sm">
                    @for (row of suspensions(); track row.playerId) {
                      <li
                        class="flex items-start gap-2.5 rounded-lg border border-error-200 bg-error-50/60 p-3 dark:border-error-500/30 dark:bg-error-500/10"
                      >
                        <sc-card-icon [kind]="row.kind" [size]="16" class="mt-0.5" />
                        <span class="min-w-0 text-body">{{ row.text }}</span>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="mt-3 text-sm text-muted">{{ t('sheet.suspensionsEmpty') }}</p>
                }
              </div>
            </div>

            <!-- ---- Ocorrências ---- -->
            <div class="surface-card rounded-2xl border p-6">
              <h2 class="text-base font-semibold text-heading">{{ t('sheet.timeline') }}</h2>
              @if (timeline().length) {
                <div class="mt-5">
                  <sc-match-timeline
                    [events]="timeline()"
                    [players]="store.players()"
                    [opponentName]="opponent()?.name ?? '—'"
                    [removable]="true"
                    [removeLabel]="t('sheet.removeEvent')"
                    (removed)="remove($event)"
                  />
                </div>
              } @else {
                <p class="mt-3 text-sm text-muted">{{ t('sheet.timelineEmpty') }}</p>
              }
            </div>
          </div>

          <!-- ---- Lançar ocorrência ---- -->
          <app-modal
            [open]="open()"
            (closed)="open.set(false)"
            [title]="t('sheet.add')"
            [subtitle]="t('sheet.scoreHint')"
            [hasFooter]="true"
          >
            <div class="space-y-5">
              <label class="block space-y-1.5">
                <span class="block text-sm font-medium text-heading">{{ t('sheet.kind') }}</span>
                <select [ngModel]="kind()" (ngModelChange)="kind.set($event)" [class]="control">
                  @for (item of kinds; track item) {
                    <option [value]="item">{{ t('eventKind.' + item) }}</option>
                  }
                </select>
              </label>

              <label class="block space-y-1.5">
                <span class="block text-sm font-medium text-heading">{{ t('sheet.minute') }}</span>
                <input
                  type="number"
                  min="0"
                  max="120"
                  [ngModel]="minute()"
                  (ngModelChange)="minute.set($event)"
                  [class]="control"
                />
              </label>

              <label class="block space-y-1.5">
                <span class="block text-sm font-medium text-heading">{{ t('sheet.player') }}</span>
                <select [ngModel]="playerId()" (ngModelChange)="playerId.set($event)" [class]="control">
                  <option value="">{{ t('sheet.opponentPlayer') }}</option>
                  @for (player of sortedPlayers(); track player.id) {
                    <option [value]="player.id">{{ player.number }} · {{ player.name }}</option>
                  }
                </select>
              </label>

              <label class="block space-y-1.5">
                <span class="block text-sm font-medium text-heading">{{ t('sheet.noteLabel') }}</span>
                <input type="text" [ngModel]="note()" (ngModelChange)="note.set($event)" [class]="control" />
              </label>
            </div>
            <ng-container modalFooter>
              <button
                type="button"
                (click)="open.set(false)"
                class="focus-ring h-10 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                {{ t('common.cancel') }}
              </button>
              <button
                type="button"
                (click)="submit()"
                class="focus-ring h-10 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                {{ t('sheet.addCta') }}
              </button>
            </ng-container>
          </app-modal>
        </div>
      } @else {
        <app-empty-state icon="clipboard" [title]="t('sheet.notFound')" [description]="t('sheet.notFoundText')">
          <a
            routerLink="/app/partidas"
            class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('sheet.back') }}
          </a>
        </app-empty-state>
      }
    </ng-container>
  `,
})
export class MatchSheetComponent {
  readonly id = input('');

  protected store = inject(ClubService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected control = CONTROL;
  protected kinds = KINDS;

  protected open = signal(false);
  protected kind = signal<EventKind>('gol');
  protected minute = signal('45');
  protected playerId = signal('');
  protected note = signal('');

  protected match = computed(() => matchById(this.store.matches(), Number(this.id())));

  constructor() {
    effect(() => {
      const match = this.match();
      setLiteralTitle(
        match
          ? `${this.transloco.translate('sheet.title')} · ${this.transloco.translate('standings.roundLabel', {
              round: match.round,
            })}`
          : this.transloco.translate('sheet.notFound')
      );
    });
  }

  private club = computed(() => teamById(this.store.teams(), CLUB_TEAM_ID));
  protected opponent = computed(() => {
    const match = this.match();
    return match ? teamById(this.store.teams(), match.opponentId) : undefined;
  });

  protected timeline = computed(() => {
    const match = this.match();
    return match ? eventsOfMatch(this.store.events(), match.id) : [];
  });

  protected score = computed(() => {
    const match = this.match();
    return match ? derivedScore(this.store.events(), match.id) : { for: 0, against: 0 };
  });

  protected home = computed(() => (this.match()?.venue === 'casa' ? this.club() : this.opponent()));
  protected away = computed(() => (this.match()?.venue === 'casa' ? this.opponent() : this.club()));
  protected homeGoals = computed(() =>
    this.match()?.venue === 'casa' ? this.score().for : this.score().against
  );
  protected awayGoals = computed(() =>
    this.match()?.venue === 'casa' ? this.score().against : this.score().for
  );

  protected sortedPlayers = computed(() => [...this.store.players()].sort((a, b) => a.number - b.number));

  protected crumbs = computed<Crumb[]>(() => [
    { label: this.transloco.translate('appNav.matches'), href: '/app/partidas', icon: 'calendar' },
    { label: this.transloco.translate('sheet.title') },
  ]);

  protected dateLabel = computed(() => formatDate(this.match()?.date ?? new Date().toISOString(), this.lang()));
  protected timeLabel = computed(() => formatTime(this.match()?.date ?? new Date().toISOString(), this.lang()));

  /** As suspensões que nascem desta súmula — derivadas, nunca gravadas. */
  protected suspensions = computed<SuspensionView[]>(() => {
    const match = this.match();
    if (!match) return [];
    const players = this.store.players();
    return suspensionsFromSheet(players, this.store.events(), this.store.matches(), this.store.rules(), match.id).map(
      (row) => ({
        playerId: row.playerId,
        kind: row.cause === 'amarelos' ? 'amarelo' : row.cause,
        text: this.transloco.translate('sheet.suspensionRow', {
          player: playerById(players, row.playerId)?.name ?? '—',
          cause: this.transloco.translate(`lineup.cause.${row.cause}`),
          rounds: row.rounds.join(', '),
        }),
      })
    );
  });

  submit() {
    const match = this.match();
    if (!match) return;
    this.store.addEvent({
      matchId: match.id,
      minute: Math.max(0, Math.min(120, Number(this.minute()) || 0)),
      kind: this.kind(),
      playerId: this.playerId() === '' ? null : Number(this.playerId()),
      note: this.note().trim() || undefined,
    });
    this.ui.notifySuccess(this.transloco.translate('sheet.added'));
    this.note.set('');
    this.open.set(false);
  }

  remove(eventId: number) {
    this.store.removeEvent(eventId);
    this.ui.notifySuccess(this.transloco.translate('sheet.removedEvent'));
  }
}
