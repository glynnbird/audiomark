<script setup>
  const props = defineProps({
    level: { type: Number, default: 0 },
    segments: { type: Number, default: 24 }
  })

  const activeSegments = computed(() => {
    const l = Math.max(0, Math.min(100, props.level))
    return Math.round((l / 100) * props.segments)
  })

  // colour each segment by where it sits on the scale
  const zone = (index) => {
    const pct = index / props.segments
    if (pct >= 0.85) {
      return 'high'
    }
    if (pct >= 0.65) {
      return 'mid'
    }
    return 'low'
  }
</script>

<template>
  <div class="audio-meter">
    <div class="d-flex align-center mb-1">
      <v-icon icon="mdi-microphone" size="small" class="mr-2"></v-icon>
      <span class="text-caption text-medium-emphasis">Microphone level</span>
    </div>
    <div class="meter-track" role="meter" aria-label="Microphone input level"
      :aria-valuenow="Math.round(level)" aria-valuemin="0" aria-valuemax="100">
      <div v-for="i in segments" :key="i" class="meter-segment"
        :class="[zone(i - 1), { on: i <= activeSegments }]"></div>
    </div>
  </div>
</template>

<style scoped>
.audio-meter {
  max-width: 420px;
}

.meter-track {
  display: flex;
  gap: 3px;
  height: 18px;
  align-items: stretch;
}

.meter-segment {
  flex: 1;
  border-radius: 2px;
  background-color: #e0e0e0;
  transition: background-color 60ms linear;
}

.meter-segment.on.low {
  background-color: #43a047;
}

.meter-segment.on.mid {
  background-color: #fbc02d;
}

.meter-segment.on.high {
  background-color: #e53935;
}
</style>
