import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoModule } from '@jsverse/transloco';
import { scImage } from '@app/core/data/mock';
import type { Player } from '@app/core/data/types';
import { PositionBadgeComponent } from './position-badge.component';

/** Ficha compacta do atleta: número, apelido e posição. */
@Component({
  selector: 'sc-player-chip',
  standalone: true,
  imports: [NgTemplateOutlet, TranslocoModule, PositionBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #rowContent>
      @if (photo) {
        <img [src]="photoUrl()" alt="" loading="lazy" class="h-9 w-9 shrink-0 rounded-full object-cover" />
      } @else {
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"
        >
          {{ _player().number }}
        </span>
      }
      <span class="min-w-0 flex-1 text-left">
        <span class="block truncate text-sm font-medium text-heading">{{ _player().name }}</span>
        <span class="block truncate text-xs text-muted">
          @if (note) {
            {{ note }}
          } @else {
            {{ 'position.' + _player().position | transloco }} · {{ 'squad.number' | transloco }}
            {{ _player().number }}
          }
        </span>
      </span>
      <sc-position-badge [position]="_player().position" />
    </ng-template>

    @if (_variant() === 'pitch') {
      <button
        type="button"
        (click)="picked.emit()"
        [disabled]="disabled"
        class="flex w-full flex-col items-center gap-1 text-center disabled:cursor-not-allowed"
      >
        <span
          [class]="
            'flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-bold text-white shadow-theme-md transition sm:h-11 sm:w-11 sm:text-base ' +
            (warn ? 'border-warning-400 bg-warning-500' : 'border-white/70 bg-brand-600')
          "
        >
          {{ _player().number }}
        </span>
        <span
          class="max-w-[74px] truncate rounded bg-gray-900/70 px-1.5 py-0.5 text-[10px] font-medium text-white sm:max-w-[92px] sm:text-[11px]"
        >
          {{ _player().nickname }}
        </span>
        @if (slot) {
          <span class="text-[9px] font-semibold uppercase tracking-wide text-white/70">{{ slot }}</span>
        }
      </button>
    } @else if (clickable) {
      <button
        type="button"
        (click)="picked.emit()"
        [disabled]="disabled"
        [class]="
          'flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition ' +
          (disabled ? 'cursor-not-allowed opacity-60' : 'hover:bg-gray-50 dark:hover:bg-white/5') +
          (warn ? ' ring-1 ring-warning-300' : '')
        "
      >
        <ng-container *ngTemplateOutlet="rowContent" />
      </button>
    } @else {
      <div class="flex items-center gap-3 rounded-lg px-2 py-2">
        <ng-container *ngTemplateOutlet="rowContent" />
      </div>
    }
  `,
})
export class PlayerChipComponent {
  @Input({ required: true }) set player(v: Player) {
    this._player.set(v);
  }
  protected _player = signal<Player>({} as Player);

  /** Rótulo da vaga ocupada, quando o chip está no campo. */
  @Input() slot?: string;

  @Input() set variant(v: 'pitch' | 'row') {
    this._variant.set(v);
  }
  protected _variant = signal<'pitch' | 'row'>('row');

  /** Contorno de aviso: jogador escalado fora da posição natural. */
  @Input() warn = false;
  @Input() disabled = false;
  /** Motivo já traduzido, exibido em vez das estatísticas. */
  @Input() note?: string;
  @Input() photo = false;
  /** Sem isto o chip é só visualização, e não um botão. */
  @Input() clickable = false;

  @Output() picked = new EventEmitter<void>();

  protected photoUrl = computed(() => scImage(this._player().photoSeed, 96, 96));
}
