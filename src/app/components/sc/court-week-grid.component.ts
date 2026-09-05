import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { inject } from '@angular/core';
import { formatDayMonth, formatWeekday } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { Booking, Court, Member } from '@app/core/data/types';

interface Cell {
  key: string;
  date: string;
  hour: number;
  booking?: Booking;
  canceled: boolean;
  label: string;
  title: string;
}

interface HourRow {
  hour: number;
  label: string;
  cells: Cell[];
}

interface DayHead {
  date: string;
  weekday: string;
  dayMonth: string;
}

/**
 * Agenda semanal de uma quadra: uma linha por hora, uma coluna por dia. A
 * reserva cancelada continua visível para mostrar por que foi recusada.
 */
@Component({
  selector: 'sc-court-week-grid',
  standalone: true,
  imports: [TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overflow-x-auto" *transloco="let t">
      <table class="w-full min-w-[720px] border-separate border-spacing-1 text-xs">
        <thead>
          <tr>
            <th class="w-14 px-1 py-1 text-left font-medium text-muted">{{ t('common.time') }}</th>
            @for (day of heads(); track day.date) {
              <th class="px-1 py-1 text-center font-medium text-muted">
                <span class="block uppercase tracking-wide">{{ day.weekday }}</span>
                <span class="block text-[11px] text-body">{{ day.dayMonth }}</span>
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.hour) {
            <tr>
              <th class="px-1 py-1 text-left font-mono text-[11px] font-normal text-muted">{{ row.label }}</th>
              @for (cell of row.cells; track cell.key) {
                <td class="p-0">
                  @if (!cell.booking) {
                    <button
                      type="button"
                      (click)="picked.emit({ date: cell.date, hour: cell.hour })"
                      class="h-8 w-full rounded-md border border-dashed border-themed text-[11px] text-muted transition hover:border-brand-300 hover:bg-brand-50 dark:hover:bg-brand-500/10"
                    >
                      {{ t('courts.legend.free') }}
                    </button>
                  } @else {
                    <button
                      type="button"
                      (click)="!cell.canceled && canceled.emit(cell.booking!)"
                      [title]="cell.title"
                      [class]="
                        'h-8 w-full truncate rounded-md px-1.5 text-left text-[11px] font-medium transition ' +
                        (cell.canceled
                          ? 'cursor-default bg-error-50 text-error-600 line-through dark:bg-error-500/15 dark:text-error-400'
                          : 'bg-brand-500 text-white hover:bg-brand-600')
                      "
                    >
                      {{ cell.label }}
                    </button>
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class CourtWeekGridComponent {
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  @Input({ required: true }) set court(v: Court) {
    this._court.set(v);
  }
  private _court = signal<Court>({} as Court);

  @Input({ required: true }) set days(v: string[]) {
    this._days.set(v);
  }
  private _days = signal<string[]>([]);

  @Input({ required: true }) set bookings(v: Booking[]) {
    this._bookings.set(v);
  }
  private _bookings = signal<Booking[]>([]);

  @Input({ required: true }) set members(v: Member[]) {
    this._members.set(v);
  }
  private _members = signal<Member[]>([]);

  /** Clique em uma célula livre abre o formulário já preenchido. */
  @Output() picked = new EventEmitter<{ date: string; hour: number }>();
  @Output() canceled = new EventEmitter<Booking>();

  protected heads = computed<DayHead[]>(() => {
    const lang = this.lang();
    return this._days().map((day) => ({
      date: day,
      weekday: formatWeekday(`${day}T12:00:00`, lang),
      dayMonth: formatDayMonth(`${day}T12:00:00`, lang),
    }));
  });

  protected rows = computed<HourRow[]>(() => {
    const court = this._court();
    if (!court.openFrom) return [];
    const openFrom = Number(court.openFrom.slice(0, 2));
    const openTo = Number(court.openTo.slice(0, 2));
    const hours = Array.from({ length: openTo - openFrom }, (_, i) => openFrom + i);
    const bookings = this._bookings();
    const members = this._members();

    const memberName = (id: number) => members.find((member) => member.id === id)?.name ?? '—';
    const bookingAt = (date: string, hour: number) =>
      bookings.find((booking) => {
        if (booking.date !== date) return false;
        const from = Number(booking.from.slice(0, 2));
        const to = Number(booking.to.slice(0, 2));
        return hour >= from && hour < to;
      });

    return hours.map((hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      cells: this._days().map((day) => {
        const booking = bookingAt(day, hour);
        const canceled = booking?.status === 'cancelada';
        return {
          key: `${day}-${hour}`,
          date: day,
          hour,
          booking,
          canceled: !!canceled,
          label: booking ? memberName(booking.memberId) : '',
          title: booking
            ? canceled && booking.note === 'conflito'
              ? this.transloco.translate('courts.cancelReason.conflito')
              : `${memberName(booking.memberId)} · ${booking.from}–${booking.to}`
            : '',
        };
      }),
    }));
  });
}
