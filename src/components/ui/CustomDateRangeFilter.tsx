import { useState, useMemo } from 'react'
import { Calendar as CalendarIcon, ArrowLeft, X, Filter } from 'lucide-react'
import CustomDatePicker from './CustomDatePicker'

export type DatePresetKey = 'all' | 'today' | 'yesterday' | 'week' | 'month' | 'last_month' | 'custom'

export interface DateRangeValue {
  preset: DatePresetKey
  startDate?: string // YYYY-MM-DD
  endDate?: string // YYYY-MM-DD
}

export interface CustomDateRangeFilterProps {
  value: DateRangeValue
  onChange: (val: DateRangeValue) => void
  className?: string
  align?: 'left' | 'right'
  compact?: boolean
}

export const DATE_PRESETS: { id: DatePresetKey; label: string }[] = [
  { id: 'all', label: 'كل الفترات' },
  { id: 'today', label: 'اليوم' },
  { id: 'yesterday', label: 'أمس' },
  { id: 'week', label: 'آخر 7 أيام' },
  { id: 'month', label: 'هذا الشهر' },
  { id: 'custom', label: 'فترة مخصصة' },
]

/**
 * Formats a Date object or ISO string to YYYY-MM-DD in local time
 */
export function toLocalDateString(d: Date | string | number): string {
  const date = typeof d === 'object' ? d : new Date(d)
  if (isNaN(date.getTime())) return ''
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Helper to check if a record's date string matches the given date range filter
 */
export function isDateWithinFilter(dateInput?: string | Date | null, filter?: DateRangeValue): boolean {
  if (!filter || filter.preset === 'all') return true
  if (!dateInput) return false

  const dateObj = typeof dateInput === 'object' ? dateInput : new Date(dateInput)
  if (isNaN(dateObj.getTime())) return false

  const itemDateStr = toLocalDateString(dateObj)
  const now = new Date()
  const todayStr = toLocalDateString(now)

  switch (filter.preset) {
    case 'today':
      return itemDateStr === todayStr

    case 'yesterday': {
      const yesterday = new Date(now)
      yesterday.setDate(now.getDate() - 1)
      return itemDateStr === toLocalDateString(yesterday)
    }

    case 'week': {
      const sevenDaysAgo = new Date(now)
      sevenDaysAgo.setDate(now.getDate() - 7)
      const sevenDaysStr = toLocalDateString(sevenDaysAgo)
      return itemDateStr >= sevenDaysStr && itemDateStr <= todayStr
    }

    case 'month': {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      const startOfMonthStr = toLocalDateString(startOfMonth)
      return itemDateStr >= startOfMonthStr && itemDateStr <= todayStr
    }

    case 'last_month': {
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0)
      return itemDateStr >= toLocalDateString(startOfLastMonth) && itemDateStr <= toLocalDateString(endOfLastMonth)
    }

    case 'custom': {
      if (filter.startDate && itemDateStr < filter.startDate) return false
      if (filter.endDate && itemDateStr > filter.endDate) return false
      return true
    }

    default:
      return true
  }
}

export default function CustomDateRangeFilter({
  value,
  onChange,
  className = '',
  compact = false,
}: CustomDateRangeFilterProps) {
  const isCustom = value.preset === 'custom'

  const handlePresetSelect = (preset: DatePresetKey) => {
    if (preset === 'custom') {
      onChange({
        preset: 'custom',
        startDate: value.startDate || toLocalDateString(new Date()),
        endDate: value.endDate || toLocalDateString(new Date()),
      })
    } else {
      onChange({
        preset,
        startDate: undefined,
        endDate: undefined,
      })
    }
  }

  const handleStartDateChange = (startDate: string) => {
    onChange({
      ...value,
      preset: 'custom',
      startDate,
    })
  }

  const handleEndDateChange = (endDate: string) => {
    onChange({
      ...value,
      preset: 'custom',
      endDate,
    })
  }

  return (
    <div className={`flex flex-col gap-2.5 ${className}`} dir="rtl">
      {/* Preset Buttons Bar */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {DATE_PRESETS.map(preset => {
          const isActive = value.preset === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePresetSelect(preset.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#B2456E] text-white shadow-xs'
                  : 'bg-[#FBF5F6] text-[#855A6B] border border-[#EED5DF] hover:bg-[#F7E3EA] hover:text-[#B2456E]'
              }`}
            >
              {preset.label}
            </button>
          )
        })}

        {/* Clear Filter button if not 'all' */}
        {value.preset !== 'all' && (
          <button
            type="button"
            onClick={() => handlePresetSelect('all')}
            className="text-[11px] font-bold text-[#855A6B] hover:text-[#B2456E] flex items-center gap-1 px-1.5 py-1 cursor-pointer transition-colors"
            title="إلغاء تصفية التاريخ"
          >
            <X className="w-3.5 h-3.5" />
            <span>إلغاء الفلتر</span>
          </button>
        )}
      </div>

      {/* Custom Date Pickers Range (revealed when 'custom' is active) */}
      {isCustom && (
        <div className="flex flex-wrap items-center gap-2 p-3 bg-[#FBF5F6] border border-[#EED5DF] rounded-2xl animate-fade-in">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#855A6B] whitespace-nowrap">من:</span>
            <CustomDatePicker
              value={value.startDate}
              onChange={handleStartDateChange}
              max={value.endDate}
              placeholder="تاريخ البداية"
              className="w-40 sm:w-44"
            />
          </div>

          <div className="hidden sm:flex items-center text-[#855A6B]">
            <ArrowLeft className="w-4 h-4" />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#855A6B] whitespace-nowrap">إلى:</span>
            <CustomDatePicker
              value={value.endDate}
              onChange={handleEndDateChange}
              min={value.startDate}
              placeholder="تاريخ النهاية"
              className="w-40 sm:w-44"
            />
          </div>
        </div>
      )}
    </div>
  )
}
