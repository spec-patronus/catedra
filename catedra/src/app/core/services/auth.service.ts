import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface DocentePerfil {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string;
  institucion: string;
  hasGoogleLinked: boolean;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  readonly user = signal<DocentePerfil | null>(null);
  readonly checked = signal(false);

  async ensureCsrf(): Promise<string> {
    const res = await firstValueFrom(
      this.http.get<{ csrfToken: string }>('/api/auth/csrf/', { withCredentials: true }),
    );
    return res.csrfToken;
  }

  async loadSession(): Promise<DocentePerfil | null> {
    try {
      const perfil = await firstValueFrom(
        this.http.get<DocentePerfil>('/api/auth/me/', { withCredentials: true }),
      );
      this.user.set(perfil);
      return perfil;
    } catch {
      this.user.set(null);
      return null;
    } finally {
      this.checked.set(true);
    }
  }

  iniciarLoginGoogle(): void {
    window.location.href = '/api/auth/google/login/';
  }

  async logout(): Promise<void> {
    await this.ensureCsrf();
    await firstValueFrom(
      this.http.post('/api/auth/logout/', {}, { withCredentials: true }),
    );
    this.user.set(null);
  }
}
