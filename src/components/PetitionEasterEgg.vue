<script setup>
import { ref, computed, watch } from 'vue';

const props = defineProps({
  fromStop: {
    type: String,
    default: '',
  },
  toStop: {
    type: String,
    default: '',
  },
  afterTime: {
    type: String,
    default: '',
  },
  selectedDate: {
    type: String,
    default: '',
  },
  lineFilter: {
    type: String,
    default: 'ALL',
  },
  recipientEmail: {
    type: String,
    default: 'sekretariat@iwanowice.pl',
  },
});

const petitionFrom = ref('');
const petitionTo = ref('');

watch(
  () => props.fromStop,
  (val) => {
    petitionFrom.value = val || '';
  },
  { immediate: true }
);

watch(
  () => props.toStop,
  (val) => {
    petitionTo.value = val || '';
  },
  { immediate: true }
);

const effectiveFrom = computed(
  () => petitionFrom.value.trim() || props.fromStop || '...'
);

const effectiveTo = computed(
  () => petitionTo.value.trim() || props.toStop || '...'
);

const petitionMailHref = computed(() => {
  const origin = effectiveFrom.value;
  const destination = effectiveTo.value;
  const timeInfo = props.afterTime ? ` po godz. ${props.afterTime}` : '';
  const lineLabel =
    props.lineFilter === 'ALL'
      ? 'linie L1–L3'
      : `linia ${props.lineFilter}`;

  const subject = `Petycja w sprawie połączenia autobusowego z ${origin} do ${destination}`;
  const body = [
    'Szanowny Samorządzie Gminy Iwanowice,',
    '',
    'Na podstawie przepisów o petycjach wnoszę o podjęcie działań mających na celu zapewnienie połączenia komunikacji publicznej na poniższej trasie:',
    `• Trasa: z ${origin} do ${destination}${timeInfo}`,
    `• Data sprawdzenia rozkładu: ${props.selectedDate}`,
    `• Zakres linii: ${lineLabel}`,
    '',
    'Uzasadnienie:',
    `Nie mam jak dojechać z ${origin} do ${destination}${timeInfo}. Brak odpowiednich kursów utrudnia mieszkańcom codzienne dojazdy do pracy, szkoły, placówek medycznych oraz ośrodków przesiadkowych i pogłębia wykluczenie komunikacyjne w Gminie Iwanowice.`,
    '',
    'Wnoszę o przeanalizowanie potrzeb mieszkańców i uruchomienie dodatkowych lub skorygowanych kursów obsługujących wskazaną relację.',
    '',
    'Z poważaniem,',
    'Mieszkaniec / Podróżny',
  ].join('\n');

  return `mailto:${props.recipientEmail}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
});
</script>

<template>
  <div class="easter-egg">
    <p class="easter-egg-lead">
      Nie znalazłeś dziś połączenia? Nie martw się. To wina Gminy Iwanowice.
    </p>

    <div class="easter-egg-form">
      <span class="easter-egg-phrase">Nie mam jak dojechać z</span>
      <input
        v-model="petitionFrom"
        type="text"
        class="easter-egg-input"
        placeholder="skąd..."
        aria-label="Skąd"
      />
      <span class="easter-egg-phrase">do</span>
      <input
        v-model="petitionTo"
        type="text"
        class="easter-egg-input"
        placeholder="dokąd..."
        aria-label="Dokąd"
      />
      <span v-if="afterTime" class="easter-egg-phrase">
        po godz. {{ afterTime }}
      </span>
    </div>

    <p class="easter-egg-sub">
      Niech włodarze wiedzą o wykluczeniu komunikacyjnym na trasie
      {{ effectiveFrom }} → {{ effectiveTo }}.
    </p>

    <a class="btn small easter-egg-btn" :href="petitionMailHref">
      Wyślij petycję do samorządu Gminy Iwanowice ({{ recipientEmail }})
    </a>
  </div>
</template>

<style scoped>
.easter-egg {
  margin-top: 8px;
  padding: 16px;
  border-radius: 10px;
  border: 1px dashed var(--warning-border, #f59e0b);
  background: var(--warning-bg, #fef3c7);
  color: var(--warning-text, #92400e);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.easter-egg-lead {
  margin: 0;
  font-weight: 600;
  font-size: 0.98rem;
}

.easter-egg-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.easter-egg-phrase {
  font-size: 0.92rem;
  font-weight: 500;
}

.easter-egg-input {
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid var(--warning-border, #f59e0b);
  background: var(--bg-panel, #ffffff);
  color: var(--text-primary, #0f172a);
  font-size: 0.92rem;
  min-width: 160px;
}

.easter-egg-sub {
  margin: 0;
  font-size: 0.88rem;
  opacity: 0.92;
}

.easter-egg-btn {
  align-self: flex-start;
  text-decoration: none;
  margin-top: 4px;
}
</style>