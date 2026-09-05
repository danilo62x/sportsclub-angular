import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { formatDate, formatTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { Match, Team } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { ScoreBoardComponent } from './score-board.component';
import { MatchStatusPillComponent } from './status-pill.component';

@Component({
  selector: 'sc-match-card',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    TranslocoModule,
    IconComponent,
    ScoreBoardComponent,
    MatchStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #body>
      <ng-container *transloco="let t">
        <div class="flex items-center justify-between gap-2">
          <span class="inline-flex items-center gap-1.5 text-xs text-muted">
            <app-icon name="calendar" [size]="14" />
            {{ dateLabel() }} · {{ timeLabel() }}
          </span>
          <sc-match-status-pill [status]="_match().status" />
        </div>

        <div class="my-4">
          <sc-score-board [match]="_match()" [teams]="_teams()" size="sm" />
        </div>

        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span class="inline-flex min-w-0 items-center gap-1.5">
            <app-icon name="map-pin" [size]="13" />
            <span class="truncate">{{ _match().field }}</span>
          </span>
          <span class="inline-flex items-center gap-1.5">
            <app-icon name="home" [size]="13" />
            {{ t('venue.' + _match().venue) }}
          </span>
        </div>
      </ng-container>
    </ng-template>

    @if (to) {
      <a [routerLink]="to" class="surface-card block rounded-2xl border p-4 transition hover:shadow-theme-md">
        <ng-container *ngTemplateOutlet="body" />
      </a>
    } @else {
      <div class="surface-card rounded-2xl border p-4">
        <ng-container *ngTemplateOutlet="body" />
      </div>
    }
  `,
})
export class MatchCardComponent {
  @Input({ required: true }) set match(v: Match) {
    this._match.set(v);
  }
  protected _match = signal<Match>({} as Match);

  @Input({ required: true }) set teams(v: Team[]) {
    this._teams.set(v);
  }
  protected _teams = signal<Team[]>([]);

  /** Link da página da partida; sem ele o cartão não é clicável. */
  @Input() to?: string | (string | number)[];

  private lang = activeLang();
  protected dateLabel = computed(() => formatDate(this._match().date, this.lang()));
  protected timeLabel = computed(() => formatTime(this._match().date, this.lang()));
}
