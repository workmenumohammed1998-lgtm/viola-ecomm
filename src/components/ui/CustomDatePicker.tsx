import { useState, useRef, useEffect, useMemo } from 'react'
import { Calendar as CalendarIcon, ChevronRight, ChevronLeft, X, Check } from 'lucide-react'
import SelectMenu from './SelectMenu'

export interface CustomDatePickerProps {
  value?: string // YYYY-MM-DD
  onChange: (value: string) => void
  placeholder?: string
  min?: string // YYYY-MM-DD
  max?: string // YYYY-MM-DD
  disabled?: boolean
  className?: string
  align?: 'left' | 'right'
}

const ARABIC_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
]

const DAYS_HEADER = ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت']

function parseDate(str?: string): Date | null {
  if (!str) return null
  const [y, m, d] = str.split('-').map(Number)
  if (!y || !m || !d) return null
  const date = new Date(y, m - 1, d)
  return isNaN(date.getTime()) ? null : date
}

function formatDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatDisplayDate(str?: string): string {
  const d = parseDate(str)
  if (!d) return ''
  const day = d.getDate()
  const monthName = ARABIC_MONTHS[d.getMonth()]
  const year = d.getFullYear()
  return `${day} ${monthName} ${year}`
}

export default function CustomDatePicker({
  value,
  onChange,
  placeholder = 'اختر التاريخ...',
  min,
  max,
  disabled = false,
  className = '',
  align = 'right',
}: CustomDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const selectedDate = useMemo(() => parseDate(value), [value])

  // Current view year & month in calendar
  const [viewYear, setViewYear] = useState(() => (selectedDate ? selectedDate.getFullYear() : new Date().getFullYear()))
  const [viewMonth, setViewMonth] = useState(() => (selectedDate ? selectedDate.getMonth() : new Date().getMonth()))

  // Sync view when value changes
  useEffect(() => {
    if (selectedDate) {
      setViewYear(selectedDate.getFullYear())
      setViewMonth(selectedDate.getMonth())
    }
  }, [value])

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Calendar math
  const daysInMonth = useMemo(() => {
    return new Date(viewYear, viewMonth + 1, 0).getDate()
  }, [viewYear, viewMonth])

  const firstDayOfWeek = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).getDay() // 0 = Sunday
  }, [viewYear, viewMonth])

  const prevMonthDays = useMemo(() => {
    const prevMonthTotalDays = new Date(viewYear, viewMonth, 0).getDate()
    const days: number[] = []
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      days.push(prevMonthTotalDays - i)
    }
    return days
  }, [viewYear, viewMonth, firstDayOfWeek])

  const todayStr = useMemo(() => formatDate(new Date()), [])

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear(y => y - 1)
    } else {
      setViewMonth(m => m - 1)
    }
  }

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear(y => y + 1)
    } else {
      setViewMonth(m => m + 1)
    }
  }

  const handleSelectDay = (day: number) => {
    const d = new Date(viewYear, viewMonth, day)
    const formatted = formatDate(d)
    onChange(formatted)
    setIsOpen(false)
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange('')
  }

  const handleToday = (e: React.MouseEvent) => {
    e.stopPropagation()
    const now = new Date()
    setViewYear(now.getFullYear())
    setViewMonth(now.getMonth())
    onChange(formatDate(now))
    setIsOpen(false)
  }

  const minDate = useMemo(() => parseDate(min), [min])
  const maxDate = useMemo(() => parseDate(max), [max])

  const isDayDisabled = (day: number) => {
    const d = new Date(viewYear, viewMonth, day)
    if (minDate && d < minDate) return true
    if (maxDate && d > maxDate) return true
    return false
  }

  // Generate Year options for quick select (e.g. 10 years before to 5 years ahead)
  const currentYear = new Date().getFullYear()
  const yearOptions = useMemo(() => {
    const years: number[] = []
    for (let y = currentYear - 5; y <= currentYear + 5; y++) {
      years.push(y)
    }
    return years
  }, [currentYear])

  return (
    <div ref={containerRef} className={`relative inline-block text-right ${className}`} dir="rtl">
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(v => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
          isOpen
            ? 'bg-white border-[#B2456E] ring-2 ring-[#B2456E]/20 shadow-xs'
            : value
              ? 'bg-[#FBF5F6] border-[#EED5DF] text-[#4F1B30] hover:border-[#B2456E]/50'
              : 'bg-[#FBF5F6] border-[#EED5DF] text-[#855A6B] hover:bg-white hover:border-[#B2456E]/40'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <div className="flex items-center gap-2 truncate">
          <CalendarIcon className="w-4 h-4 text-[#B2456E] shrink-0" />
          <span className={`truncate ${value ? 'text-[#4F1B30] font-black' : 'text-[#855A6B] font-normal'}`}>
            {value ? formatDisplayDate(value) : placeholder}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {value && !disabled && (
            <span
              onClick={handleClear}
              className="p-1 rounded-lg text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] transition-colors"
              title="مسح التاريخ"
              role="button"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      </button>

      {/* Floating Calendar Popup */}
      {isOpen && (
        <div
          className={`absolute top-full mt-2 z-50 w-72 sm:w-80 bg-white rounded-3xl border border-[#EED5DF] shadow-2xl p-4 animate-scale-in origin-top ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
          onClick={e => e.stopPropagation()}
        >
          {/* Calendar Header: Month & Year Selector + Prev/Next */}
          <div className="flex items-center justify-between mb-3.5">
            <button
              type="button"
              onClick={handleNextMonth} // in RTL, next month is to the right
              className="w-8 h-8 rounded-xl border border-[#EED5DF] hover:bg-[#F7E3EA] hover:border-[#B2456E] text-[#855A6B] hover:text-[#B2456E] flex items-center justify-center transition-colors cursor-pointer"
              title="الشهر السابق"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 font-bold text-xs">
              {/* Month Select */}
              <SelectMenu
                value={String(viewMonth)}
                options={ARABIC_MONTHS.map((month, idx) => ({ value: String(idx), label: month }))}
                onChange={value => setViewMonth(Number(value))}
                variant="store"
                className="min-w-[96px]"
                menuMinWidth={120}
                menuMaxHeight={240}
                ariaLabel="اختيار الشهر"
              />

              {/* Year Select */}
              <SelectMenu
                value={String(viewYear)}
                options={yearOptions.map(year => ({ value: String(year), label: String(year) }))}
                onChange={value => setViewYear(Number(value))}
                variant="store"
                className="min-w-[78px]"
                menuMinWidth={92}
                menuMaxHeight={240}
                ariaLabel="اختيار السنة"
              />
            </div>

            <button
              type="button"
              onClick={handlePrevMonth} // in RTL, previous month is to the left
              className="w-8 h-8 rounded-xl border border-[#EED5DF] hover:bg-[#F7E3EA] hover:border-[#B2456E] text-[#855A6B] hover:text-[#B2456E] flex items-center justify-center transition-colors cursor-pointer"
              title="الشهر القادم"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Days of Week Header */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1.5 border-b border-[#EED5DF]/60 pb-1.5">
            {DAYS_HEADER.map(dayName => (
              <span key={dayName} className="text-[10px] font-black text-[#855A6B]">
                {dayName}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {/* Prev month days (faded) */}
            {prevMonthDays.map((d, idx) => (
              <div
                key={`prev-${idx}`}
                className="h-8 flex items-center justify-center text-[11px] font-medium text-gray-300 pointer-events-none select-none"
              >
                {d}
              </div>
            ))}

            {/* Current month days */}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
              const currentDayDate = new Date(viewYear, viewMonth, day)
              const currentDayStr = formatDate(currentDayDate)
              const isSelected = value === currentDayStr
              const isToday = todayStr === currentDayStr
              const isDisabled = isDayDisabled(day)

              return (
                <button
                  key={day}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleSelectDay(day)}
                  className={`h-8 w-8 mx-auto rounded-xl flex items-center justify-center text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#B2456E] text-white shadow-xs scale-105'
                      : isToday
                        ? 'border border-[#B2456E] bg-[#F7E3EA] text-[#B2456E] hover:bg-[#B2456E] hover:text-white'
                        : 'text-[#4F1B30] hover:bg-[#F7E3EA] hover:text-[#B2456E]'
                  } ${isDisabled ? 'opacity-25 cursor-not-allowed hover:bg-transparent hover:text-inherit' : ''}`}
                >
                  {day}
                </button>
              )
            })}
          </div>

          {/* Quick Actions Footer */}
          <div className="flex items-center justify-between pt-3 mt-3 border-t border-[#EED5DF]">
            <button
              type="button"
              onClick={handleToday}
              className="text-[11px] font-black text-[#B2456E] hover:underline cursor-pointer"
            >
              اليوم
            </button>

            {value && (
              <button
                type="button"
                onClick={handleClear}
                className="text-[11px] font-bold text-[#855A6B] hover:text-[#B2456E] cursor-pointer"
              >
                إلغاء التحديد
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[11px] font-bold text-[#855A6B] hover:text-[#4F1B30] cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
