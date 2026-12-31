import { describe, expect, it } from 'vitest';
import {
  managuaInputsToUtc,
  utcDueToManaguaDisplay,
  utcDueToManaguaInputs,
} from './classroom-date.util';

describe('classroom-date.util (America/Managua)', () => {
  it('muestra 2027-12-18 05:59 UTC como 17/12/2027 11:59 p. m.', () => {
    expect(utcDueToManaguaDisplay('2027-12-18', '05:59')).toBe('17/12/2027 11:59 p. m.');
  });

  it('convierte UTC a inputs locales de America/Managua', () => {
    expect(utcDueToManaguaInputs('2027-12-18', '05:59')).toEqual({
      dueDate: '2027-12-17',
      dueTime: '23:59',
    });
  });

  it('convierte inputs locales de America/Managua a UTC', () => {
    expect(managuaInputsToUtc('2027-12-17', '23:59')).toEqual({
      dueDate: '2027-12-18',
      dueTime: '05:59',
    });
  });

  it('muestra correctamente la mañana (a. m.)', () => {
    expect(utcDueToManaguaDisplay('2027-05-10', '14:30')).toBe('10/05/2027 8:30 a. m.');
  });
});
