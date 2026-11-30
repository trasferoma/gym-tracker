<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue';

import AppIcon from '@/components/icon/AppIcon.vue';
import EmptyState from '@/components/feedback/EmptyState.vue';
import InfoBanner from '@/components/feedback/InfoBanner.vue';
import AppTopBar from '@/components/shell/AppTopBar.vue';
import { sharedLoadingIndicator } from '@/composables/useLoadingIndicator';
import { useTrainingPrograms } from '@/composables/useTrainingPrograms';
import { formatCount } from '@/presentation/italianFormat';

const trainingPrograms = useTrainingPrograms();

const creating = ref(false);
const nameInput = ref('');
const inputRef = useTemplateRef('input');

onMounted(() => {
    void sharedLoadingIndicator.track(() => trainingPrograms.reload());
});

const subtitle = computed(() => formatCount(trainingPrograms.programs.value.length, 'programma', 'programmi'));
const hasPrograms = computed(() => trainingPrograms.programs.value.length > 0);

function startCreation(): void {
    trainingPrograms.rejectionReason.value = undefined;
    nameInput.value = '';
    creating.value = true;
}

function cancelCreation(): void {
    creating.value = false;
    trainingPrograms.rejectionReason.value = undefined;
}

async function confirmCreation(): Promise<void> {
    const trimmedName = nameInput.value.trim();
    if (!trimmedName) {
        inputRef.value?.focus();
        return;
    }
    const created = await sharedLoadingIndicator.track(() => trainingPrograms.createProgram(trimmedName));
    if (created !== undefined) {
        creating.value = false;
    }
}
</script>

<template>
  <AppTopBar
    title="Programmi"
    :subtitle="subtitle"
  />

  <button
    v-if="!creating"
    type="button"
    class="btn btn--primary btn--block new-program"
    @click="startCreation"
  >
    <AppIcon name="plus" />Nuovo programma
  </button>
  <div
    v-else
    class="add-panel"
  >
    <label class="field">
      <span>Nome del nuovo programma</span>
      <input
        ref="input"
        v-model="nameInput"
        placeholder="Es. Scheda di forza"
        autocomplete="off"
        @keydown.enter="confirmCreation"
      >
    </label>
    <div class="row-actions">
      <button
        type="button"
        class="btn btn--primary btn--sm"
        @click="confirmCreation"
      >
        Crea
      </button>
      <button
        type="button"
        class="btn btn--ghost btn--sm"
        @click="cancelCreation"
      >
        Annulla
      </button>
    </div>
  </div>

  <InfoBanner
    v-if="trainingPrograms.rejectionReason.value"
    tone="warn"
    class="rejection"
  >
    {{ trainingPrograms.rejectionReason.value }}
  </InfoBanner>

  <EmptyState
    v-if="!hasPrograms"
    class="empty-programs"
    icon="clipboard"
    title="Nessun programma"
    description="Crea un programma e aggiungi le sue giornate."
  />
  <div
    v-else
    class="stack programs"
  >
    <RouterLink
      v-for="program in trainingPrograms.programs.value"
      :key="program.id"
      class="program"
      :to="{ name: 'program', params: { id: program.id } }"
    >
      <span class="program-name">{{ program.name }}</span>
      <span class="program-days">{{ formatCount(program.days.length, 'giornata', 'giornate') }}</span>
      <AppIcon name="next" />
    </RouterLink>
  </div>
</template>

<style scoped>
.new-program {
    margin-top: 8px;
}

.add-panel {
    margin-top: 8px;
    padding: 12px;
    border-radius: var(--r-md);
    background: var(--surface-2);
    border: 1px solid var(--border);
}

.rejection,
.programs,
.empty-programs {
    margin-top: 14px;
}

.program {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 14px;
    border: 1px solid var(--border);
    border-radius: var(--r-lg);
    background: var(--surface);
    box-shadow: var(--shadow);
    color: inherit;
    text-decoration: none;
}

.program-name {
    font-weight: 700;
    font-size: 15.5px;
    letter-spacing: -.01em;
}

.program-days {
    margin-left: auto;
    font-size: 12px;
    color: var(--text-dim);
}

.program svg {
    width: 18px;
    height: 18px;
    color: var(--text-faint);
}
</style>
