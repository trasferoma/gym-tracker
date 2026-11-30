// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import SetRow from './SetRow.vue';
import type { UseWorkoutDraft } from '@/composables/useWorkoutDraft';
import type { SetIssueLevel } from '@/domain/setIssue';
import type { ExerciseSet } from '@/domain/workout';

const GROUP_ID = 'group-1';
const EXERCISE_ID = 'exercise-1';
const SET_ID = 'set-1';
const SET_NUMBER = 2;
const WARN_ICON_PATH = 'M12 10v4M12 16.6v.2';
const PROGRESS_ICON_PATH = 'M12 16.5v-6M9.5 13l2.5-2.5 2.5 2.5';

function createDraftMock() {
    return {
        cycleSetIssue: vi.fn(),
        updateSetRepetitions: vi.fn(),
        updateSetWeight: vi.fn(),
        toggleSetCompleted: vi.fn(),
        removeExerciseSet: vi.fn(),
        flushPendingSave: vi.fn().mockResolvedValue(undefined)
    };
}

type DraftMock = ReturnType<typeof createDraftMock>;

function setWith(issue: SetIssueLevel | undefined): ExerciseSet {
    const base: ExerciseSet = {
        id: SET_ID,
        position: 1,
        repetitions: 8,
        weight: 60,
        completed: false,
        notes: ''
    };
    return issue === undefined ? base : { ...base, issue };
}

function mountRow(issue: SetIssueLevel | undefined, draft: DraftMock = createDraftMock()) {
    return mount(SetRow, {
        props: {
            set: setWith(issue),
            index: SET_NUMBER,
            groupId: GROUP_ID,
            exerciseId: EXERCISE_ID,
            draft: draft as unknown as UseWorkoutDraft
        }
    });
}

function findIssueButton(wrapper: ReturnType<typeof mountRow>) {
    return wrapper.find('button.set-n');
}

function iconPaths(wrapper: ReturnType<typeof mountRow>): string[] {
    return findIssueButton(wrapper)
        .findAll('svg path')
        .map((path) => path.attributes('d') ?? '');
}

describe('SetRow, marcatore di problema', () => {
    it('con progress: classe verde, icona della freccia ed etichetta dedicata', () => {
        const button = findIssueButton(mountRow('progress'));

        expect(button.classes()).toContain('set-n--progress');
        expect(button.classes()).not.toContain('set-n--warning');
        expect(button.classes()).not.toContain('set-n--critical');
        expect(button.attributes('aria-label')).toBe('Serie 2: si può aumentare il carico la prossima volta');
    });

    it('con progress: mostra l icona progress e non il numero', () => {
        const wrapper = mountRow('progress');

        expect(iconPaths(wrapper)).toContain(PROGRESS_ICON_PATH);
        expect(iconPaths(wrapper)).not.toContain(WARN_ICON_PATH);
        expect(findIssueButton(wrapper).text()).toBe('');
    });

    it('con warning: classe, icona ed etichetta invariate', () => {
        const wrapper = mountRow('warning');
        const button = findIssueButton(wrapper);

        expect(button.classes()).toContain('set-n--warning');
        expect(button.classes()).not.toContain('set-n--progress');
        expect(button.attributes('aria-label')).toBe('Serie 2: problema segnalato, livello attenzione');
        expect(iconPaths(wrapper)).toContain(WARN_ICON_PATH);
    });

    it('con critical: classe, icona ed etichetta invariate', () => {
        const wrapper = mountRow('critical');
        const button = findIssueButton(wrapper);

        expect(button.classes()).toContain('set-n--critical');
        expect(button.classes()).not.toContain('set-n--progress');
        expect(button.attributes('aria-label')).toBe('Serie 2: problema segnalato, livello critico');
        expect(iconPaths(wrapper)).toContain(WARN_ICON_PATH);
    });

    it('senza marcatore: mostra il numero, nessuna icona e nessuna classe di livello', () => {
        const wrapper = mountRow(undefined);
        const button = findIssueButton(wrapper);

        expect(button.text()).toBe('2');
        expect(button.find('svg').exists()).toBe(false);
        expect(button.classes()).toEqual(['set-n']);
        expect(button.attributes('aria-label')).toBe('Serie 2: nessun problema segnalato');
    });

    it.each([undefined, 'warning', 'critical', 'progress'] as const)(
        'il tocco con marcatore %s chiama cycleSetIssue sulla serie',
        async (issue) => {
            const draft = createDraftMock();
            const wrapper = mountRow(issue, draft);

            await findIssueButton(wrapper).trigger('click');

            expect(draft.cycleSetIssue).toHaveBeenCalledTimes(1);
            expect(draft.cycleSetIssue).toHaveBeenCalledWith(GROUP_ID, EXERCISE_ID, SET_ID);
        }
    );
});
