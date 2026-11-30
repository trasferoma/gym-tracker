<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue';
import { useRouter } from 'vue-router';

import AppIcon from '@/components/icon/AppIcon.vue';
import ConfirmDialog from '@/components/feedback/ConfirmDialog.vue';
import EmptyState from '@/components/feedback/EmptyState.vue';
import InfoBanner from '@/components/feedback/InfoBanner.vue';
import AppTopBar from '@/components/shell/AppTopBar.vue';
import { useAsyncAction } from '@/composables/useAsyncAction';
import { sharedLoadingIndicator } from '@/composables/useLoadingIndicator';
import { useTrainingPrograms } from '@/composables/useTrainingPrograms';
import { useWorkoutHistory } from '@/composables/useWorkoutHistory';
import { countWorkoutsByProgramDay } from '@/domain/programAssignment';
import type { TrainingProgramDay } from '@/domain/trainingProgram';
import { formatCount } from '@/presentation/italianFormat';
import { describeProgramDayDeletion, describeProgramDeletion } from '@/presentation/programLabels';

type NameEditing =
    | { readonly kind: 'rename-program' }
    | { readonly kind: 'add-day' }
    | { readonly kind: 'rename-day'; readonly day: TrainingProgramDay };

const props = defineProps<{ id: string }>();

const trainingPrograms = useTrainingPrograms();
const history = useWorkoutHistory();
const router = useRouter();

const ready = ref(false);
const editing = ref<NameEditing>();
const nameInput = ref('');
const inputRef = useTemplateRef('input');
const pendingProgramDeletion = ref(false);
const pendingDayDeletion = ref<TrainingProgramDay>();

async function loadEverything(): Promise<void> {
    ready.value = false;
    await sharedLoadingIndicator.track(async () => {
        const reloadProgramsPromise = trainingPrograms.reload();
        const reloadHistoryPromise = history.reload();
        await Promise.all([reloadProgramsPromise, reloadHistoryPromise]);
    });
    ready.value = true;
}

onMounted(() => {
    void loadEverything();
});

watch(() => props.id, () => {
    editing.value = undefined;
    void loadEverything();
});

const program = computed(() => trainingPrograms.programs.value.find((candidate) => candidate.id === props.id));
const notFound = computed(() => ready.value && program.value === undefined);

const workoutCountsByDay = computed(() => (
    program.value ? countWorkoutsByProgramDay(history.allWorkouts.value, program.value) : new Map<string, number>()
));

function countWorkoutsOfDay(day: TrainingProgramDay): number {
    return workoutCountsByDay.value.get(day.id) ?? 0;
}

const totalAssociatedWorkouts = computed(() => (
    [...workoutCountsByDay.value.values()].reduce((sum, count) => sum + count, 0)
));

const editorLabel = computed(() => {
    if (editing.value?.kind === 'rename-program') {
        return 'Nuovo nome del programma';
    }
    return editing.value?.kind === 'rename-day' ? 'Nuovo nome della giornata' : 'Nome della nuova giornata';
});

const editorConfirmLabel = computed(() => (editing.value?.kind === 'add-day' ? 'Aggiungi' : 'Rinomina'));

function startEditing(nextEditing: NameEditing, initialName: string): void {
    trainingPrograms.rejectionReason.value = undefined;
    nameInput.value = initialName;
    editing.value = nextEditing;
}

function startProgramRename(): void {
    startEditing({ kind: 'rename-program' }, program.value?.name ?? '');
}

function startDayCreation(): void {
    startEditing({ kind: 'add-day' }, '');
}

function startDayRename(day: TrainingProgramDay): void {
    startEditing({ kind: 'rename-day', day }, day.name);
}

function cancelEditing(): void {
    editing.value = undefined;
    trainingPrograms.rejectionReason.value = undefined;
}

function closeEditingOfDay(day: TrainingProgramDay): void {
    const current = editing.value;
    if (current?.kind === 'rename-day' && current.day.id === day.id) {
        cancelEditing();
    }
}

async function applyEditing(current: NameEditing, name: string): Promise<void> {
    if (current.kind === 'rename-program') {
        await trainingPrograms.renameProgram(props.id, name);
        return;
    }
    if (current.kind === 'add-day') {
        await trainingPrograms.addDay(props.id, name);
        return;
    }
    await trainingPrograms.renameDay(props.id, current.day.id, name);
}

async function confirmEditing(): Promise<void> {
    const current = editing.value;
    const trimmedName = nameInput.value.trim();
    if (current === undefined) {
        return;
    }
    if (!trimmedName) {
        inputRef.value?.focus();
        return;
    }
    await sharedLoadingIndicator.track(() => applyEditing(current, trimmedName));
    if (trainingPrograms.rejectionReason.value === undefined) {
        editing.value = undefined;
    }
}

const programDeletionBody = computed(() => describeProgramDeletion(totalAssociatedWorkouts.value));

const dayDeletionBody = computed(() => {
    const day = pendingDayDeletion.value;
    return day ? describeProgramDayDeletion(countWorkoutsOfDay(day)) : '';
});

const dayDeletionTitle = computed(() => {
    const day = pendingDayDeletion.value;
    return day ? `Eliminare ${day.name}?` : '';
});

const programDeletionTitle = computed(() => `Eliminare ${program.value?.name ?? 'il programma'}?`);

const deleteProgramAction = useAsyncAction(async () => {
    try {
        await trainingPrograms.deleteProgram(props.id);
        await router.push({ name: 'programs' });
    } finally {
        pendingProgramDeletion.value = false;
    }
});

const deleteDayAction = useAsyncAction(async () => {
    const day = pendingDayDeletion.value;
    if (!day) {
        return;
    }
    try {
        await trainingPrograms.deleteDay(props.id, day.id);
        closeEditingOfDay(day);
    } finally {
        pendingDayDeletion.value = undefined;
    }
});
</script>

<template>
  <AppTopBar
    :title="program?.name ?? ''"
    subtitle="programma"
    show-back
  />

  <EmptyState
    v-if="notFound"
    icon="clipboard"
    title="Programma non trovato"
    description="Torna all'elenco per scegliere un altro programma."
  />

  <template v-else-if="program">
    <div class="row-actions">
      <button
        type="button"
        class="btn btn--outline"
        @click="startProgramRename"
      >
        <AppIcon name="pencil" />Rinomina programma
      </button>
    </div>

    <div class="sec">
      <h2>Giornate</h2>
      <span>{{ program.days.length }}</span>
    </div>

    <EmptyState
      v-if="program.days.length === 0"
      icon="empty"
      title="Nessuna giornata"
      description="Aggiungi la prima giornata del programma."
    />
    <div
      v-else
      class="stack"
    >
      <div
        v-for="day in program.days"
        :key="day.id"
        class="day"
      >
        <div class="day-info">
          <span class="day-name">{{ day.name }}</span>
          <span class="day-workouts">{{ formatCount(countWorkoutsOfDay(day), 'allenamento', 'allenamenti') }}</span>
        </div>
        <button
          type="button"
          class="icon-btn"
          :aria-label="`Rinomina ${day.name}`"
          @click="startDayRename(day)"
        >
          <AppIcon name="pencil" />
        </button>
        <button
          type="button"
          class="icon-btn icon-btn--danger"
          :aria-label="`Elimina ${day.name}`"
          @click="pendingDayDeletion = day"
        >
          <AppIcon name="trash" />
        </button>
      </div>
    </div>

    <div
      v-if="editing"
      class="add-panel"
    >
      <label class="field">
        <span>{{ editorLabel }}</span>
        <input
          ref="input"
          v-model="nameInput"
          placeholder="Es. Giorno A"
          autocomplete="off"
          @keydown.enter="confirmEditing"
        >
      </label>
      <div class="row-actions">
        <button
          type="button"
          class="btn btn--primary btn--sm"
          @click="confirmEditing"
        >
          {{ editorConfirmLabel }}
        </button>
        <button
          type="button"
          class="btn btn--ghost btn--sm"
          @click="cancelEditing"
        >
          Annulla
        </button>
      </div>
    </div>
    <div
      v-else
      class="row-actions"
    >
      <button
        type="button"
        class="btn btn--outline"
        @click="startDayCreation"
      >
        <AppIcon name="plus" />Giornata
      </button>
    </div>

    <InfoBanner
      v-if="trainingPrograms.rejectionReason.value"
      tone="warn"
      class="rejection"
    >
      {{ trainingPrograms.rejectionReason.value }}
    </InfoBanner>

    <button
      type="button"
      class="btn btn--danger btn--block delete-button"
      @click="pendingProgramDeletion = true"
    >
      <AppIcon name="trash" />Elimina il programma
    </button>
  </template>

  <ConfirmDialog
    :open="pendingProgramDeletion"
    :title="programDeletionTitle"
    :body="programDeletionBody"
    confirm-label="Elimina"
    :busy="deleteProgramAction.pending.value"
    @cancel="pendingProgramDeletion = false"
    @confirm="deleteProgramAction.run"
  />
  <ConfirmDialog
    :open="pendingDayDeletion !== undefined"
    :title="dayDeletionTitle"
    :body="dayDeletionBody"
    confirm-label="Elimina"
    :busy="deleteDayAction.pending.value"
    @cancel="pendingDayDeletion = undefined"
    @confirm="deleteDayAction.run"
  />
</template>

<style scoped>
.day {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 12px 14px;
    border: 1px solid var(--border);
    border-radius: var(--r-lg);
    background: var(--surface);
    box-shadow: var(--shadow);
}

.day-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-right: auto;
}

.day-name {
    font-weight: 700;
    font-size: 15px;
}

.day-workouts {
    font-size: 12px;
    color: var(--text-dim);
}

.add-panel {
    margin-top: 11px;
    padding: 12px;
    border-radius: var(--r-md);
    background: var(--surface-2);
    border: 1px solid var(--border);
}

.rejection {
    margin-top: 12px;
}

.delete-button {
    margin-top: 16px;
}
</style>
