import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { UiService } from '@app/core/services/ui.service';
import { bookingsOfMember, courtById, duesOfMember, memberBlocked } from '@app/core/data/query';
import type { Booking, Dues, Member, MemberPlan, MemberStatus } from '@app/core/data/types';
import { formatCurrency, formatDate, formatMonth } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { pluralKey, usePlural } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { DrawerComponent } from '@app/components/ui/drawer.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { PaginationComponent } from '@app/components/ui/pagination.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { SwitchToggleComponent } from '@app/components/ui/switch-toggle.component';
import { FormFieldComponent } from '@app/components/ui/form-field.component';
import { MemberStatusPillComponent, PlanPillComponent } from '@app/components/sc/status-pill.component';

const PLANS: MemberPlan[] = ['torcedor', 'prata', 'ouro'];
const STATUSES: MemberStatus[] = ['ativo', 'suspenso', 'cancelado'];
const PAGE_SIZE = 12;

interface Row {
  member: Member;
  blocked: boolean;
  daysLate: number;
  since: string;
}

interface DueRow {
  due: Dues;
  month: string;
  status: string;
  amount: string;
  open: boolean;
}

interface BookingRow {
  booking: Booking;
  court: string;
  when: string;
}

@Component({
  selector: 'app-members-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    ModalComponent,
    DrawerComponent,
    AvatarComponent,
    PaginationComponent,
    EmptyStateComponent,
    IconComponent,
    SwitchToggleComponent,
    FormFieldComponent,
    MemberStatusPillComponent,
    PlanPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('members.title')" [subtitle]="t('members.subtitle')">
        <button
          type="button"
          (click)="startCreate()"
          class="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="user-plus" [size]="16" />
          {{ t('members.new') }}
        </button>
      </app-page-header>

      <app-filter-bar
        [search]="search()"
        (searchChange)="onSearch($event)"
        [searchPlaceholder]="t('common.search')"
      >
        <app-filter-select [value]="plan()" (valueChange)="onPlan($event)" [label]="t('members.filterPlan')">
          <option value="">{{ t('common.all') }}</option>
          @for (item of plans; track item) {
            <option [value]="item">{{ t('plan.' + item) }}</option>
          }
        </app-filter-select>
        <app-filter-select [value]="status()" (valueChange)="onStatus($event)" [label]="t('members.filterStatus')">
          <option value="">{{ t('common.all') }}</option>
          @for (item of statuses; track item) {
            <option [value]="item">{{ t('status.member.' + item) }}</option>
          }
        </app-filter-select>
        <label filterAction class="flex items-center gap-2 text-sm text-muted">
          <app-switch-toggle [checked]="onlyLate()" (changed)="onOnlyLate($event)" size="sm" />
          {{ t('members.onlyLate') }}
        </label>
      </app-filter-bar>

      @if (visible().length) {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs uppercase tracking-wide text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('members.columns.name') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('members.columns.plan') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('members.columns.status') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('members.columns.since') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('members.columns.dues') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('common.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of visible(); track row.member.id) {
                  <tr class="border-b border-themed last:border-0">
                    <td class="px-5 py-3">
                      <button type="button" (click)="detail.set(row.member)" class="flex items-center gap-3 text-left">
                        <app-avatar [src]="row.member.avatar" [name]="row.member.name" size="sm" />
                        <span class="min-w-0">
                          <span class="block truncate font-medium text-heading">{{ row.member.name }}</span>
                          <span class="block truncate text-xs text-muted">{{ row.member.email }}</span>
                        </span>
                      </button>
                    </td>
                    <td class="px-4 py-3"><sc-plan-pill [plan]="row.member.plan" /></td>
                    <td class="px-4 py-3"><sc-member-status-pill [status]="row.member.status" /></td>
                    <td class="px-4 py-3 text-muted">{{ row.since }}</td>
                    <td class="px-4 py-3">
                      @if (row.blocked) {
                        <span class="inline-flex items-center gap-1.5 text-xs font-medium text-error-500">
                          <app-icon name="ban" [size]="13" />
                          {{ blockedLabel(row.daysLate) }}
                        </span>
                      } @else {
                        <span class="inline-flex items-center gap-1.5 text-xs text-success-600">
                          <app-icon name="check-circle" [size]="13" />
                          {{ t('members.drawer.allowed') }}
                        </span>
                      }
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-1">
                        <button
                          type="button"
                          (click)="detail.set(row.member)"
                          [title]="t('common.details')"
                          [attr.aria-label]="t('common.details')"
                          class="rounded-lg p-1.5 text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-white/10"
                        >
                          <app-icon name="eye" [size]="16" />
                        </button>
                        <button
                          type="button"
                          (click)="startEdit(row.member)"
                          [title]="t('common.edit')"
                          [attr.aria-label]="t('common.edit')"
                          class="rounded-lg p-1.5 text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-white/10"
                        >
                          <app-icon name="edit" [size]="16" />
                        </button>
                        <button
                          type="button"
                          (click)="removing.set(row.member)"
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

        <div class="mt-6 flex flex-col items-center gap-3">
          <p class="text-xs text-muted">
            {{ pl('common.membersCount', rows().length) | transloco: { count: rows().length } }}
          </p>
          <app-pagination [page]="current()" [totalPages]="totalPages()" (onChange)="page.set($event)" />
        </div>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="users" [title]="t('common.noResults')" />
        </div>
      }

      <!-- ---- Histórico do sócio ---- -->
      <app-drawer
        [open]="detail() !== null"
        (closed)="detail.set(null)"
        [title]="t('members.drawer.title')"
        [subtitle]="detail()?.name"
        width="max-w-lg"
      >
        @if (detail(); as member) {
          <div class="space-y-6">
            <div class="flex items-center gap-3">
              <app-avatar [src]="member.avatar" [name]="member.name" size="lg" />
              <div class="min-w-0">
                <p class="truncate text-base font-semibold text-heading">{{ member.name }}</p>
                <p class="truncate text-xs text-muted">{{ member.document }}</p>
                <div class="mt-1.5 flex items-center gap-2">
                  <sc-plan-pill [plan]="member.plan" />
                  <sc-member-status-pill [status]="member.status" />
                </div>
              </div>
            </div>

            <div
              [class]="
                'rounded-xl border p-3 text-xs ' +
                (detailBlocked()
                  ? 'border-error-200 bg-error-50 text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400'
                  : 'border-success-200 bg-success-50 text-success-700 dark:border-success-500/30 dark:bg-success-500/10 dark:text-success-500')
              "
            >
              {{ detailBlocked() ? blockedLabel(detailDaysLate()) : t('members.drawer.allowed') }}
            </div>

            <section>
              <h3 class="text-sm font-semibold text-heading">{{ t('members.drawer.history') }}</h3>
              <ul class="mt-3 space-y-2">
                @for (row of detailDues(); track row.due.id) {
                  <li class="flex items-center justify-between gap-3 rounded-lg border border-themed p-3">
                    <div class="min-w-0">
                      <p class="truncate text-sm font-medium text-heading">{{ row.month }}</p>
                      <p class="truncate text-xs text-muted">{{ row.status }}</p>
                    </div>
                    <div class="flex shrink-0 items-center gap-3">
                      <span class="text-sm font-semibold text-heading">{{ row.amount }}</span>
                      <button
                        type="button"
                        (click)="toggleDue(row)"
                        [class]="
                          'focus-ring rounded-lg px-2.5 py-1.5 text-xs font-medium transition ' +
                          (row.open
                            ? 'bg-brand-500 text-white hover:bg-brand-600'
                            : 'border border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
                        "
                      >
                        {{ row.open ? t('members.drawer.markPaid') : t('members.drawer.markOpen') }}
                      </button>
                    </div>
                  </li>
                }
              </ul>
            </section>

            <section>
              <h3 class="text-sm font-semibold text-heading">{{ t('members.drawer.bookings') }}</h3>
              @if (detailBookings().length) {
                <ul class="mt-3 space-y-2 text-sm">
                  @for (row of detailBookings(); track row.booking.id) {
                    <li class="flex items-center justify-between gap-3 border-b border-themed pb-2 last:border-0">
                      <span class="min-w-0 truncate text-body">{{ row.court }}</span>
                      <span class="shrink-0 text-xs text-muted">{{ row.when }}</span>
                    </li>
                  }
                </ul>
              } @else {
                <p class="mt-2 text-xs text-muted">{{ t('members.drawer.bookingsEmpty') }}</p>
              }
            </section>
          </div>
        }
      </app-drawer>

      <!-- ---- Formulário ---- -->
      <app-modal
        [open]="open()"
        (closed)="close()"
        size="lg"
        [title]="editing() ? t('members.edit') : t('members.new')"
        [subtitle]="t('members.subtitle')"
      >
        <form [formGroup]="form" (ngSubmit)="submit()" class="grid gap-5 sm:grid-cols-2">
          <div class="sm:col-span-2">
            <app-form-field
              name="name"
              [control]="form.controls.name"
              [label]="t('members.form.name')"
              [errorText]="t('members.form.requiredName')"
            />
          </div>
          <app-form-field
            name="email"
            type="email"
            [control]="form.controls.email"
            [label]="t('members.form.email')"
            [errorText]="t('members.form.requiredEmail')"
          />
          <app-form-field name="document" [control]="form.controls.document" [label]="t('members.form.document')" />
          <app-form-field
            name="plan"
            control-type="select"
            [control]="form.controls.plan"
            [label]="t('members.form.plan')"
          >
            @for (item of plans; track item) {
              <option [value]="item">{{ t('plan.' + item) }} · {{ money(store.rules().planPrice[item]) }}</option>
            }
          </app-form-field>
          <app-form-field
            name="status"
            control-type="select"
            [control]="form.controls.status"
            [label]="t('members.form.status')"
          >
            @for (item of statuses; track item) {
              <option [value]="item">{{ t('status.member.' + item) }}</option>
            }
          </app-form-field>
          <app-form-field
            name="joinedAt"
            type="date"
            [control]="form.controls.joinedAt"
            [label]="t('members.form.joinedAt')"
          />

          <div class="flex items-center justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              (click)="close()"
              class="focus-ring h-11 rounded-lg border border-themed px-5 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              {{ t('common.cancel') }}
            </button>
            <button
              type="submit"
              class="focus-ring h-11 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('common.save') }}
            </button>
          </div>
        </form>
      </app-modal>

      <!-- ---- Confirmação de remoção ---- -->
      <app-modal
        [open]="removing() !== null"
        (closed)="removing.set(null)"
        size="sm"
        [title]="removing() ? t('members.removeConfirm', { name: removing()!.name }) : ''"
        [hasFooter]="true"
      >
        @if (removing(); as member) {
          <p class="text-sm text-muted">{{ member.email }} · {{ removingBookings() }}</p>
        }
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
export class MembersComponent {
  protected store = inject(ClubService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected pl = usePlural();
  protected plans = PLANS;
  protected statuses = STATUSES;
  /** "Agora" resolvido uma vez: o atraso de todas as linhas usa o mesmo instante. */
  private now = Date.now();

  protected search = signal('');
  protected plan = signal('');
  protected status = signal('');
  protected onlyLate = signal(false);
  protected page = signal(1);

  protected editing = signal<Member | null>(null);
  protected creating = signal(false);
  protected removing = signal<Member | null>(null);
  protected detail = signal<Member | null>(null);
  protected open = computed(() => this.creating() || this.editing() !== null);

  protected form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    document: [''],
    plan: ['torcedor'],
    status: ['ativo'],
    joinedAt: [''],
  });

  constructor() {
    usePageTitle('members.title');
  }

  protected rows = computed<Row[]>(() => {
    const lang = this.lang();
    const query = this.search().trim().toLowerCase();
    const dues = this.store.dues();
    const blockAfter = this.store.rules().blockAfterDaysLate;
    const plan = this.plan();
    const status = this.status();
    const onlyLate = this.onlyLate();

    return this.store
      .members()
      .map((member) => {
        const block = memberBlocked(dues, member.id, this.now, blockAfter);
        return {
          member,
          blocked: block.blocked,
          daysLate: block.daysLate,
          since: formatDate(member.joinedAt, lang),
        };
      })
      .filter((row) => {
        if (plan && row.member.plan !== plan) return false;
        if (status && row.member.status !== status) return false;
        if (onlyLate && !row.blocked) return false;
        if (!query) return true;
        return (
          row.member.name.toLowerCase().includes(query) ||
          row.member.email.toLowerCase().includes(query) ||
          row.member.document.toLowerCase().includes(query)
        );
      });
  });

  protected totalPages = computed(() => Math.max(1, Math.ceil(this.rows().length / PAGE_SIZE)));
  protected current = computed(() => Math.min(this.page(), this.totalPages()));
  protected visible = computed(() =>
    this.rows().slice((this.current() - 1) * PAGE_SIZE, this.current() * PAGE_SIZE)
  );

  private detailBlock = computed(() => {
    const member = this.detail();
    if (!member) return null;
    return memberBlocked(this.store.dues(), member.id, this.now, this.store.rules().blockAfterDaysLate);
  });
  protected detailBlocked = computed(() => this.detailBlock()?.blocked ?? false);
  protected detailDaysLate = computed(() => this.detailBlock()?.daysLate ?? 0);

  protected detailDues = computed<DueRow[]>(() => {
    const member = this.detail();
    const lang = this.lang();
    if (!member) return [];
    return duesOfMember(this.store.dues(), member.id).map((due) => ({
      due,
      month: formatMonth(due.month, lang),
      status: due.paidAt
        ? this.transloco.translate('members.drawer.paid', { date: formatDate(due.paidAt, lang) })
        : this.transloco.translate('members.drawer.open'),
      amount: formatCurrency(due.amount, lang),
      open: due.paidAt === null,
    }));
  });

  protected detailBookings = computed<BookingRow[]>(() => {
    const member = this.detail();
    const lang = this.lang();
    if (!member) return [];
    return bookingsOfMember(this.store.bookings(), member.id)
      .slice(0, 6)
      .map((booking) => ({
        booking,
        court: courtById(this.store.courts(), booking.courtId)?.name ?? '—',
        when: `${formatDate(`${booking.date}T12:00:00`, lang)} · ${booking.from}–${booking.to}`,
      }));
  });

  protected removingBookings = computed(() => {
    const member = this.removing();
    const lang = this.lang();
    if (!member) return '';
    const count = bookingsOfMember(this.store.bookings(), member.id).length;
    return this.transloco.translate(pluralKey('common.bookingsCount', count, lang), { count });
  });

  protected blockedLabel(daysLate: number) {
    const lang = this.lang();
    return this.transloco.translate('members.drawer.blocked', {
      days: this.transloco.translate(pluralKey('common.daysCount', daysLate, lang), { count: daysLate }),
    });
  }

  onSearch(value: string) {
    this.search.set(value);
    this.page.set(1);
  }
  onPlan(value: string) {
    this.plan.set(value);
    this.page.set(1);
  }
  onStatus(value: string) {
    this.status.set(value);
    this.page.set(1);
  }
  onOnlyLate(value: boolean) {
    this.onlyLate.set(value);
    this.page.set(1);
  }

  startCreate() {
    this.editing.set(null);
    this.creating.set(true);
    this.form.reset({
      name: '',
      email: '',
      document: '',
      plan: 'torcedor',
      status: 'ativo',
      joinedAt: new Date(this.now).toISOString().slice(0, 10),
    });
  }

  startEdit(member: Member) {
    this.creating.set(false);
    this.editing.set(member);
    this.form.reset({
      name: member.name,
      email: member.email,
      document: member.document,
      plan: member.plan,
      status: member.status,
      joinedAt: member.joinedAt.slice(0, 10),
    });
  }

  close() {
    this.creating.set(false);
    this.editing.set(null);
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const values = this.form.getRawValue();
    this.store.saveMember({
      id: this.editing()?.id,
      name: values.name.trim(),
      email: values.email.trim(),
      document: values.document.trim(),
      plan: values.plan as MemberPlan,
      status: values.status as MemberStatus,
      joinedAt: new Date(`${values.joinedAt}T12:00:00`).toISOString(),
    });
    this.ui.notifySuccess(this.transloco.translate('members.saved'));
    this.close();
  }

  toggleDue(row: DueRow) {
    this.store.setDuePaid(row.due.id, row.open, this.now);
    this.ui.notifySuccess(
      this.transloco.translate(row.open ? 'members.duesPaid' : 'members.duesOpen')
    );
  }

  confirmRemove() {
    const member = this.removing();
    if (member) this.store.removeMember(member.id);
    this.ui.notifySuccess(this.transloco.translate('members.removed'));
    this.removing.set(null);
  }

  protected money = (value: number) => formatCurrency(value, this.lang());
}
