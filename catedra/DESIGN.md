# DESIGN.md — Cátedra (ULSA)

> **Borrador de sistema de diseño** para la fusión controlada de **Neumorfismo (capa base táctil)** + **Glassmorfismo (capas flotantes)** sobre el tema existente de `catedra/`.

## 1. Dirección visual y principios
- **Neumorfismo moderado (capa base):** sombras suaves, realistas y de bajo ruido para elementos estáticos/táctiles sobre `--surface-base`. Nunca se usa como único indicador de foco, selección o estado activo (siempre acompañado de borde, color/acento y `focus-visible` visible).
- **Glassmorfismo reservado (capas flotantes):** translucidez contenida, `backdrop-filter` moderado y borde de `1px` sutil exclusivamente para superficies superpuestas. **Prohibido apilar vidrio sobre vidrio.**
- **Fondo de baja amplitud:** gradientes radiales muy suaves que permiten que tanto las sombras neumórficas como el desenfoque del vidrio respiren sin fatiga visual en sesiones largas.
- **Accesibilidad:** contraste mínimo **WCAG AA** (≥ 4.5:1 en texto normal, ≥ 3:1 en texto grande e íconos) tanto en modo claro como oscuro, respetando el color de acento personalizable desde `TemaService`.
- **Fallback obligatorio:** `@supports not (backdrop-filter: blur(1px))` eleva la opacidad de `--glass-bg` para mantener legibilidad total en navegadores sin soporte.

## 2. Tipografía y geometría (preservadas)
- **Fuente principal:** `Bricolage Grotesque`, `system-ui`, `-apple-system`, `'Segoe UI'`, `sans-serif`.
- **Monoespaciada:** `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`.
- **Radios:** `--r: 12px`, `--r-lg: 18px`, `--r-full: 999px`.
- **Espaciado / densidad:** `--space: 8px` (`6px` en `body.compact`), `--card-pad: 18px` (`13px` en `body.compact`), `--grid-min: 280px` (`230px` en `body.compact`), `--grid-gap: 16px` (`12px` en `body.compact`).
- **Curva de movimiento:** `--ease: cubic-bezier(0.2, 0.8, 0.2, 1)`.

## 3. Tokens CSS (existentes + nuevos tokens de fusión)

### Tokens base preservados
- Colores semánticos: `--bg`, `--pn`, `--ink`, `--mu`, `--ln`, `--ac` (ULSA `#1F4FD8` / `#7BA0FF`), `--ac2` (`#C47A00` / `#FFB547`), `--gr`, `--ok`, `--warn`, `--bad`.
- Sombras base: `--shadow`, `--shadow-lg`.

### Nuevos tokens propuestos (`src/styles/_tokens.scss`)

```scss
/* Tema Claro */
:root,
:root[data-theme='light'] {
  --surface-base: #EEF2F7;
  --surface-canvas:
    radial-gradient(900px 600px at 8% -10%, color-mix(in srgb, var(--ac) 6%, transparent), transparent 60%),
    radial-gradient(700px 500px at 95% 105%, color-mix(in srgb, var(--ac2) 5%, transparent), transparent 55%),
    var(--surface-base);

  /* Neumorfismo suave (bajo ruido) */
  --neu-shadow-raised:
    6px 6px 14px rgba(15, 27, 36, 0.08),
    -6px -6px 14px rgba(255, 255, 255, 0.85);
  --neu-shadow-sm:
    3px 3px 8px rgba(15, 27, 36, 0.07),
    -3px -3px 8px rgba(255, 255, 255, 0.82);
  --neu-shadow-inset:
    inset 2px 2px 5px rgba(15, 27, 36, 0.09),
    inset -2px -2px 5px rgba(255, 255, 255, 0.85);

  /* Glassmorfismo (capas flotantes) */
  --glass-bg: rgba(255, 255, 255, 0.78);
  --glass-bg-strong: rgba(255, 255, 255, 0.94); /* fallback sin backdrop-filter */
  --glass-border: 1px solid rgba(255, 255, 255, 0.65);
  --glass-blur: blur(12px) saturate(1.15);
  --glass-blur-sm: blur(8px) saturate(1.1); /* móvil */
}

/* Tema Oscuro (y prefers-color-scheme: dark) */
:root[data-theme='dark'] {
  --surface-base: #0E1621;
  --surface-canvas:
    radial-gradient(900px 600px at 8% -10%, color-mix(in srgb, var(--ac) 10%, transparent), transparent 60%),
    radial-gradient(700px 500px at 95% 105%, color-mix(in srgb, var(--ac2) 6%, transparent), transparent 55%),
    var(--surface-base);

  --neu-shadow-raised:
    6px 6px 16px rgba(0, 0, 0, 0.42),
    -4px -4px 12px rgba(255, 255, 255, 0.035);
  --neu-shadow-sm:
    3px 3px 9px rgba(0, 0, 0, 0.36),
    -2px -2px 7px rgba(255, 255, 255, 0.03);
  --neu-shadow-inset:
    inset 2px 2px 6px rgba(0, 0, 0, 0.45),
    inset -2px -2px 5px rgba(255, 255, 255, 0.03);

  --glass-bg: rgba(18, 28, 40, 0.74);
  --glass-bg-strong: rgba(18, 28, 40, 0.95);
  --glass-border: 1px solid rgba(255, 255, 255, 0.10);
  --glass-blur: blur(12px) saturate(1.15);
  --glass-blur-sm: blur(8px) saturate(1.1);
}
```

## 4. Mapa de superficies por componente

| Capa | Tratamiento | Componentes / Elementos | Reglas clave |
|---|---|---|---|
| **Base táctil** | **Neumorfismo** | `ui-card` estáticas e interactivas, KPIs de *Inicio* y *Tareas*, botones secundarios `.btn` (sin `.ghost` ni `.primary`), controles `.field-input` (en reposo con sombra `inset` muy sutil), `ui-chip` interactivos en reposo, swatches de acento y toggles en *Ajustes*. | Combinar con borde `1px solid var(--ln)` sutil. Estado activo/foco usa color `--ac` + `outline: 2px solid var(--ac)`. |
| **Flotante / superpuesto** | **Glassmorfismo** | `.mobile-header`, `.mobile-bar`, `.mob-drawer`, `ui-dialog` (caja + backdrop), `ui-drawer` (panel + backdrop), barra de herramientas flotante `.pb` y menús desplegables `.md` del *Proyector*, y paneles `.mat-mdc-menu-panel` / `.mat-mdc-dialog-container`. | Solo **una** capa de vidrio a la vez. Nunca poner un modal de vidrio con menús de vidrio encima de otro vidrio. Si el backdrop ya tiene `blur`, el panel usa opacidad sólida reforzada (`--glass-bg-strong`) o viceversa. |
| **Plano / limpia lectura** | **Flat (sin efecto)** | Filas de tablas/listas (`.row-item`, `.task-row`), contenido interno de formularios extensos (*Planes*, *Sílabus*, *Repertorio*), texto institucional fijo (4.2), bloques de fórmulas `.fm` / KaTeX, `.stage` de proyección y `<canvas>` del *Laboratorio* / *Proyector*. | Evita ruido visual en sesiones largas y maximiza rendimiento de repaint y legibilidad. |

## 5. Movimiento y rendimiento
- Propiedades animadas: únicamente `transform` y `opacity` (además de `border-color`/`background-color` en hover).
- Transiciones de vista opcionales con `withViewTransitions()` en `provideRouter(routes)` (nativas de Angular 22, sin `@angular/animations`).
- Respeto obligatorio a `@media (prefers-reduced-motion: reduce)` y a la clase `body.no-anim` de *Ajustes*.
- En móvil (`≤ 760px`), reducir `--neu-shadow-raised` a `--neu-shadow-sm` (o borde plano en tarjetas densas) y `--glass-blur` a `--glass-blur-sm`.
