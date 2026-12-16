import type { Building } from './core/game'
import type { View } from './camera'
import { rules } from './core/config'
import type { Feel } from './audio'

export function createPrompt(label: HTMLElement, outline: HTMLElement) {
  let previous = ''
  return (b: Building, v: View, enabled: boolean, mode: Feel) => {
    const { phase, charge, qteOpen, qteSoon, combo } = b
    const state = !enabled
      ? ''
      : phase === 'drag'
        ? 'pull'
        : (b.attempt === 'early' || b.attempt === 'expired') && (phase === 'down' || b.landingAge < 0.5)
          ? 'miss'
          : b.accepted
            ? 'accepted'
            : qteOpen
              ? 'hit'
              : qteSoon
                ? 'soon'
                : combo > 0 && (phase === 'rebound' || phase === 'up')
                  ? 'combo'
                  : phase === 'idle' && !b.auto && !b.autoFlight && (b.flightId < 2 || b.landingAge > 12)
                    ? 'grab'
                    : ''
    const pct = Math.floor(charge * 100)
    const text =
      state === 'pull'
        ? charge < rules.minCharge
          ? '继续下拉'
          : pct === 100
            ? '满蓄 · 松开发射'
            : '松开发射'
        : state === 'miss'
          ? b.attempt === 'early'
            ? '过早'
            : '错过回弹'
          : state === 'hit'
            ? '点击回弹 · 空格'
            : state === 'accepted'
              ? '命中！'
              : state === 'soon'
                ? '准备回弹'
                : state === 'combo'
                  ? '连击 × ' + combo
                  : state === 'grab'
                    ? '下拉电梯  /  按住空格'
                    : ''
    const off =
      v.ground > v.h - 20 || v.ground - v.ch < 0 || v.cab < 30 || v.x < v.w * 0.24 || v.x > v.w * 0.76
    const key = [v.w, v.h, v.x, v.floor, v.ground, state, pct, text, mode].join()
    if (previous === key) return
    previous = key
    outline.className = off && v.cab < 8 ? '' : state
    label.className = state + ' ' + mode
    label.hidden = !state
    if (!state) return
    const x = off ? v.w * 0.5 : v.x + v.cab * 0.88 + 100
    const y = off ? v.h * 0.865 : v.ground + Math.max(50, v.pit * 0.47)
    label.style.left = Math.max(112, Math.min(v.w - 112, x)) + 'px'
    label.style.top = Math.max(48, Math.min(v.h - 45, y)) + 'px'
    label.textContent = state === 'pull' ? pct + '%  ' + text : text
    label.style.setProperty('--power', pct + '%')
  }
}
