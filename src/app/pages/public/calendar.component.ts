import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { upcomingEvents, upcomingMatches } from '@app/core/data/query';
import type { ClubEvent } from '@app/core/data/types';
import { formatDate, formatWeekday } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { MatchCardComponent } from '@app/components/sc/match-card.component';

type Kind = ClubEvent['kind'];

const KINDS: Kind[] = ['treino', 'jogo', 'evento', 'assembleia'];

const KIND_ICON: Record<Kind, string> = {
  treino: 'whistle',
  jogo: 'ball',
  evento: 'sparkles',
  assembleia: 'users',
};

const KIND_TONE: Record<Kind, string> = {
  treino: 'bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-500',
  jogo: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
  evento: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400',
  assembleia: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
};

interface DayGroup {
  date: string;
  dateLabel: string;
  weekday: string;
  isToday: boolean;
  events: ClubEvent[];
}

/** "YYYY-MM-DD" de um instante — o "agora" chega resolvido de fora. */
function dayKey(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

@Component({
  selector: 'app-calendar-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, EmptyStateComponent, MatchCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-8">
        <h1 class="text-title-sm font-bold text-heading">{{ t('calendar.title') }}</h1>
        <p class="mt-1 text-sm text-muted">{{ t('calendar.subtitle') }}</p>
      </header>

      <!-- ---- Próximos jogos ---- -->
      <section class="mb-10">
        <h2 class="mb-4 text-base font-semibold text-heading">{{ t('calendar.upcomingMatches') }}</h2>
        @if (nextMatches().length) {
          <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            @for (match of nextMatches(); track match.id) {
              <sc-match-card [match]="match" [teams]="store.teams()" [to]="['/jogo', match.id]" />
            }
          </div>
        } @else {
          <div class="surface-card rounded-2xl border">
            <app-empty-state icon="calendar" [title]="t('calendar.empty')" />
          </div>
        }
      </section>

      <!-- ---- Agenda ---- -->
      <section>
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-base font-semibold text-heading">{{ t('calendar.agenda') }}</h2>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              (click)="filter.set('all')"
              [class]="
                'rounded-lg border px-3 py-1.5 text-xs font-medium transition ' +
                (filter() === 'all'
                  ? 'border-brand-500 bg-brand-500 text-white'
                  : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
              "
            >
              {{ t('calendar.filterAll') }}
            </button>
            @for (kind of kinds; track kind) {
              <button
                type="button"
                (click)="filter.set(kind)"
                [class]="
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ' +
                  (filter() === kind
                    ? 'border-brand-500 bg-brand-500 text-white'
                    : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
                "
              >
                <app-icon [name]="kindIcon(kind)" [size]="13" />
                {{ t('clubEvent.' + kind) }}
              </button>
            }
          </div>
        </div>

        @if (agenda().length) {
          <div class="space-y-5">
            @for (day of agenda(); track day.date) {
              <div class="surface-card overflow-hidden rounded-2xl border">
                <div class="flex items-center justify-between gap-3 border-b border-themed px-5 py-3">
                  <div class="flex items-baseline gap-2">
                    <span class="text-sm font-semibold text-heading">{{ day.dateLabel }}</span>
                    <span class="text-xs uppercase tracking-wide text-muted">{{ day.weekday }}</span>
                    @if (day.isToday) {
                      <span class="rounded-full bg-brand-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {{ t('common.today') }}
                      </span>
                    }
                  </div>
                  <span class="text-xs text-muted">
                    {{ pl('common.eventsCount', day.events.length) | transloco: { count: day.events.length } }}
                  </span>
                </div>

                <ul class="divide-y divide-themed">
                  @for (event of day.events; track event.id) {
                    <li class="flex flex-wrap items-center gap-3 px-5 py-3.5">
                      <span
                        [class]="
                          'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ' +
                          kindTone(event.kind)
                        "
                      >
                        <app-icon [name]="kindIcon(event.kind)" [size]="13" />
                        {{ t('clubEvent.' + event.kind) }}
                      </span>
                      <div class="min-w-0 flex-1">
                        <p class="truncate text-sm font-medium text-heading">{{ event.title }}</p>
                        <p class="truncate text-xs text-muted">{{ event.from }}–{{ event.to }} · {{ event.place }}</p>
                      </div>
                      @if (event.matchId) {
                        <a
                          [routerLink]="['/jogo', event.matchId]"
                          class="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand-500 hover:text-brand-600"
                        >
                          {{ t('calendar.matchLink') }}
                          <app-icon name="arrow-right" [size]="13" />
                        </a>
                      }
                    </li>
                  }
                </ul>
              </div>
            }
          </div>
        } @else {
          <div class="surface-card rounded-2xl border">
            <app-empty-state icon="calendar" [title]="t('calendar.empty')" />
          </div>
        }
      </section>
    </div>
  `,
})
export class CalendarComponent {
  protected store = inject(ClubService);
  private lang = activeLang();

  protected pl = usePlural();
  protected kinds = KINDS;
  /** "Agora" resolvido uma única vez: a agenda e o rótulo "hoje" usam o mesmo dia. */
  protected today = dayKey(Date.now());

  protected filter = signal<Kind | 'all'>('all');

  constructor() {
    usePageTitle('calendar.title');
  }

  protected nextMatches = computed(() => upcomingMatches(this.store.matches(), 3));

  protected agenda = computed<DayGroup[]>(() => {
    const lang = this.lang();
    const filter = this.filter();
    const list = upcomingEvents(this.store.clubEvents(), this.today, 60).filter(
      (event) => filter === 'all' || event.kind === filter
    );
    const byDay = new Map<string, ClubEvent[]>();
    for (const event of list) {
      const bucket = byDay.get(event.date);
      if (bucket) bucket.push(event);
      else byDay.set(event.date, [event]);
    }
    return [...byDay.entries()].map(([date, events]) => ({
      date,
      dateLabel: formatDate(`${date}T12:00:00`, lang),
      weekday: formatWeekday(`${date}T12:00:00`, lang),
      isToday: date === this.today,
      events,
    }));
  });

  protected kindIcon = (kind: Kind) => KIND_ICON[kind];
  protected kindTone = (kind: Kind) => KIND_TONE[kind];
}
