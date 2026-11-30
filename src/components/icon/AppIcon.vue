<script setup lang="ts">
export type IconName =
    | 'home'
    | 'dumbbell'
    | 'plus'
    | 'archive'
    | 'back'
    | 'next'
    | 'chev'
    | 'check'
    | 'trash'
    | 'up'
    | 'down'
    | 'copy'
    | 'note'
    | 'pencil'
    | 'info'
    | 'warn'
    | 'progress'
    | 'empty'
    | 'down_tray'
    | 'up_tray'
    | 'x'
    | 'link'
    | 'unlink'
    | 'bolt'
    | 'cycle'
    | 'clipboard';

defineProps<{ name: IconName }>();
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path
      v-if="name === 'home'"
      d="M4 10.5L12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5.5H9V20H5a1 1 0 0 1-1-1z"
    />
    <path
      v-else-if="name === 'dumbbell'"
      d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11"
    />
    <path
      v-else-if="name === 'plus'"
      d="M12 5v14M5 12h14"
    />
    <template v-else-if="name === 'archive'">
      <rect
        x="3.5"
        y="4"
        width="17"
        height="5"
        rx="1.5"
      />
      <path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4" />
    </template>
    <path
      v-else-if="name === 'back'"
      d="M15 5l-7 7 7 7"
    />
    <path
      v-else-if="name === 'next'"
      d="M9 5l7 7-7 7"
    />
    <path
      v-else-if="name === 'chev'"
      d="M6 9.5l6 6 6-6"
    />
    <path
      v-else-if="name === 'check'"
      d="M4.5 12.5l5 5 10-11"
    />
    <path
      v-else-if="name === 'trash'"
      d="M4 7h16M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7M6.5 7l.8 12.3A.8.8 0 0 0 8.1 20h7.8a.8.8 0 0 0 .8-.7L17.5 7"
    />
    <path
      v-else-if="name === 'up'"
      d="M12 19V6M6 12l6-6 6 6"
    />
    <path
      v-else-if="name === 'down'"
      d="M12 5v13M6 12l6 6 6-6"
    />
    <template v-else-if="name === 'copy'">
      <rect
        x="8.5"
        y="8.5"
        width="11"
        height="11"
        rx="2"
      />
      <path d="M15.5 5.5h-9a2 2 0 0 0-2 2v9" />
    </template>
    <path
      v-else-if="name === 'note'"
      d="M5 5h14M5 10h14M5 15h9"
    />
    <path
      v-else-if="name === 'pencil'"
      d="M4 20h4L18.5 9.5a2.12 2.12 0 0 0-3-3L5 17v3zM13.5 6.5l4 4"
    />
    <template v-else-if="name === 'info'">
      <circle
        cx="12"
        cy="12"
        r="8.2"
      />
      <path d="M12 11v5.5M12 7.9v.2" />
    </template>
    <template v-else-if="name === 'warn'">
      <path d="M12 4.5l8.5 15h-17z" />
      <path d="M12 10v4M12 16.6v.2" />
    </template>
    <template v-else-if="name === 'progress'">
      <path d="M12 4.5l8.5 15h-17z" />
      <path d="M12 16.5v-6M9.5 13l2.5-2.5 2.5 2.5" />
    </template>
    <template v-else-if="name === 'empty'">
      <rect
        x="3.5"
        y="6"
        width="17"
        height="14"
        rx="2.5"
      />
      <path d="M8 3.5v4M16 3.5v4M3.5 11h17" />
    </template>
    <path
      v-else-if="name === 'down_tray'"
      d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"
    />
    <path
      v-else-if="name === 'up_tray'"
      d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14"
    />
    <path
      v-else-if="name === 'x'"
      d="M6 6l12 12M18 6L6 18"
    />
    <path
      v-else-if="name === 'link'"
      d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"
    />
    <path
      v-else-if="name === 'unlink'"
      d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1M8 3.5v2M3.5 8h2M16 20.5v-2M20.5 16h-2"
    />
    <path
      v-else-if="name === 'bolt'"
      d="M13 3L5.5 13.5H11L10 21l8.5-10.5H13z"
    />
    <path
      v-else-if="name === 'cycle'"
      d="M20 5v5h-5M4 19v-5h5M5.6 9.5A7.5 7.5 0 0 1 19 8l1 2M18.4 14.5A7.5 7.5 0 0 1 5 16l-1-2"
    />
    <template v-else-if="name === 'clipboard'">
      <rect
        x="5"
        y="5"
        width="14"
        height="15.5"
        rx="2"
      />
      <path d="M9 5V4.2a.7.7 0 0 1 .7-.7h4.6a.7.7 0 0 1 .7.7V5M8.5 11h7M8.5 15h5" />
    </template>
  </svg>
</template>
