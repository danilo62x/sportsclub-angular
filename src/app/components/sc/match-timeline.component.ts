import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import type { MatchEvent, Player } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { CardIconComponent } from './card-icon.component';

const ICON: Record<string, string> = {
  gol: 'ball',
  'gol-contra': 'ball',
  assistencia: 'zap',
  entra: 'swap',
  sai: 'swap',
};

interface Row {
  event: MatchEvent;
  player?: Player;
  isCard: boolean;
  cardKind: 'amarelo' | 'vermelho' | 'vermelho-direto';
  opponentSide: boolean;
  icon: string;
  detail: string;
}

/** Linha do tempo da súmula: minuto, ocorrência e quem participou. */
@Component({
  selector: 'sc-match-timeline',
  standalone: true,
  imports: [TranslocoModule, IconComponent, CardIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="relative space-y-4 border-l border-themed pl-6" *transloco="let t">
      @for (row of rows(); track row.event.id) {
        <li class="relative">
          <span
            [class]="
              'absolute top-0.5 -left-[31px] flex h-6 w-6 items-center justify-center rounded-full border-2 ' +
              (row.opponentSide
                ? 'border-gray-200 bg-gray-100 text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400'
                : 'border-brand-100 bg-brand-50 text-brand-600 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300')
            "
          >
            @if (row.isCard) {
              <sc-card-icon [kind]="row.cardKind" [size]="12" />
            } @else {
              <app-icon [name]="row.icon" [size]="12" [strokeWidth]="2.2" />
            }
          </span>

          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-medium text-heading">
                <span class="mr-2 font-mono text-xs text-muted">{{ row.event.minute }}&rsquo;</span>
                {{ t('eventKind.' + row.event.kind) }}
              </p>
              <p class="truncate text-xs text-muted">{{ row.detail }}</p>
            </div>
            @if (removable) {
              <button
                type="button"
                (click)="removed.emit(row.event.id)"
                [title]="removeLabel"
                [attr.aria-label]="removeLabel"
                class="shrink-0 rounded-lg p-1.5 text-muted transition hover:bg-error-50 hover:text-error-600 dark:hover:bg-error-500/10"
              >
                <app-icon name="trash" [size]="15" />
              </button>
            }
          </div>
        </li>
      }
    </ol>
  `,
})
export class MatchTimelineComponent {
  @Input({ required: true }) set events(v: MatchEvent[]) {
    this._events.set(v);
  }
  private _events = signal<MatchEvent[]>([]);

  @Input({ required: true }) set players(v: Player[]) {
    this._players.set(v);
  }
  private _players = signal<Player[]>([]);

  @Input() set opponentName(v: string) {
    this._opponentName.set(v);
  }
  private _opponentName = signal('');

  /** Ação de apagar a ocorrência (área do clube). */
  @Input() removable = false;
  @Input() removeLabel = '';

  @Output() removed = new EventEmitter<number>();

  protected rows = computed<Row[]>(() =>
    this._events().map((event) => {
      const player = event.playerId !== null ? this._players().find((p) => p.id === event.playerId) : undefined;
      const isCard = event.kind === 'amarelo' || event.kind === 'vermelho' || event.kind === 'vermelho-direto';
      const opponentSide = event.playerId === null;
      const detail = player
        ? `${player.number} · ${player.name}${event.note ? ` · ${event.note}` : ''}`
        : (event.note ?? this._opponentName());
      return {
        event,
        player,
        isCard,
        cardKind: event.kind as 'amarelo' | 'vermelho' | 'vermelho-direto',
        opponentSide,
        icon: ICON[event.kind] ?? 'activity',
        detail,
      };
    })
  );
}
