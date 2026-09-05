import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import type { Position } from '@app/core/data/types';

/** Cada setor do campo tem a sua cor — a leitura do elenco fica imediata. */
const COLOR: Record<Position, string> = {
  GOL: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400',
  ZAG: 'bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-500',
  LAT: 'bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-500',
  VOL: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  MEI: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
  PON: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
  ATA: 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400',
};

@Component({
  selector: 'sc-position-badge',
  standalone: true,
  imports: [TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      [class]="'inline-flex items-center rounded font-bold uppercase tracking-wide ' + dims() + ' ' + color()"
      [title]="'position.' + _position() | transloco"
    >
      {{ full ? ('position.' + _position() | transloco) : _position() }}
    </span>
  `,
})
export class PositionBadgeComponent {
  @Input({ required: true }) set position(v: Position) {
    this._position.set(v);
  }
  protected _position = signal<Position>('MEI');

  @Input() set size(v: 'sm' | 'md') {
    this._size.set(v);
  }
  protected _size = signal<'sm' | 'md'>('sm');

  /** Mostra o nome completo da posição em vez da sigla. */
  @Input() full = false;

  protected dims = computed(() => (this._size() === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'));
  protected color = computed(() => COLOR[this._position()]);
}
