import { ref, computed, watch } from 'vue';
import { initialLinesData } from '../data/lines';

const DAY_KEYS = ['weekdays', 'saturday', 'sunday_holidays'];

export function useTimetable() {
  const lines = ref(initialLinesData);

  const selectedLineId = ref(lines.value[0]?.line?.id ?? 'L1');
  const selectedDirectionId = ref('');
  const selectedDayType = ref('weekdays');
  const stopSearch = ref('');
  const selectedStopId = ref(null);

  const currentLineEntry = computed(() => {
    return (
      lines.value.find((item) => item.line?.id === selectedLineId.value) ??
      lines.value[0] ??
      null
    );
  });

  const currentLine = computed(() => currentLineEntry.value?.line ?? null);

  const directions = computed(() => currentLine.value?.directions ?? []);

  // Gdy zmienia się linia, ustaw pierwszy dostępny kierunek
  watch(
    directions,
    (newDirections) => {
      if (!newDirections.length) {
        selectedDirectionId.value = '';
        selectedStopId.value = null;
        return;
      }
      const exists = newDirections.some(
        (d) => d.id === selectedDirectionId.value
      );
      if (!exists) {
        selectedDirectionId.value = newDirections[0].id;
      }
    },
    { immediate: true }
  );

  const currentDirection = computed(() => {
    return (
      directions.value.find((d) => d.id === selectedDirectionId.value) ??
      directions.value[0] ??
      null
    );
  });

  // Gdy zmienia się kierunek, zresetuj wybrany przystanek
  watch(currentDirection, (dir) => {
    const stops = dir?.stops ?? [];
    if (!stops.length) {
      selectedStopId.value = null;
      return;
    }
    const stillExists = stops.some((s) => s.id === selectedStopId.value);
    if (!stillExists) {
      selectedStopId.value = stops[0].id;
    }
  });

  const availableDays = computed(() => {
    const timetables = currentDirection.value?.timetables ?? {};
    return DAY_KEYS.filter((key) => Boolean(timetables[key])).map((key) => ({
      key,
      label: timetables[key].name,
      tripsCount: timetables[key].trips?.length ?? 0,
    }));
  });

  watch(availableDays, (days) => {
    if (days.length && !days.some((d) => d.key === selectedDayType.value)) {
      selectedDayType.value = days[0].key;
    }
  });

  const filteredStops = computed(() => {
    const stops = currentDirection.value?.stops ?? [];
    const q = stopSearch.value.trim().toLowerCase();
    if (!q) return stops;
    return stops.filter((stop) => stop.name.toLowerCase().includes(q));
  });

  const currentStop = computed(() => {
    const stops = currentDirection.value?.stops ?? [];
    return stops.find((s) => s.id === selectedStopId.value) ?? stops[0] ?? null;
  });

  const currentStopIndex = computed(() => {
    const stops = currentDirection.value?.stops ?? [];
    if (!currentStop.value) return -1;
    return stops.findIndex((s) => s.id === currentStop.value.id);
  });

  const currentTimetable = computed(() => {
    return currentDirection.value?.timetables?.[selectedDayType.value] ?? null;
  });

  // Lista odjazdów na wybranym przystanku w wybranym dniu
  const stopDepartures = computed(() => {
    const idx = currentStopIndex.value;
    const trips = currentTimetable.value?.trips ?? [];
    if (idx < 0) return [];

    return trips
      .map((trip) => ({
        tripId: trip.id,
        courseNumber: trip.course_number,
        time: trip.times?.[idx] ?? null,
        allTimes: trip.times ?? [],
      }))
      .filter((entry) => Boolean(entry.time));
  });

  // Godziny pogrupowane według godziny (np. "05": ["05:05", "05:32"])
  const departuresByHour = computed(() => {
    const grouped = new Map();
    for (const item of stopDepartures.value) {
      const hour = item.time.split(':')[0];
      if (!grouped.has(hour)) {
        grouped.set(hour, []);
      }
      grouped.get(hour).push(item);
    }
    return Array.from(grouped.entries()).map(([hour, items]) => ({
      hour,
      items,
    }));
  });

  return {
    lines,
    operatorName: computed(() => currentLineEntry.value?.operator ?? ''),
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
  };
}