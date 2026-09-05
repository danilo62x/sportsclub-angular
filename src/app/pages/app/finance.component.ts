import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import type { ApexOptions } from 'apexcharts';
import { ClubService } from '@app/core/services/club.service';
import { UiService } from '@app/core/services/ui.service';
import {
  cashByMonth,
  delinquentMembers,
  duesOfMonth,
  duesSummary,
  financeMonths,
  financeOfMonth,
  memberBlocked,
  memberById,
} from '@app/core/data/query';
import type { Dues, FinanceEntry, Member } from '@app/core/data/types';
import { formatCurrency, formatDate, formatMonth } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { pluralKey, usePlural } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { ApexChartComponent } from '@app/components/ui/apex-chart.component';
import { PaginationComponent } from '@app/components/ui/pagination.component';
import { BadgeComponent } from '@app/components/ui/badge.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { KpiCardComponent } from '@app/components/sc/kpi-card.component';
import { PlanPillComponent } from '@app/components/sc/status-pill.component';

const PAGE_SIZE = 10;

interface DueRow {
  due: Dues;
  member: Member;
  amount: string;
  paid: boolean;
  paidLabel: string;
}

interface LateRow {
  member: Member;
  month: string;
  amount: string;
  daysLabel: string;
}

interface EntryRow {
  entry: FinanceEntry;
  date: string;
  amount: string;
}

@Component({
  selector: 'app-finance-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    ApexChartComponent,
    PaginationComponent,
    BadgeComponent,
    IconComponent,
    KpiCardComponent,
    PlanPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('finance.title')" [subtitle]="t('finance.subtitle')">
        <label class="flex items-center gap-2 text-sm text-muted">
          <span class="whitespace-nowrap">{{ t('finance.month') }}</span>
          <select
            [ngModel]="month()"
            (ngModelChange)="onMonth($event)"
            class="focus-ring rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
          >
            @for (item of monthOptions(); track item.value) {
              <option [value]="item.value">{{ item.label }}</option>
            }
          </select>
        </label>
      </app-page-header>

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <sc-kpi-card
          icon="receipt"
          accent="brand"
          [title]="t('finance.kpi.billed')"
          [value]="money(summary().billed)"
          [hint]="billedHint()"
        />
        <sc-kpi-card
          icon="banknote"
          accent="success"
          [title]="t('finance.kpi.received')"
          [value]="money(summary().received)"
          [hint]="receivedHint()"
        />
        <sc-kpi-card
          icon="alert-triangle"
          accent="error"
          [title]="t('finance.kpi.open')"
          [value]="money(summary().open)"
          [hint]="openHint()"
        />
        <sc-kpi-card
          icon="wallet"
          [accent]="balanceAccent()"
          [title]="t('finance.kpi.balance')"
          [value]="money(monthCash()?.balance ?? 0)"
          [hint]="t('finance.kpi.balanceHint')"
        />
      </div>

      <!-- ---- Caixa por mês ---- -->
      <div class="surface-card mt-6 rounded-2xl border p-5 lg:p-6">
        <h2 class="text-base font-semibold text-heading">{{ t('finance.chart.title') }}</h2>
        <div class="mt-4">
          <app-apex-chart type="bar" [height]="320" [series]="chartSeries()" [options]="chartOptions()" />
        </div>
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <!-- ---- Mensalidades da competência ---- -->
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-themed px-5 py-4">
            <h2 class="text-base font-semibold text-heading">{{ t('finance.duesTitle') }}</h2>
            <span class="text-xs text-muted">{{ monthLabel() }}</span>
          </div>

          @if (visibleDues().length) {
            <div class="overflow-x-auto">
              <table class="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr class="border-b border-themed text-xs uppercase tracking-wide text-muted">
                    <th class="px-5 py-3 font-medium">{{ t('finance.columns.member') }}</th>
                    <th class="px-4 py-3 font-medium">{{ t('finance.columns.plan') }}</th>
                    <th class="px-4 py-3 text-right font-medium">{{ t('finance.columns.amount') }}</th>
                    <th class="px-4 py-3 font-medium">{{ t('finance.columns.paidAt') }}</th>
                    <th class="px-4 py-3 font-medium">{{ t('common.actions') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of visibleDues(); track row.due.id) {
                    <tr class="border-b border-themed last:border-0">
                      <td class="px-5 py-3">
                        <span class="block truncate font-medium text-heading">{{ row.member.name }}</span>
                        <span class="block truncate text-xs text-muted">{{ row.member.email }}</span>
                      </td>
                      <td class="px-4 py-3"><sc-plan-pill [plan]="row.member.plan" /></td>
                      <td class="px-4 py-3 text-right font-medium text-heading">{{ row.amount }}</td>
                      <td class="px-4 py-3">
                        @if (row.paid) {
                          <span class="text-xs text-success-600">{{ row.paidLabel }}</span>
                        } @else {
                          <span class="text-xs text-error-500">{{ t('members.drawer.open') }}</span>
                        }
                      </td>
                      <td class="px-4 py-3">
                        <button
                          type="button"
                          (click)="toggleDue(row)"
                          [class]="
                            'focus-ring rounded-lg px-2.5 py-1.5 text-xs font-medium transition ' +
                            (!row.paid
                              ? 'bg-brand-500 text-white hover:bg-brand-600'
                              : 'border border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
                          "
                        >
                          {{ !row.paid ? t('members.drawer.markPaid') : t('members.drawer.markOpen') }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="border-t border-themed p-4">
              <app-pagination [page]="current()" [totalPages]="totalPages()" (onChange)="page.set($event)" />
            </div>
          } @else {
            <p class="px-5 py-10 text-center text-sm text-muted">{{ t('finance.empty') }}</p>
          }
        </div>

        <!-- ---- Inadimplentes ---- -->
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="flex items-center justify-between gap-2 border-b border-themed px-5 py-4">
            <h2 class="text-base font-semibold text-heading">{{ t('finance.delinquentTitle') }}</h2>
            <span class="text-xs text-muted">
              {{ pl('common.membersCount', lateCount()) | transloco: { count: lateCount() } }}
            </span>
          </div>

          @if (lateRows().length) {
            <ul class="max-h-[520px] divide-y divide-themed overflow-y-auto">
              @for (row of lateRows(); track row.member.id) {
                <li class="flex items-center justify-between gap-3 px-5 py-3">
                  <div class="min-w-0">
                    <p class="truncate text-sm font-medium text-heading">{{ row.member.name }}</p>
                    <p class="truncate text-xs text-muted">{{ row.month }} · {{ row.amount }}</p>
                  </div>
                  <app-badge color="error" icon="clock">{{ row.daysLabel }}</app-badge>
                </li>
              }
            </ul>
          } @else {
            <p class="px-5 py-10 text-center text-sm text-muted">{{ t('finance.delinquentEmpty') }}</p>
          }
        </div>
      </div>

      <!-- ---- Lançamentos avulsos ---- -->
      <div class="surface-card mt-6 overflow-hidden rounded-2xl border">
        <div class="flex items-center justify-between gap-2 border-b border-themed px-5 py-4">
          <h2 class="text-base font-semibold text-heading">{{ t('finance.entriesTitle') }}</h2>
          <span class="text-xs text-muted">{{ monthLabel() }}</span>
        </div>

        @if (entries().length) {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs uppercase tracking-wide text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('finance.columns.date') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('finance.columns.kind') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('finance.columns.category') }}</th>
                  <th class="px-4 py-3 font-medium">{{ t('finance.columns.description') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('finance.columns.amount') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of entries(); track row.entry.id) {
                  <tr class="border-b border-themed last:border-0">
                    <td class="px-5 py-3 text-muted">{{ row.date }}</td>
                    <td class="px-4 py-3">
                      <app-badge [color]="row.entry.kind === 'receita' ? 'success' : 'error'" [dot]="true">
                        {{ t('finance.kind.' + row.entry.kind) }}
                      </app-badge>
                    </td>
                    <td class="px-4 py-3 text-muted">{{ t('finance.category.' + row.entry.category) }}</td>
                    <td class="max-w-[280px] truncate px-4 py-3 text-body">{{ row.entry.description }}</td>
                    <td
                      [class]="
                        'px-5 py-3 text-right font-semibold ' +
                        (row.entry.kind === 'receita' ? 'text-success-600' : 'text-error-500')
                      "
                    >
                      {{ row.entry.kind === 'receita' ? '+' : '−' }}{{ row.amount }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="px-5 py-10 text-center text-sm text-muted">{{ t('finance.empty') }}</p>
        }

        <div class="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-themed px-5 py-4 text-sm">
          <span class="inline-flex items-center gap-2 text-muted">
            <app-icon name="trending-up" [size]="15" class="text-success-600" />
            {{ t('finance.chart.revenue') }}:
            <strong class="text-heading">{{ money(monthCash()?.revenue ?? 0) }}</strong>
          </span>
          <span class="inline-flex items-center gap-2 text-muted">
            <app-icon name="trending-down" [size]="15" class="text-error-500" />
            {{ t('finance.chart.expense') }}:
            <strong class="text-heading">{{ money(monthCash()?.expense ?? 0) }}</strong>
          </span>
          <span class="inline-flex items-center gap-2 text-muted">
            <app-icon name="wallet" [size]="15" class="text-brand-500" />
            {{ t('finance.kpi.balance') }}:
            <strong class="text-heading">{{ money(monthCash()?.balance ?? 0) }}</strong>
          </span>
        </div>
      </div>
    </div>
  `,
})
export class FinanceComponent {
  private store = inject(ClubService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected pl = usePlural();
  /** "Agora" resolvido uma vez: a inadimplência da tela toda usa o mesmo instante. */
  private now = Date.now();

  protected months = computed(() => financeMonths(this.store.dues(), this.store.finance()));
  protected month = signal(financeMonths(this.store.dues(), this.store.finance())[0] ?? '');
  protected page = signal(1);

  constructor() {
    usePageTitle('finance.title');
  }

  protected monthOptions = computed(() => {
    const lang = this.lang();
    return this.months().map((value) => ({ value, label: formatMonth(value, lang) }));
  });
  protected monthLabel = computed(() => formatMonth(this.month(), this.lang()));

  protected summary = computed(() => duesSummary(this.store.dues(), this.month()));

  private cash = computed(() =>
    cashByMonth(this.store.finance(), this.store.dues(), [...this.months()].slice(0, 6).reverse())
  );
  protected monthCash = computed(() => this.cash().find((row) => row.month === this.month()));
  protected balanceAccent = computed<'error' | 'success'>(() => {
    const cash = this.monthCash();
    return cash && cash.balance < 0 ? 'error' : 'success';
  });

  private monthDues = computed<DueRow[]>(() => {
    const lang = this.lang();
    const members = this.store.members();
    return duesOfMonth(this.store.dues(), this.month())
      .map((due) => ({ due, member: memberById(members, due.memberId) }))
      .filter((row): row is { due: Dues; member: Member } => row.member !== undefined)
      .sort((a, b) => Number(a.due.paidAt !== null) - Number(b.due.paidAt !== null) || a.due.id - b.due.id)
      .map(({ due, member }) => ({
        due,
        member,
        amount: formatCurrency(due.amount, lang),
        paid: due.paidAt !== null,
        paidLabel: due.paidAt
          ? this.transloco.translate('members.drawer.paid', { date: formatDate(due.paidAt, lang) })
          : '',
      }));
  });

  protected totalPages = computed(() => Math.max(1, Math.ceil(this.monthDues().length / PAGE_SIZE)));
  protected current = computed(() => Math.min(this.page(), this.totalPages()));
  protected visibleDues = computed(() =>
    this.monthDues().slice((this.current() - 1) * PAGE_SIZE, this.current() * PAGE_SIZE)
  );

  private late = computed(() =>
    delinquentMembers(this.store.members(), this.store.dues(), this.now, this.store.rules().blockAfterDaysLate)
  );
  protected lateCount = computed(() => this.late().length);

  protected lateRows = computed<LateRow[]>(() => {
    const lang = this.lang();
    const dues = this.store.dues();
    const blockAfter = this.store.rules().blockAfterDaysLate;
    return this.late()
      .slice(0, 30)
      .map((member) => {
        const block = memberBlocked(dues, member.id, this.now, blockAfter);
        return {
          member,
          month: block.month ? formatMonth(block.month, lang) : '—',
          amount: formatCurrency(block.amount, lang),
          daysLabel: this.transloco.translate(pluralKey('common.daysCount', block.daysLate, lang), {
            count: block.daysLate,
          }),
        };
      });
  });

  protected entries = computed<EntryRow[]>(() => {
    const lang = this.lang();
    return financeOfMonth(this.store.finance(), this.month()).map((entry) => ({
      entry,
      date: formatDate(entry.date, lang),
      amount: formatCurrency(entry.amount, lang),
    }));
  });

  protected billedHint = computed(() => {
    const count = this.summary().paidCount + this.summary().openCount;
    return this.transloco.translate(pluralKey('finance.kpi.billedHint', count, this.lang()), { count });
  });
  protected receivedHint = computed(() => {
    const count = this.summary().paidCount;
    return this.transloco.translate(pluralKey('finance.kpi.receivedHint', count, this.lang()), { count });
  });
  protected openHint = computed(() => {
    const count = this.summary().openCount;
    return this.transloco.translate(pluralKey('finance.kpi.openHint', count, this.lang()), { count });
  });

  protected chartSeries = computed(() => [
    { name: this.transloco.translate('finance.chart.revenue'), data: this.cash().map((row) => row.revenue) },
    { name: this.transloco.translate('finance.chart.expense'), data: this.cash().map((row) => row.expense) },
  ]);

  protected chartOptions = computed<ApexOptions>(() => {
    const lang = this.lang();
    return {
      chart: { type: 'bar', stacked: false },
      colors: ['#12b76a', '#f04438'],
      plotOptions: { bar: { columnWidth: '45%', borderRadius: 4 } },
      stroke: { show: false, width: 0 },
      xaxis: { categories: this.cash().map((row) => formatMonth(row.month, lang)) },
      yaxis: { labels: { formatter: (value: number) => formatCurrency(value, lang) } },
      legend: { position: 'top', horizontalAlign: 'right' },
    };
  });

  onMonth(value: string) {
    this.month.set(value);
    this.page.set(1);
  }

  toggleDue(row: DueRow) {
    this.store.setDuePaid(row.due.id, !row.paid, this.now);
    this.ui.notifySuccess(this.transloco.translate(!row.paid ? 'members.duesPaid' : 'members.duesOpen'));
  }

  protected money = (value: number) => formatCurrency(value, this.lang());
}
