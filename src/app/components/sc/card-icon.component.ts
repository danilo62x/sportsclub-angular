import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';

type Kind = 'amarelo' | 'vermelho' | 'vermelho-direto';

/**
 * O cartão do árbitro. O vermelho direto ganha um corte na diagonal para se
 * distinguir do segundo amarelo sem depender de legenda.
 */
@Component({
  selector: 'sc-card-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.width]="width()"
      [attr.height]="_size()"
      viewBox="0 0 10 14"
      [class]="'shrink-0 ' + (class || '')"
      aria-hidden="true"
    >
      <rect x="0.5" y="0.5" width="9" height="13" rx="1.5" [attr.fill]="fill()" stroke="rgba(0,0,0,0.25)" />
      @if (_kind() === 'vermelho-direto') {
        <path d="M2 12 8 2" stroke="#fff" stroke-width="1.4" stroke-linecap="round" />
      }
    </svg>
  `,
})
export class CardIconComponent {
  @Input({ required: true }) set kind(v: Kind) {
    this._kind.set(v);
  }
  protected _kind = signal<Kind>('amarelo');

  @Input() set size(v: number) {
    this._size.set(v);
  }
  protected _size = signal(14);

  @Input() class = '';

  protected width = computed(() => this._size() * 0.72);
  protected fill = computed(() => (this._kind() === 'amarelo' ? '#fdb022' : '#f04438'));
}
