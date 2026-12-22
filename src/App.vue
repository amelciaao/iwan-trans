<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { initialLinesData } from './data/lines';
import StopPicker from './components/StopPicker.vue';
import RouteStopSelector from './components/RouteStopSelector.vue';
import PetitionEasterEgg from './components/PetitionEasterEgg.vue';
import {
  useTimetable,
  detectDayTypeFromDate,
} from './composables/useTimetable';

const {
  lines,
  operatorName,
  selectedDate,
  isTimetableValidForDate,
  resetToToday,
  selectedLineId,
  selectedDirectionId,
  selectedDayType,
  stopSearch,
  selectedStopId,
  currentLine,
  directions,
  currentDirection,
  availableDays,
  currentStop,
  currentTimetable,
  departuresByHour,
} = useTimetable();

const activeTab = ref('search'); // 'search' | 'timetable'
const viewMode = ref('stop'); // 'stop' | 'all'

// Motyw: 'auto' | 'light' | 'dark'
const THEME_STORAGE_KEY = 'iwan_trans_theme_mode';
const themeMode = ref('auto');
const systemPrefersDark = ref(false);
let mediaQuery = null;

function handleSystemThemeChange(e) {
  systemPrefersDark.value = e.matches;
}

onMounted(() => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'auto') {
      themeMode.value = saved;
    }
  } catch {
    // brak dostępu do localStorage
  }

  if (typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    systemPrefersDark.value = mediaQuery.matches;
    mediaQuery.addEventListener('change', handleSystemThemeChange);
  }
});

onUnmounted(() => {
  if (mediaQuery) {
    mediaQuery.removeEventListener('change', handleSystemThemeChange);
  }
});

watch(themeMode, (mode) => {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // brak dostępu do localStorage
  }
});

const isDarkTheme = computed(() => {
  if (themeMode.value === 'dark') return true;
  if (themeMode.value === 'light') return false;
  return systemPrefersDark.value;
});

// Wyszukiwarka połączeń między przystankami
const searchLineFilter = ref('ALL');
const searchDayType = ref(detectDayTypeFromDate(selectedDate.value));
const afterTime = ref('');
const fromStop = ref('');
const toStop = ref('');

// Synchronizacja dnia tygodnia w wyszukiwarce przy zmianie daty
watch(selectedDate, (newDate) => {
  searchDayType.value = detectDayTypeFromDate(newDate);
});

function timeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const [hStr, mStr] = timeStr.trim().split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function formatDuration(startMin, endMin) {
  if (startMin === null || endMin === null) return '—';
  let diff = endMin - startMin;
  if (diff < 0) diff += 24 * 60;
  return `${diff} min`;
}

const allUniqueStops = computed(() => {
  const names = new Set();
  for (const entry of lines.value) {
    const line = entry.line;
    if (
      searchLineFilter.value !== 'ALL' &&
      line.id !== searchLineFilter.value
    ) {
      continue;
    }
    for (const dir of line.directions ?? []) {
      for (const stop of dir.stops ?? []) {
        names.add(stop.name);
      }
    }
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b, 'pl'));
});

watch(
  allUniqueStops,
  (stops) => {
    if (!stops.length) {
      fromStop.value = '';
      toStop.value = '';
      return;
    }
    if (!stops.includes(fromStop.value)) {
      fromStop.value = stops.includes('Grzegorzowice Wielkie')
        ? 'Grzegorzowice Wielkie'
        : stops[0];
    }
    if (!stops.includes(toStop.value) || toStop.value === fromStop.value) {
      toStop.value =
        stops.includes('Michałowice P&R') &&
        fromStop.value !== 'Michałowice P&R'
          ? 'Michałowice P&R'
          : stops.find((s) => s !== fromStop.value) || '';
    }
  },
  { immediate: true }
);

function swapSearchStops() {
  const prev = fromStop.value;
  fromStop.value = toStop.value;
  toStop.value = prev;
}

const foundConnections = computed(() => {
  if (!fromStop.value || !toStop.value || fromStop.value === toStop.value) {
    return [];
  }
  const minAfter = timeToMinutes(afterTime.value);
  const list = [];

  for (const entry of lines.value) {
    const line = entry.line;
    if (
      searchLineFilter.value !== 'ALL' &&
      line.id !== searchLineFilter.value
    ) {
      continue;
    }

    for (const dir of line.directions ?? []) {
      const stops = dir.stops ?? [];
      const fromIdx = stops.findIndex((s) => s.name === fromStop.value);
      const toIdx = stops.findIndex((s) => s.name === toStop.value);
      if (fromIdx === -1 || toIdx === -1 || fromIdx >= toIdx) continue;

      const dayTimetable = dir.timetables?.[searchDayType.value];
      for (const trip of dayTimetable?.trips ?? []) {
        const depTime = trip.times?.[fromIdx];
        const arrTime = trip.times?.[toIdx];
        if (!depTime || !arrTime) continue;

        const depMin = timeToMinutes(depTime);
        const arrMin = timeToMinutes(arrTime);
        if (depMin === null || arrMin === null) continue;
        if (minAfter !== null && depMin < minAfter) continue;

        list.push({
          id: `${trip.id}-${depTime}`,
          lineNumber: line.number,
          lineName: line.name,
          directionName: dir.name,
          courseNumber: trip.course_number,
          departureTime: depTime,
          arrivalTime: arrTime,
          departureMinutes: depMin,
          duration: formatDuration(depMin, arrMin),
          stopsCount: toIdx - fromIdx,
        });
      }
    }
  }

  return list.sort((a, b) => a.departureMinutes - b.departureMinutes);
});
</script>

<template>
  <div class="theme-root" :class="{ 'theme-dark': isDarkTheme }">
    <main class="app">
      <header class="header">
        <div>
          <p class="operator">
            {{ operatorName || 'Transport Publiczny Gminy Iwanowice' }}
          </p>
          <h1>Linie L1–L3</h1>
        </div>

        <div class="header-controls">
          <div class="theme-switch" role="group" aria-label="Motyw kolorystyczny">
            <button
              type="button"
              class="btn small"
              :class="{ active: themeMode === 'light' }"
              @click="themeMode = 'light'"
            >
              Dzień
            </button>
            <button
              type="button"
              class="btn small"
              :class="{ active: themeMode === 'dark' }"
              @click="themeMode = 'dark'"
            >
              Noc
            </button>
            <button
              type="button"
              class="btn small"
              :class="{ active: themeMode === 'auto' }"
              @click="themeMode = 'auto'"
            >
              Auto
            </button>
          </div>

          <nav class="main-tabs">
            <button
              type="button"
              class="btn"
              :class="{ active: activeTab === 'search' }"
              @click="activeTab = 'search'"
            >
              Wyszukiwarka połączeń
            </button>
            <button
              type="button"
              class="btn"
              :class="{ active: activeTab === 'timetable' }"
              @click="activeTab = 'timetable'"
            >
              Rozkłady jazdy
            </button>
          </nav>
        </div>
      </header>

      <!-- Pasek daty -->
      <section class="panel date-panel">
        <div class="date-bar">
          <label class="field inline-field">
            <span>Data</span>
            <input v-model="selectedDate" type="date" />
          </label>
          <button type="button" class="btn small" @click="resetToToday">
            Dziś
          </button>
          <span class="muted">
            Wykryty typ dnia:
            <strong>
              {{
                detectDayTypeFromDate(selectedDate) === 'sunday_holidays'
                  ? 'Niedziele i święta'
                  : detectDayTypeFromDate(selectedDate) === 'saturday'
                    ? 'Sobota'
                    : 'Poniedziałek–piątek'
              }}
            </strong>
          </span>
        </div>

        <p
          v-if="currentLine?.valid_from && !isTimetableValidForDate"
          class="warning"
        >
          Uwaga: wybrana data jest wcześniejsza niż data obowiązywania rozkładu
          linii {{ currentLine.number }} ({{ currentLine.valid_from }}).
        </p>
      </section>

      <!-- WYSZUKIWARKA POŁĄCZEŃ -->
      <section v-if="activeTab === 'search'" class="panel">
        <div class="grid-3">
          <label class="field">
            <span>Linia</span>
            <select v-model="searchLineFilter">
              <option value="ALL">Wszystkie (L1–L3)</option>
              <option
                v-for="entry in initialLinesData"
                :key="entry.line.id"
                :value="entry.line.id"
              >
                {{ entry.line.number }} — {{ entry.line.name }}
              </option>
            </select>
          </label>

          <label class="field">
            <span>Dzień tygodnia</span>
            <select v-model="searchDayType">
              <option value="weekdays">Poniedziałek–piątek</option>
              <option value="saturday">Sobota</option>
              <option value="sunday_holidays">Niedziele i święta</option>
            </select>
          </label>

          <label class="field">
            <span>Od godziny</span>
            <input v-model="afterTime" type="time" />
          </label>
        </div>

        <RouteStopSelector
          :stops="allUniqueStops"
          v-model:from-stop="fromStop"
          v-model:to-stop="toStop"
          @swap="swapSearchStops"
        />

        <div class="results-head">
          <h2>Połączenia ({{ foundConnections.length }})</h2>
          <span v-if="fromStop && toStop" class="muted">
            {{ fromStop }} → {{ toStop }}
          </span>
        </div>

        <p
          v-if="!fromStop || !toStop || fromStop === toStop"
          class="empty"
        >
          Wybierz dwa różne przystanki, aby zobaczyć bezpośrednie kursy.
        </p>

        <PetitionEasterEgg
          v-else-if="!foundConnections.length"
          :from-stop="fromStop"
          :to-stop="toStop"
          :after-time="afterTime"
          :selected-date="selectedDate"
          :line-filter="searchLineFilter"
        />

        <div v-else class="connections-list">
          <article
            v-for="conn in foundConnections"
            :key="conn.id"
            class="conn-card"
          >
            <div class="conn-top">
              <span class="badge">Linia {{ conn.lineNumber }}</span>
              <strong class="conn-times">
                {{ conn.departureTime }} → {{ conn.arrivalTime }}
              </strong>
              <span class="muted">
                {{ conn.duration }} • {{ conn.stopsCount }} przyst.
              </span>
            </div>
            <p class="conn-meta">
              {{ conn.directionName }} • Kurs nr {{ conn.courseNumber }}
            </p>
          </article>
        </div>
      </section>

      <!-- ROZKŁADY JAZDY -->
      <template v-else>
        <section class="panel">
          <h2 class="panel-title">1. Wybierz linię</h2>
          <div class="btn-group">
            <button
              v-for="entry in lines"
              :key="entry.line.id"
              type="button"
              class="btn"
              :class="{ active: entry.line.id === selectedLineId }"
              @click="selectedLineId = entry.line.id"
            >
              <strong>{{ entry.line.number }}</strong>
              <span>{{ entry.line.name }}</span>
            </button>
          </div>
        </section>

        <section v-if="currentDirection" class="panel grid-2">
          <div>
            <h2 class="panel-title">2. Kierunek</h2>
            <div class="btn-group">
              <button
                v-for="dir in directions"
                :key="dir.id"
                type="button"
                class="btn"
                :class="{ active: dir.id === selectedDirectionId }"
                @click="selectedDirectionId = dir.id"
              >
                {{ dir.name }}
              </button>
            </div>
          </div>

          <div>
            <h2 class="panel-title">3. Dzień tygodnia</h2>
            <div class="btn-group">
              <button
                v-for="day in availableDays"
                :key="day.key"
                type="button"
                class="btn"
                :class="{ active: day.key === selectedDayType }"
                @click="selectedDayType = day.key"
              >
                {{ day.label }} ({{ day.tripsCount }})
              </button>
            </div>
          </div>
        </section>

        <section v-if="currentDirection" class="panel grid-main">
          <aside class="stops-box">
            <h2 class="panel-title">4. Przystanek</h2>
            <StopPicker
              :stops="currentDirection.stops ?? []"
              v-model="selectedStopId"
              v-model:search-query="stopSearch"
            />
          </aside>

          <div class="timetable-box">
            <div class="timetable-header">
              <div>
                <h2 class="panel-title">
                  {{
                    viewMode === 'stop'
                      ? currentStop?.name
                      : currentDirection.name
                  }}
                </h2>
                <p class="subtitle">
                  Linia {{ currentLine?.number }} • {{ currentDirection.name }} •
                  {{ currentTimetable?.name }}
                  <span v-if="currentLine?.valid_from">
                    • od {{ currentLine.valid_from }}
                  </span>
                </p>
              </div>

              <div class="btn-group">
                <button
                  type="button"
                  class="btn small"
                  :class="{ active: viewMode === 'stop' }"
                  @click="viewMode = 'stop'"
                >
                  Przystanek
                </button>
                <button
                  type="button"
                  class="btn small"
                  :class="{ active: viewMode === 'all' }"
                  @click="viewMode = 'all'"
                >
                  Pełna trasa
                </button>
              </div>
            </div>

            <div v-if="viewMode === 'stop'">
              <div v-if="departuresByHour.length" class="hours-list">
                <div
                  v-for="row in departuresByHour"
                  :key="row.hour"
                  class="hour-row"
                >
                  <div class="hour-label">{{ row.hour }}:00</div>
                  <div class="minute-badges">
                    <span
                      v-for="dep in row.items"
                      :key="dep.tripId"
                      class="time-badge"
                      :title="`Kurs nr ${dep.courseNumber}`"
                    >
                      {{ dep.time }}
                    </span>
                  </div>
                </div>
              </div>
              <p v-else class="empty">Brak kursów w wybranym dniu.</p>
            </div>

            <div v-else class="table-wrap">
              <table class="full-table">
                <thead>
                  <tr>
                    <th>Przystanek</th>
                    <th
                      v-for="trip in currentTimetable?.trips ?? []"
                      :key="trip.id"
                    >
                      #{{ trip.course_number }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(stop, stopIdx) in currentDirection.stops"
                    :key="stop.id"
                    :class="{
                      'highlighted-stop': stop.id === currentStop?.id,
                    }"
                  >
                    <td>
                      <strong>{{ stop.id }}.</strong> {{ stop.name }}
                    </td>
                    <td
                      v-for="trip in currentTimetable?.trips ?? []"
                      :key="trip.id"
                    >
                      {{ trip.times[stopIdx] ?? '—' }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </template>
    </main>
  </div>
</template>

<style scoped>
.theme-root {
  --bg-page: #f1f5f9;
  --bg-panel: #ffffff;
  --bg-subtle: #f8fafc;
  --bg-hover: #f1f5f9;
  --bg-active-stop: #eff6ff;
  --border-color: #e2e8f0;
  --border-control: #cbd5e1;
  --border-active-stop: #93c5fd;
  --text-primary: #0f172a;
  --text-body: #1e293b;
  --text-secondary: #475569;
  --text-muted: #64748b;
  --accent-bg: #0f172a;
  --accent-text: #ffffff;
  --accent-stop-text: #1d4ed8;
  --badge-bg: #e0e7ff;
  --badge-text: #3730a3;
  --warning-bg: #fef3c7;
  --warning-border: #f59e0b;
  --warning-text: #92400e;

  min-height: 100vh;
  background: var(--bg-page);
  color: var(--text-body);
  transition: background-color 0.2s ease, color 0.2s ease;
}

.theme-root.theme-dark {
  --bg-page: #090d16;
  --bg-panel: #111827;
  --bg-subtle: #182234;
  --bg-hover: #1e293b;
  --bg-active-stop: #172554;
  --border-color: #1f2937;
  --border-control: #334155;
  --border-active-stop: #3b82f6;
  --text-primary: #f8fafc;
  --text-body: #e2e8f0;
  --text-secondary: #cbd5e1;
  --text-muted: #94a3b8;
  --accent-bg: #3b82f6;
  --accent-text: #ffffff;
  --accent-stop-text: #93c5fd;
  --badge-bg: #1e1b4b;
  --badge-text: #c7d2fe;
  --warning-bg: #451a03;
  --warning-border: #d97706;
  --warning-text: #fde68a;
}

.app {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 16px 48px;
  font-family: system-ui, -apple-system, sans-serif;
}

.header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
}

.header-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.theme-switch,
.main-tabs {
  display: flex;
  gap: 6px;
}

.operator {
  margin: 0 0 4px;
  font-size: 0.875rem;
  color: var(--text-muted);
}

h1 {
  margin: 0;
  font-size: 1.75rem;
  color: var(--text-primary);
}

.panel {
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 16px;
}

.date-panel {
  padding: 12px 16px;
}

.date-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.inline-field {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.warning {
  margin: 10px 0 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--warning-bg);
  border: 1px solid var(--warning-border);
  color: var(--warning-text);
  font-size: 0.875rem;
}

.panel-title {
  margin: 0 0 10px;
  font-size: 1rem;
  color: var(--text-primary);
}

.subtitle,
.muted {
  margin: 2px 0 0;
  font-size: 0.875rem;
  color: var(--text-muted);
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}

.grid-3 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.grid-main {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 20px;
  align-items: start;
}

@media (max-width: 860px) {
  .grid-main {
    grid-template-columns: 1fr;
  }
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--text-body);
}

.field select,
.field input {
  padding: 8px 12px;
  border: 1px solid var(--border-control);
  border-radius: 8px;
  font-size: 0.9rem;
  background: var(--bg-subtle);
  color: var(--text-primary);
}

.btn-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border: 1px solid var(--border-control);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-primary);
  cursor: pointer;
  font-size: 0.9rem;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.btn:hover {
  background: var(--bg-hover);
}

.btn.small {
  padding: 6px 12px;
  font-size: 0.85rem;
}

.btn.active {
  background: var(--accent-bg);
  border-color: var(--accent-bg);
  color: var(--accent-text);
}

.results-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 10px;
}

.results-head h2 {
  margin: 0;
  font-size: 1.05rem;
  color: var(--text-primary);
}

.connections-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.conn-card {
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 12px 14px;
  background: var(--bg-subtle);
}

.conn-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.conn-times {
  font-size: 1.05rem;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
}

.conn-meta {
  margin: 6px 0 0;
  font-size: 0.85rem;
  color: var(--text-secondary);
}

.badge {
  background: var(--badge-bg);
  color: var(--badge-text);
  font-weight: 700;
  font-size: 0.8rem;
  padding: 3px 8px;
  border-radius: 6px;
}

.timetable-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}

.hours-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hour-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--bg-subtle);
}

.hour-label {
  font-weight: 700;
  min-width: 52px;
  color: var(--text-secondary);
}

.minute-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.time-badge {
  padding: 4px 10px;
  border-radius: 6px;
  background: var(--bg-panel);
  border: 1px solid var(--border-control);
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
  font-size: 0.9rem;
}

.table-wrap {
  overflow-x: auto;
}

.full-table {
  border-collapse: collapse;
  width: 100%;
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
}

.full-table th,
.full-table td {
  border: 1px solid var(--border-color);
  padding: 6px 10px;
  text-align: center;
  white-space: nowrap;
}

.full-table th {
  background: var(--bg-subtle);
  color: var(--text-primary);
}

.full-table th:first-child,
.full-table td:first-child {
  text-align: left;
}

.highlighted-stop td {
  background: var(--bg-active-stop);
  color: var(--accent-stop-text);
  font-weight: 600;
}

.empty {
  color: var(--text-muted);
  font-size: 0.9rem;
  padding: 12px 0;
}
</style>