const MANAGUA_TZ = 'America/Managua';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseUtcDate(dueDate: string, dueTime?: string): Date | null {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return null;
  const [y, m, d] = dueDate.split('-').map(Number);
  const hasTime = Boolean(dueTime && /^\d{2}:\d{2}$/.test(dueTime));
  const [hh, mm] = hasTime ? dueTime!.split(':').map(Number) : [23, 59];
  const dt = new Date(Date.UTC(y, m - 1, d, hh, mm, 0));
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function getManaguaParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour24: number;
  minute: number;
} {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: MANAGUA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');
  const rawHour = get('hour');
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour24: rawHour === 24 ? 0 : rawHour,
    minute: get('minute'),
  };
}

/**
 * Formatea una fecha/hora de entrega de Classroom (UTC) a hora local de America/Managua.
 * Ejemplo: `('2027-12-18', '05:59')` → `'17/12/2027 11:59 p. m.'`
 */
export function utcDueToManaguaDisplay(dueDate: string, dueTime?: string): string {
  const dt = parseUtcDate(dueDate, dueTime);
  if (!dt) return dueDate || '';
  const p = getManaguaParts(dt);
  const fecha = `${pad2(p.day)}/${pad2(p.month)}/${p.year}`;
  if (!dueTime) return fecha;

  const isPm = p.hour24 >= 12;
  const hour12 = p.hour24 % 12 === 0 ? 12 : p.hour24 % 12;
  const period = isPm ? 'p. m.' : 'a. m.';
  return `${fecha} ${hour12}:${pad2(p.minute)} ${period}`;
}

/**
 * Convierte una fecha/hora UTC de Classroom a valores `YYYY-MM-DD` y `HH:mm`
 * en America/Managua para precargar inputs `<input type="date">` / `<input type="time">`.
 */
export function utcDueToManaguaInputs(
  dueDate: string,
  dueTime?: string,
): { dueDate: string; dueTime: string } {
  const dt = parseUtcDate(dueDate, dueTime);
  if (!dt) return { dueDate: dueDate || '', dueTime: dueTime || '' };
  const p = getManaguaParts(dt);
  return {
    dueDate: `${p.year}-${pad2(p.month)}-${pad2(p.day)}`,
    dueTime: dueTime ? `${pad2(p.hour24)}:${pad2(p.minute)}` : '23:59',
  };
}

/**
 * Convierte una fecha/hora ingresada en America/Managua (`UTC-6`, sin horario de verano)
 * a UTC (`YYYY-MM-DD` y `HH:mm`) para enviar a Google Classroom API.
 */
export function managuaInputsToUtc(
  localDate: string,
  localTime?: string,
): { dueDate: string; dueTime: string } {
  if (!localDate || !/^\d{4}-\d{2}-\d{2}$/.test(localDate)) {
    return { dueDate: '', dueTime: '' };
  }
  const [y, m, d] = localDate.split('-').map(Number);
  const hasTime = Boolean(localTime && /^\d{2}:\d{2}$/.test(localTime));
  const [hh, mm] = hasTime ? localTime!.split(':').map(Number) : [23, 59];

  // America/Managua es UTC-6 permanente (sin DST)
  const utcMs = Date.UTC(y, m - 1, d, hh + 6, mm, 0);
  const dt = new Date(utcMs);
  return {
    dueDate: `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`,
    dueTime: `${pad2(dt.getUTCHours())}:${pad2(dt.getUTCMinutes())}`,
  };
}
