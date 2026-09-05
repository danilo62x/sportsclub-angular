import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { BadgeComponent } from '@app/components/ui/badge.component';
import type { BookingStatus, Fitness, MatchStatus, MemberPlan, MemberStatus } from '@app/core/data/types';

type Color = 'brand' | 'success' | 'warning' | 'error' | 'gray';

const MATCH_COLOR: Record<MatchStatus, Color> = {
  agendada: 'brand',
  encerrada: 'gray',
  adiada: 'warning',
};

const MEMBER_COLOR: Record<MemberStatus, Color> = {
  ativo: 'success',
  suspenso: 'warning',
  cancelado: 'gray',
};

const BOOKING_COLOR: Record<BookingStatus, Color> = {
  confirmada: 'success',
  cancelada: 'error',
};

const FITNESS_COLOR: Record<Fitness, Color> = {
  apto: 'success',
  lesionado: 'error',
  transicao: 'warning',
};

const PLAN_COLOR: Record<MemberPlan, Color> = {
  torcedor: 'gray',
  prata: 'brand',
  ouro: 'warning',
};

@Component({
  selector: 'sc-match-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge [color]="color()" [dot]="true">{{ 'status.match.' + _status() | transloco }}</app-badge>`,
})
export class MatchStatusPillComponent {
  @Input({ required: true }) set status(v: MatchStatus) {
    this._status.set(v);
  }
  protected _status = signal<MatchStatus>('agendada');
  protected color = computed(() => MATCH_COLOR[this._status()]);
}

@Component({
  selector: 'sc-member-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge [color]="color()" [dot]="true">{{ 'status.member.' + _status() | transloco }}</app-badge>`,
})
export class MemberStatusPillComponent {
  @Input({ required: true }) set status(v: MemberStatus) {
    this._status.set(v);
  }
  protected _status = signal<MemberStatus>('ativo');
  protected color = computed(() => MEMBER_COLOR[this._status()]);
}

@Component({
  selector: 'sc-booking-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge [color]="color()" [dot]="true">{{ 'status.booking.' + _status() | transloco }}</app-badge>`,
})
export class BookingStatusPillComponent {
  @Input({ required: true }) set status(v: BookingStatus) {
    this._status.set(v);
  }
  protected _status = signal<BookingStatus>('confirmada');
  protected color = computed(() => BOOKING_COLOR[this._status()]);
}

@Component({
  selector: 'sc-fitness-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge [color]="color()" [dot]="true">{{ 'status.fitness.' + _fitness() | transloco }}</app-badge>`,
})
export class FitnessPillComponent {
  @Input({ required: true }) set fitness(v: Fitness) {
    this._fitness.set(v);
  }
  protected _fitness = signal<Fitness>('apto');
  protected color = computed(() => FITNESS_COLOR[this._fitness()]);
}

@Component({
  selector: 'sc-plan-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge [color]="color()">{{ 'plan.' + _plan() | transloco }}</app-badge>`,
})
export class PlanPillComponent {
  @Input({ required: true }) set plan(v: MemberPlan) {
    this._plan.set(v);
  }
  protected _plan = signal<MemberPlan>('torcedor');
  protected color = computed(() => PLAN_COLOR[this._plan()]);
}
