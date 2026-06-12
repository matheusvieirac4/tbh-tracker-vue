import { ref } from 'vue'

export const soundEnabled = ref(localStorage.getItem('tbh_sound') !== 'off')
export const soundType    = ref(localStorage.getItem('tbh_sound_type') || 'chime')

export function toggleSound() {
  soundEnabled.value = !soundEnabled.value
  localStorage.setItem('tbh_sound', soundEnabled.value ? 'on' : 'off')
}

export function setSoundType(type) {
  soundType.value = type
  localStorage.setItem('tbh_sound_type', type)
  playReadySound()
}

export function playReadySound() {
  if (!soundEnabled.value) return
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const note = (freq, start, dur, type = 'sine', vol = 0.18) => {
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = type
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(vol, start)
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur)
      osc.start(start)
      osc.stop(start + dur)
    }
    const t = ctx.currentTime

    if (soundType.value === 'chime') {
      note(520, t,        0.12)
      note(660, t + 0.13, 0.12)
      note(880, t + 0.26, 0.22)
    } else if (soundType.value === 'beep') {
      note(880, t,        0.08, 'square', 0.10)
      note(880, t + 0.12, 0.08, 'square', 0.10)
    } else if (soundType.value === 'alert') {
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(900, t)
      osc.frequency.linearRampToValueAtTime(400, t + 0.35)
      gain.gain.setValueAtTime(0.13, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.40)
      osc.start(t); osc.stop(t + 0.40)
    } else if (soundType.value === 'soft') {
      note(528, t, 0.5, 'sine', 0.12)
    }
  } catch {}
}
