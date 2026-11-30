import { describe, expect, it } from 'vitest';

import type { TrainingProgram } from './trainingProgram';
import {
    addProgramDay,
    createTrainingProgram,
    removeProgramDay,
    renameProgramDay,
    renameTrainingProgram,
    sortProgramsByName
} from './trainingProgramStructure';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';

function buildProgram(id: string, name: string, dayNames: readonly string[] = []): TrainingProgram {
    const days = dayNames.map((dayName, position) => ({ id: `${id}-d${position}`, name: dayName, position }));
    return { id, name, days, createdAt: TIMESTAMP, updatedAt: TIMESTAMP };
}

function reasonOf(outcome: { readonly outcome: string; readonly reason?: string }): string | undefined {
    return outcome.outcome === 'rejected' ? outcome.reason : undefined;
}

describe('createTrainingProgram', () => {
    it('crea un programma senza giornate con nome senza spazi ai bordi', () => {
        const outcome = createTrainingProgram('  Prova  ', []);

        expect(outcome.outcome).toBe('applied');
        if (outcome.outcome !== 'applied') {
            return;
        }
        expect(outcome.program.name).toBe('Prova');
        expect(outcome.program.days).toEqual([]);
        expect(outcome.program.id).not.toBe('');
        expect(outcome.program.createdAt).toBe(outcome.program.updatedAt);
        expect(Number.isNaN(Date.parse(outcome.program.createdAt))).toBe(false);
    });

    it('rifiuta un nome vuoto dopo il trim', () => {
        const outcome = createTrainingProgram('   ', []);

        expect(reasonOf(outcome)).toBe('Il nome del programma non può essere vuoto.');
    });

    it('rifiuta un nome già usato ignorando maiuscole e spazi ai bordi', () => {
        const outcome = createTrainingProgram('  PROVA ', [buildProgram('p1', 'Prova')]);

        expect(reasonOf(outcome)).toBe('Esiste già un programma chiamato "PROVA".');
    });

    it('accetta un nome che differisce solo per gli accenti', () => {
        const outcome = createTrainingProgram('Gambà', [buildProgram('p1', 'Gamba')]);

        expect(outcome.outcome).toBe('applied');
    });
});

describe('renameTrainingProgram', () => {
    const prova = buildProgram('p1', 'prova', ['Giorno A']);
    const altro = buildProgram('p2', 'Altro');

    it('accetta il cambio di sole maiuscole', () => {
        const outcome = renameTrainingProgram(prova, 'Prova', [prova, altro]);

        expect(outcome).toEqual({ outcome: 'applied', program: { ...prova, name: 'Prova' } });
    });

    it('accetta il nome attuale e non tocca updatedAt', () => {
        const outcome = renameTrainingProgram(prova, ' prova ', [prova, altro]);

        expect(outcome).toEqual({ outcome: 'applied', program: prova });
    });

    it('rifiuta il nome di un altro programma', () => {
        const outcome = renameTrainingProgram(prova, 'ALTRO', [prova, altro]);

        expect(reasonOf(outcome)).toBe('Esiste già un programma chiamato "ALTRO".');
    });

    it('rifiuta un nome vuoto', () => {
        const outcome = renameTrainingProgram(prova, ' ', [prova, altro]);

        expect(reasonOf(outcome)).toBe('Il nome del programma non può essere vuoto.');
    });

    it('accetta il nome che differisce da un altro solo per gli accenti', () => {
        const gamba = buildProgram('p3', 'Gamba');
        const outcome = renameTrainingProgram(prova, 'Gambà', [prova, gamba]);

        expect(outcome.outcome).toBe('applied');
    });
});

describe('addProgramDay', () => {
    it('mette la giornata in coda con posizione contigua e id nuovo', () => {
        const program = buildProgram('p1', 'Prova', ['Giorno A', 'Giorno B']);

        const outcome = addProgramDay(program, ' Giorno C ');

        expect(outcome.outcome).toBe('applied');
        if (outcome.outcome !== 'applied') {
            return;
        }
        expect(outcome.program.days.map((day) => [day.name, day.position])).toEqual([
            ['Giorno A', 0], ['Giorno B', 1], ['Giorno C', 2]
        ]);
        expect(outcome.day).toBe(outcome.program.days[2]);
        expect(program.days.some((day) => day.id === outcome.day.id)).toBe(false);
        expect(outcome.program.updatedAt).toBe(TIMESTAMP);
    });

    it('rifiuta un nome vuoto', () => {
        const outcome = addProgramDay(buildProgram('p1', 'Prova'), '');

        expect(reasonOf(outcome)).toBe('Il nome della giornata non può essere vuoto.');
    });

    it('rifiuta un nome già presente ignorando le maiuscole', () => {
        const outcome = addProgramDay(buildProgram('p1', 'Prova', ['Giorno A']), 'giorno a');

        expect(reasonOf(outcome)).toBe('Il programma ha già una giornata chiamata "giorno a".');
    });

    it('accetta un nome che differisce solo per gli accenti', () => {
        const outcome = addProgramDay(buildProgram('p1', 'Prova', ['Gamba']), 'Gambà');

        expect(outcome.outcome).toBe('applied');
    });
});

describe('renameProgramDay', () => {
    const program = buildProgram('p1', 'Prova', ['giorno a', 'Giorno B']);

    it('accetta il cambio di sole maiuscole', () => {
        const outcome = renameProgramDay(program, 'p1-d0', 'Giorno A');

        expect(outcome.outcome).toBe('applied');
        if (outcome.outcome !== 'applied') {
            return;
        }
        expect(outcome.program.days.map((day) => day.name)).toEqual(['Giorno A', 'Giorno B']);
        expect(outcome.program.updatedAt).toBe(TIMESTAMP);
    });

    it("rifiuta il nome di un'altra giornata", () => {
        const outcome = renameProgramDay(program, 'p1-d0', 'GIORNO B');

        expect(reasonOf(outcome)).toBe('Il programma ha già una giornata chiamata "GIORNO B".');
    });

    it('rifiuta un nome vuoto', () => {
        const outcome = renameProgramDay(program, 'p1-d0', '  ');

        expect(reasonOf(outcome)).toBe('Il nome della giornata non può essere vuoto.');
    });

    it("accetta il nome che differisce da un'altra giornata solo per gli accenti", () => {
        const withAccents = buildProgram('p1', 'Prova', ['Gamba', 'Petto']);

        const outcome = renameProgramDay(withAccents, 'p1-d1', 'Gambà');

        expect(outcome.outcome).toBe('applied');
    });

    it('lancia un errore con id di giornata inesistente', () => {
        expect(() => renameProgramDay(program, 'inesistente', 'X')).toThrow('Giornata non trovata');
    });
});

describe('removeProgramDay', () => {
    it('toglie la giornata e ricompatta le posizioni', () => {
        const program = buildProgram('p1', 'Prova', ['A', 'B', 'C']);

        const result = removeProgramDay(program, 'p1-d0');

        expect(result.days.map((day) => [day.name, day.position])).toEqual([['B', 0], ['C', 1]]);
        expect(program.days).toHaveLength(3);
    });

    it('lancia un errore con id di giornata inesistente', () => {
        expect(() => removeProgramDay(buildProgram('p1', 'Prova', ['A']), 'x')).toThrow('Giornata non trovata');
    });
});

describe('sortProgramsByName', () => {
    it("ordina per nome senza mutare l'ingresso", () => {
        const programs = [buildProgram('p1', 'Zeta'), buildProgram('p2', 'alfa'), buildProgram('p3', 'Beta')];

        const sorted = sortProgramsByName(programs);

        expect(sorted.map((program) => program.name)).toEqual(['alfa', 'Beta', 'Zeta']);
        expect(programs.map((program) => program.name)).toEqual(['Zeta', 'alfa', 'Beta']);
    });
});
