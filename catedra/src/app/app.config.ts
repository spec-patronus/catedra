import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { apiErrorInterceptor } from './core/interceptors/api-error.interceptor';
import { provideRepositories } from './core/repositories/repository.tokens';
import { AjustesStore } from './core/services/ajustes.store';
import { AuthService } from './core/services/auth.service';
import { ClasesStore } from './core/services/clases.store';
import { ClassroomSyncService } from './core/services/classroom-sync.service';
import { CursosStore } from './core/services/cursos.store';
import { EstudiantesStore } from './core/services/estudiantes.store';
import { NotasStore } from './core/services/notas.store';
import { PlanesStore } from './core/services/planes.store';
import { SyllabusStore } from './core/services/syllabus.store';
import { TareasStore } from './core/services/tareas.store';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([apiErrorInterceptor])),
    provideRouter(routes),
    ...provideRepositories(),
    provideAppInitializer(async () => {
      // Todas las llamadas a inject() deben ocurrir antes del primer await
      const auth = inject(AuthService);
      const ajustes = inject(AjustesStore);
      const clases = inject(ClasesStore);
      const cursos = inject(CursosStore);
      const estudiantes = inject(EstudiantesStore);
      const notas = inject(NotasStore);
      const tareas = inject(TareasStore);
      const syllabus = inject(SyllabusStore);
      const planes = inject(PlanesStore);
      const classroomSync = inject(ClassroomSyncService);

      await auth.ensureCsrf().catch(() => undefined);
      const perfil = await auth.loadSession();
      if (!perfil) return;

      await Promise.all([
        ajustes.load(),
        clases.load(),
        cursos.load(),
        estudiantes.load(),
        notas.load(),
        tareas.load(),
        syllabus.load(),
        planes.load(),
      ]);

      // Sincronización no bloqueante en segundo plano solo para cursos ya vinculados
      classroomSync.syncInBackgroundIfLinked();
    }),
  ],
};
