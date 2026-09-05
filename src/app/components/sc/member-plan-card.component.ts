import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { MemberPlan } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';

const ICON: Record<MemberPlan, string> = {
  torcedor: 'ticket',
  prata: 'shield',
  ouro: 'trophy',
};

@Component({
  selector: 'sc-member-plan-card',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      [class]="
        'surface-card relative flex flex-col rounded-2xl border p-6 transition ' +
        (selected ? 'border-brand-500 shadow-theme-lg' : featured ? 'border-brand-200 dark:border-brand-500/40' : '')
      "
      *transloco="let t"
    >
      @if (featured) {
        <span
          class="absolute -top-3 left-6 rounded-full bg-brand-500 px-3 py-1 text-[11px] font-semibold text-white"
        >
          {{ t('plan.ouro') }}
        </span>
      }

      <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
        <app-icon [name]="icon()" [size]="20" />
      </span>

      <h3 class="mt-4 text-lg font-bold text-heading">{{ t('plan.' + _plan()) }}</h3>
      <p class="mt-1 text-sm text-muted">{{ t('planDesc.' + _plan()) }}</p>

      <p class="mt-5 flex items-end gap-1">
        <span class="text-title-sm font-bold text-heading">{{ priceLabel() }}</span>
        <span class="pb-1.5 text-sm text-muted">{{ t('membership.perMonth') }}</span>
      </p>

      <ul class="mt-5 flex-1 space-y-2.5 text-sm">
        @for (perk of perks; track perk) {
          <li class="flex items-start gap-2 text-body">
            <app-icon name="check" [size]="16" class="mt-0.5 shrink-0 text-success-500" [strokeWidth]="2.4" />
            {{ t('planPerks.' + perk) }}
          </li>
        }
      </ul>

      <button
        type="button"
        (click)="chosen.emit()"
        [class]="
          'focus-ring mt-6 flex h-11 w-full items-center justify-center rounded-lg text-sm font-medium transition ' +
          (selected ? 'bg-brand-600 text-white' : 'bg-brand-500 text-white hover:bg-brand-600')
        "
      >
        {{ selected ? t('membership.chosen') : t('membership.choose', { plan: t('plan.' + _plan()) }) }}
      </button>
    </div>
  `,
})
export class MemberPlanCardComponent {
  private lang = activeLang();

  @Input({ required: true }) set plan(v: MemberPlan) {
    this._plan.set(v);
  }
  protected _plan = signal<MemberPlan>('torcedor');

  @Input({ required: true }) set price(v: number) {
    this._price.set(v);
  }
  private _price = signal(0);

  @Input() perks: string[] = [];
  @Input() featured = false;
  @Input() selected = false;

  @Output() chosen = new EventEmitter<void>();

  protected icon = computed(() => ICON[this._plan()]);
  protected priceLabel = computed(() => formatCurrency(this._price(), this.lang()));
}
