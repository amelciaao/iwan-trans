<script setup>
import { ref, computed, watch } from 'vue';
import { initialLinesData } from './data/lines';
import { useTimetable } from './composables/useTimetable';

const {
  lines,
  operatorName,
  selectedLineId,
  selectedDirectionId,
  selectedDayType,
  stopSearch,
  selectedStopId,
  currentLine,
  directions,
  currentDirection,
  availableDays,
  filteredStops,
  currentStop,
  currentTimetable,
  stopDepartures,
  departuresByHour,
} = useTimetable();

const activeTab = ref('search'); // 'search' | 'timetable'
const viewMode = ref('stop'); // 'stop' | 'all'

// Wyszukiwarka połączeń między przystankami
const searchLineFilter = ref('ALL');
const searchDayType = ref('weekdays');
const afterTime = ref('');
const fromStop = ref('');
const toStop = ref('');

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
    if (searchLineFilter.value !== 'ALL' && line.id !== searchLineFilter.value) {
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
      toStop.value = stops.includes('Michałowice P&R') && fromStop.value !== 'Michałowice P&R'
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
    if (searchLineFilter.value !== 'ALL' && line.id !== searchLineFilter.value) {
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
  <main class="app">
    <header class="header">
      <div>
        <p class="operator">{{ operatorName || 'Transport Publiczny Gminy Iwanowice' }}</p>
        <h1>Linie L1–L3</h1>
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
    </header>

    <!-- WYSZUKIWARKA POŁĄCZEŃ -->
    <section v-if="activeTab === 'search'" class="panel">
      <div class="grid-3">
        <label class="field">
          <span>Linia</span>
          <select v-model="searchLineFilter">
            <option value="ALL">Wszystkie (L1–L3)</option>
            <option v-for="entry in initialLinesData" :key="entry.line.id" :value="entry.line.id">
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

      <div class="route-grid">
        <label class="field">
          <span>Przystanek początkowy</span>
          <select v-model="fromStop">
            <option v-for="stop in allUniqueStops" :key="`from-${stop}`" :value="stop">
              {{ stop }}
            </option>
          </select>
        </label>

        <button type="button" class="btn swap-btn" @click="swapSearchStops" title="Zamień kierunek">
          ⇄
        </button>

        <label class="field">
          <span>Przystanek docelowy</span>
          <select v-model="toStop">
            <option v-for="stop in allUniqueStops" :key="`to-${stop}`" :value="stop">
              {{ stop }}
            </option>
          </select>
        </label>
      </div>

      <div class="results-head">
        <h2>Połączenia ({{ foundConnections.length }})</h2>
        <span v-if="fromStop && toStop" class="muted">{{ fromStop }} → {{ toStop }}</span>
      </div>

      <p v-if="!fromStop || !toStop || fromStop === toStop" class="empty">
        Wybierz dwa różne przystanki, aby zobaczyć bezpośrednie kursy.
      </p>
      <p v-else-if="!foundConnections.length" class="empty">
        Brak bezpośrednich połączeń dla wybranych ustawień.
      </p>

      <div v-else class="connections-list">
        <article v-for="conn in foundConnections" :key="conn.id" class="conn-card">
          <div class="conn-top">
            <span class="badge">Linia {{ conn.lineNumber }}</span>
            <strong class="conn-times">{{ conn.departureTime }} → {{ conn.arrivalTime }}</strong>
            <span class="muted">{{ conn.duration }} • {{ conn.stopsCount }} przyst.</span>
          </div>
          <p class="conn-meta">{{ conn.directionName }} • Kurs nr {{ conn.courseNumber }}</p>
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
          <input
            v-model="stopSearch"
            type="search"
            class="search-input"
            placeholder="Szukaj przystanku..."
          />
          <ul class="stop-list">
            <li v-for="stop in filteredStops" :key="stop.id">
              <button
                type="button"
                class="stop-btn"
                :class="{ active: currentStop?.id === stop.id }"
                @click="selectedStopId = stop.id"
              >
                <span class="stop-order">{{ stop.id }}.</span>
                <span>{{ stop.name }}</span>
              </button>
            </li>
            <li v-if="!filteredStops.length" class="empty">
              Brak przystanków pasujących do filtra.
            </li>
          </ul>
        </aside>

        <div class="timetable-box">
          <div class="timetable-header">
            <div>
              <h2 class="panel-title">
                {{ viewMode === 'stop' ? currentStop?.name : currentDirection.name }}
              </h2>
              <p class="subtitle">
                Linia {{ currentLine?.number }} • {{ currentDirection.name }} •
                {{ currentTimetable?.name }}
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
              <div v-for="row in departuresByHour" :key="row.hour" class="hour-row">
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
                  <th v-for="trip in currentTimetable?.trips ?? []" :key="trip.id">
                    #{{ trip.course_number }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(stop, stopIdx) in currentDirection.stops"
                  :key="stop.id"
                  :class="{ 'highlighted-stop': stop.id === currentStop?.id }"
                >
                  <td><strong>{{ stop.id }}.</strong> {{ stop.name }}</td>
                  <td v-for="trip in currentTimetable?.trips ?? []" :key="trip.id">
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
</template>

<style scoped>
.app {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 16px 48px;
  font-family: system-ui, -apple-system, sans-serif;
  color: #1e293b;
}

.header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
}

.main-tabs {
  display: flex;
  gap: 8px;
}

.operator {
  margin: 0 0 4px;
  font-size: 0.875rem;
  color: #64748b;
}

h1 {
  margin: 0;
  font-size: 1.75rem;
}

.panel {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 16px;
}

.panel-title {
  margin: 0 0 10px;
  font-size: 1rem;
}

.subtitle,
.muted {
  margin: 2px 0 0;
  font-size: 0.875rem;
  color: #64748b;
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

.route-grid {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 10px;
  align-items: end;
  margin-bottom: 18px;
}

@media (max-width: 720px) {
  .route-grid {
    grid-template-columns: 1fr;
  }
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
}

.field select,
.field input,
.search-input {
  padding: 8px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.9rem;
  background: #ffffff;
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
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #f8fafc;
  color: #0f172a;
  cursor: pointer;
  font-size: 0.9rem;
}

.btn.small {
  padding: 6px 12px;
  font-size: 0.85rem;
}

.btn.active {
  background: #0f172a;
  border-color: #0f172a;
  color: #ffffff;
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
}

.connections-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.conn-card {
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px 14px;
  background: #f8fafc;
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
}

.conn-meta {
  margin: 6px 0 0;
  font-size: 0.85rem;
  color: #475569;
}

.badge {
  background: #e0e7ff;
  color: #3730a3;
  font-weight: 700;
  font-size: 0.8rem;
  padding: 3px 8px;
  border-radius: 6px;
}

.stop-list {
  list-style: none;
  margin: 10px 0 0;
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
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: #1e293b;
  cursor: pointer;
  font-size: 0.88rem;
}

.stop-btn:hover {
  background: #f1f5f9;
}

.stop-btn.active {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #1d4ed8;
  font-weight: 600;
}

.stop-order {
  color: #64748b;
  min-width: 24px;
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
  background: #f8fafc;
}

.hour-label {
  font-weight: 700;
  min-width: 52px;
  color: #334155;
}

.minute-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.time-badge {
  padding: 4px 10px;
  border-radius: 6px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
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
  border: 1px solid #e2e8f0;
  padding: 6px 10px;
  text-align: center;
  white-space: nowrap;
}

.full-table th:first-child,
.full-table td:first-child {
  text-align: left;
}

.highlighted-stop td {
  background: #eff6ff;
  font-weight: 600;
}

.empty {
  color: #64748b;
  font-size: 0.9rem;
  padding: 12px 0;
}
</style>