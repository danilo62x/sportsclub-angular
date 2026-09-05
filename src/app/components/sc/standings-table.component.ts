import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { CLUB_TEAM_ID } from '@app/core/data/mock';
import { decidedTies } from '@app/core/data/query';
import type { StandingRow, Team } from '@app/core/data/types';
import { TeamCrestComponent } from './team-crest.component';

const FORM_COLOR: Record<string, string> = {
  V: 'bg-success-500 text-white',
  E: 'bg-gray-300 text-gray-700 dark:bg-gray-600 dark:text-gray-100',
  D: 'bg-error-500 text-white',
};

interface RowView {
  row: StandingRow;
  team?: Team;
  isClub: boolean;
  zone: string;
  tie: string | null;
  diffLabel: string;
}

/**
 * A tabela derivada dos resultados. Cada linha empatada carrega o critério que
 * a separou da linha de cima — e o rodapé explica os pares um por um, coisa
 * que nenhuma tabela de admin genérico faz.
 */
@Component({
  selector: 'sc-standings-table',
  standalone: true,
  imports: [TranslocoModule, TeamCrestComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card overflow-hidden rounded-2xl border" *transloco="let t">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr class="border-b border-themed text-xs uppercase tracking-wide text-muted">
              <th class="px-3 py-3 text-center font-medium">{{ t('standings.position') }}</th>
              <th class="px-3 py-3 font-medium">{{ t('standings.team') }}</th>
              <th class="px-2 py-3 text-center font-bold">{{ t('standings.points') }}</th>
              <th class="px-2 py-3 text-center font-medium">{{ t('standings.played') }}</th>
              <th class="px-2 py-3 text-center font-medium">{{ t('standings.won') }}</th>
              <th class="px-2 py-3 text-center font-medium">{{ t('standings.drawn') }}</th>
              <th class="px-2 py-3 text-center font-medium">{{ t('standings.lost') }}</th>
              @if (!compact) {
                <th class="px-2 py-3 text-center font-medium">{{ t('standings.goalsFor') }}</th>
                <th class="px-2 py-3 text-center font-medium">{{ t('standings.goalsAgainst') }}</th>
              }
              <th class="px-2 py-3 text-center font-medium">{{ t('standings.diff') }}</th>
              @if (!compact) {
                <th class="px-3 py-3 text-center font-medium">{{ t('standings.form') }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (view of views(); track view.row.teamId) {
              <tr
                [class]="
                  'border-b border-themed last:border-0 ' +
                  view.zone +
                  (view.isClub ? ' bg-brand-50/60 dark:bg-brand-500/10' : '')
                "
              >
                <td class="px-3 py-2.5 text-center text-xs font-semibold text-muted">{{ view.row.position }}</td>
                <td class="px-3 py-2.5">
                  <div class="flex items-center gap-2.5">
                    <sc-team-crest [team]="view.team" [size]="26" />
                    <div class="min-w-0">
                      <p [class]="'truncate ' + (view.isClub ? 'font-bold text-heading' : 'font-medium text-body')">
                        {{ view.team?.name ?? '—' }}
                      </p>
                      @if (view.tie) {
                        <p class="truncate text-[11px] text-warning-600 dark:text-warning-400">
                          {{ t('tieBreak.badge', { criterion: t('tieBreak.' + view.tie) }) }}
                        </p>
                      }
                    </div>
                  </div>
                </td>
                <td class="px-2 py-2.5 text-center font-bold text-heading">{{ view.row.points }}</td>
                <td class="px-2 py-2.5 text-center text-muted">{{ view.row.played }}</td>
                <td class="px-2 py-2.5 text-center text-muted">{{ view.row.won }}</td>
                <td class="px-2 py-2.5 text-center text-muted">{{ view.row.drawn }}</td>
                <td class="px-2 py-2.5 text-center text-muted">{{ view.row.lost }}</td>
                @if (!compact) {
                  <td class="px-2 py-2.5 text-center text-muted">{{ view.row.goalsFor }}</td>
                  <td class="px-2 py-2.5 text-center text-muted">{{ view.row.goalsAgainst }}</td>
                }
                <td class="px-2 py-2.5 text-center font-medium text-body">{{ view.diffLabel }}</td>
                @if (!compact) {
                  <td class="px-3 py-2.5">
                    <div class="flex items-center justify-center gap-1">
                      @for (result of view.row.form; track $index) {
                        <span
                          [class]="
                            'flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ' +
                            formColor(result)
                          "
                        >
                          {{ result }}
                        </span>
                      }
                    </div>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (!compact) {
        <div class="space-y-4 border-t border-themed p-4">
          <div>
            <p class="text-sm font-semibold text-heading">{{ t('tieBreak.footerTitle') }}</p>
            <p class="mt-0.5 text-xs text-muted">{{ t('tieBreak.footerHint') }}</p>
            @if (ties().length) {
              <ul class="mt-2 space-y-1 text-xs text-body">
                @for (row of ties(); track row.teamId) {
                  <li class="flex items-start gap-2">
                    <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warning-500"></span>
                    <span>
                      {{
                        t('tieBreak.row', {
                          ahead: nameOf(row.tieWith),
                          behind: nameOf(row.teamId),
                          criterion: t('tieBreak.' + row.tieBreak)
                        })
                      }}
                    </span>
                  </li>
                }
              </ul>
            } @else {
              <p class="mt-2 text-xs text-muted">{{ t('common.none') }}</p>
            }
          </div>

          <div class="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-themed pt-3 text-xs text-muted">
            <span class="inline-flex items-center gap-1.5">
              <span class="h-3 w-1 rounded-sm bg-success-500"></span>
              {{ t('standings.zonePromo') }}
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="h-3 w-1 rounded-sm bg-error-500"></span>
              {{ t('standings.zoneRelegation') }}
            </span>
            <span>{{ t('standings.legend') }}</span>
          </div>
        </div>
      }
    </div>
  `,
})
export class StandingsTableComponent {
  @Input({ required: true }) set rows(v: StandingRow[]) {
    this._rows.set(v);
  }
  private _rows = signal<StandingRow[]>([]);

  @Input({ required: true }) set teams(v: Team[]) {
    this._teams.set(v);
  }
  private _teams = signal<Team[]>([]);

  /** Quantas linhas mostrar; o resto fica de fora (mini-tabela da home). */
  @Input() set limit(v: number | undefined) {
    this._limit.set(v);
  }
  private _limit = signal<number | undefined>(undefined);

  /** Esconde forma, legenda e rodapé de desempate. */
  @Input() compact = false;

  /** Posições que entram na zona de acesso / rebaixamento. */
  @Input() set promotion(v: number) {
    this._promotion.set(v);
  }
  private _promotion = signal(4);

  @Input() set relegation(v: number) {
    this._relegation.set(v);
  }
  private _relegation = signal(10);

  protected ties = computed(() => decidedTies(this._rows()));

  protected views = computed<RowView[]>(() => {
    const limit = this._limit();
    const visible = limit ? this._rows().slice(0, limit) : this._rows();
    return visible.map((row) => ({
      row,
      team: this._teams().find((item) => item.id === row.teamId),
      isClub: row.teamId === CLUB_TEAM_ID,
      zone:
        row.position <= this._promotion()
          ? 'zone-promo'
          : row.position >= this._relegation()
            ? 'zone-relegation'
            : '',
      tie: row.tieBreak && row.tieBreak !== 'pontos' ? row.tieBreak : null,
      diffLabel: row.diff > 0 ? `+${row.diff}` : String(row.diff),
    }));
  });

  protected formColor(result: string) {
    return FORM_COLOR[result];
  }

  protected nameOf = (id: number | null) => this._teams().find((team) => team.id === id)?.name ?? '—';
}
