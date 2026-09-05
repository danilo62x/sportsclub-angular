import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import type { FormationSlot, Player } from '@app/core/data/types';
import { PlayerChipComponent } from './player-chip.component';

/**
 * Posição de cada vaga em porcentagem do container (esquerda, topo). O gol do
 * Arena fica embaixo e o time ataca para cima, como num quadro de tática.
 */
const LAYOUT: Record<string, Record<string, [number, number]>> = {
  '4-3-3': {
    GK: [50, 88],
    LB: [15, 70],
    CB1: [37, 73],
    CB2: [63, 73],
    RB: [85, 70],
    CM1: [27, 49],
    CM2: [50, 53],
    CM3: [73, 49],
    LW: [18, 24],
    ST: [50, 16],
    RW: [82, 24],
  },
  '4-4-2': {
    GK: [50, 88],
    LB: [14, 70],
    CB1: [37, 73],
    CB2: [63, 73],
    RB: [86, 70],
    LM: [14, 48],
    CM1: [37, 52],
    CM2: [63, 52],
    RM: [86, 48],
    ST1: [37, 19],
    ST2: [63, 19],
  },
  '3-5-2': {
    GK: [50, 88],
    CB1: [28, 74],
    CB2: [50, 77],
    CB3: [72, 74],
    LWB: [12, 51],
    CM1: [33, 55],
    CM2: [50, 47],
    CM3: [67, 55],
    RWB: [88, 51],
    ST1: [37, 18],
    ST2: [63, 18],
  },
  '4-2-3-1': {
    GK: [50, 88],
    LB: [14, 71],
    CB1: [37, 74],
    CB2: [63, 74],
    RB: [86, 71],
    DM1: [35, 57],
    DM2: [65, 57],
    LAM: [18, 36],
    CAM: [50, 33],
    RAM: [82, 36],
    ST: [50, 14],
  },
};

/**
 * As linhas do campo saem de UM único `<path>`: nada é gerado por laço dentro
 * do `<svg>`. As vagas dos jogadores são elementos HTML posicionados por
 * `style` **sobre** o desenho, e não nós SVG — `@for` dentro de `<svg>` quebra
 * no Angular, e assim a conversão para Vue, Alpine ou Blade continua igual.
 */
const PITCH_LINES = [
  'M3 3 H97 V147 H3 Z',
  'M3 75 H97',
  'M59 75 A9 9 0 1 1 41 75 A9 9 0 1 1 59 75',
  'M50.9 75 A0.9 0.9 0 1 1 49.1 75 A0.9 0.9 0 1 1 50.9 75',
  'M30 3 V21 H70 V3',
  'M41 3 V10 H59 V3',
  'M39.6 21 A11 11 0 0 0 60.4 21',
  'M30 147 V129 H70 V147',
  'M41 147 V140 H59 V147',
  'M39.6 129 A11 11 0 0 1 60.4 129',
].join(' ');

interface SlotView {
  slot: string;
  left: number;
  top: number;
  player?: Player;
  selected: boolean;
  warn: boolean;
}

@Component({
  selector: 'sc-pitch-lineup',
  standalone: true,
  imports: [PlayerChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pitch-turf relative isolate aspect-[2/3] w-full overflow-hidden rounded-2xl">
      <svg
        viewBox="0 0 100 150"
        preserveAspectRatio="none"
        class="absolute inset-0 h-full w-full"
        aria-hidden="true"
        focusable="false"
      >
        <path [attr.d]="lines" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="0.6" />
      </svg>

      @for (view of views(); track view.slot) {
        <div
          class="absolute z-10 -translate-x-1/2 -translate-y-1/2"
          [style.left.%]="view.left"
          [style.top.%]="view.top"
        >
          <div [class]="'w-[68px] sm:w-[86px] ' + (view.selected ? 'rounded-xl ring-2 ring-white' : '')">
            @if (view.player) {
              <sc-player-chip
                [player]="view.player"
                [slot]="view.slot"
                variant="pitch"
                [warn]="view.warn"
                [disabled]="readOnly"
                (picked)="slotClick.emit(view.slot)"
              />
            } @else {
              <button
                type="button"
                [disabled]="readOnly"
                (click)="slotClick.emit(view.slot)"
                class="flex w-full flex-col items-center gap-1 disabled:cursor-not-allowed"
              >
                <span
                  class="flex h-9 w-9 items-center justify-center rounded-full border-2 border-dashed border-white/70 text-base font-bold text-white/80 sm:h-11 sm:w-11"
                >
                  {{ emptyLabel }}
                </span>
                <span
                  class="rounded bg-gray-900/60 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/80"
                >
                  {{ view.slot }}
                </span>
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class PitchLineupComponent {
  protected lines = PITCH_LINES;

  @Input({ required: true }) set formation(v: string) {
    this._formation.set(v);
  }
  private _formation = signal('4-3-3');

  @Input({ required: true }) set slots(v: FormationSlot[]) {
    this._slots.set(v);
  }
  private _slots = signal<FormationSlot[]>([]);

  @Input({ required: true }) set starters(v: { slot: string; playerId: number }[]) {
    this._starters.set(v);
  }
  private _starters = signal<{ slot: string; playerId: number }[]>([]);

  @Input({ required: true }) set players(v: Player[]) {
    this._players.set(v);
  }
  private _players = signal<Player[]>([]);

  @Input() set selectedSlot(v: string | null | undefined) {
    this._selectedSlot.set(v ?? null);
  }
  private _selectedSlot = signal<string | null>(null);

  /** Vagas ocupadas por jogador fora da posição natural. */
  @Input() set warnings(v: string[]) {
    this._warnings.set(v ?? []);
  }
  private _warnings = signal<string[]>([]);

  @Input() emptyLabel = '+';
  @Input() readOnly = false;

  @Output() slotClick = new EventEmitter<string>();

  protected views = computed<SlotView[]>(() => {
    const layout = LAYOUT[this._formation()] ?? LAYOUT['4-3-3'];
    const starters = this._starters();
    const players = this._players();
    const warnings = this._warnings();
    const selected = this._selectedSlot();

    return this._slots().map((slot) => {
      const point = layout[slot.slot] ?? [50, 50];
      const filled = starters.find((s) => s.slot === slot.slot);
      return {
        slot: slot.slot,
        left: point[0],
        top: point[1],
        player: filled ? players.find((p) => p.id === filled.playerId) : undefined,
        selected: selected === slot.slot,
        warn: warnings.includes(slot.slot),
      };
    });
  });
}
