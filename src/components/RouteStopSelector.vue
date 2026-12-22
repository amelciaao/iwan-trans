<script setup>
import { ref, computed, watch, nextTick } from 'vue';

const props = defineProps({
  stops: {
    type: Array,
    default: () => [],
  },
  fromStop: {
    type: String,
    default: '',
  },
  toStop: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['update:fromStop', 'update:toStop', 'swap']);

// 'from' | 'to' | null
const activePicker = ref(null);
const searchQuery = ref('');
const searchInputRef = ref(null);

function openPicker(target) {
  if (activePicker.value === target) {
    activePicker.value = null;
    return;
  }
  activePicker.value = target;
  searchQuery.value = '';
  nextTick(() => {
    searchInputRef.value?.focus();
  });
}

function closePicker() {
  activePicker.value = null;
  searchQuery.value = '';
}

watch(
  () => props.stops,
  () => {
    activePicker.value = null;
    searchQuery.value = '';
  }
);

const filteredStops = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return props.stops;
  return props.stops.filter((stop) => stop.toLowerCase().includes(q));
});

function selectStop(stopName) {
  if (activePicker.value === 'from') {
    emit('update:fromStop', stopName);
  } else if (activePicker.value === 'to') {
    emit('update:toStop', stopName);
  }
  closePicker();
}
</script>

<template>
  <div class="route-selector">
    <div class="selector-buttons">
      <div class="selector-slot">
        <span class="slot-label">Przystanek początkowy</span>
        <button
          type="button"
          class="picker-trigger"
          :class="{ open: activePicker === 'from' }"
          @click="openPicker('from')"
        >
          <span class="trigger-value">
            {{ fromStop || 'Wybierz przystanek...' }}
          </span>
          <span class="trigger-caret">{{ activePicker === 'from' ? '▲' : '▼' }}</span>
        </button>
      </div>

      <button
        type="button"
        class="btn swap-btn"
        title="Zamień przystanek początkowy i końcowy"
        @click="$emit('swap')"
      >
        ⇄
      </button>

      <div class="selector-slot">
        <span class="slot-label">Przystanek końcowy</span>
        <button
          type="button"
          class="picker-trigger"
          :class="{ open: activePicker === 'to' }"
          @click="openPicker('to')"
        >
          <span class="trigger-value">
            {{ toStop || 'Wybierz przystanek...' }}
          </span>
          <span class="trigger-caret">{{ activePicker === 'to' ? '▲' : '▼' }}</span>
        </button>
      </div>
    </div>

    <div v-if="activePicker" class="dropdown-panel">
      <div class="dropdown-header">
        <span class="dropdown-title">
          {{
            activePicker === 'from'
              ? 'Wybierz przystanek początkowy'
              : 'Wybierz przystanek końcowy'
          }}
        </span>
        <button
          type="button"
          class="close-btn"
          title="Zamknij listę"
          @click="closePicker"
        >
          ×
        </button>
      </div>

      <div class="search-box">
        <input
          ref="searchInputRef"
          v-model="searchQuery"
          type="search"
          class="search-input"
          placeholder="Wpisz nazwę przystanku, aby przefiltrować..."
        />
        <button
          v-if="searchQuery"
          type="button"
          class="clear-btn"
          title="Wyczyść filtr"
          @click="searchQuery = ''"
        >
          ×
        </button>
      </div>

      <ul class="stop-list" role="listbox">
        <li v-for="stop in filteredStops" :key="stop">
          <button
            type="button"
            class="stop-option"
            :class="{
              selected:
                (activePicker === 'from' && stop === fromStop) ||
                (activePicker === 'to' && stop === toStop),
              other:
                (activePicker === 'from' && stop === toStop) ||
                (activePicker === 'to' && stop === fromStop),
            }"
            @click="selectStop(stop)"
          >
            <span>{{ stop }}</span>
            <span v-if="activePicker === 'from' && stop === toStop" class="tag">
              końcowy
            </span>
            <span v-if="activePicker === 'to' && stop === fromStop" class="tag">
              początkowy
            </span>
          </button>
        </li>
        <li v-if="!filteredStops.length" class="empty-msg">
          Brak przystanków pasujących do „{{ searchQuery }}”.
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.route-selector {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 18px;
}

.selector-buttons {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 10px;
  align-items: end;
}

@media (max-width: 720px) {
  .selector-buttons {
    grid-template-columns: 1fr;
  }
}

.selector-slot {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.slot-label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--text-body, #1e293b);
}

.picker-trigger {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--border-control, #cbd5e1);
  border-radius: 8px;
  background: var(--bg-subtle, #f8fafc);
  color: var(--text-primary, #0f172a);
  font-size: 0.92rem;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.picker-trigger:hover {
  background: var(--bg-hover, #f1f5f9);
}

.picker-trigger.open {
  border-color: var(--accent-bg, #0f172a);
  background: var(--bg-panel, #ffffff);
}

.trigger-value {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trigger-caret {
  font-size: 0.72rem;
  color: var(--text-muted, #64748b);
  flex-shrink: 0;
}

.btn.swap-btn {
  padding: 10px 14px;
  border: 1px solid var(--border-control, #cbd5e1);
  border-radius: 8px;
  background: var(--bg-subtle, #f8fafc);
  color: var(--text-primary, #0f172a);
  cursor: pointer;
  font-size: 0.95rem;
}

.btn.swap-btn:hover {
  background: var(--bg-hover, #f1f5f9);
}

.dropdown-panel {
  border: 1px solid var(--border-control, #cbd5e1);
  border-radius: 10px;
  padding: 12px;
  background: var(--bg-panel, #ffffff);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dropdown-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.dropdown-title {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--text-primary, #0f172a);
}

.close-btn {
  border: none;
  background: transparent;
  color: var(--text-muted, #64748b);
  font-size: 1.2rem;
  line-height: 1;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
}

.close-btn:hover {
  background: var(--bg-hover, #f1f5f9);
  color: var(--text-primary, #0f172a);
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
}

.search-input {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 34px 8px 12px;
  border: 1px solid var(--border-control, #cbd5e1);
  border-radius: 8px;
  font-size: 0.9rem;
  background: var(--bg-subtle, #f8fafc);
  color: var(--text-primary, #0f172a);
}

.clear-btn {
  position: absolute;
  right: 8px;
  border: none;
  background: transparent;
  color: var(--text-muted, #64748b);
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}

.clear-btn:hover {
  background: var(--bg-hover, #f1f5f9);
  color: var(--text-primary, #0f172a);
}

.stop-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 240px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.stop-option {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-body, #1e293b);
  font-size: 0.88rem;
  text-align: left;
  cursor: pointer;
}

.stop-option:hover {
  background: var(--bg-hover, #f1f5f9);
}

.stop-option.selected {
  background: var(--bg-active-stop, #eff6ff);
  border-color: var(--border-active-stop, #93c5fd);
  color: var(--accent-stop-text, #1d4ed8);
  font-weight: 600;
}

.tag {
  font-size: 0.75rem;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--bg-subtle, #f8fafc);
  border: 1px solid var(--border-color, #e2e8f0);
  color: var(--text-muted, #64748b);
}

.empty-msg {
  padding: 10px 6px;
  font-size: 0.88rem;
  color: var(--text-muted, #64748b);
}
</style>