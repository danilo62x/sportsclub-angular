import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ClubService } from '@app/core/services/club.service';
import { UiService } from '@app/core/services/ui.service';
import { PLAYED_ROUNDS, scImage } from '@app/core/data/mock';
import { POSITIONS, ageOf, nextMatch, playerSeason, unavailable } from '@app/core/data/query';
import type { Fitness, Foot, Player, PlayerSeason, Unavailable } from '@app/core/data/types';
import { usePageTitle } from '@app/core/page-title';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { DataTableComponent, type DataColumn } from '@app/components/ui/data-table.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { FormFieldComponent } from '@app/components/ui/form-field.component';
import { PositionBadgeComponent } from '@app/components/sc/position-badge.component';
import { CardIconComponent } from '@app/components/sc/card-icon.component';
import { FitnessPillComponent } from '@app/components/sc/status-pill.component';

const FEET: Foot[] = ['destro', 'canhoto', 'ambidestro'];
const FITNESS: Fitness[] = ['apto', 'lesionado', 'transicao'];

interface Row {
  player: Player;
  season: PlayerSeason;
  blocked?: Unavailable;
  photo: string;
  age: number;
}

const toDateInput = (iso: string) => iso.slice(0, 10);
const fromDateInput = (value: string) => new Date(`${value}T12:00:00`).toISOString();

@Component({
  selector: 'app-squad-admin-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    DataTableComponent,
    ModalComponent,
    IconComponent,
    FormFieldComponent,
    PositionBadgeComponent,
    CardIconComponent,
    FitnessPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('squadAdmin.title')" [subtitle]="t('squadAdmin.subtitle')">
        <button
          type="button"
          (click)="startCreate()"
          class="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('squadAdmin.new') }}
        </button>
      </app-page-header>

      <!-- Células ricas da tabela -->
      <ng-template #numberCell let-row>
        <span class="font-bold text-heading">{{ row.player.number }}</span>
      </ng-template>

      <ng-template #nameCell let-row>
        <a [routerLink]="['/jogador', row.player.slug]" class="flex items-center gap-3">
          <img [src]="row.photo" alt="" loading="lazy" class="h-9 w-9 shrink-0 rounded-full object-cover" />
          <span class="min-w-0">
            <span class="block truncate font-medium text-heading">{{ row.player.name }}</span>
            <span class="block truncate text-xs text-muted">{{ row.player.nickname }}</span>
          </span>
        </a>
      </ng-template>

      <ng-template #positionCell let-row>
        <sc-position-badge [position]="row.player.position" />
      </ng-template>

      <ng-template #footCell let-row>
        <span class="text-xs text-muted">{{ t('foot.' + row.player.foot) }}</span>
      </ng-template>

      <ng-template #ageCell let-row>
        <span class="text-muted">{{ row.age }}</span>
      </ng-template>

      <ng-template #fitnessCell let-row>
        <div class="flex flex-col items-start gap-1">
          <sc-fitness-pill [fitness]="row.player.fitness" />
          @if (row.blocked?.reason === 'suspenso') {
            <span class="text-[11px] text-error-500">{{ t('lineup.reason.suspenso') }}</span>
          }
        </div>
      </ng-template>

      <ng-template #matchesCell let-row>
        <span class="text-muted">{{ row.season.matches }}</span>
      </ng-template>

      <ng-template #goalsCell let-row>
        <span class="font-medium text-heading">{{ row.season.goals }}</span>
      </ng-template>

      <ng-template #cardsCell let-row>
        <span class="inline-flex items-center gap-2 text-xs text-muted">
          <span class="inline-flex items-center gap-1">
            <sc-card-icon kind="amarelo" [size]="13" />
            {{ row.season.yellows }}
          </span>
          <span class="inline-flex items-center gap-1">
            <sc-card-icon kind="vermelho" [size]="13" />
            {{ row.season.reds }}
          </span>
        </span>
      </ng-template>

      <ng-template #actionsCell let-row>
        <div class="flex items-center gap-1">
          <button
            type="button"
            (click)="startEdit(row.player)"
            [title]="t('common.edit')"
            [attr.aria-label]="t('common.edit')"
            class="rounded-lg p-1.5 text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-white/10"
          >
            <app-icon name="edit" [size]="16" />
          </button>
          <button
            type="button"
            (click)="removing.set(row.player)"
            [title]="t('common.remove')"
            [attr.aria-label]="t('common.remove')"
            class="rounded-lg p-1.5 text-muted transition hover:bg-error-50 hover:text-error-600 dark:hover:bg-error-500/10"
          >
            <app-icon name="trash" [size]="16" />
          </button>
        </div>
      </ng-template>

      <app-data-table [columns]="columns()" [data]="rows()" [pageSize]="12" />

      <!-- ---- Formulário ---- -->
      <app-modal
        [open]="open()"
        (closed)="close()"
        size="lg"
        [title]="editing() ? t('squadAdmin.edit') : t('squadAdmin.new')"
        [subtitle]="t('squadAdmin.subtitle')"
      >
        <form [formGroup]="form" (ngSubmit)="submit()" class="grid gap-5 sm:grid-cols-2">
          <div class="sm:col-span-2">
            <app-form-field
              name="name"
              [control]="form.controls.name"
              [label]="t('squadAdmin.form.name')"
              [errorText]="t('squadAdmin.form.requiredName')"
            />
          </div>
          <app-form-field
            name="nickname"
            [control]="form.controls.nickname"
            [label]="t('squadAdmin.form.nickname')"
          />
          <app-form-field
            name="number"
            type="number"
            [min]="1"
            [control]="form.controls.number"
            [label]="t('squadAdmin.form.number')"
            [errorText]="t('squadAdmin.form.requiredNumber')"
          />
          <app-form-field
            name="position"
            control-type="select"
            [control]="form.controls.position"
            [label]="t('squadAdmin.form.position')"
          >
            @for (position of positions; track position) {
              <option [value]="position">{{ t('position.' + position) }}</option>
            }
          </app-form-field>
          <app-form-field
            name="foot"
            control-type="select"
            [control]="form.controls.foot"
            [label]="t('squadAdmin.form.foot')"
          >
            @for (foot of feet; track foot) {
              <option [value]="foot">{{ t('foot.' + foot) }}</option>
            }
          </app-form-field>
          <app-form-field
            name="birthAt"
            type="date"
            [control]="form.controls.birthAt"
            [label]="t('squadAdmin.form.birthAt')"
          />
          <app-form-field
            name="since"
            type="date"
            [control]="form.controls.since"
            [label]="t('squadAdmin.form.since')"
          />
          <app-form-field
            name="height"
            type="number"
            [control]="form.controls.height"
            [label]="t('squadAdmin.form.height')"
          />
          <app-form-field
            name="weight"
            type="number"
            [control]="form.controls.weight"
            [label]="t('squadAdmin.form.weight')"
          />
          <app-form-field
            name="fitness"
            control-type="select"
            [control]="form.controls.fitness"
            [label]="t('squadAdmin.form.fitness')"
          >
            @for (fitness of fitnessOptions; track fitness) {
              <option [value]="fitness">{{ t('status.fitness.' + fitness) }}</option>
            }
          </app-form-field>
          <div class="sm:col-span-2">
            <app-form-field
              name="fitnessNote"
              control-type="textarea"
              [rows]="2"
              [control]="form.controls.fitnessNote"
              [label]="t('squadAdmin.form.fitnessNote')"
            />
          </div>

          <div class="flex items-center justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              (click)="close()"
              class="focus-ring h-11 rounded-lg border border-themed px-5 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              {{ t('common.cancel') }}
            </button>
            <button
              type="submit"
              class="focus-ring h-11 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('common.save') }}
            </button>
          </div>
        </form>
      </app-modal>

      <!-- ---- Confirmação de remoção ---- -->
      <app-modal
        [open]="removing() !== null"
        (closed)="removing.set(null)"
        size="sm"
        [title]="removing() ? t('squadAdmin.removeConfirm', { name: removing()!.name }) : ''"
        [hasFooter]="true"
      >
        <p class="text-sm text-muted">{{ t('squadAdmin.removeText') }}</p>
        <ng-container modalFooter>
          <button
            type="button"
            (click)="removing.set(null)"
            class="focus-ring h-10 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="confirmRemove()"
            class="focus-ring h-10 rounded-lg bg-error-500 px-4 text-sm font-medium text-white transition hover:bg-error-600"
          >
            {{ t('common.remove') }}
          </button>
        </ng-container>
      </app-modal>
    </div>
  `,
})
export class SquadAdminComponent {
  protected store = inject(ClubService);
  private ui = inject(UiService);
  private fb = inject(FormBuilder);
  private transloco = inject(TranslocoService);

  protected positions = POSITIONS;
  protected feet = FEET;
  protected fitnessOptions = FITNESS;
  /** "Agora" resolvido uma vez: a idade de todas as linhas usa o mesmo instante. */
  private now = Date.now();

  protected editing = signal<Player | null>(null);
  protected creating = signal(false);
  protected removing = signal<Player | null>(null);
  protected open = computed(() => this.creating() || this.editing() !== null);

  private numberCell = viewChild<TemplateRef<{ $implicit: Row }>>('numberCell');
  private nameCell = viewChild<TemplateRef<{ $implicit: Row }>>('nameCell');
  private positionCell = viewChild<TemplateRef<{ $implicit: Row }>>('positionCell');
  private footCell = viewChild<TemplateRef<{ $implicit: Row }>>('footCell');
  private ageCell = viewChild<TemplateRef<{ $implicit: Row }>>('ageCell');
  private fitnessCell = viewChild<TemplateRef<{ $implicit: Row }>>('fitnessCell');
  private matchesCell = viewChild<TemplateRef<{ $implicit: Row }>>('matchesCell');
  private goalsCell = viewChild<TemplateRef<{ $implicit: Row }>>('goalsCell');
  private cardsCell = viewChild<TemplateRef<{ $implicit: Row }>>('cardsCell');
  private actionsCell = viewChild<TemplateRef<{ $implicit: Row }>>('actionsCell');

  protected form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    nickname: [''],
    number: [1, [Validators.required, Validators.min(1), Validators.max(99)]],
    position: ['MEI'],
    foot: ['destro'],
    birthAt: [''],
    since: [''],
    fitness: ['apto'],
    fitnessNote: [''],
    height: [178],
    weight: [74],
  });

  constructor() {
    usePageTitle('squadAdmin.title');
  }

  private missing = computed<Unavailable[]>(() => {
    const upcoming = nextMatch(this.store.matches());
    if (!upcoming) return [];
    return unavailable(
      this.store.players(),
      this.store.events(),
      this.store.matches(),
      this.store.rules(),
      upcoming.round
    );
  });

  protected rows = computed<Row[]>(() => {
    const events = this.store.events();
    const matches = this.store.matches();
    const lineups = this.store.lineups();
    const missing = this.missing();
    return [...this.store.players()]
      .sort((a, b) => a.number - b.number)
      .map((player) => ({
        player,
        season: playerSeason(events, matches, lineups, player.id, PLAYED_ROUNDS),
        blocked: missing.find((row) => row.playerId === player.id),
        photo: scImage(player.photoSeed, 80, 80),
        age: ageOf(player.birthAt, this.now),
      }));
  });

  protected columns = computed<DataColumn<Row>[]>(() => [
    {
      key: 'number',
      header: this.transloco.translate('squadAdmin.columns.number'),
      accessor: (row) => row.player.number,
      cell: this.numberCell(),
    },
    {
      key: 'name',
      header: this.transloco.translate('squadAdmin.columns.name'),
      accessor: (row) => row.player.name,
      cell: this.nameCell(),
    },
    {
      key: 'position',
      header: this.transloco.translate('squadAdmin.columns.position'),
      accessor: (row) => row.player.position,
      cell: this.positionCell(),
    },
    {
      key: 'foot',
      header: this.transloco.translate('squadAdmin.columns.foot'),
      accessor: (row) => row.player.foot,
      cell: this.footCell(),
    },
    {
      key: 'age',
      header: this.transloco.translate('squadAdmin.columns.age'),
      accessor: (row) => row.age,
      cell: this.ageCell(),
    },
    {
      key: 'fitness',
      header: this.transloco.translate('squadAdmin.columns.fitness'),
      accessor: (row) => row.player.fitness,
      cell: this.fitnessCell(),
    },
    {
      key: 'matches',
      header: this.transloco.translate('squadAdmin.columns.matches'),
      accessor: (row) => row.season.matches,
      cell: this.matchesCell(),
    },
    {
      key: 'goals',
      header: this.transloco.translate('squadAdmin.columns.goals'),
      accessor: (row) => row.season.goals,
      cell: this.goalsCell(),
    },
    {
      key: 'cards',
      header: this.transloco.translate('squadAdmin.columns.cards'),
      sortable: false,
      accessor: (row) => row.season.yellows,
      cell: this.cardsCell(),
    },
    {
      key: 'actions',
      header: this.transloco.translate('common.actions'),
      sortable: false,
      accessor: () => '',
      cell: this.actionsCell(),
    },
  ]);

  startCreate() {
    this.editing.set(null);
    this.creating.set(true);
    this.form.reset({
      name: '',
      nickname: '',
      number: 1,
      position: 'MEI',
      foot: 'destro',
      birthAt: toDateInput(new Date(this.now - 22 * 365 * 86_400_000).toISOString()),
      since: toDateInput(new Date(this.now).toISOString()),
      fitness: 'apto',
      fitnessNote: '',
      height: 178,
      weight: 74,
    });
  }

  startEdit(player: Player) {
    this.creating.set(false);
    this.editing.set(player);
    this.form.reset({
      name: player.name,
      nickname: player.nickname,
      number: player.number,
      position: player.position,
      foot: player.foot,
      birthAt: toDateInput(player.birthAt),
      since: toDateInput(player.since),
      fitness: player.fitness,
      fitnessNote: player.fitnessNote ?? '',
      height: player.height,
      weight: player.weight,
    });
  }

  close() {
    this.creating.set(false);
    this.editing.set(null);
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const values = this.form.getRawValue();
    this.store.savePlayer({
      id: this.editing()?.id,
      name: values.name.trim(),
      nickname: values.nickname.trim() || values.name.trim().split(' ')[0],
      number: Number(values.number),
      position: values.position as Player['position'],
      foot: values.foot as Foot,
      birthAt: fromDateInput(values.birthAt),
      since: fromDateInput(values.since),
      fitness: values.fitness as Fitness,
      fitnessNote: values.fitnessNote.trim() || undefined,
      height: Number(values.height),
      weight: Number(values.weight),
    });
    this.ui.notifySuccess(this.transloco.translate('squadAdmin.saved'));
    this.close();
  }

  confirmRemove() {
    const player = this.removing();
    if (player) this.store.removePlayer(player.id);
    this.ui.notifySuccess(this.transloco.translate('squadAdmin.removed'));
    this.removing.set(null);
  }
}
