import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { UiService } from '@app/core/services/ui.service';
import { VISITOR_MEMBER_ID, scImage } from '@app/core/data/mock';
import { duesOfMember, memberBlocked, memberById } from '@app/core/data/query';
import type { MemberPlan } from '@app/core/data/types';
import { formatCurrency, formatDate, formatMonth } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { pluralKey } from '@app/lib/i18n';
import { usePageTitle } from '@app/core/page-title';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { FormFieldComponent } from '@app/components/ui/form-field.component';
import { MemberPlanCardComponent } from '@app/components/sc/member-plan-card.component';
import { PlanPillComponent } from '@app/components/sc/status-pill.component';

const PLANS: MemberPlan[] = ['torcedor', 'prata', 'ouro'];

/** Benefícios de cada plano — o comparativo lê daqui, sem tabela paralela. */
const PERKS: Record<MemberPlan, string[]> = {
  torcedor: ['ticket', 'store'],
  prata: ['ticket', 'store', 'seat', 'court'],
  ouro: ['ticket', 'store', 'seat', 'court', 'guest', 'priority', 'vote'],
};

const ALL_PERKS = ['ticket', 'store', 'seat', 'court', 'guest', 'priority', 'vote'];

@Component({
  selector: 'app-membership-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TranslocoModule,
    IconComponent,
    FormFieldComponent,
    MemberPlanCardComponent,
    PlanPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <!-- ---- Chamada ---- -->
      <section class="relative isolate overflow-hidden border-b border-themed">
        <img [src]="cover" alt="" class="absolute inset-0 h-full w-full object-cover" />
        <div class="absolute inset-0 bg-gray-900/80"></div>
        <div class="relative mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
          <p
            class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90"
          >
            <app-icon name="ticket" [size]="13" />
            {{ t('membership.plansTitle') }}
          </p>
          <h1 class="mt-5 text-3xl font-bold text-white sm:text-title-md">{{ t('membership.title') }}</h1>
          <p class="mt-4 text-base text-white/80">{{ t('membership.subtitle') }}</p>
        </div>
      </section>

      <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <!-- ---- Planos ---- -->
        <section>
          <h2 class="text-title-sm font-bold text-heading">{{ t('membership.plansTitle') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('membership.plansSubtitle') }}</p>

          <div class="mt-8 grid gap-6 lg:grid-cols-3">
            @for (item of plans; track item) {
              <sc-member-plan-card
                [plan]="item"
                [price]="store.rules().planPrice[item]"
                [perks]="perksOf(item)"
                [featured]="item === 'ouro'"
                [selected]="plan() === item"
                (chosen)="choose(item)"
              />
            }
          </div>
        </section>

        <!-- ---- Comparativo ---- -->
        <section class="mt-12">
          <h2 class="text-base font-semibold text-heading">{{ t('membership.compare') }}</h2>
          <div class="surface-card mt-4 overflow-hidden rounded-2xl border">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr class="border-b border-themed text-xs uppercase tracking-wide text-muted">
                    <th class="px-5 py-3 font-medium">{{ t('membership.join.plan') }}</th>
                    @for (item of plans; track item) {
                      <th class="px-4 py-3 text-center font-medium">{{ t('plan.' + item) }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (perk of allPerks; track perk) {
                    <tr class="border-b border-themed last:border-0">
                      <td class="px-5 py-3 text-body">{{ t('planPerks.' + perk) }}</td>
                      @for (item of plans; track item) {
                        <td class="px-4 py-3 text-center">
                          @if (hasPerk(item, perk)) {
                            <app-icon name="check" [size]="17" [strokeWidth]="2.4" class="mx-auto text-success-500" />
                          } @else {
                            <span class="text-muted">—</span>
                          }
                        </td>
                      }
                    </tr>
                  }
                  <tr class="border-t border-themed bg-gray-50 dark:bg-white/5">
                    <td class="px-5 py-3 font-medium text-heading">{{ t('membership.card.fee') }}</td>
                    @for (item of plans; track item) {
                      <td class="px-4 py-3 text-center font-bold text-heading">
                        {{ money(store.rules().planPrice[item]) }}
                        <span class="text-xs font-normal text-muted">{{ t('membership.perMonth') }}</span>
                      </td>
                    }
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <div class="mt-12 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <!-- ---- Ficha de adesão ---- -->
          <section class="surface-card rounded-2xl border p-6 lg:p-8">
            <h2 class="text-base font-semibold text-heading">{{ t('membership.join.title') }}</h2>
            <p class="mt-1 text-sm text-muted">{{ t('membership.join.subtitle') }}</p>

            <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 grid gap-5 sm:grid-cols-2">
              <div class="sm:col-span-2">
                <app-form-field
                  name="name"
                  [control]="nameCtrl"
                  [label]="t('membership.join.name')"
                  placeholder="Bruno Salgado"
                  [errorText]="t('membership.join.requiredName')"
                />
              </div>
              <app-form-field
                name="email"
                type="email"
                [control]="emailCtrl"
                [label]="t('membership.join.email')"
                placeholder="voce@exemplo.com"
                [errorText]="t('membership.join.requiredEmail')"
              />
              <app-form-field
                name="phone"
                [control]="phoneCtrl"
                [label]="t('membership.join.phone')"
                placeholder="(11) 90000-0000"
                [errorText]="t('membership.join.requiredPhone')"
              />
              <app-form-field
                name="document"
                [control]="documentCtrl"
                [label]="t('membership.join.document')"
                placeholder="000.000.000-00"
                [errorText]="t('membership.join.requiredDocument')"
              />
              <app-form-field
                name="plan"
                control-type="select"
                [control]="planCtrl"
                [label]="t('membership.join.plan')"
              >
                @for (item of plans; track item) {
                  <option [value]="item">
                    {{ t('plan.' + item) }} · {{ money(store.rules().planPrice[item]) }}
                  </option>
                }
              </app-form-field>
              <div class="sm:col-span-2">
                <button
                  type="submit"
                  class="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <app-icon name="user-plus" [size]="16" />
                  {{ t('membership.join.submit') }}
                </button>
              </div>
            </form>
          </section>

          <!-- ---- Carteirinha do sócio de demonstração ---- -->
          @if (visitor(); as visitor) {
            @if (block(); as block) {
              <section class="surface-card rounded-2xl border p-6 lg:p-8">
                <h2 class="text-base font-semibold text-heading">{{ t('membership.card.title') }}</h2>
                <p class="mt-1 text-sm text-muted">{{ t('membership.card.subtitle') }}</p>

                <div class="mt-5 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-500 p-5 text-white">
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <p class="text-xs uppercase tracking-wider text-white/70">{{ t('brand') }}</p>
                      <p class="mt-1 truncate text-lg font-bold">{{ visitor.name }}</p>
                      <p class="truncate text-xs text-white/70">{{ visitor.document }}</p>
                    </div>
                    <img
                      [src]="visitor.avatar"
                      alt=""
                      class="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-white/40"
                    />
                  </div>
                  <div class="mt-6 flex items-end justify-between gap-3">
                    <div>
                      <p class="text-[11px] uppercase tracking-wide text-white/60">{{ t('membership.card.since') }}</p>
                      <p class="text-sm font-semibold">{{ dateOf(visitor.joinedAt) }}</p>
                    </div>
                    <div class="text-right">
                      <p class="text-[11px] uppercase tracking-wide text-white/60">{{ t('membership.card.plan') }}</p>
                      <p class="text-sm font-semibold">{{ t('plan.' + visitor.plan) }}</p>
                    </div>
                  </div>
                </div>

                <dl class="mt-5 space-y-3 text-sm">
                  <div class="flex items-center justify-between gap-3">
                    <dt class="text-muted">{{ t('membership.card.plan') }}</dt>
                    <dd><sc-plan-pill [plan]="visitor.plan" /></dd>
                  </div>
                  <div class="flex items-center justify-between gap-3 border-t border-themed pt-3">
                    <dt class="text-muted">{{ t('membership.card.fee') }}</dt>
                    <dd class="font-medium text-heading">
                      {{ money(store.rules().planPrice[visitor.plan]) }}{{ t('membership.perMonth') }}
                    </dd>
                  </div>
                  <div class="flex items-center justify-between gap-3 border-t border-themed pt-3">
                    <dt class="text-muted">{{ t('membership.card.nextDue') }}</dt>
                    <dd class="font-medium text-heading">
                      {{ block.month ? monthOf(block.month) : t('common.none') }}
                    </dd>
                  </div>
                  <div class="flex items-center justify-between gap-3 border-t border-themed pt-3">
                    <dt class="text-muted">{{ t('membership.card.reserveRight') }}</dt>
                    <dd
                      [class]="
                        'inline-flex items-center gap-1.5 font-semibold ' +
                        (block.blocked ? 'text-error-500' : 'text-success-600')
                      "
                    >
                      <app-icon [name]="block.blocked ? 'ban' : 'check-circle'" [size]="15" />
                      {{ block.blocked ? t('membership.card.blocked') : t('membership.card.allowed') }}
                    </dd>
                  </div>
                </dl>

                @if (block.blocked) {
                  <div
                    class="mt-5 rounded-xl border border-error-200 bg-error-50 p-4 dark:border-error-500/30 dark:bg-error-500/10"
                  >
                    <p class="text-xs text-error-700 dark:text-error-400">{{ blockedText() }}</p>
                    <button
                      type="button"
                      (click)="settle()"
                      class="focus-ring mt-3 inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
                    >
                      <app-icon name="wallet" [size]="15" />
                      {{ t('membership.card.settle') }}
                    </button>
                  </div>
                } @else {
                  <p
                    class="mt-5 rounded-xl border border-success-200 bg-success-50 p-4 text-xs text-success-700 dark:border-success-500/30 dark:bg-success-500/10 dark:text-success-500"
                  >
                    {{ t('membership.card.okText') }}
                  </p>
                }
              </section>
            }
          }
        </div>
      </div>
    </div>
  `,
})
export class MembershipComponent {
  protected store = inject(ClubService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected plans = PLANS;
  protected allPerks = ALL_PERKS;
  protected cover = scImage('arena-sede-social', 1600, 800);
  /** "Agora" resolvido uma vez: a carteirinha e o atraso da mensalidade usam o mesmo instante. */
  private now = Date.now();

  protected plan = signal<MemberPlan>('prata');

  protected form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    document: ['', Validators.required],
    phone: ['', Validators.required],
    plan: ['prata' as MemberPlan, Validators.required],
  });

  protected get nameCtrl() {
    return this.form.controls.name;
  }
  protected get emailCtrl() {
    return this.form.controls.email;
  }
  protected get documentCtrl() {
    return this.form.controls.document;
  }
  protected get phoneCtrl() {
    return this.form.controls.phone;
  }
  protected get planCtrl() {
    return this.form.controls.plan;
  }

  constructor() {
    usePageTitle('membership.title');
  }

  protected visitor = computed(() => memberById(this.store.members(), VISITOR_MEMBER_ID));

  protected block = computed(() => {
    const visitor = this.visitor();
    if (!visitor) return null;
    return memberBlocked(this.store.dues(), visitor.id, this.now, this.store.rules().blockAfterDaysLate);
  });

  private openDues = computed(() => {
    const visitor = this.visitor();
    if (!visitor) return [];
    return duesOfMember(this.store.dues(), visitor.id).filter((due) => due.paidAt === null);
  });

  protected blockedText = computed(() => {
    const block = this.block();
    const lang = this.lang();
    if (!block) return '';
    const daysLate = block.daysLate;
    const limit = this.store.rules().blockAfterDaysLate;
    return this.transloco.translate('membership.card.blockedText', {
      month: block.month ? formatMonth(block.month, lang) : '—',
      days: this.transloco.translate(pluralKey('common.daysCount', daysLate, lang), { count: daysLate }),
      limit: this.transloco.translate(pluralKey('common.daysCount', limit, lang), { count: limit }),
    });
  });

  choose(plan: MemberPlan) {
    this.plan.set(plan);
    this.form.controls.plan.setValue(plan);
  }

  settle() {
    for (const due of this.openDues()) this.store.setDuePaid(due.id, true, this.now);
    this.ui.notifySuccess(this.transloco.translate('membership.card.settled'));
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.ui.notifySuccess(this.transloco.translate('membership.join.success'));
    this.form.reset({ name: '', email: '', document: '', phone: '', plan: this.plan() });
  }

  protected perksOf = (plan: MemberPlan) => PERKS[plan];
  protected hasPerk = (plan: MemberPlan, perk: string) => PERKS[plan].includes(perk);
  protected money = (value: number) => formatCurrency(value, this.lang());
  protected dateOf = (iso: string) => formatDate(iso, this.lang());
  protected monthOf = (month: string) => formatMonth(month, this.lang());
}
