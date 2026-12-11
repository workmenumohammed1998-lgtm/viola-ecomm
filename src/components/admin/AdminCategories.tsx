import { useState, useRef, type ChangeEvent, type FormEvent } from 'react'
import { Plus, Edit3, Trash2, Layers, Sparkles, X, AlertCircle, Upload, Link as LinkIcon, Image as ImageIcon, Loader2 } from 'lucide-react'
import type { Category, AdminUser, Product } from '../../types'
import { uploadCategoryImage } from '../../dataService'
import Modal from '../ui/Modal'
import SelectMenu from '../ui/SelectMenu'
import AdminImageInfo, { ImageSizeBadge } from './AdminImageInfo'

interface Props {
  categories: Category[]
  products: Product[]
  user?: AdminUser
  onAdd: (c: Category) => Promise<void>
  onUpdate: (c: Category) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onMoveAndDelete: (sourceId: string, targetId: string) => Promise<void>
  notify: (msg: string, type?: 'success' | 'error') => void
}

const EMPTY_CAT: Omit<Category, 'id'> = {
  name: '',
  slug: '',
  description: '',
  imageUrl: '',
  isVisible: true,
  order: 1,
}

export default function AdminCategories({ categories, products, user, onAdd, onUpdate, onDelete, onMoveAndDelete, notify }: Props) {
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [draft, setDraft] = useState(EMPTY_CAT)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [moveTargetId, setMoveTargetId] = useState('')

  // Image Upload States
  const [imageMode, setImageMode] = useState<'upload' | 'url'>('upload')
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string>('')
  const [uploading, setUploading] = useState(false)
  const [confirmImageRemoval, setConfirmImageRemoval] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function openNew() {
    setEditing(null)
    setDraft({ ...EMPTY_CAT, order: categories.length + 1 })
    setPendingImageFile(null)
    setPreviewUrl('')
    setImageMode('upload')
    setConfirmImageRemoval(false)
    setShowModal(true)
  }

  function openEdit(c: Category) {
    setEditing(c)
    setDraft({
      name: c.name,
      slug: c.slug,
      description: c.description ?? '',
      imageUrl: c.imageUrl ?? '',
      isVisible: c.isVisible,
      order: c.order,
    })
    setPendingImageFile(null)
    setPreviewUrl(c.imageUrl ?? '')
    setImageMode(c.imageUrl ? 'url' : 'upload')
    setConfirmImageRemoval(false)
    setShowModal(true)
  }

  function handleCloseModal() {
    if (uploading) return
    setShowModal(false)
    setEditing(null)
    setPendingImageFile(null)
    setPreviewUrl('')
    setConfirmImageRemoval(false)
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('يرجى اختيار ملف صورة صالح (JPG, PNG, WEBP...)', 'error')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('حجم الصورة كبير جداً، الحد الأقصى هو 5 ميغابايت', 'error')
      return
    }
    setPendingImageFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setDraft(d => ({ ...d, imageUrl: '' }))
  }

  function handleRemoveImage() {
    setPendingImageFile(null)
    setPreviewUrl('')
    setDraft(d => ({ ...d, imageUrl: '' }))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function requestImageRemoval() {
    if (!previewUrl && !draft.imageUrl?.trim()) return
    setConfirmImageRemoval(true)
  }

  function confirmImageRemovalAction() {
    handleRemoveImage()
    setConfirmImageRemoval(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (uploading) return
    if (!draft.name.trim()) {
      notify('الرجاء كتابة اسم القسم', 'error')
      return
    }

    const slug = draft.slug.trim() || draft.name.trim().toLowerCase().replace(/\s+/g, '-')
    let finalImageUrl = draft.imageUrl?.trim() || ''
    setUploading(true)

    try {
      if (pendingImageFile) {
        if (!user?.idToken) {
          notify('يتطلب رفع الصورة من الجهاز تسجيل الدخول كمسؤول في فايربيس', 'error')
          return
        }
        try {
          finalImageUrl = await uploadCategoryImage(pendingImageFile, user.idToken)
          setPendingImageFile(null)
          setDraft(current => ({ ...current, imageUrl: finalImageUrl }))
          setPreviewUrl(finalImageUrl)
          if (fileInputRef.current) fileInputRef.current.value = ''
        } catch (uploadError) {
          console.error('Category image upload error:', uploadError)
          const message = uploadError instanceof Error ? uploadError.message : 'فشل رفع الصورة إلى السيرفر'
          notify(message, 'error')
          return
        }
      }

      try {
        if (editing) {
          await onUpdate({
            ...editing,
            name: draft.name.trim(),
            slug,
            description: draft.description?.trim(),
            imageUrl: finalImageUrl,
            isVisible: draft.isVisible,
            order: Number(draft.order),
          })
        } else {
          await onAdd({
            id: `cat-${Date.now()}`,
            name: draft.name.trim(),
            slug,
            description: draft.description?.trim(),
            imageUrl: finalImageUrl,
            isVisible: draft.isVisible,
            order: Number(draft.order),
            createdAt: new Date().toISOString(),
          })
        }
      } catch (saveError) {
        console.error('Category save error:', saveError)
        return
      }

      setShowModal(false)
      setEditing(null)
      setPendingImageFile(null)
      setPreviewUrl('')
      setConfirmImageRemoval(false)
    } finally {
      setUploading(false)
    }
  }

  function openDeleteDialog(id: string) {
    setDeleteId(id)
    setMoveTargetId(categories.find(category => category.id !== id)?.id ?? '')
  }

  async function confirmDelete() {
    if (!deleteId || isDeleting) return
    setIsDeleting(true)
    try {
      if (linkedProducts.length > 0) {
        if (!moveTargetId) {
          notify('اختر قسماً بديلاً أولاً لنقل المنتجات.', 'error')
          return
        }
        await onMoveAndDelete(deleteId, moveTargetId)
      } else {
        await onDelete(deleteId)
      }
      setDeleteId(null)
      setMoveTargetId('')
    } catch {
      // Parent shows the database error and keeps the category unchanged.
    } finally {
      setIsDeleting(false)
    }
  }

  const categoryToDelete = categories.find(category => category.id === deleteId)
  const linkedProducts = deleteId ? products.filter(product => product.categoryId === deleteId) : []
  const targetCategories = deleteId ? categories.filter(category => category.id !== deleteId) : []

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      
      {/* Page Header */}
      <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="eyebrow mb-1">
            <Sparkles className="w-3.5 h-3.5 text-[#B2456E]" />
            <span>هيكلية الأقسام والتبويبات</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
            إدارة أقسام المتجر
          </h1>
          <p className="text-xs text-[#855A6B] m-0 mt-1">
            تنظيم مجموعات وتصنيفات المنتجات وتحديد ظهورها وترتيبها في الواجهة.
          </p>
        </div>

        <button
          onClick={openNew}
          className="rounded-full bg-[#B2456E] hover:bg-[#943459] text-white text-xs font-bold px-6 py-3 flex items-center justify-center gap-2 shadow-xs hover:shadow-md transition-all shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة قسم جديد</span>
        </button>
      </div>

      {/* Categories Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...categories].sort((a, b) => a.order - b.order).map(cat => (
          <div
            key={cat.id}
            className="bg-white rounded-2xl border border-[#EED5DF] overflow-hidden shadow-xs hover:border-[#22D3EE] transition-all flex flex-col justify-between"
          >
            {/* Circular Icon/Logo Preview */}
            <div className="h-44 bg-[#FBF5F6] relative overflow-hidden flex items-center justify-center border-b border-[#EED5DF]">
              <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-[#EED5DF] via-[#C99E82]/40 to-[#B2456E]/30 shadow-xs">
                <div className="w-full h-full rounded-full bg-white overflow-hidden border-2 border-white flex items-center justify-center">
                  {cat.imageUrl ? (
                    <div className="relative w-full h-full">
                      <img src={cat.imageUrl} alt={cat.name} className="w-full h-full object-cover" />
                      <AdminImageInfo src={cat.imageUrl} label={cat.name} />
                    </div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#855A6B]">
                      <Layers className="w-8 h-8 stroke-[1.5]" />
                    </div>
                  )}
                </div>
              </div>

              {/* Status and Order Pill */}
              <div className="absolute top-3 right-3 flex items-center gap-2">
                <span className="bg-[#F7E3EA]/90 backdrop-blur-md text-[#C99E82] text-[10px] font-bold px-2.5 py-1 rounded-full shadow-xs">
                  ترتيب: {cat.order}
                </span>
                <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full shadow-xs ${
                  cat.isVisible ? 'bg-emerald-600 text-white' : 'bg-gray-600 text-white'
                }`}>
                  {cat.isVisible ? 'ظاهر' : 'مخفي'}
                </span>
              </div>
            </div>

            {/* Content Details */}
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="font-serif text-xl font-normal text-[#4F1B30] m-0 mb-1" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  {cat.name}
                </h3>
                <span className="text-[11px] text-[#B2456E] font-medium block mb-2" dir="ltr">
                  /{cat.slug}
                </span>
                <p className="text-xs text-[#855A6B] m-0 line-clamp-2 leading-relaxed">
                  {cat.description || 'لا يوجد وصف مدخل لهذا القسم.'}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 mt-4 border-t border-[#F7E3EA] flex items-center justify-end gap-2">
                <button
                  onClick={() => openEdit(cat)}
                  className="w-8 h-8 rounded-lg border border-[#EED5DF] hover:border-[#B2456E] text-[#855A6B] hover:text-[#B2456E] flex items-center justify-center transition-colors cursor-pointer"
                  title="تعديل القسم"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => openDeleteDialog(cat.id)}
                  className="w-8 h-8 rounded-lg border border-[#EED5DF] hover:border-red-500/40 text-[#855A6B] hover:text-red-400 hover:bg-red-500/10 flex items-center justify-center transition-colors cursor-pointer"
                  title="حذف القسم"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

          </div>
        ))}
      </div>

      {/* Category Modal (Add / Edit) */}
      {showModal && (
        <Modal onClose={handleCloseModal} size="lg" structured className="p-0 border border-[#EED5DF]">
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            
            {/* Modal Header */}
            <div className="bg-[#FBF5F6] p-5 sm:p-6 lg:px-8 border-b border-[#EED5DF] flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  {editing ? 'تعديل بيانات القسم' : 'إضافة قسم جديد'}
                </h3>
                <p className="text-xs text-[#855A6B] m-0 mt-0.5">
                  تنظيم بيانات القسم، الرابط، والصورة التوضيحية لظهورها في المتجر
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={uploading}
                className="w-9 h-9 rounded-xl border border-[#EED5DF] hover:bg-white text-[#855A6B] hover:text-[#4F1B30] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-7 lg:p-8 overflow-y-auto flex-1 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                <div>
                  <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5">
                    اسم القسم <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={draft.name}
                    onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
                    placeholder="مثلاً: العناية بالبشرة، العناية بالشعر، العطور"
                    className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5">
                    الرابط الدائم (Slug)
                  </label>
                  <input
                    value={draft.slug}
                    onChange={e => setDraft(d => ({ ...d, slug: e.target.value }))}
                    placeholder="skin-care"
                    dir="ltr"
                    className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all text-left"
                  />
                </div>
              </div>

              {/* ── Image Upload & Selection Area ── */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#4F1B30]">
                      صورة أو لوجو القسم (يظهر كأيقونة دائرية في المتجر)
                    </label>
                  </div>
                  <div className="flex items-center gap-1 bg-[#FBF5F6] p-1 rounded-lg border border-[#EED5DF]">
                    <button
                      type="button"
                      onClick={() => setImageMode('upload')}
                      className={`text-[11px] px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1 cursor-pointer ${
                        imageMode === 'upload' ? 'bg-[#B2456E] text-white shadow-xs' : 'text-[#855A6B] hover:text-[#4F1B30]'
                      }`}
                    >
                      <Upload className="w-3 h-3" />
                      <span>رفع من الجهاز</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageMode('url')}
                      className={`text-[11px] px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1 cursor-pointer ${
                        imageMode === 'url' ? 'bg-[#B2456E] text-white shadow-xs' : 'text-[#855A6B] hover:text-[#4F1B30]'
                      }`}
                    >
                      <LinkIcon className="w-3 h-3" />
                      <span>رابط مباشر</span>
                    </button>
                  </div>
                </div>

                {imageMode === 'upload' ? (
                  <div className="space-y-3">
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />

                    {previewUrl ? (
                      <div className="relative rounded-2xl overflow-hidden border border-[#EED5DF] bg-[#FBF5F6] p-3 flex items-center gap-3">
                        <div className="w-20 h-20 rounded-full overflow-hidden bg-white border-2 border-[#EED5DF] shrink-0 shadow-xs">
                          <img
                            src={previewUrl}
                            alt="معاينة أيقونة القسم"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-[#4F1B30] truncate">
                              {pendingImageFile ? pendingImageFile.name : 'الصورة الحالية للقسم'}
                            </span>
                            <ImageSizeBadge src={previewUrl} file={pendingImageFile} />
                          </div>
                          {pendingImageFile && (
                            <span className="text-[11px] text-[#855A6B] block mt-0.5">
                              جاهزة للرفع عند الحفظ
                            </span>
                          )}
                          <div className="flex items-center gap-2 mt-2">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="text-[11px] font-semibold text-[#B2456E] hover:underline cursor-pointer"
                            >
                              استبدال الصورة
                            </button>
                            <span className="text-gray-300">•</span>
                            <button
                              type="button"
                              onClick={requestImageRemoval}
                              className="text-[11px] font-semibold text-red-400 hover:underline cursor-pointer"
                            >
                              إزالة
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={e => { e.preventDefault(); e.stopPropagation() }}
                        onDrop={e => {
                          e.preventDefault()
                          e.stopPropagation()
                          const file = e.dataTransfer.files?.[0]
                          if (file && file.type.startsWith('image/')) {
                            setPendingImageFile(file)
                            setPreviewUrl(URL.createObjectURL(file))
                            setDraft(d => ({ ...d, imageUrl: '' }))
                          }
                        }}
                        className="border-2 border-dashed border-[#EED5DF] hover:border-[#B2456E] bg-[#FBF5F6]/60 hover:bg-[#F7E3EA] rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2"
                      >
                        <div className="w-10 h-10 rounded-full bg-white text-[#B2456E] flex items-center justify-center shadow-xs">
                          <Upload className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-bold text-[#4F1B30] m-0">
                          انقر هنا لاختيار صورة من جهازك أو اسحبها وأفلتها
                        </p>
                        <span className="text-[11px] text-[#855A6B]">
                          يدعم PNG, JPG, WEBP حتى 5 ميغابايت
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <input
                      value={draft.imageUrl}
                      onChange={e => {
                        setDraft(d => ({ ...d, imageUrl: e.target.value }))
                        setPreviewUrl(e.target.value)
                        setPendingImageFile(null)
                      }}
                      placeholder="https://images.unsplash.com/..."
                      dir="ltr"
                      className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all text-left"
                    />
                    {draft.imageUrl && (
                      <div className="flex items-center gap-2 pt-1">
                        <img
                          src={draft.imageUrl}
                          alt="معاينة"
                          className="w-10 h-10 rounded-lg object-cover border border-[#EED5DF]"
                          onError={(e) => { (e.target as HTMLElement).style.display = 'none' }}
                        />
                        <span className="text-[11px] text-emerald-700 font-bold">تم ضبط الرابط للمعاينة</span>
                        <ImageSizeBadge src={draft.imageUrl} />
                        <button
                          type="button"
                          onClick={requestImageRemoval}
                          className="ms-auto text-[11px] font-semibold text-red-400 hover:underline cursor-pointer"
                        >
                          إزالة الصورة
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5">
                  وصف مختصر
                </label>
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={e => setDraft(d => ({ ...d, description: e.target.value }))}
                  placeholder="مجموعة مختارة من منتجات العناية والجمال..."
                  className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5">
                    الترتيب في العرض
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={draft.order}
                    onChange={e => setDraft(d => ({ ...d, order: Number(e.target.value) }))}
                    className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white"
                  />
                </div>

                <div className="flex items-center sm:pt-6">
                  <label className="flex items-center gap-2 cursor-pointer bg-[#FBF5F6] sm:bg-transparent p-2.5 sm:p-0 rounded-xl sm:rounded-none w-full sm:w-auto">
                    <input
                      type="checkbox"
                      checked={draft.isVisible}
                      onChange={e => setDraft(d => ({ ...d, isVisible: e.target.checked }))}
                      className="w-4 h-4 rounded text-[#B2456E] focus:ring-[#38BDF8]"
                    />
                    <span className="text-xs font-semibold text-[#4F1B30]">ظاهر في المتجر للعملاء</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:px-8 border-t border-[#EED5DF] bg-[#FBF5F6] flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                disabled={uploading}
                onClick={handleCloseModal}
                className="rounded-xl border border-[#EED5DF] bg-white text-xs font-semibold text-[#855A6B] hover:bg-[#F7E3EA] px-5 py-2.5 cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="rounded-xl bg-[#B2456E] hover:bg-[#943459] text-white text-xs font-bold px-7 py-2.5 shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جارٍ رفع الصورة والحفظ...</span>
                  </>
                ) : (
                  <span>{editing ? 'حفظ التعديلات' : 'إضافة القسم'}</span>
                )}
              </button>
            </div>

          </form>
        </Modal>
      )}

      {/* Image Remove Confirmation */}
      {confirmImageRemoval && (
        <Modal onClose={() => !uploading && setConfirmImageRemoval(false)} size="sm">
          <div className="p-6 sm:p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#4F1B30] m-0 mb-2" style={{ fontFamily: 'Cairo, sans-serif' }}>
              إزالة صورة القسم؟
            </h3>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="الصورة المحددة للإزالة"
                className="w-24 h-24 rounded-xl object-cover border border-[#EED5DF] mx-auto mb-4"
              />
            )}
            <p className="text-xs text-[#855A6B] mb-6 leading-relaxed">
              هل أنت متأكد من إزالة الصورة من مسودة القسم؟ يمكنك إضافة صورة بديلة قبل الحفظ.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmImageRemoval(false)}
                disabled={uploading}
                className="flex-1 py-2.5 rounded-xl border border-[#EED5DF] text-xs font-semibold text-[#855A6B] hover:bg-[#F7E3EA] disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmImageRemovalAction}
                disabled={uploading}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
              >
                نعم، أزيليها
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation */}
      {deleteId && (
        <Modal onClose={() => !isDeleting && setDeleteId(null)} size="sm">
          <div className="p-6 sm:p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#4F1B30] m-0 mb-2" style={{ fontFamily: 'Cairo, sans-serif' }}>
              {linkedProducts.length > 0 ? 'القسم يحتوي على منتجات' : 'حذف القسم؟'}
            </h3>
            {linkedProducts.length > 0 ? (
              <>
                <p className="text-xs text-[#855A6B] mb-4 leading-relaxed">
                  يحتوي «{categoryToDelete?.name}» على {linkedProducts.length} منتج. لا يمكن حذفه قبل نقل المنتجات إلى قسم آخر.
                </p>
                <label className="block text-xs font-semibold text-[#4F1B30] text-right mb-1.5">
                  القسم البديل لنقل المنتجات
                </label>
                <SelectMenu
                  value={moveTargetId}
                  options={targetCategories.map(category => ({ value: category.id, label: category.name }))}
                  onChange={setMoveTargetId}
                  placeholder="اختر القسم البديل"
                  disabled={isDeleting || targetCategories.length === 0}
                  variant="admin"
                  className="w-full"
                  ariaLabel="القسم البديل لنقل المنتجات"
                />
                {targetCategories.length === 0 && (
                  <p className="text-[11px] text-red-700 font-semibold mt-2 mb-0">أضف قسمًا بديلًا أولًا قبل حذف هذا القسم.</p>
                )}
              </>
            ) : (
              <p className="text-xs text-[#855A6B] mb-6 leading-relaxed">
                هل أنت متأكد من حذف هذا القسم الفارغ؟ لا يمكن التراجع عن هذه العملية.
              </p>
            )}
            <div className="flex items-center gap-3 mt-6">
              <button
                onClick={() => { setDeleteId(null); setMoveTargetId('') }}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl border border-[#EED5DF] text-xs font-semibold text-[#855A6B] hover:bg-[#F7E3EA] disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                onClick={confirmDelete}
                disabled={isDeleting || (linkedProducts.length > 0 && !moveTargetId)}
                className={`flex-1 py-2.5 rounded-xl text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60 ${linkedProducts.length > 0 ? 'bg-[#B2456E] hover:bg-[#943459]' : 'bg-red-600 hover:bg-red-700'}`}
              >
                {isDeleting
                  ? 'جارٍ التنفيذ...'
                  : linkedProducts.length > 0
                    ? 'نقل المنتجات وحذف القسم'
                    : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  )
}

