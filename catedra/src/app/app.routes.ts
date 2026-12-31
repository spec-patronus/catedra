import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { Shell } from './layout/shell/shell';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        loadComponent: () =>
          import('./features/inicio/inicio.page').then((m) => m.InicioPage),
      },
      {
        path: 'clases',
        loadComponent: () =>
          import('./features/clases/clases.page').then((m) => m.ClasesPage),
      },
      {
        path: 'clases/:id',
        loadComponent: () =>
          import('./features/clases/clase-detalle.page').then((m) => m.ClaseDetallePage),
      },
      {
        path: 'horario',
        loadComponent: () =>
          import('./features/horario/horario.page').then((m) => m.HorarioPage),
      },
      {
        path: 'tareas',
        loadComponent: () =>
          import('./features/tareas/tareas.page').then((m) => m.TareasPage),
      },
      {
        path: 'estudiantes',
        loadComponent: () =>
          import('./features/estudiantes/estudiantes.page').then((m) => m.EstudiantesPage),
      },
      {
        path: 'notas',
        loadComponent: () =>
          import('./features/notas/notas.page').then((m) => m.NotasPage),
      },
      {
        path: 'planificacion/planes',
        loadComponent: () =>
          import('./features/planificacion/planes/planes.page').then((m) => m.PlanesPage),
      },
      {
        path: 'planificacion/syllabus',
        loadComponent: () =>
          import('./features/planificacion/syllabus/syllabus.page').then((m) => m.SyllabusPage),
      },
      {
        path: 'planificacion/repertorio',
        loadComponent: () =>
          import('./features/planificacion/repertorio/repertorio.page').then(
            (m) => m.RepertorioPage,
          ),
      },
      {
        path: 'proyector',
        loadComponent: () =>
          import('./features/proyector/proyector.page').then((m) => m.ProyectorPage),
      },
      {
        path: 'laboratorio',
        loadComponent: () =>
          import('./features/laboratorio/laboratorio.page').then((m) => m.LaboratorioPage),
      },
      {
        path: 'ajustes',
        loadComponent: () =>
          import('./features/ajustes/ajustes.page').then((m) => m.AjustesPage),
      },
    ],
  },
  { path: '**', redirectTo: 'inicio' },
];
