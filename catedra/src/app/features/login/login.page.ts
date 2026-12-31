import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { UiCard, UiIcon } from '../../shared/ui';

@Component({
  selector: 'app-login-page',
  imports: [UiCard, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="login-wrap">
      <ui-card>
        <div class="login-box">
          <div class="brand-mark" aria-hidden="true">C</div>
          <h1>Cátedra · ULSA</h1>
          <p class="subtitle">
            Inicia sesión con tu cuenta de Google para acceder a tus cursos, estudiantes, notas y planes guardados en el servidor.
          </p>

          <button type="button" class="btn primary full" (click)="auth.iniciarLoginGoogle()">
            <ui-icon name="award" [size]="16" />
            <span>Continuar con Google</span>
          </button>
        </div>
      </ui-card>
    </div>
  `,
  styles: `
    .login-wrap {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 24px;
    }

    .login-box {
      width: min(380px, 100%);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 14px;
      padding: 12px 6px;
    }

    .brand-mark {
      width: 48px;
      height: 48px;
      border-radius: 14px;
      display: grid;
      place-items: center;
      background: var(--ac);
      color: #fff;
      font-weight: 800;
      font-size: 22px;
    }

    h1 {
      margin: 0;
      font-size: 22px;
    }

    .subtitle {
      margin: 0;
      color: var(--mu);
      font-size: 13.5px;
      line-height: 1.45;
    }

    .full {
      width: 100%;
      justify-content: center;
    }
  `,
})
export class LoginPage {
  protected readonly auth = inject(AuthService);
}
