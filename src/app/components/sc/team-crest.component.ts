import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { crestColor } from '@app/core/data/mock';
import type { Team } from '@app/core/data/types';

/** Escudo desenhado a partir da semente: cor sólida e sigla, sem imagem. */
@Component({
  selector: 'sc-team-crest',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      [class]="'inline-flex shrink-0 items-center justify-center rounded-lg font-bold text-white ' + (class || '')"
      [style.width.px]="_size()"
      [style.height.px]="_size()"
      [style.backgroundColor]="color()"
      [style.fontSize.px]="fontSize()"
      [title]="_team()?.name || ''"
    >
      {{ _team()?.shortName ?? '—' }}
    </span>
  `,
})
export class TeamCrestComponent {
  @Input() set team(v: Team | undefined) {
    this._team.set(v);
  }
  protected _team = signal<Team | undefined>(undefined);

  @Input() set size(v: number) {
    this._size.set(v);
  }
  protected _size = signal(32);

  @Input() class = '';

  protected color = computed(() => crestColor(this._team()?.crestSeed ?? 'sem-escudo'));
  protected fontSize = computed(() => Math.round(this._size() * 0.36));
}
