import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { UiService } from '@app/core/services/ui.service';
import { CLUB_TEAM_ID, SEASON } from '@app/core/data/mock';
import { derivedScore, teamById } from '@app/core/data/query';
import type { Match, MatchStatus, Team, Venue } from '@app/core/data/types';
import { formatDate, formatTime, fromInputDateTime, toInputDateTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePageTitle } from '@app/core/page-title';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { TeamCrestComponent } from '@app/components/sc/team-crest.component';
import { MatchStatusPillComponent } from '@app/components/sc/status-pill.component';

const STATUSES: MatchStatus[] = ['agendada', 'encerrada', 'adiada'];
const VENUES: Venue[] = ['casa', 'fora'];

const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body';

interface FormState {
  round: string;
  date: string;
  opponentId: string;
  venue: Venue;
  field: string;
  status: MatchStatus;
  goalsFor: string;
  goalsAgainst: string;
}

interface RowView {
  match: Match;
  opponent?: Team;
  score: { for: number; against: number };
  date: string;
  time: string;
}

@Component({
  selector: 'app-matches-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    ModalComponent,
    EmptyStateComponent,
    IconComponent,
    TeamCrestComponent,
    MatchStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('matches.title')" [subtitle]="t('matches.subtitle', { season: season })">
        <button
          type="button"
          (click)="openForm(null)"
          class="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('matches.new') }}
        </button>
      </app-page-header>

      <app-filter-bar [searchable]="false">
        <app-filter-select [value]="status()" (valueChange)="status.set($event)" [label]="t('matches.filterStatus')">
          <option value="">{{ t('common.all') }}</option>
          @for (item of statuses; track item) {
            <option [value]="item">{{ t('status.match.' + item) }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      @if (rows().length) {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs uppercase tracking-wide text-muted">
                  <th class="px-4 py-3 font-medium">{{ t('matches.columns.round') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('matches.columns.date') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('matches.columns.opponent') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('matches.columns.venue') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('matches.columns.field') }}</th>
                  <th class="px-4 py-3 text-center font-medium">{{ t('matches.columns.score') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('matches.columns.status') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('common.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.match.id) {
                  <tr class="border-b border-themed last:border-0">
                    <td class="px-4 py-3 font-semibold text-heading">{{ row.match.round }}</td>
                    <td class="px-4 py-3 text-muted">
                      <span class="block">{{ row.date }}</span>
                      <span class="block text-xs">{{ row.time }}</span>
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-2.5">
                        <sc-team-crest [team]="row.opponent" [size]="26" />
                        <span class="min-w-0 truncate font-medium text-heading">{{ row.opponent?.name ?? '—' }}</span>
                      </div>
                    </td>
                    <td class="px-4 py-3 text-muted">{{ t('venue.' + row.match.venue) }}</td>
                    <td class="max-w-[220px] truncate px-4 py-3 text-muted">{{ row.match.field }}</td>
                    <td class="px-4 py-3 text-center">
                      @if (row.match.status === 'encerrada') {
                        <span class="font-bold text-heading">{{ row.score.for }} × {{ row.score.against }}</span>
                      } @else {
                        <span class="text-muted">—</span>
                      }
                    </td>
                    <td class="px-4 py-3">
                      <sc-match-status-pill [status]="row.match.status" />
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-1">
                        <a
                          [routerLink]="['/app/sumula', row.match.id]"
                          [title]="t('matches.openSheet')"
                          class="rounded-lg p-1.5 text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-white/10"
                        >
                          <app-icon name="clipboard" [size]="16" />
                        </a>
                        <a
                          routerLink="/app/escalacao"
                          [title]="t('matches.openLineup')"
                          class="rounded-lg p-1.5 text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-white/10"
                        >
                          <app-icon name="field" [size]="16" />
                        </a>
                        <button
                          type="button"
                          (click)="openForm(row.match)"
                          [title]="t('common.edit')"
                          [attr.aria-label]="t('common.edit')"
                          class="rounded-lg p-1.5 text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-white/10"
                        >
                          <app-icon name="edit" [size]="16" />
                        </button>
                        <button
                          type="button"
                          (click)="removing.set(row.match)"
                          [title]="t('common.remove')"
                          [attr.aria-label]="t('common.remove')"
                          class="rounded-lg p-1.5 text-muted transition hover:bg-error-50 hover:text-error-600 dark:hover:bg-error-500/10"
                        >
                          <app-icon name="trash" [size]="16" />
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="calendar" [title]="t('common.empty')" />
        </div>
      }

      <!-- ---- Formulário ---- -->
      <app-modal
        [open]="open() && form() !== null"
        (closed)="open.set(false)"
        size="lg"
        [title]="editing() ? t('matches.edit') : t('matches.new')"
        [hasFooter]="true"
      >
        @if (form(); as form) {
          <div class="grid gap-5 sm:grid-cols-2">
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-heading">{{ t('matches.form.round') }}</span>
              <input type="number" min="1" [ngModel]="form.round" (ngModelChange)="patch({ round: $event })" [class]="control" />
            </label>
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-heading">{{ t('matches.form.date') }}</span>
              <input
                type="datetime-local"
                [ngModel]="form.date"
                (ngModelChange)="patch({ date: $event })"
                [class]="control"
              />
            </label>
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-heading">{{ t('matches.form.opponent') }}</span>
              <select [ngModel]="form.opponentId" (ngModelChange)="patch({ opponentId: $event })" [class]="control">
                @for (team of opponents(); track team.id) {
                  <option [value]="team.id">{{ team.name }}</option>
                }
              </select>
            </label>
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-heading">{{ t('matches.form.venue') }}</span>
              <select [ngModel]="form.venue" (ngModelChange)="changeVenue($event)" [class]="control">
                @for (venue of venues; track venue) {
                  <option [value]="venue">{{ t('venue.' + venue) }}</option>
                }
              </select>
            </label>
            <div class="sm:col-span-2">
              <label class="space-y-1.5">
                <span class="block text-sm font-medium text-heading">{{ t('matches.form.field') }}</span>
                <input type="text" [ngModel]="form.field" (ngModelChange)="patch({ field: $event })" [class]="control" />
              </label>
            </div>
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-heading">{{ t('matches.form.status') }}</span>
              <select [ngModel]="form.status" (ngModelChange)="patch({ status: $event })" [class]="control">
                @for (item of statuses; track item) {
                  <option [value]="item">{{ t('status.match.' + item) }}</option>
                }
              </select>
            </label>
            <div class="grid grid-cols-2 gap-3">
              <label class="space-y-1.5">
                <span class="block text-sm font-medium text-heading">{{ t('matches.form.goalsFor') }}</span>
                <input
                  type="number"
                  min="0"
                  [ngModel]="form.goalsFor"
                  (ngModelChange)="patch({ goalsFor: $event })"
                  [class]="control"
                />
              </label>
              <label class="space-y-1.5">
                <span class="block text-sm font-medium text-heading">{{ t('matches.form.goalsAgainst') }}</span>
                <input
                  type="number"
                  min="0"
                  [ngModel]="form.goalsAgainst"
                  (ngModelChange)="patch({ goalsAgainst: $event })"
                  [class]="control"
                />
              </label>
            </div>
            <p class="text-xs text-muted sm:col-span-2">{{ t('matches.form.scoreHint') }}</p>
          </div>
        }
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
            {{ t('common.save') }}
          </button>
        </ng-container>
      </app-modal>

      <!-- ---- Confirmação de remoção ---- -->
      <app-modal
        [open]="removing() !== null"
        (closed)="removing.set(null)"
        size="sm"
        [title]="removing() ? t('matches.removeConfirm', { round: removing()!.round }) : ''"
        [hasFooter]="true"
      >
        <p class="text-sm text-muted">{{ t('matches.removeText') }}</p>
        <ng-container modalFooter>
          <button
            type="button"
            (click)="removing.set(null)"
            class="focus-ring h-10 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="confirmRemove()"
            class="focus-ring h-10 rounded-lg bg-error-500 px-4 text-sm font-medium text-white transition hover:bg-error-600"
          >
            {{ t('common.remove') }}
          </button>
        </ng-container>
      </app-modal>
    </div>
  `,
})
export class MatchesComponent {
  private store = inject(ClubService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected control = CONTROL;
  protected statuses = STATUSES;
  protected venues = VENUES;
  protected season = SEASON;

  protected status = signal('');
  protected editing = signal<Match | null>(null);
  protected open = signal(false);
  protected removing = signal<Match | null>(null);
  protected form = signal<FormState | null>(null);

  constructor() {
    usePageTitle('matches.title');
  }

  private club = computed(() => teamById(this.store.teams(), CLUB_TEAM_ID));
  protected opponents = computed(() => this.store.teams().filter((team) => team.id !== CLUB_TEAM_ID));

  protected rows = computed<RowView[]>(() => {
    const lang = this.lang();
    const teams = this.store.teams();
    const events = this.store.events();
    const status = this.status();
    return [...this.store.matches()]
      .filter((match) => !status || match.status === status)
      .sort((a, b) => a.round - b.round)
      .map((match) => ({
        match,
        opponent: teamById(teams, match.opponentId),
        score: derivedScore(events, match.id),
        date: formatDate(match.date, lang),
        time: formatTime(match.date, lang),
      }));
  });

  openForm(match: Match | null) {
    this.editing.set(match);
    this.form.set({
      round: String(match?.round ?? this.store.matches().length + 1),
      date: toInputDateTime(match?.date ?? new Date().toISOString()),
      opponentId: String(match?.opponentId ?? this.opponents()[0]?.id ?? 2),
      venue: match?.venue ?? 'casa',
      field: match?.field ?? this.club()?.field ?? '',
      status: match?.status ?? 'agendada',
      goalsFor: match?.goalsFor === null || match?.goalsFor === undefined ? '' : String(match.goalsFor),
      goalsAgainst:
        match?.goalsAgainst === null || match?.goalsAgainst === undefined ? '' : String(match.goalsAgainst),
    });
    this.open.set(true);
  }

  patch(patch: Partial<FormState>) {
    this.form.update((current) => (current ? { ...current, ...patch } : current));
  }

  changeVenue(venue: Venue) {
    this.form.update((current) =>
      current
        ? {
            ...current,
            venue,
            field: venue === 'casa' ? (this.club()?.field ?? current.field) : current.field,
          }
        : current
    );
  }

  submit() {
    const form = this.form();
    if (!form) return;
    this.store.saveMatch({
      id: this.editing()?.id,
      round: Number(form.round),
      date: fromInputDateTime(form.date),
      opponentId: Number(form.opponentId),
      venue: form.venue,
      field: form.field.trim(),
      status: form.status,
      goalsFor: form.goalsFor === '' ? null : Number(form.goalsFor),
      goalsAgainst: form.goalsAgainst === '' ? null : Number(form.goalsAgainst),
    });
    this.ui.notifySuccess(this.transloco.translate('matches.saved'));
    this.open.set(false);
    this.editing.set(null);
  }

  confirmRemove() {
    const match = this.removing();
    if (match) this.store.removeMatch(match.id);
    this.ui.notifySuccess(this.transloco.translate('matches.removed'));
    this.removing.set(null);
  }
}
