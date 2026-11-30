<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import AppIcon from '@/components/icon/AppIcon.vue';
import BusyButton from '@/components/feedback/BusyButton.vue';
import InfoBanner from '@/components/feedback/InfoBanner.vue';
import AppTopBar from '@/components/shell/AppTopBar.vue';
import { useAsyncAction } from '@/composables/useAsyncAction';
import { sharedLoadingIndicator } from '@/composables/useLoadingIndicator';
import { useTrainingPrograms } from '@/composables/useTrainingPrograms';
import { useWorkoutDraft } from '@/composables/useWorkoutDraft';
import { useWorkoutHistory } from '@/composables/useWorkoutHistory';
import { isValidLocalDate, todayLocalDate } from '@/domain/localDate';
import { findLatestCompletedWorkoutOfDay } from '@/domain/programAssignment';
import type { TrainingProgram, TrainingProgramDay } from '@/domain/trainingProgram';
import type { Workout } from '@/domain/workout';
import { countWorkout } from '@/domain/workoutCounts';
import { formatCount, formatWorkoutDayShort } from '@/presentation/italianFormat';
import { formatProgramDayLabel } from '@/presentation/programLabels';

type StartChoice =
    | { readonly kind: 'zero' }
    | { readonly kind: 'copy'; readonly workoutId: string }
    | { readonly kind: 'programDay'; readonly program: TrainingProgram; readonly day: TrainingProgramDay };

interface ProgramDayEntry {
    readonly key: string;
    readonly program: TrainingProgram;
    readonly day: TrainingProgramDay;
    readonly label: string;
    readonly base: Workout | undefined;
}

const history = useWorkoutHistory();
const trainingPrograms = useTrainingPrograms();
const draft = useWorkoutDraft();
const router = useRouter();

async function loadHistoryAndPrograms(): Promise<void> {
    await Promise.all([history.reload(), trainingPrograms.reload()]);
}

onMounted(() => {
    void sharedLoadingIndicator.track(loadHistoryAndPrograms);
});

const today = todayLocalDate();
const selectedDate = ref(today);
const choice = ref<StartChoice>({ kind: 'zero' });

const sameDateCount = computed(() => (
    history.allWorkouts.value.filter((workout) => workout.workoutDate === selectedDate.value).length
));
const programDayEntries = computed<readonly ProgramDayEntry[]>(() => (
    trainingPrograms.programs.value.flatMap((program) => program.days.map((day) => toProgramDayEntry(program, day)))
));
const chosenProgramDayHasNoBase = computed(() => {
    const current = choice.value;
    if (current.kind !== 'programDay') {
        return false;
    }
    const entry = programDayEntries.value.find((candidate) => (
        candidate.program.id === current.program.id && candidate.day.id === current.day.id));
    return entry !== undefined && entry.base === undefined;
});
const canCreate = computed(() => isValidLocalDate(selectedDate.value));

function summaryFor(workout: Workout): string {
    const counts = countWorkout(workout);
    const exercisesLabel = formatCount(counts.exercises, 'esercizio', 'esercizi');
    const setsLabel = formatCount(counts.sets, 'serie', 'serie');
    const draftSuffix = workout.status === 'draft' ? ' · bozza' : '';
    return `${exercisesLabel} · ${setsLabel}${draftSuffix}`;
}

function labelFor(workout: Workout): string {
    const dayLabel = formatWorkoutDayShort(workout.workoutDate);
    const groupNames = workout.muscleGroups.map((group) => group.name).join(' > ');
    return `${dayLabel} - ${groupNames}`;
}

function toProgramDayEntry(program: TrainingProgram, day: TrainingProgramDay): ProgramDayEntry {
    const assignment = { programId: program.id, dayId: day.id };
    const base = findLatestCompletedWorkoutOfDay(history.allWorkouts.value, assignment);
    const label = formatProgramDayLabel(program, day);
    return { key: `${program.id}:${day.id}`, program, day, label, base };
}

function isProgramDayChosen(entry: ProgramDayEntry): boolean {
    const current = choice.value;
    return current.kind === 'programDay'
        && current.program.id === entry.program.id
        && current.day.id === entry.day.id;
}

function chooseProgramDay(entry: ProgramDayEntry): void {
    choice.value = { kind: 'programDay', program: entry.program, day: entry.day };
}

function createDraftFromChoice(current: StartChoice): Promise<Workout> {
    if (current.kind === 'programDay') {
        return draft.createDraftFromProgramDay(selectedDate.value, current.program, current.day.id);
    }
    const source = current.kind === 'copy'
        ? history.copyCandidates.value.find((workout) => workout.id === current.workoutId)
        : undefined;
    return draft.createDraft(selectedDate.value, source);
}

const createAction = useAsyncAction(async () => {
    const created = await createDraftFromChoice(choice.value);
    await router.push({ name: 'workout', params: { id: created.id } });
});
</script>

<template>
  <AppTopBar
    title="Nuovo allenamento"
    show-back
  />

  <div class="date-field">
    <label class="field">
      <span>Data dell'allenamento</span>
      <input
        v-model="selectedDate"
        type="date"
      >
    </label>
  </div>

  <InfoBanner
    v-if="sameDateCount > 0"
    tone="info"
  >
    In questa data hai già {{ formatCount(sameDateCount, 'allenamento', 'allenamenti') }}.
    Ne verrà creato un altro, nulla viene sovrascritto.
  </InfoBanner>

  <template v-if="programDayEntries.length > 0">
    <div class="sec">
      <h2>Parti da un programma</h2>
    </div>
    <div class="stack">
      <button
        v-for="entry in programDayEntries"
        :key="entry.key"
        type="button"
        class="pick"
        :aria-pressed="isProgramDayChosen(entry)"
        @click="chooseProgramDay(entry)"
      >
        <span class="pick-mark"><AppIcon name="check" /></span>
        <span class="pick-body">
          <b class="pick-label--as-saved">{{ entry.label }}</b>
          <small>{{ entry.base === undefined ? 'Nessun allenamento completato' : labelFor(entry.base) }}</small>
        </span>
      </button>
    </div>
    <InfoBanner
      v-if="chosenProgramDayHasNoBase"
      tone="info"
      class="copy-note"
    >
      Nessun allenamento completato per questa giornata: partirai da zero.
    </InfoBanner>
  </template>

  <div class="sec">
    <h2>Parti da una giornata precedente</h2>
  </div>
  <div class="stack">
    <button
      type="button"
      class="pick"
      :aria-pressed="choice.kind === 'zero'"
      @click="choice = { kind: 'zero' }"
    >
      <span class="pick-mark"><AppIcon name="check" /></span>
      <span class="pick-body">
        <b>Parti da zero</b>
        <small>Giornata vuota, aggiungi tu i gruppi</small>
      </span>
    </button>
    <button
      v-for="workout in history.copyCandidates.value"
      :key="workout.id"
      type="button"
      class="pick"
      :aria-pressed="choice.kind === 'copy' && choice.workoutId === workout.id"
      @click="choice = { kind: 'copy', workoutId: workout.id }"
    >
      <span class="pick-mark"><AppIcon name="check" /></span>
      <span class="pick-body">
        <b>{{ labelFor(workout) }}</b>
        <small>{{ summaryFor(workout) }}</small>
      </span>
    </button>
  </div>

  <InfoBanner
    tone="info"
    class="copy-note"
  >
    La copia porta gruppi, esercizi, serie, ripetizioni, pesi e note degli esercizi.
    Non copia la data, lo stato completato e le spunte delle serie.
  </InfoBanner>

  <BusyButton
    class="btn btn--primary btn--block create-button"
    icon="plus"
    :busy="createAction.pending.value"
    :disabled="!canCreate"
    @click="createAction.run"
  >
    Crea allenamento
  </BusyButton>
</template>

<style scoped>
.date-field {
    margin-top: 8px;
}

.copy-note {
    margin-top: 14px;
}

.create-button {
    margin-top: 16px;
}

.pick {
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    text-align: left;
    padding: 12px 13px;
    border: 1px solid var(--border);
    border-radius: var(--r-md);
    background: var(--surface);
    color: inherit;
    font: inherit;
}

.pick[aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--accent-soft);
}

.pick-mark {
    flex: 0 0 auto;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    border: 2px solid var(--border-strong);
    display: grid;
    place-items: center;
    color: var(--accent-ink);
}

.pick-mark svg {
    width: 12px;
    height: 12px;
    opacity: 0;
}

.pick[aria-pressed="true"] .pick-mark {
    border-color: var(--accent);
    background: var(--accent);
}

.pick[aria-pressed="true"] .pick-mark svg {
    opacity: 1;
}

.pick-body {
    flex: 1 1 auto;
    min-width: 0;
}

.pick-body b {
    display: block;
    font-size: 14px;
    text-transform: capitalize;
}

.pick-body b.pick-label--as-saved {
    text-transform: none;
}

.pick-body small {
    color: var(--text-dim);
    font-size: 12px;
}
</style>
