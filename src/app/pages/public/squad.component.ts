import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { PLAYED_ROUNDS, SEASON } from '@app/core/data/mock';
import { POSITIONS, nextMatch, playerSeason, squadByPosition, unavailable } from '@app/core/data/query';
import type { Player, PlayerSeason, Position, Unavailable } from '@app/core/data/types';
import { usePlural } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { PlayerCardComponent } from '@app/components/sc/player-card.component';

interface CardView {
  player: Player;
  season: PlayerSeason;
  blocked?: Unavailable;
}

interface GroupView {
  position: Position;
  cards: CardView[];
}

@Component({
  selector: 'app-squad-page',
  standalone: true,
  imports: [TranslocoModule, EmptyStateComponent, PlayerCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-8">
        <h1 class="text-title-sm font-bold text-heading">{{ t('squad.title') }}</h1>
        <p class="mt-1 text-sm text-muted">
          {{ pl('squad.subtitle', total()) | transloco: { count: total(), season: season } }}
        </p>
      </header>

      <div class="mb-8 flex flex-wrap gap-2">
        <button
          type="button"
          (click)="filter.set('all')"
          [class]="
            'rounded-lg border px-3.5 py-2 text-sm font-medium transition ' +
            (filter() === 'all'
              ? 'border-brand-500 bg-brand-500 text-white'
              : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
          "
        >
          {{ t('common.all') }}
        </button>
        @for (position of positions; track position) {
          <button
            type="button"
            (click)="filter.set(position)"
            [class]="
              'rounded-lg border px-3.5 py-2 text-sm font-medium transition ' +
              (filter() === position
                ? 'border-brand-500 bg-brand-500 text-white'
                : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
            "
          >
            {{ t('position.' + position) }}
          </button>
        }
      </div>

      @if (groups().length) {
        <div class="space-y-10">
          @for (group of groups(); track group.position) {
            <section>
              <h2 class="mb-4 flex items-center gap-2 text-lg font-semibold text-heading">
                {{ t('position.' + group.position) }}
                <span class="text-sm font-normal text-muted">
                  {{ pl('common.playersCount', group.cards.length) | transloco: { count: group.cards.length } }}
                </span>
              </h2>
              <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                @for (card of group.cards; track card.player.id) {
                  <sc-player-card
                    [player]="card.player"
                    [season]="card.season"
                    [blocked]="card.blocked"
                    [now]="now"
                  />
                }
              </div>
            </section>
          }
        </div>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="shirt" [title]="t('squad.empty')" />
        </div>
      }
    </div>
  `,
})
export class SquadComponent {
  private store = inject(ClubService);

  protected pl = usePlural();
  protected positions = POSITIONS;
  protected season = SEASON;
  /** "Agora" resolvido uma vez e repassado: idade e desfalques usam o mesmo instante. */
  protected now = Date.now();

  protected filter = signal<Position | 'all'>('all');

  constructor() {
    usePageTitle('squad.title');
  }

  protected total = computed(() => this.store.players().length);

  private missing = computed<Unavailable[]>(() => {
    const upcoming = nextMatch(this.store.matches());
    if (!upcoming) return [];
    return unavailable(
      this.store.players(),
      this.store.events(),
      this.store.matches(),
      this.store.rules(),
      upcoming.round
    );
  });

  protected groups = computed<GroupView[]>(() => {
    const filter = this.filter();
    const players = this.store.players();
    const events = this.store.events();
    const matches = this.store.matches();
    const lineups = this.store.lineups();
    const missing = this.missing();
    const list = filter === 'all' ? players : players.filter((player) => player.position === filter);

    return squadByPosition(list).map((group) => ({
      position: group.position,
      cards: group.players.map((player) => ({
        player,
        season: playerSeason(events, matches, lineups, player.id, PLAYED_ROUNDS),
        blocked: missing.find((row) => row.playerId === player.id),
      })),
    }));
  });
}
