import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { CLUB_TEAM_ID } from '@app/core/data/mock';
import type { Match, Team } from '@app/core/data/types';
import { TeamCrestComponent } from './team-crest.component';

/**
 * Placar com os dois escudos na ordem correta do mando de campo: o mandante
 * fica sempre à esquerda, jogue o Arena em casa ou fora.
 */
@Component({
  selector: 'sc-score-board',
  standalone: true,
  imports: [TranslocoModule, TeamCrestComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center justify-center gap-4" *transloco="let t">
      <div class="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
        <span [class]="'min-w-0 truncate font-semibold ' + nameClass() + ' ' + strong()">
          {{ left()?.name ?? '—' }}
        </span>
        <sc-team-crest [team]="left()" [size]="crest()" />
      </div>

      <div class="shrink-0 text-center">
        @if (played()) {
          <p [class]="'font-black leading-none ' + scoreClass() + ' ' + strong()">
            {{ leftGoals() }} <span [class]="soft()">×</span> {{ rightGoals() }}
          </p>
        } @else {
          <p [class]="'font-black leading-none ' + scoreClass() + ' ' + soft()">×</p>
        }
        <p [class]="'mt-1 text-[11px] uppercase tracking-wide ' + soft()">
          {{ t('common.round') }} {{ _match().round }}
        </p>
      </div>

      <div class="flex min-w-0 flex-1 items-center gap-2">
        <sc-team-crest [team]="right()" [size]="crest()" />
        <span [class]="'min-w-0 truncate font-semibold ' + nameClass() + ' ' + strong()">
          {{ right()?.name ?? '—' }}
        </span>
      </div>
    </div>
  `,
})
export class ScoreBoardComponent {
  @Input({ required: true }) set match(v: Match) {
    this._match.set(v);
  }
  protected _match = signal<Match>({} as Match);

  @Input({ required: true }) set teams(v: Team[]) {
    this._teams.set(v);
  }
  protected _teams = signal<Team[]>([]);

  @Input() set size(v: 'sm' | 'md' | 'lg') {
    this._size.set(v);
  }
  protected _size = signal<'sm' | 'md' | 'lg'>('md');

  /** Placar a exibir; por padrão usa o que está gravado na partida. */
  @Input() set score(v: { for: number; against: number } | undefined) {
    this._score.set(v);
  }
  protected _score = signal<{ for: number; against: number } | undefined>(undefined);

  @Input() set onDark(v: boolean) {
    this._onDark.set(v);
  }
  protected _onDark = signal(false);

  private club = computed(() => this._teams().find((team) => team.id === CLUB_TEAM_ID));
  private opponent = computed(() => this._teams().find((team) => team.id === this._match().opponentId));
  private home = computed(() => this._match().venue === 'casa');

  private goalsFor = computed(() => (this._score() ? this._score()!.for : this._match().goalsFor));
  private goalsAgainst = computed(() => (this._score() ? this._score()!.against : this._match().goalsAgainst));

  protected played = computed(
    () => this._match().status === 'encerrada' && this.goalsFor() !== null && this.goalsAgainst() !== null
  );

  protected crest = computed(() => (this._size() === 'lg' ? 56 : this._size() === 'sm' ? 28 : 40));
  protected scoreClass = computed(() =>
    this._size() === 'lg' ? 'text-title-md' : this._size() === 'sm' ? 'text-xl' : 'text-title-sm'
  );
  protected nameClass = computed(() => (this._size() === 'sm' ? 'text-xs' : 'text-sm'));
  protected strong = computed(() => (this._onDark() ? 'text-white' : 'text-heading'));
  protected soft = computed(() => (this._onDark() ? 'text-white/70' : 'text-muted'));

  protected left = computed(() => (this.home() ? this.club() : this.opponent()));
  protected right = computed(() => (this.home() ? this.opponent() : this.club()));
  protected leftGoals = computed(() => (this.home() ? this.goalsFor() : this.goalsAgainst()));
  protected rightGoals = computed(() => (this.home() ? this.goalsAgainst() : this.goalsFor()));
}
