<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';

import type { ResolvedProgramAssignment, TrainingProgram } from '@/domain/trainingProgram';
import { formatProgramDayLabel } from '@/presentation/programLabels';

const props = defineProps<{
    programs: readonly TrainingProgram[];
    assignment: ResolvedProgramAssignment | undefined;
}>();

const emit = defineEmits<{
    assign: [programId: string, dayId: string];
    'create-day': [programId: string, name: string];
    clear: [];
}>();

const selecting = ref(false);
const chosenProgramId = ref<string>();
const creatingDay = ref(false);
const newDayName = ref('');

const hasPrograms = computed(() => props.programs.length > 0);
const assignmentLabel = computed(() => (
    props.assignment ? formatProgramDayLabel(props.assignment.program, props.assignment.day) : ''
));
const chosenProgram = computed(() => props.programs.find((program) => program.id === chosenProgramId.value));

function startSelection(): void {
    selecting.value = true;
}

function closeSelection(): void {
    selecting.value = false;
    chosenProgramId.value = undefined;
    creatingDay.value = false;
    newDayName.value = '';
}

function chooseProgram(programId: string): void {
    chosenProgramId.value = programId;
    creatingDay.value = false;
}

function chooseDay(programId: string, dayId: string): void {
    emit('assign', programId, dayId);
    closeSelection();
}

function confirmNewDay(programId: string): void {
    const trimmedName = newDayName.value.trim();
    if (!trimmedName) {
        return;
    }
    emit('create-day', programId, trimmedName);
    closeSelection();
}
</script>

<template>
  <div class="card program-box">
    <div class="sec program-title">
      <h2>Programma</h2>
    </div>

    <template v-if="selecting">
      <div class="add-panel">
        <div class="sugg">
          <button
            v-for="program in programs"
            :key="program.id"
            type="button"
            :class="{ active: program.id === chosenProgramId }"
            @click="chooseProgram(program.id)"
          >
            {{ program.name }}
          </button>
        </div>

        <template v-if="chosenProgram">
          <div class="sugg">
            <button
              v-for="day in chosenProgram.days"
              :key="day.id"
              type="button"
              @click="chooseDay(chosenProgram.id, day.id)"
            >
              {{ day.name }}
            </button>
            <button
              type="button"
              class="new-day"
              @click="creatingDay = true"
            >
              Nuova giornata
            </button>
          </div>

          <label
            v-if="creatingDay"
            class="field"
          >
            <span>Nome della nuova giornata</span>
            <input
              v-model="newDayName"
              placeholder="Es. Giorno A"
              autocomplete="off"
              @keydown.enter="confirmNewDay(chosenProgram.id)"
            >
          </label>
          <button
            v-if="creatingDay"
            type="button"
            class="btn btn--primary btn--sm create-day"
            @click="confirmNewDay(chosenProgram.id)"
          >
            Crea e associa
          </button>
        </template>

        <div class="row-actions">
          <button
            type="button"
            class="btn btn--ghost btn--sm cancel"
            @click="closeSelection"
          >
            Annulla
          </button>
        </div>
      </div>
    </template>

    <template v-else-if="assignment">
      <p class="assignment-label">
        {{ assignmentLabel }}
      </p>
      <div class="row-actions">
        <button
          type="button"
          class="btn btn--outline btn--sm change"
          @click="startSelection"
        >
          Cambia
        </button>
        <button
          type="button"
          class="btn btn--ghost btn--sm remove"
          @click="emit('clear')"
        >
          Rimuovi
        </button>
      </div>
    </template>

    <p
      v-else-if="!hasPrograms"
      class="faint no-programs"
    >
      Non ci sono ancora programmi.
      <RouterLink :to="{ name: 'programs' }">
        Vai ai Programmi
      </RouterLink>
    </p>

    <button
      v-else
      type="button"
      class="btn btn--outline btn--sm associate"
      @click="startSelection"
    >
      Associa a un programma
    </button>
  </div>
</template>

<style scoped>
.program-box {
    padding: 12px 14px;
    margin-top: 8px;
}

.program-title {
    margin: 0;
}

.assignment-label {
    margin: 8px 0 0;
}

.no-programs {
    margin: 8px 0 0;
    font-size: 12.5px;
}

.associate {
    margin-top: 8px;
}

.add-panel {
    margin-top: 11px;
    padding: 12px;
    border-radius: var(--r-md);
    background: var(--surface-2);
    border: 1px solid var(--border);
}

.sugg {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 9px;
}

.sugg button {
    font: inherit;
    font-size: 12.5px;
    padding: 6px 11px;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
}

.sugg button:hover,
.sugg button.active {
    border-color: var(--accent-line);
    color: var(--accent);
}

.create-day {
    margin-top: 9px;
}
</style>
