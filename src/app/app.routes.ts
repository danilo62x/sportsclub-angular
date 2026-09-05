import { Routes } from '@angular/router';
import { AppLayoutComponent } from './components/layout/app-layout.component';
import { PublicLayoutComponent } from './components/layout/public-layout.component';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Site público
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      { path: '', loadComponent: () => import('./pages/public/home.component').then((m) => m.HomeComponent) },
      { path: 'elenco', loadComponent: () => import('./pages/public/squad.component').then((m) => m.SquadComponent) },
      {
        path: 'jogador/:slug',
        loadComponent: () => import('./pages/public/player.component').then((m) => m.PlayerComponent),
      },
      {
        path: 'tabela',
        loadComponent: () => import('./pages/public/standings.component').then((m) => m.StandingsComponent),
      },
      { path: 'jogo/:id', loadComponent: () => import('./pages/public/match.component').then((m) => m.MatchComponent) },
      {
        path: 'calendario',
        loadComponent: () => import('./pages/public/calendar.component').then((m) => m.CalendarComponent),
      },
      {
        path: 'socio',
        loadComponent: () => import('./pages/public/membership.component').then((m) => m.MembershipComponent),
      },
    ],
  },

  // Autenticação
  { path: 'login', loadComponent: () => import('./pages/public/login.component').then((m) => m.LoginComponent) },
  {
    path: 'registro',
    loadComponent: () => import('./pages/public/register.component').then((m) => m.RegisterComponent),
  },

  // Área do clube
  {
    path: 'app',
    component: AppLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', loadComponent: () => import('./pages/app/dashboard.component').then((m) => m.DashboardComponent) },
      {
        path: 'elenco',
        loadComponent: () => import('./pages/app/squad-admin.component').then((m) => m.SquadAdminComponent),
      },
      { path: 'escalacao', loadComponent: () => import('./pages/app/lineup.component').then((m) => m.LineupComponent) },
      {
        path: 'partidas',
        loadComponent: () => import('./pages/app/matches.component').then((m) => m.MatchesComponent),
      },
      {
        path: 'sumula/:id',
        loadComponent: () => import('./pages/app/match-sheet.component').then((m) => m.MatchSheetComponent),
      },
      {
        path: 'campeonato',
        loadComponent: () => import('./pages/app/championship.component').then((m) => m.ChampionshipComponent),
      },
      { path: 'quadras', loadComponent: () => import('./pages/app/courts.component').then((m) => m.CourtsComponent) },
      { path: 'socios', loadComponent: () => import('./pages/app/members.component').then((m) => m.MembersComponent) },
      {
        path: 'financeiro',
        loadComponent: () => import('./pages/app/finance.component').then((m) => m.FinanceComponent),
      },
      {
        path: 'configuracoes',
        loadComponent: () => import('./pages/app/settings.component').then((m) => m.SettingsComponent),
      },
    ],
  },

  { path: '**', loadComponent: () => import('./pages/app/not-found.component').then((m) => m.NotFoundComponent) },
];
