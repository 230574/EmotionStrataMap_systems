import { useEffect, useRef, useState } from 'react'

function splitDate(value) {
  if (!value) return ['', '', '']
  const [year = '', month = '', day = ''] = value.split('-')
  return [year, month, day]
}

function isValidDate(year, month, day) {
  const date = new Date(Number(year), Number(month) - 1, Number(day))
  return date.getFullYear() === Number(year)
    && date.getMonth() === Number(month) - 1
    && date.getDate() === Number(day)
}

export default function DateInput({ value, onChange, label }) {
  const [parts, setParts] = useState(() => splitDate(value))
  const nativeInput = useRef(null)
  const lastSentValue = useRef(value || '')

  useEffect(() => {
    if ((value || '') !== lastSentValue.current) {
      setParts(splitDate(value))
      lastSentValue.current = value || ''
    }
  }, [value])

  function updatePart(index, rawValue) {
    const next = [...parts]
    next[index] = rawValue.replace(/\D/g, '').slice(0, index === 0 ? 4 : 2)
    setParts(next)
    const [year, month, day] = next
    if (year.length === 4 && month && day && isValidDate(year, month, day)) {
      const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
      lastSentValue.current = iso
      onChange(iso)
    } else {
      lastSentValue.current = ''
      onChange('')
    }
  }

  function selectFromCalendar(event) {
    const nextValue = event.target.value
    setParts(splitDate(nextValue))
    lastSentValue.current = nextValue
    onChange(nextValue)
  }

  return (
    <div className="date-parts-input" aria-label={label}>
      <input aria-label={`${label} 年`} inputMode="numeric" placeholder="年" value={parts[0]} onChange={event => updatePart(0, event.target.value)} />
      <span aria-hidden="true">/</span>
      <input aria-label={`${label} 月`} inputMode="numeric" placeholder="月" value={parts[1]} onChange={event => updatePart(1, event.target.value)} />
      <span aria-hidden="true">/</span>
      <input aria-label={`${label} 日`} inputMode="numeric" placeholder="日" value={parts[2]} onChange={event => updatePart(2, event.target.value)} />
      <button type="button" className="date-picker-button" aria-label={`${label} カレンダーを開く`} onClick={() => {
        if (nativeInput.current?.showPicker) nativeInput.current.showPicker()
        else nativeInput.current?.click()
      }}>▦</button>
      <input ref={nativeInput} className="date-picker-native" type="date" value={value} onChange={selectFromCalendar} tabIndex={-1} aria-hidden="true" />
    </div>
  )
}
