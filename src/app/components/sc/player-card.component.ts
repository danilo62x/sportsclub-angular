import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { scImage } from '@app/core/data/mock';
import { ageOf } from '@app/core/data/query';
import type { Player, PlayerSeason, Unavailable } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { usePlural } from '@app/lib/i18n';
import { PositionBadgeComponent } from './position-badge.component';
import { CardIconComponent } from './card-icon.component';

@Component({
  selector: 'sc-player-card',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, PositionBadgeComponent, CardIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      [routerLink]="['/jogador', _player().slug]"
      class="surface-card group flex flex-col overflow-hidden rounded-2xl border transition hover:shadow-theme-md"
      *transloco="let t"
    >
      <div class="relative isolate h-44 overflow-hidden">
        <img
          [src]="photoUrl()"
          [alt]="_player().name"
          loading="lazy"
          class="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div class="absolute inset-0 bg-gradient-to-t from-gray-900/85 via-gray-900/25 to-transparent"></div>
        <div class="relative flex h-full flex-col justify-between p-4">
          <div class="flex items-start justify-between">
            <sc-position-badge [position]="_player().position" />
            @if (blocked) {
              <span
                class="inline-flex items-center gap-1 rounded-full bg-error-500 px-2 py-0.5 text-[10px] font-semibold text-white"
              >
                <app-icon name="ban" [size]="11" />
                {{ t('squad.unavailableNote') }}
              </span>
            }
          </div>
          <div class="flex items-end justify-between gap-2">
            <div class="min-w-0">
              <p class="truncate text-lg font-bold text-white">{{ _player().nickname }}</p>
              <p class="truncate text-xs text-white/70">{{ _player().name }}</p>
            </div>
            <span class="text-3xl font-black leading-none text-white/90">{{ _player().number }}</span>
          </div>
        </div>
      </div>

      <div class="flex flex-1 flex-col p-4">
        <p class="text-xs text-muted">
          {{ pl('squad.age', age()) | transloco: { count: age() } }} · {{ t('foot.' + _player().foot) }}
        </p>

        <dl class="mt-3 grid grid-cols-3 gap-2 text-center">
          <div class="rounded-lg bg-gray-50 py-2 dark:bg-white/5">
            <dt class="text-[10px] uppercase tracking-wide text-muted">{{ t('squad.matches') }}</dt>
            <dd class="text-sm font-bold text-heading">{{ _season().matches }}</dd>
          </div>
          <div class="rounded-lg bg-gray-50 py-2 dark:bg-white/5">
            <dt class="text-[10px] uppercase tracking-wide text-muted">{{ t('squad.goals') }}</dt>
            <dd class="text-sm font-bold text-heading">{{ _season().goals }}</dd>
          </div>
          <div class="rounded-lg bg-gray-50 py-2 dark:bg-white/5">
            <dt class="text-[10px] uppercase tracking-wide text-muted">{{ t('squad.assists') }}</dt>
            <dd class="text-sm font-bold text-heading">{{ _season().assists }}</dd>
          </div>
        </dl>

        <div class="mt-3 flex items-center gap-3 text-xs text-muted">
          <span class="inline-flex items-center gap-1">
            <sc-card-icon kind="amarelo" [size]="13" />
            {{ _season().yellows }}
          </span>
          <span class="inline-flex items-center gap-1">
            <sc-card-icon kind="vermelho" [size]="13" />
            {{ _season().reds }}
          </span>
          <span class="ml-auto inline-flex items-center gap-1 font-medium text-brand-600 dark:text-brand-400">
            {{ t('squad.profile') }}
            <app-icon name="arrow-right" [size]="13" />
          </span>
        </div>
      </div>
    </a>
  `,
})
export class PlayerCardComponent {
  @Input({ required: true }) set player(v: Player) {
    this._player.set(v);
  }
  protected _player = signal<Player>({} as Player);

  @Input({ required: true }) set season(v: PlayerSeason) {
    this._season.set(v);
  }
  protected _season = signal<PlayerSeason>({ matches: 0, minutes: 0, goals: 0, assists: 0, yellows: 0, reds: 0 });

  /** Motivo pelo qual o atleta está fora da próxima rodada. */
  @Input() blocked?: Unavailable;

  @Input() set now(v: number) {
    this._now.set(v);
  }
  protected _now = signal(Date.now());

  protected pl = usePlural();
  protected photoUrl = computed(() => scImage(this._player().photoSeed, 480, 360));
  protected age = computed(() => ageOf(this._player().birthAt, this._now()));
}
