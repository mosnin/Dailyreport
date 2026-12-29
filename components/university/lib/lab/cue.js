import { motionOff } from '@/lib/motion-preference'

export function cue() {
  if (
    document.hidden ||
    motionOff() ||
    navigator.connection?.saveData ||
    !window.AudioContext
  )
    return null
  try {
    const audio = new AudioContext()
    audio.resume().catch(() => {})
    setTimeout(() => audio.close().catch(() => {}), 7600)
    const play = (direction = 0) => {
      if (audio.state !== 'running' || document.hidden) return
      const tone = audio.createOscillator(),
        vol = audio.createGain(),
        t = audio.currentTime
      tone.type = 'sine'
      tone.frequency.setValueAtTime(852, t)
      tone.frequency.exponentialRampToValueAtTime(625, t + 0.085)
      vol.gain.setValueAtTime(0.00001, t)
      vol.gain.exponentialRampToValueAtTime(0.042, t + 0.006)
      vol.gain.exponentialRampToValueAtTime(0.00001, t + 0.14)
      const pan = audio.createStereoPanner()
      pan.pan.value = Math.max(-1, Math.min(1, direction))
      tone.connect(vol).connect(pan).connect(audio.destination)
      tone.start(t)
      tone.stop(t + 0.15)
    }
    play.stop = () => audio.close().catch(() => {})
    return play
  } catch {
    return null
  }
}
