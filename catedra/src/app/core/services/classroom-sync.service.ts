import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { CursosStore } from './cursos.store';
import { EstudiantesStore } from './estudiantes.store';
import { NotasStore } from './notas.store';
import { TareasStore } from './tareas.store';

export interface ClassroomDiffItem {
  cursoId: string;
  cursoNombre: string;
  field: string;
  label: string;
  localValue: string;
  remoteValue: string;
}

export interface ClassroomNewCourseNotice {
  classroomId: string;
  asignatura: string;
  grupo: string;
  courseState: string;
}

export interface ClassroomSyncResponse {
  ultimaSincronizacion: string;
  cursosVinculados: number;
  cursosActualizados: number;
  estudiantesNuevos: number;
  tareasNuevas: number;
  cursosNuevos: ClassroomNewCourseNotice[];
  diferencias: ClassroomDiffItem[];
}

@Injectable({ providedIn: 'root' })
export class ClassroomSyncService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly cursosStore = inject(CursosStore);
  private readonly estudiantesStore = inject(EstudiantesStore);
  private readonly notasStore = inject(NotasStore);
  private readonly tareasStore = inject(TareasStore);

  readonly syncing = signal(false);
  readonly lastSyncAt = signal<string>('');
  readonly lastSummary = signal<string>('');
  readonly newCourses = signal<ClassroomNewCourseNotice[]>([]);
  readonly differences = signal<ClassroomDiffItem[]>([]);
  readonly errorMsg = signal<string>('');
  readonly needsReauth = signal(false);

  /** Sincroniza en segundo plano al iniciar sesión SOLO si hay cursos vinculados (no bloquea la app). */
  syncInBackgroundIfLinked(): void {
    const hasLinked = this.cursosStore.cursos().some((c) => !!c.classroomId);
    if (!hasLinked || !this.auth.user()?.hasGoogleLinked) {
      this.hydrateLastSyncFromCourses();
      return;
    }
    this.hydrateLastSyncFromCourses();
    void this.syncNow();
  }

  hydrateLastSyncFromCourses(): void {
    const fechas = this.cursosStore
      .cursos()
      .map((c) => c.classroomLastSyncAt || '')
      .filter(Boolean)
      .sort();
    if (fechas.length > 0 && !this.lastSyncAt()) {
      this.lastSyncAt.set(fechas[fechas.length - 1]);
    }
  }

  async syncNow(): Promise<ClassroomSyncResponse | null> {
    if (this.syncing()) return null;
    this.syncing.set(true);
    this.errorMsg.set('');
    this.needsReauth.set(false);
    try {
      await this.auth.ensureCsrf();
      const res = await firstValueFrom(
        this.http.post<ClassroomSyncResponse>(
          '/api/integrations/classroom/sync/',
          {},
          { withCredentials: true },
        ),
      );
      this.lastSyncAt.set(res.ultimaSincronizacion || new Date().toISOString());
      this.newCourses.set(res.cursosNuevos ?? []);
      this.differences.set(res.diferencias ?? []);

      if (
        res.cursosActualizados > 0 ||
        res.estudiantesNuevos > 0 ||
        res.tareasNuevas > 0
      ) {
        await Promise.all([
          this.cursosStore.load(),
          this.estudiantesStore.load(),
          this.notasStore.load(),
          this.tareasStore.load(),
        ]);
      }

      const partes: string[] = [];
      if (res.cursosActualizados > 0) partes.push(`${res.cursosActualizados} cursos actualizados`);
      if (res.estudiantesNuevos > 0) partes.push(`${res.estudiantesNuevos} estudiantes nuevos`);
      if (res.tareasNuevas > 0) partes.push(`${res.tareasNuevas} tareas nuevas`);
      this.lastSummary.set(
        partes.length > 0 ? partes.join(' · ') : 'Todo al día con Google Classroom',
      );
      return res;
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(
        httpErr.error?.detail ||
          'No se pudo actualizar desde Google Classroom.',
      );
      this.needsReauth.set(Boolean(httpErr.error?.needsReauth || httpErr.status === 403));
      return null;
    } finally {
      this.syncing.set(false);
    }
  }

  async applyDifferences(selected: ClassroomDiffItem[]): Promise<number> {
    if (selected.length === 0) return 0;
    await this.auth.ensureCsrf();
    const res = await firstValueFrom(
      this.http.post<{ applied: number }>(
        '/api/integrations/classroom/apply-diff/',
        {
          changes: selected.map((d) => ({
            cursoId: d.cursoId,
            field: d.field,
            value: d.remoteValue,
          })),
        },
        { withCredentials: true },
      ),
    );
    await this.cursosStore.load();
    const appliedSet = new Set(selected.map((d) => `${d.cursoId}|${d.field}`));
    this.differences.update((list) =>
      list.filter((d) => !appliedSet.has(`${d.cursoId}|${d.field}`)),
    );
    return res.applied;
  }

  dismissDifferences(items: ClassroomDiffItem[]): void {
    const drop = new Set(items.map((d) => `${d.cursoId}|${d.field}`));
    this.differences.update((list) =>
      list.filter((d) => !drop.has(`${d.cursoId}|${d.field}`)),
    );
  }
}
