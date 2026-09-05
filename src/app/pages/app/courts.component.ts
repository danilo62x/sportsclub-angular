import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { UiService } from '@app/core/services/ui.service';
import { VISITOR_MEMBER_ID } from '@app/core/data/mock';
import {
  bookingsOfCourt,
  courtOccupancy,
  memberBlocked,
  memberById,
  weekDays,
  weekStart,
  weeklyHours,
} from '@app/core/data/query';
import type { Booking, BookingResult, Member } from '@app/core/data/types';
import { formatCurrency, formatDate, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { pluralKey } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { CourtWeekGridComponent } from '@app/components/sc/court-week-grid.component';

const DAY = 86_400_000;

const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body';

/** "YYYY-MM-DD" de um instante — o "agora" chega resolvido de fora. */
function dayKey(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const hhmm = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

interface MemberOption {
  member: Member;
  blocked: boolean;
  label: string;
}

interface FormState {
  courtId: number;
  memberId: number;
  date: string;
  from: string;
  to: string;
}

@Component({
  selector: 'app-courts-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    ModalComponent,
    IconComponent,
    CourtWeekGridComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('courts.title')" [subtitle]="t('courts.subtitle')">
        <button
          type="button"
          (click)="openForm()"
          class="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('courts.newBooking') }}
        </button>
      </app-page-header>

      <!-- ---- Quadra e semana ---- -->
      <div class="surface-card mb-6 flex flex-col gap-4 rounded-2xl border p-4 lg:flex-row lg:items-center">
        <div class="flex flex-wrap gap-2">
          @for (item of store.courts(); track item.id) {
            <button
              type="button"
              (click)="courtId.set(item.id)"
              [class]="
                'rounded-lg border px-3.5 py-2 text-sm font-medium transition ' +
                (item.id === courtId()
                  ? 'border-brand-500 bg-brand-500 text-white'
                  : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
              "
            >
              {{ item.name }}
            </button>
          }
        </div>

        <div class="flex items-center gap-2 lg:ml-auto">
          <button
            type="button"
            (click)="shiftWeek(-1)"
            [title]="t('courts.prevWeek')"
            [attr.aria-label]="t('courts.prevWeek')"
            class="focus-ring flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-heading"
          >
            <app-icon name="chevron-left" [size]="16" />
          </button>
          <span class="min-w-[190px] text-center text-sm font-medium text-heading">
            {{ t('courts.week', { date: weekLabel() }) }}
          </span>
          <button
            type="button"
            (click)="shiftWeek(1)"
            [title]="t('courts.nextWeek')"
            [attr.aria-label]="t('courts.nextWeek')"
            class="focus-ring flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-heading"
          >
            <app-icon name="chevron-right" [size]="16" />
          </button>
        </div>
      </div>

      @if (court(); as court) {
        <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div class="surface-card rounded-2xl border p-4">
            <p class="text-xs text-muted">{{ t('courts.court') }}</p>
            <p class="mt-1 text-base font-bold text-heading">{{ court.name }}</p>
            <p class="text-xs text-muted">{{ t('courtKind.' + court.kind) }}</p>
          </div>
          <div class="surface-card rounded-2xl border p-4">
            <p class="text-xs text-muted">{{ t('common.time') }}</p>
            <p class="mt-1 text-sm font-medium text-heading">
              {{ t('courts.openHours', { from: court.openFrom, to: court.openTo }) }}
            </p>
          </div>
          <div class="surface-card rounded-2xl border p-4">
            <p class="text-xs text-muted">{{ t('finance.columns.amount') }}</p>
            <p class="mt-1 text-base font-bold text-heading">
              {{ t('courts.hourlyRate', { value: money(court.hourlyRate) }) }}
            </p>
          </div>
          <div class="surface-card rounded-2xl border p-4">
            <p class="text-xs text-muted">{{ t('courts.occupancy') }}</p>
            <p class="mt-1 text-base font-bold text-heading">{{ occupancyRate() }}</p>
            <p class="text-xs text-muted">{{ occupancyHours() }} / {{ occupancyCapacity() }}</p>
          </div>
        </div>

        <div class="surface-card rounded-2xl border p-4 lg:p-5">
          @if (weekBookings().length === 0) {
            <p class="mb-3 text-sm text-muted">{{ t('courts.weekEmpty') }}</p>
          }
          <sc-court-week-grid
            [court]="court"
            [days]="days()"
            [bookings]="weekBookings()"
            [members]="store.members()"
            (picked)="openForm($event.date, $event.hour)"
            (canceled)="canceling.set($event)"
          />

          <div
            class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-themed pt-3 text-xs text-muted"
          >
            <span class="inline-flex items-center gap-1.5">
              <span class="h-3 w-3 rounded bg-brand-500"></span>
              {{ t('courts.legend.booked') }}
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="h-3 w-3 rounded border border-dashed border-themed"></span>
              {{ t('courts.legend.free') }}
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="h-3 w-3 rounded bg-error-500"></span>
              {{ t('courts.legend.canceled') }}
            </span>
          </div>
        </div>
      }

      <!-- ---- Nova reserva ---- -->
      <app-modal
        [open]="open()"
        (closed)="open.set(false)"
        [title]="t('courts.newBooking')"
        [subtitle]="hoursUsedLabel()"
        [hasFooter]="true"
      >
        <div class="space-y-5">
          @if (error(); as error) {
            <div
              class="flex items-start gap-3 rounded-xl border border-error-200 bg-error-50 p-4 dark:border-error-500/30 dark:bg-error-500/10"
            >
              <app-icon name="alert-triangle" [size]="18" class="mt-0.5 shrink-0 text-error-500" />
              <div class="min-w-0">
                <p class="text-sm font-semibold text-error-700 dark:text-error-400">
                  {{ t('courts.error.' + (error.error ?? 'horario')) }}
                </p>
                <p class="mt-0.5 text-xs text-error-600 dark:text-error-400">{{ errorText() }}</p>
              </div>
            </div>
          }

          <label class="block space-y-1.5">
            <span class="block text-sm font-medium text-heading">{{ t('courts.form.court') }}</span>
            <select [ngModel]="form().courtId" (ngModelChange)="patch({ courtId: +$event })" [class]="control">
              @for (item of store.courts(); track item.id) {
                <option [value]="item.id">{{ item.name }} · {{ t('courtKind.' + item.kind) }}</option>
              }
            </select>
          </label>

          <label class="block space-y-1.5">
            <span class="block text-sm font-medium text-heading">{{ t('courts.form.member') }}</span>
            <select [ngModel]="form().memberId" (ngModelChange)="patch({ memberId: +$event })" [class]="control">
              @for (option of memberOptions(); track option.member.id) {
                <option [value]="option.member.id">{{ option.label }}</option>
              }
            </select>
          </label>

          <div class="grid grid-cols-3 gap-3">
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-heading">{{ t('courts.form.date') }}</span>
              <input type="date" [ngModel]="form().date" (ngModelChange)="patch({ date: $event })" [class]="control" />
            </label>
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-heading">{{ t('courts.form.from') }}</span>
              <input
                type="time"
                step="1800"
                [ngModel]="form().from"
                (ngModelChange)="patch({ from: $event })"
                [class]="control"
              />
            </label>
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-heading">{{ t('courts.form.to') }}</span>
              <input
                type="time"
                step="1800"
                [ngModel]="form().to"
                (ngModelChange)="patch({ to: $event })"
                [class]="control"
              />
            </label>
          </div>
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
            {{ t('courts.form.submit') }}
          </button>
        </ng-container>
      </app-modal>

      <!-- ---- Cancelamento ---- -->
      <app-modal
        [open]="canceling() !== null"
        (closed)="canceling.set(null)"
        size="sm"
        [title]="t('courts.cancelConfirm')"
        [hasFooter]="true"
      >
        @if (canceling(); as booking) {
          <p class="text-sm text-muted">
            {{ memberName(booking.memberId) }} · {{ dayLabel(booking.date) }} · {{ booking.from }}–{{ booking.to }}
          </p>
        }
        <ng-container modalFooter>
          <button
            type="button"
            (click)="canceling.set(null)"
            class="focus-ring h-10 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('common.no') }}
          </button>
          <button
            type="button"
            (click)="confirmCancel()"
            class="focus-ring h-10 rounded-lg bg-error-500 px-4 text-sm font-medium text-white transition hover:bg-error-600"
          >
            {{ t('common.yes') }}
          </button>
        </ng-container>
      </app-modal>
    </div>
  `,
})
export class CourtsComponent {
  protected store = inject(ClubService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected control = CONTROL;
  /** "Agora" resolvido uma vez: a semana, o teto e a inadimplência usam o mesmo instante. */
  private now = Date.now();

  protected courtId = signal(this.store.courts()[0]?.id ?? 1);
  protected weekOf = signal(weekStart(dayKey(this.now)));
  protected open = signal(false);
  protected canceling = signal<Booking | null>(null);
  protected error = signal<BookingResult | null>(null);

  protected form = signal<FormState>({
    courtId: this.store.courts()[0]?.id ?? 1,
    memberId: VISITOR_MEMBER_ID,
    date: dayKey(this.now),
    from: '19:00',
    to: '20:00',
  });

  constructor() {
    usePageTitle('courts.title');
  }

  protected court = computed(
    () => this.store.courts().find((item) => item.id === this.courtId()) ?? this.store.courts()[0]
  );
  protected days = computed(() => weekDays(this.weekOf()));
  protected weekBookings = computed(() => {
    const court = this.court();
    return court ? bookingsOfCourt(this.store.bookings(), court.id, this.weekOf()) : [];
  });
  private occupancy = computed(() => {
    const court = this.court();
    return court
      ? courtOccupancy(this.store.bookings(), court, this.weekOf())
      : { hours: 0, capacity: 0, rate: 0 };
  });

  protected occupancyRate = computed(() => formatPercent(this.occupancy().rate, this.lang()));
  protected occupancyHours = computed(() => {
    const lang = this.lang();
    const hours = Math.round(this.occupancy().hours);
    return this.transloco.translate(pluralKey('common.hoursCount', hours, lang), { count: hours });
  });
  protected occupancyCapacity = computed(() => Math.round(this.occupancy().capacity));

  private used = computed(() =>
    weeklyHours(this.store.bookings(), this.form().memberId, weekStart(this.form().date))
  );

  protected hoursUsedLabel = computed(() => {
    const lang = this.lang();
    const used = this.used();
    const limit = this.store.rules().weeklyBookingHours;
    return this.transloco.translate('courts.hoursUsed', {
      used: this.transloco.translate(pluralKey('common.hoursCount', used, lang), { count: used }),
      limit: this.transloco.translate(pluralKey('common.hoursCount', limit, lang), { count: limit }),
    });
  });

  /**
   * Sócios ativos com a situação da mensalidade ao lado: quem está bloqueado
   * aparece marcado na lista, e a reserva começa por alguém em dia.
   */
  protected memberOptions = computed<MemberOption[]>(() => {
    const dues = this.store.dues();
    const blockAfter = this.store.rules().blockAfterDaysLate;
    const blockedLabel = this.transloco.translate('membership.card.blocked');
    return this.store
      .members()
      .filter((member) => member.status === 'ativo')
      .map((member) => {
        const block = memberBlocked(dues, member.id, this.now, blockAfter);
        const plan = this.transloco.translate(`plan.${member.plan}`);
        return {
          member,
          blocked: block.blocked,
          label: `${member.name} · ${plan}${block.blocked ? ` · ${blockedLabel}` : ''}`,
        };
      })
      .sort((a, b) => a.member.name.localeCompare(b.member.name));
  });

  protected weekLabel = computed(() => formatDate(`${this.weekOf()}T12:00:00`, this.lang()));

  /** Mensagem do erro já traduzida — é ela que ensina a regra ao usuário. */
  protected errorText = computed(() => {
    const result = this.error();
    if (!result) return '';
    const lang = this.lang();
    const members = this.store.members();
    const target = memberById(members, this.form().memberId);

    if (result.error === 'conflito' && result.conflict) {
      return this.transloco.translate('courts.error.conflitoText', {
        member: memberById(members, result.conflict.memberId)?.name ?? '—',
        from: result.conflict.from,
        to: result.conflict.to,
      });
    }
    if (result.error === 'teto') {
      const used = result.used ?? 0;
      const limit = result.limit ?? this.store.rules().weeklyBookingHours;
      return this.transloco.translate('courts.error.tetoText', {
        member: target?.name ?? '—',
        used: this.transloco.translate(pluralKey('common.hoursCount', used, lang), { count: used }),
        limit: this.transloco.translate(pluralKey('common.hoursCount', limit, lang), { count: limit }),
      });
    }
    if (result.error === 'bloqueado') {
      const days = result.daysLate ?? 0;
      return this.transloco.translate('courts.error.bloqueadoText', {
        days: this.transloco.translate(pluralKey('common.daysCount', days, lang), { count: days }),
      });
    }
    if (result.error === 'fechado') {
      const picked = this.store.courts().find((item) => item.id === this.form().courtId);
      return this.transloco.translate('courts.error.fechadoText', {
        from: picked?.openFrom ?? '',
        to: picked?.openTo ?? '',
      });
    }
    return this.transloco.translate('courts.error.horarioText');
  });

  shiftWeek(direction: number) {
    const base = new Date(`${this.weekOf()}T12:00:00`).getTime() + direction * 7 * DAY;
    this.weekOf.set(weekStart(dayKey(base)));
  }

  openForm(date?: string, hour?: number) {
    this.error.set(null);
    const free = this.memberOptions().find((row) => !row.blocked);
    this.form.update((current) => ({
      ...current,
      courtId: this.court()?.id ?? current.courtId,
      memberId:
        current.memberId === VISITOR_MEMBER_ID ? (free?.member.id ?? current.memberId) : current.memberId,
      date: date ?? current.date,
      from: hour !== undefined ? hhmm(hour) : current.from,
      to: hour !== undefined ? hhmm(hour + 1) : current.to,
    }));
    this.open.set(true);
  }

  patch(patch: Partial<FormState>) {
    this.form.update((current) => ({ ...current, ...patch }));
  }

  submit() {
    const result = this.store.createBooking(this.form(), this.now);
    if (!result.ok) {
      this.error.set(result);
      return;
    }
    this.error.set(null);
    this.open.set(false);
    this.ui.notifySuccess(this.transloco.translate('courts.created'));
  }

  confirmCancel() {
    const booking = this.canceling();
    if (booking) this.store.cancelBooking(booking.id);
    this.ui.notifySuccess(this.transloco.translate('courts.canceled'));
    this.canceling.set(null);
  }

  protected memberName = (id: number) => memberById(this.store.members(), id)?.name ?? '—';
  protected money = (value: number) => formatCurrency(value, this.lang());
  protected dayLabel = (date: string) => formatDate(`${date}T12:00:00`, this.lang());
}
