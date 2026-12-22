import { ref, computed, watch } from 'vue';
import { initialLinesData } from '../data/lines';

const DAY_KEYS = ['weekdays', 'saturday', 'sunday_holidays'];

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Stałe dni ustawowo wolne w Polsce (MM-DD) – można rozszerzyć o święta ruchome
const FIXED_POLISH_HOLIDAYS = new Set([
  '01-01', // Nowy Rok
  '01-06', // Trzech Króli
  '05-01', // Święto Pracy
  '05-03', // Święto Konstytucji 3 Maja
  '08-15', // Wniebowzięcie NMP
  '11-01', // Wszystkich Świętych
  '11-11', // Święto Niepodległości
  '12-25', // Boże Narodzenie (pierwszy dzień)
  '12-26', // Boże Narodzenie (drugi dzień)
]);

export function detectDayTypeFromDate(isoDateStr) {
  if (!isoDateStr || typeof isoDateStr !== 'string') {
    return 'weekdays';
  }
  const [y, m, d] = isoDateStr.split('-').map(Number);
  if (!y || !m || !d) return 'weekdays';

  const dateObj = new Date(y, m - 1, d);
  const dayOfWeek = dateObj.getDay(); // 0 = ndz, 6 = sob
  const mmdd = `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  if (dayOfWeek === 0 || FIXED_POLISH_HOLIDAYS.has(mmdd)) {
    return 'sunday_holidays';
  }
  if (dayOfWeek === 6) {
    return 'saturday';
  }
  return 'weekdays';
}

export function useTimetable() {
  const lines = ref(initialLinesData);

  const selectedDate = ref(getTodayIsoDate());
  const selectedLineId = ref(lines.value[0]?.line?.id ?? 'L1');
  const selectedDirectionId = ref('');
  const selectedDayType = ref(detectDayTypeFromDate(selectedDate.value));
  const stopSearch = ref('');
  const selectedStopId = ref(null);

  // Gdy zmienia się data, automatycznie dopasuj typ rozkładu
  watch(selectedDate, (newDate) => {
    const detected = detectDayTypeFromDate(newDate);
    const availableKeys = availableDays.value.map((d) => d.key);
    if (availableKeys.includes(detected)) {
      selectedDayType.value = detected;
    } else if (availableKeys.length) {
      selectedDayType.value = availableKeys[0];
    }
  });

  const currentLineEntry = computed(() => {
    return (
      lines.value.find((item) => item.line?.id === selectedLineId.value) ??
      lines.value[0] ??
      null
    );
  });

  const currentLine = computed(() => currentLineEntry.value?.line ?? null);

  const isTimetableValidForDate = computed(() => {
    const validFrom = currentLine.value?.valid_from;
    if (!validFrom || !selectedDate.value) return true;
    return selectedDate.value >= validFrom;
  });

  const directions = computed(() => currentLine.value?.directions ?? []);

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
      const detected = detectDayTypeFromDate(selectedDate.value);
      selectedDayType.value = days.some((d) => d.key === detected)
        ? detected
        : days[0].key;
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

  function resetToToday() {
    selectedDate.value = getTodayIsoDate();
    selectedDayType.value = detectDayTypeFromDate(selectedDate.value);
  }

  return {
    lines,
    operatorName: computed(() => currentLineEntry.value?.operator ?? ''),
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
    filteredStops,
    currentStop,
    currentTimetable,
    stopDepartures,
    departuresByHour,
  };
}