import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { AuthService } from '@app/core/services/auth.service';
import { ClubService } from '@app/core/services/club.service';
import { UiService } from '@app/core/services/ui.service';
import { delinquentMembers, nextMatch, playerById, teamById, unavailable } from '@app/core/data/query';
import { formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { pluralKey } from '@app/lib/i18n';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { LanguageSwitcherComponent } from '@app/components/ui/language-switcher.component';

interface Notification {
  id: string;
  text: string;
  time: string;
}

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, LanguageSwitcherComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="surface-header sticky top-0 z-30 flex w-full border-b" *transloco="let t">
      <div class="flex flex-grow items-center justify-between gap-4 px-4 py-3 md:px-6 2xl:px-10">
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="flex h-10 w-10 items-center justify-center rounded-lg border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800"
            (click)="onToggleSidebar()"
            aria-label="Toggle sidebar"
          >
            <app-icon name="menu" [size]="20" />
          </button>

          <a
            routerLink="/app/escalacao"
            class="hidden h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex"
          >
            <app-icon name="field" [size]="18" />
            {{ t('appNav.openLineup') }}
          </a>
        </div>

        <div class="flex items-center gap-2">
          <app-language-switcher />
          <button
            type="button"
            class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800"
            (click)="ui.toggleDarkMode()"
            [attr.aria-label]="t('common.theme')"
          >
            <app-icon [name]="ui.darkMode() ? 'sun' : 'moon'" [size]="18" />
          </button>

          <div class="relative" data-notif>
            <button
              type="button"
              class="relative flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800"
              [attr.aria-label]="t('appNav.notifications')"
              (click)="notifOpen.set(!notifOpen())"
            >
              <app-icon name="bell" [size]="18" />
              @if (notifications().length > 0) {
                <span class="absolute right-1.5 top-1.5 flex h-2 w-2">
                  <span
                    class="absolute inline-flex h-full w-full animate-ping rounded-full bg-error-400 opacity-75"
                  ></span>
                  <span class="relative inline-flex h-2 w-2 rounded-full bg-error-500"></span>
                </span>
              }
            </button>
            @if (notifOpen()) {
              <div
                class="surface-card absolute right-0 mt-3 w-80 max-w-[calc(100vw-2rem)] rounded-xl border shadow-theme-lg"
              >
                <div class="flex items-center justify-between border-b border-themed px-4 py-3">
                  <p class="text-sm font-semibold text-heading">{{ t('appNav.notifications') }}</p>
                </div>
                <ul class="max-h-72 divide-y divide-themed overflow-y-auto">
                  @for (n of notifications(); track n.id) {
                    <li class="flex gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800">
                      <span class="mt-1 flex h-2 w-2 shrink-0 rounded-full bg-brand-500"></span>
                      <div class="min-w-0 flex-1">
                        <p class="text-sm font-medium text-heading">{{ n.text }}</p>
                        <p class="text-xs text-muted">{{ n.time }}</p>
                      </div>
                    </li>
                  } @empty {
                    <li class="px-4 py-6 text-center text-sm text-muted">{{ t('common.noResults') }}</li>
                  }
                </ul>
              </div>
            }
          </div>

          <div class="relative" data-dropdown>
            <button type="button" class="ml-1 flex items-center gap-3" (click)="dropdownOpen.set(!dropdownOpen())">
              <span class="hidden text-right lg:block">
                <span class="block text-sm font-medium text-heading">{{ auth.user()?.name || '—' }}</span>
                <span class="block text-xs text-muted">{{ auth.user()?.role || '—' }}</span>
              </span>
              <span class="flex h-10 w-10 items-center justify-center rounded-full bg-brand-500 font-semibold text-white">
                {{ initials() }}
              </span>
              <app-icon name="chevron-down" [size]="16" class="text-muted" />
            </button>

            @if (dropdownOpen()) {
              <div class="surface-card absolute right-0 mt-3 w-56 rounded-xl border shadow-theme-lg">
                <div class="border-b border-themed px-4 py-3">
                  <p class="truncate text-sm font-medium text-heading">{{ auth.user()?.name || '—' }}</p>
                  <p class="truncate text-xs text-muted">{{ auth.user()?.email || '' }}</p>
                </div>
                <ul class="py-1">
                  <li>
                    <a
                      routerLink="/app/configuracoes"
                      class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800"
                      (click)="dropdownOpen.set(false)"
                    >
                      <app-icon name="settings" [size]="16" /> {{ t('appNav.settings') }}
                    </a>
                  </li>
                  <li>
                    <a
                      routerLink="/"
                      class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800"
                      (click)="dropdownOpen.set(false)"
                    >
                      <app-icon name="globe" [size]="16" /> {{ t('appNav.viewSite') }}
                    </a>
                  </li>
                </ul>
                <div class="border-t border-themed py-1">
                  <button
                    type="button"
                    class="flex w-full items-center gap-2 px-4 py-2 text-sm text-error-600 hover:bg-error-50 dark:hover:bg-error-500/10"
                    (click)="handleLogout()"
                  >
                    <app-icon name="logout" [size]="16" /> {{ t('appNav.logout') }}
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    </header>
  `,
})
export class AppHeaderComponent {
  protected ui = inject(UiService);
  protected auth = inject(AuthService);
  private store = inject(ClubService);
  private router = inject(Router);
  private transloco = inject(TranslocoService);
  private host = inject(ElementRef<HTMLElement>);
  private lang = activeLang();

  protected dropdownOpen = signal(false);
  protected notifOpen = signal(false);

  protected initials = computed(() => {
    const user = this.auth.user();
    if (!user) return '?';
    return user.name
      .split(' ')
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join('');
  });

  protected notifications = computed<Notification[]>(() => {
    // O "agora" é resolvido uma única vez e segue para todas as derivações.
    const now = Date.now();
    const lang = this.lang();
    const players = this.store.players();
    const events = this.store.events();
    const matches = this.store.matches();
    const teams = this.store.teams();
    const members = this.store.members();
    const dues = this.store.dues();
    const rules = this.store.rules();
    const items: Notification[] = [];
    const upcoming = nextMatch(matches);

    if (upcoming) {
      const opponent = teamById(teams, upcoming.opponentId);
      items.push({
        id: `match-${upcoming.id}`,
        text: this.transloco.translate('notifications.match', {
          round: upcoming.round,
          opponent: opponent?.name ?? '—',
        }),
        time: formatDate(upcoming.date, lang),
      });

      for (const row of unavailable(players, events, matches, rules, upcoming.round).slice(0, 3)) {
        if (row.reason !== 'suspenso') continue;
        const player = playerById(players, row.playerId);
        items.push({
          id: `susp-${row.playerId}`,
          text: this.transloco.translate('notifications.suspension', {
            name: player?.name ?? '—',
            round: upcoming.round,
          }),
          time: this.transloco.translate(`lineup.cause.${row.cause ?? 'amarelos'}`),
        });
      }
    }

    const late = delinquentMembers(members, dues, now, rules.blockAfterDaysLate).length;
    if (late > 0) {
      items.push({
        id: 'dues',
        text: this.transloco.translate(pluralKey('notifications.dues', late, lang), { count: late }),
        time: formatDate(new Date(now).toISOString(), lang),
      });
    }

    return items;
  });

  onToggleSidebar() {
    if (window.innerWidth < 1024) this.ui.toggleSidebarMobile();
    else this.ui.toggleSidebar();
  }

  handleLogout() {
    this.auth.logout();
    this.router.navigate(['/login']);
    this.dropdownOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent) {
    const target = e.target as Node;
    const el = this.host.nativeElement as HTMLElement;
    const notif = el.querySelector('[data-notif]');
    const dropdown = el.querySelector('[data-dropdown]');
    if (notif && !notif.contains(target)) this.notifOpen.set(false);
    if (dropdown && !dropdown.contains(target)) this.dropdownOpen.set(false);
  }
}
