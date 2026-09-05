import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { AuthService } from '@app/core/services/auth.service';
import { ClubService } from '@app/core/services/club.service';
import { UiService } from '@app/core/services/ui.service';
import { CLUB_TEAM_ID } from '@app/core/data/mock';
import { teamById } from '@app/core/data/query';
import type { MemberPlan } from '@app/core/data/types';
import { LANGUAGES } from '@app/core/transloco-loader';
import { usePageTitle } from '@app/core/page-title';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { SwitchToggleComponent } from '@app/components/ui/switch-toggle.component';
import { IconComponent } from '@app/components/ui/icon-base.component';

const PLANS: MemberPlan[] = ['torcedor', 'prata', 'ouro'];

const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    SwitchToggleComponent,
    IconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('settings.title')" [subtitle]="t('settings.subtitle')" />

      <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
        @switch (tab()) {
          @case (0) {
            <div class="surface-card max-w-2xl rounded-2xl border p-6">
              <div class="grid gap-5 sm:grid-cols-2">
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profile.name') }}</span>
                  <input
                    type="text"
                    [ngModel]="profile().name"
                    (ngModelChange)="patchProfile({ name: $event })"
                    [class]="control"
                  />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profile.email') }}</span>
                  <input
                    type="email"
                    [ngModel]="profile().email"
                    (ngModelChange)="patchProfile({ email: $event })"
                    [class]="control"
                  />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profile.role') }}</span>
                  <input
                    type="text"
                    [ngModel]="profile().role"
                    (ngModelChange)="patchProfile({ role: $event })"
                    [class]="control"
                  />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.profile.registration') }}</span>
                  <input
                    type="text"
                    [ngModel]="profile().registration"
                    (ngModelChange)="patchProfile({ registration: $event })"
                    [class]="control"
                  />
                </label>
              </div>
              <div class="mt-6">
                <button
                  type="button"
                  (click)="saveProfile()"
                  class="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <app-icon name="check-circle" [size]="16" />
                  {{ t('common.save') }}
                </button>
              </div>
            </div>
          }

          @case (1) {
            <div class="surface-card max-w-2xl rounded-2xl border p-6">
              <div class="grid gap-5 sm:grid-cols-2">
                <div class="sm:col-span-2">
                  <label class="block space-y-1.5">
                    <span class="block text-sm font-medium text-heading">{{ t('settings.club.name') }}</span>
                    <input
                      type="text"
                      [ngModel]="clubForm().name"
                      (ngModelChange)="patchClub({ name: $event })"
                      [class]="control"
                    />
                  </label>
                </div>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.club.shortName') }}</span>
                  <input
                    type="text"
                    maxlength="3"
                    [ngModel]="clubForm().shortName"
                    (ngModelChange)="patchClub({ shortName: upper($event) })"
                    [class]="control"
                  />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.club.city') }}</span>
                  <input
                    type="text"
                    [ngModel]="clubForm().city"
                    (ngModelChange)="patchClub({ city: $event })"
                    [class]="control"
                  />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.club.field') }}</span>
                  <input
                    type="text"
                    [ngModel]="clubForm().field"
                    (ngModelChange)="patchClub({ field: $event })"
                    [class]="control"
                  />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.club.founded') }}</span>
                  <input
                    type="number"
                    [ngModel]="clubForm().founded"
                    (ngModelChange)="patchClub({ founded: $event })"
                    [class]="control"
                  />
                </label>
              </div>
              <div class="mt-6">
                <button
                  type="button"
                  (click)="saveClub()"
                  class="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <app-icon name="check-circle" [size]="16" />
                  {{ t('common.save') }}
                </button>
              </div>
            </div>
          }

          @case (2) {
            <div class="surface-card max-w-3xl rounded-2xl border p-6">
              <div class="grid gap-5 sm:grid-cols-2">
                <div class="sm:col-span-2">
                  <label class="block space-y-1.5">
                    <span class="block text-sm font-medium text-heading">{{ t('settings.rules.yellows') }}</span>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      [ngModel]="rulesForm().yellowsForSuspension"
                      (ngModelChange)="patchRules({ yellowsForSuspension: $event })"
                      [class]="control"
                    />
                  </label>
                  <p class="mt-1.5 text-xs text-muted">{{ t('settings.rules.yellowsHint') }}</p>
                </div>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.rules.red') }}</span>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    [ngModel]="rulesForm().suspensionForRed"
                    (ngModelChange)="patchRules({ suspensionForRed: $event })"
                    [class]="control"
                  />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.rules.directRed') }}</span>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    [ngModel]="rulesForm().suspensionForDirectRed"
                    (ngModelChange)="patchRules({ suspensionForDirectRed: $event })"
                    [class]="control"
                  />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.rules.weekly') }}</span>
                  <input
                    type="number"
                    min="1"
                    max="40"
                    [ngModel]="rulesForm().weeklyBookingHours"
                    (ngModelChange)="patchRules({ weeklyBookingHours: $event })"
                    [class]="control"
                  />
                </label>
                <label class="block space-y-1.5">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.rules.blockDays') }}</span>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    [ngModel]="rulesForm().blockAfterDaysLate"
                    (ngModelChange)="patchRules({ blockAfterDaysLate: $event })"
                    [class]="control"
                  />
                </label>

                <div class="sm:col-span-2">
                  <p class="text-sm font-medium text-heading">{{ t('settings.rules.prices') }}</p>
                  <div class="mt-3 grid gap-4 sm:grid-cols-3">
                    <label class="block space-y-1.5">
                      <span class="block text-sm font-medium text-heading">{{ t('plan.torcedor') }}</span>
                      <input
                        type="number"
                        min="0"
                        [ngModel]="rulesForm().torcedor"
                        (ngModelChange)="patchRules({ torcedor: $event })"
                        [class]="control"
                      />
                    </label>
                    <label class="block space-y-1.5">
                      <span class="block text-sm font-medium text-heading">{{ t('plan.prata') }}</span>
                      <input
                        type="number"
                        min="0"
                        [ngModel]="rulesForm().prata"
                        (ngModelChange)="patchRules({ prata: $event })"
                        [class]="control"
                      />
                    </label>
                    <label class="block space-y-1.5">
                      <span class="block text-sm font-medium text-heading">{{ t('plan.ouro') }}</span>
                      <input
                        type="number"
                        min="0"
                        [ngModel]="rulesForm().ouro"
                        (ngModelChange)="patchRules({ ouro: $event })"
                        [class]="control"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div class="mt-6">
                <button
                  type="button"
                  (click)="saveRules()"
                  class="focus-ring inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <app-icon name="check-circle" [size]="16" />
                  {{ t('common.save') }}
                </button>
              </div>
            </div>
          }

          @default {
            <div class="surface-card max-w-2xl space-y-6 rounded-2xl border p-6">
              <div class="flex items-center justify-between gap-4">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-heading">{{ t('settings.appearance.darkMode') }}</p>
                  <p class="mt-0.5 text-xs text-muted">{{ t('settings.appearance.darkModeHint') }}</p>
                </div>
                <app-switch-toggle [checked]="ui.darkMode()" (changed)="ui.setDarkMode($event)" />
              </div>

              <div class="border-t border-themed pt-6">
                <p class="text-sm font-medium text-heading">{{ t('settings.appearance.language') }}</p>
                <div class="mt-3 flex flex-wrap gap-2">
                  @for (language of languages; track language.code) {
                    <button
                      type="button"
                      (click)="changeLanguage(language.code)"
                      [class]="
                        'inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition ' +
                        (activeLangCode() === language.code
                          ? 'border-brand-500 bg-brand-500 text-white'
                          : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
                      "
                    >
                      <span aria-hidden="true">{{ language.flag }}</span>
                      {{ language.label }}
                    </button>
                  }
                </div>
              </div>

              <div class="border-t border-themed pt-6">
                <p class="text-sm font-medium text-heading">{{ t('settings.appearance.reset') }}</p>
                <p class="mt-0.5 text-xs text-muted">{{ t('settings.appearance.resetHint') }}</p>
                <button
                  type="button"
                  (click)="resetData()"
                  class="focus-ring mt-3 inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <app-icon name="refresh-cw" [size]="15" />
                  {{ t('settings.appearance.resetCta') }}
                </button>
              </div>
            </div>
          }
        }
      </app-tabs>
    </div>
  `,
})
export class SettingsComponent {
  private auth = inject(AuthService);
  private store = inject(ClubService);
  protected ui = inject(UiService);
  private transloco = inject(TranslocoService);

  protected control = CONTROL;
  protected plans = PLANS;
  protected languages = LANGUAGES;

  protected tab = signal(0);
  protected activeLangCode = signal(this.transloco.getActiveLang());

  private club = computed(() => teamById(this.store.teams(), CLUB_TEAM_ID));

  protected profile = signal({
    name: this.auth.user()?.name ?? '',
    email: this.auth.user()?.email ?? '',
    role: this.auth.user()?.role ?? '',
    registration: this.auth.user()?.registration ?? '',
  });

  protected clubForm = signal({
    name: this.club()?.name ?? '',
    shortName: this.club()?.shortName ?? '',
    city: this.club()?.city ?? '',
    field: this.club()?.field ?? '',
    founded: String(this.club()?.founded ?? 1974),
  });

  protected rulesForm = signal({
    yellowsForSuspension: String(this.store.rules().yellowsForSuspension),
    suspensionForRed: String(this.store.rules().suspensionForRed),
    suspensionForDirectRed: String(this.store.rules().suspensionForDirectRed),
    weeklyBookingHours: String(this.store.rules().weeklyBookingHours),
    blockAfterDaysLate: String(this.store.rules().blockAfterDaysLate),
    torcedor: String(this.store.rules().planPrice.torcedor),
    prata: String(this.store.rules().planPrice.prata),
    ouro: String(this.store.rules().planPrice.ouro),
  });

  constructor() {
    usePageTitle('settings.title');
    this.transloco.langChanges$.subscribe((lang) => this.activeLangCode.set(lang));
  }

  protected tabs = computed<TabItem[]>(() => [
    { label: this.transloco.translate('settings.tabs.profile'), icon: 'user' },
    { label: this.transloco.translate('settings.tabs.club'), icon: 'shield' },
    { label: this.transloco.translate('settings.tabs.rules'), icon: 'gavel' },
    { label: this.transloco.translate('settings.tabs.appearance'), icon: 'palette' },
  ]);

  patchProfile(patch: Partial<{ name: string; email: string; role: string; registration: string }>) {
    this.profile.update((current) => ({ ...current, ...patch }));
  }

  patchClub(patch: Partial<{ name: string; shortName: string; city: string; field: string; founded: string }>) {
    this.clubForm.update((current) => ({ ...current, ...patch }));
  }

  patchRules(patch: Record<string, string>) {
    this.rulesForm.update((current) => ({ ...current, ...patch }));
  }

  saveProfile() {
    this.auth.updateProfile(this.profile());
    this.ui.notifySuccess(this.transloco.translate('settings.profile.saved'));
  }

  saveClub() {
    const form = this.clubForm();
    this.store.saveClub({
      name: form.name.trim(),
      shortName: form.shortName.trim(),
      city: form.city.trim(),
      field: form.field.trim(),
      founded: Number(form.founded),
    });
    this.ui.notifySuccess(this.transloco.translate('settings.club.saved'));
  }

  saveRules() {
    const form = this.rulesForm();
    this.store.saveRules({
      yellowsForSuspension: Number(form.yellowsForSuspension),
      suspensionForRed: Number(form.suspensionForRed),
      suspensionForDirectRed: Number(form.suspensionForDirectRed),
      weeklyBookingHours: Number(form.weeklyBookingHours),
      blockAfterDaysLate: Number(form.blockAfterDaysLate),
      planPrice: {
        torcedor: Number(form.torcedor),
        prata: Number(form.prata),
        ouro: Number(form.ouro),
      },
    });
    this.ui.notifySuccess(this.transloco.translate('settings.rules.saved'));
  }

  changeLanguage(code: string) {
    this.transloco.setActiveLang(code);
    try {
      localStorage.setItem('lang', code);
    } catch {}
  }

  resetData() {
    this.store.reset();
    this.ui.notifySuccess(this.transloco.translate('settings.appearance.resetDone'));
  }

  protected upper = (value: string) => value.toUpperCase();
}
