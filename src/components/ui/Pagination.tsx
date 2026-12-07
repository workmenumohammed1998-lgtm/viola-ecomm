import React from 'react'
import { ChevronRight, ChevronLeft, ChevronsRight, ChevronsLeft } from 'lucide-react'
import SelectMenu from './SelectMenu'

interface PaginationProps {
  currentPage: number
  totalItems: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange?: (size: number) => void
  pageSizeOptions?: number[]
  className?: string
}

export default function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  className = '',
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))

  if (totalItems <= 0) return null

  const startItem = (currentPage - 1) * pageSize + 1
  const endItem = Math.min(totalItems, currentPage * pageSize)

  // Generate page numbers to show
  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    const delta = 1 // pages before and after current

    for (let i = 1; i <= totalPages; i++) {
      if (
        i === 1 ||
        i === totalPages ||
        (i >= currentPage - delta && i <= currentPage + delta)
      ) {
        pages.push(i)
      } else if (pages[pages.length - 1] !== '...') {
        pages.push('...')
      }
    }
    return pages
  }

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-[#FBF5F6] border-t border-[#EED5DF] text-xs text-[#855A6B] ${className}`}
    >
      {/* Items range counter */}
      <div className="flex items-center gap-2">
        <span>
          عرض <strong className="text-[#4F1B30] font-mono">{startItem}</strong> -{' '}
          <strong className="text-[#4F1B30] font-mono">{endItem}</strong> من أصل{' '}
          <strong className="text-[#B2456E] font-mono">{totalItems}</strong> عنصر
        </span>

        {/* Page size selector */}
        {onPageSizeChange && (
          <div className="flex items-center gap-1.5 mr-3">
            <span className="text-[11px]">لكل صفحة:</span>
            <SelectMenu
              value={String(pageSize)}
              options={pageSizeOptions.map(size => ({ value: String(size), label: `${size} عنصر` }))}
              onChange={value => {
                onPageSizeChange(Number(value))
                onPageChange(1)
              }}
              variant="store"
              className="min-w-[112px]"
              menuMinWidth={135}
              ariaLabel="عدد العناصر في الصفحة"
            />
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center gap-1" dir="rtl">
        {/* First Page */}
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={currentPage === 1}
          className="w-7 h-7 rounded-lg border border-[#EED5DF] bg-white flex items-center justify-center text-[#855A6B] hover:text-[#B2456E] hover:border-[#B2456E] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
          title="الصفحة الأولى"
        >
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>

        {/* Previous Page */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="w-7 h-7 rounded-lg border border-[#EED5DF] bg-white flex items-center justify-center text-[#855A6B] hover:text-[#B2456E] hover:border-[#B2456E] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
          title="الصفحة السابقة"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        {/* Page numbers */}
        <div className="flex items-center gap-1 mx-1">
          {getPageNumbers().map((p, idx) =>
            typeof p === 'number' ? (
              <button
                key={idx}
                type="button"
                onClick={() => onPageChange(p)}
                className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  currentPage === p
                    ? 'bg-[#B2456E] text-white shadow-xs'
                    : 'bg-white border border-[#EED5DF] text-[#855A6B] hover:text-[#4F1B30] hover:border-[#B2456E]'
                }`}
              >
                {p}
              </button>
            ) : (
              <span key={idx} className="px-1 text-[#855A6B]">
                ...
              </span>
            )
          )}
        </div>

        {/* Next Page */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="w-7 h-7 rounded-lg border border-[#EED5DF] bg-white flex items-center justify-center text-[#855A6B] hover:text-[#B2456E] hover:border-[#B2456E] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
          title="الصفحة التالية"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {/* Last Page */}
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage === totalPages}
          className="w-7 h-7 rounded-lg border border-[#EED5DF] bg-white flex items-center justify-center text-[#855A6B] hover:text-[#B2456E] hover:border-[#B2456E] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
          title="الصفحة الأخيرة"
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
