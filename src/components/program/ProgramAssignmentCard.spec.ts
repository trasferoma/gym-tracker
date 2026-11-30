// @vitest-environment jsdom
import { mount, RouterLinkStub } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import type { TrainingProgram } from '@/domain/trainingProgram';

import ProgramAssignmentCard from './ProgramAssignmentCard.vue';

const program: TrainingProgram = {
    id: 'program-1',
    name: 'Prova',
    days: [
        { id: 'day-a', name: 'Giorno A', position: 0 },
        { id: 'day-b', name: 'Giorno B', position: 1 }
    ],
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z'
};

function mountCard(props: InstanceType<typeof ProgramAssignmentCard>['$props']) {
    return mount(ProgramAssignmentCard, { props, global: { stubs: { RouterLink: RouterLinkStub } } });
}

function findButton(wrapper: ReturnType<typeof mountCard>, text: string) {
    const button = wrapper.findAll('button').find((candidate) => candidate.text() === text);
    if (!button) {
        throw new Error(`Pulsante non trovato: ${text}`);
    }
    return button;
}

describe('ProgramAssignmentCard', () => {
    it('mostra la giornata associata con Cambia e Rimuovi', () => {
        const wrapper = mountCard({ programs: [program], assignment: { program, day: program.days[0]! } });

        expect(wrapper.text()).toContain('Prova · Giorno A');
        expect(wrapper.text()).toContain('Cambia');
        expect(wrapper.text()).toContain('Rimuovi');
    });

    it('emette assign con programma e giornata scelti', async () => {
        const wrapper = mountCard({ programs: [program], assignment: undefined });

        await findButton(wrapper, 'Associa a un programma').trigger('click');
        await findButton(wrapper, 'Prova').trigger('click');
        await findButton(wrapper, 'Giorno B').trigger('click');

        expect(wrapper.emitted('assign')).toEqual([['program-1', 'day-b']]);
    });

    it('emette create-day con programma e nome digitato', async () => {
        const wrapper = mountCard({ programs: [program], assignment: undefined });

        await findButton(wrapper, 'Associa a un programma').trigger('click');
        await findButton(wrapper, 'Prova').trigger('click');
        await findButton(wrapper, 'Nuova giornata').trigger('click');
        await wrapper.find('input').setValue('  Giorno C ');
        await findButton(wrapper, 'Crea e associa').trigger('click');

        expect(wrapper.emitted('create-day')).toEqual([['program-1', 'Giorno C']]);
    });

    it('emette clear con Rimuovi', async () => {
        const wrapper = mountCard({ programs: [program], assignment: { program, day: program.days[0]! } });

        await findButton(wrapper, 'Rimuovi').trigger('click');

        expect(wrapper.emitted('clear')).toHaveLength(1);
    });

    it('senza programmi rimanda a Programmi', () => {
        const wrapper = mountCard({ programs: [], assignment: undefined });

        const link = wrapper.findComponent(RouterLinkStub);
        expect(link.props('to')).toEqual({ name: 'programs' });
        expect(wrapper.text()).not.toContain('Associa a un programma');
    });
});
