import { CHAT_SOUND, CHAT_SOUND_VOLUME } from '../config'

const soundModules = import.meta.glob<{ default: string }>(
  '../assets/sounds/*.mp3',
  { eager: true },
)
const getUrl = (name: string) => {
  const key = Object.keys(soundModules).find((k) => k.endsWith(`/${name}.mp3`))
  return key ? soundModules[key].default : ''
}

let enabled = (() => {
  try {
    return CHAT_SOUND && localStorage.getItem('chat-sound') !== 'off'
  } catch {
    return CHAT_SOUND
  }
})()

export const isSoundOn = () => enabled
export const setSoundOn = (v: boolean) => {
  enabled = v
  try {
    localStorage.setItem('chat-sound', v ? 'on' : 'off')
  } catch {
    /* ignore */
  }
}

export function playSound(kind: 'send' | 'receive') {
  if (!enabled) return
  const url = getUrl(kind)
  if (!url) return
  try {
    const a = new Audio(url)
    a.volume = CHAT_SOUND_VOLUME
    void a.play().catch(() => {})
  } catch {
    /* trình duyệt chặn */
  }
}