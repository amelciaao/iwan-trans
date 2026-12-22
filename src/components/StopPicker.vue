<script setup>
import { computed, ref, watch } from 'vue';

const props = defineProps({
  stops: {
    type: Array,
    default: () => [],
  },
  modelValue: {
    type: [String, Number, null],
    default: null,
  },
  searchQuery: {
    type: String,
    default: '',
  },
  placeholder: {
    type: String,
    default: 'Szukaj przystanku...',
  },
  emptyText: {
    type: String,
    default: 'Brak przystanków pasujących do filtra.',
  },
  showOrder: {
    type: Boolean,
    default: true,
  },
});

const emit = defineEmits(['update:modelValue', 'update:searchQuery']);

// Lokalny stan, gdy rodzic nie przekazuje searchQuery z zewnątrz
const internalQuery = ref(props.searchQuery);

watch(
  () => props.searchQuery,
  (val) => {
    internalQuery.value = val;
  }
);

const queryText = computed({
  get: () => (props.searchQuery !== undefined ? props.searchQuery : internalQuery.value),
  set: (val) => {
    internalQuery.value = val;
    emit('update:searchQuery', val);
  },
});

const filteredStops = computed(() => {
  const q = queryText.value.trim().toLowerCase();
  if (!q) return props.stops;
  return props.stops.filter((stop) => {
    const name = typeof stop === 'string' ? stop : stop.name ?? '';
    return name.toLowerCase().includes(q);
  });
});

function getStopKey(stop, index) {
  if (typeof stop === 'string') return `${stop}-${index}`;
  return stop.id ?? `${stop.name}-${index}`;
}

function getStopValue(stop) {
  if (typeof stop === 'string') return stop;
  return stop.id ?? stop.name;
}

function getStopLabel(stop) {
  if (typeof stop === 'string') return stop;
  return stop.name ?? '';
}

function selectStop(stop) {
  emit('update:modelValue', getStopValue(stop));
}

function clearSearch() {
  queryText.value = '';
}
</script>

<template>
  <div class="stop-picker">
    <div class="search-row">
      <input
        v-model="queryText"
        type="search"
        class="search-input"
        :placeholder="placeholder"
        aria-label="Wyszukaj przystanek"
      />
      <button
        v-if="queryText"
        type="button"
        class="clear-btn"
        @click="clearSearch"
        title="Wyczyść wyszukiwanie"
      >
        ×
      </button>
    </div>

    <ul class="stop-list" role="listbox">
      <li
        v-for="(stop, idx) in filteredStops"
        :key="getStopKey(stop, idx)"
      >
        <button
          type="button"
          class="stop-btn"
          :class="{ active: getStopValue(stop) === modelValue }"
          :aria-selected="getStopValue(stop) === modelValue"
          @click="selectStop(stop)"
        >
          <span v-if="showOrder && stop.id != null" class="stop-order">
            {{ stop.id }}.
          </span>
          <span class="stop-name">{{ getStopLabel(stop) }}</span>
        </button>
      </li>

      <li v-if="!filteredStops.length" class="empty">
        {{ emptyText }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.stop-picker {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.search-row {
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
  max-height: 440px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.stop-btn {
  width: 100%;
  text-align: left;
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-body, #1e293b);
  cursor: pointer;
  font-size: 0.88rem;
}

.stop-btn:hover {
  background: var(--bg-hover, #f1f5f9);
}

.stop-btn.active {
  background: var(--bg-active-stop, #eff6ff);
  border-color: var(--border-active-stop, #93c5fd);
  color: var(--accent-stop-text, #1d4ed8);
  font-weight: 600;
}

.stop-order {
  color: var(--text-muted, #64748b);
  min-width: 24px;
  font-variant-numeric: tabular-nums;
}

.stop-name {
  flex: 1;
}

.empty {
  color: var(--text-muted, #64748b);
  font-size: 0.9rem;
  padding: 12px 4px;
}
</style>