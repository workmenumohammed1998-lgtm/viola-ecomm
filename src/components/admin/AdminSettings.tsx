// @ts-nocheck
import { useEffect, useRef, useState, useMemo, useCallback, type FormEvent } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { hasPermission } from '../../utils/staffRoles'
import {
  Settings,
  Save,
  Sparkles,
  MessageCircle,
  LayoutDashboard,
  Truck,
  ShoppingBag,
  Phone,
  Mail,
  MapPin,
  Power,
  Coins,
  DollarSign,
  Euro,
  Camera,
  ThumbsUp,
  Music2,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Edit3,
  Check,
  X,
  RotateCcw,
  Download,
  Upload,
  ShieldCheck,
  AlertCircle,
  Sliders,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Info,
  Wallet,
  Landmark,
  CheckCircle2,
  PenLine,
  Eraser,
  ReceiptText,
  ImagePlus,
  BellRing,
  Smartphone,
  ExternalLink,
  Clock,
  History,
  Database,
  FolderOpen,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import {
  BACKUP_TABLES,
  readBackupHistory,
  clearBackupHistory,
  deleteBackupHistoryEntry,
  clearStoreCaches,
  formatBytes,
  initializeStoreData,
  getStoreUsage,
  type StoreUsageSnapshot,
  runFullBackup,
  parseBackupFile,
  runFullRestore,
  type BackupTableProgress,
  type BackupHistoryEntry,
  type ParsedBackupPreview,
} from '../../utils/backupService'
import SignaturePad from './SignaturePad'
import {
  readSignatureImage,
  saveSignatureToStorage,
  clearSavedSignature,
  loadSavedSignature,
} from '../../utils/signatureStorage'
import type { InvoiceSignature, DeliveryCity } from '../../types'
import { DEFAULT_SITE_SETTINGS, type SiteSettings, type PaymentMethod, type PaymentMethodDetails } from '../../types'
import {
  PAYMENT_PRESETS,
  createNewPaymentMethod,
  sanitizePaymentMethods,
  isCorruptedEncoding,
  type PaymentPreset,
} from '../../utils/paymentUtils'
import Modal from '../ui/Modal'
import ConfirmDialog from '../ui/ConfirmDialog'
import { deleteStorageFiles, deleteStorageObject, listStorageBuckets, listStorageFiles, supabaseFetch, supabaseRequest, type StorageBucketEntry, type StorageFileEntry } from '../../supabase'

import type { AdminUser } from '../../types'

interface Props {
  settings: SiteSettings
  user?: AdminUser | null
  onSave: (settings: SiteSettings) => Promise<void>
  notify: (message: string, type?: 'success' | 'error') => void
}

export type SettingsTabId = 'general' | 'shipping' | 'payment' | 'communication' | 'currencies' | 'signature' | 'storage' | 'backup'

export interface SettingsTabInfo {
  id: SettingsTabId
  label: string
  shortLabel: string
  icon: React.ComponentType<{ className?: string }>
  description: string
}

export const SETTINGS_TABS: SettingsTabInfo[] = [
  {
    id: 'general',
    label: 'الإعدادات العامة وهيكل المتجر',
    shortLabel: 'عامة والمتجر',
    icon: Sliders,
    description: 'تخصيص اسم المتجر، أرقام التواصل للمقر، وحالة استقبال الطلبات للزبائن.',
  },
  {
    id: 'shipping',
    label: 'الشحن ومناطق التوصيل',
    shortLabel: 'الشحن والتوصيل',
    icon: Truck,
    description: 'تفعيل أو إيقاف الشحن المجاني وتحديد حدّه، وإدارة ترتيب وأسماء مدن ومحافظات التوصيل.',
  },
  {
    id: 'payment',
    label: 'طرق الدفع والتحصيل',
    shortLabel: 'طرق الدفع',
    icon: CreditCard,
    description: 'إدارة بوابات وحسابات الدفع (بنك فلسطين، المحافظ الرقمية، وغيرها) وتعليمات التحويل.',
  },
  {
    id: 'communication',
    label: 'التواصل وتوجيه الطلبات',
    shortLabel: 'التواصل والطلبات',
    icon: MessageCircle,
    description: 'مسار استلام الطلبات (لوحة التحكم المباشرة أو واتساب)، رقم واتساب، وروابط حسابات التواصل.',
  },
  {
    id: 'currencies',
    label: 'العملات وأسعار الصرف',
    shortLabel: 'العملات والصرف',
    icon: Coins,
    description: 'تحديد أسعار صرف الدولار واليورو مقابل الشيكل مع معاينة حية لكيفية ظهور الأسعار للزبائن.',
  },
  {
    id: 'signature',
    label: 'التوقيع والاعتماد',
    shortLabel: 'التوقيع والاعتماد',
    icon: PenLine,
    description: 'ارسم توقيعك باليد أو ارفع صورة، ويمكنك استخدام الاثنين معاً. يُحفظ التوقيع لإعادة استخدامه.',
  },
  {
    id: 'storage',
    label: 'مساحة البيانات والملفات',
    shortLabel: 'المساحة',
    icon: Database,
    description: 'مراقبة حجم قاعدة البيانات وملفات الصور والإيصالات وعدد الملفات المستخدمة.',
  },
  {
    id: 'backup',
    label: 'النسخ الاحتياطي والأمان',
    shortLabel: 'النسخ الاحتياطي',
    icon: ShieldCheck,
    description: 'تنزيل نسخة احتياطية شاملة لجميع بيانات المتجر أو استعادة نسخة سابقة بأمان تام.',
  },
]

export default function AdminSettings({
  settings,
  user,
  onSave,
  notify,
}: Props) {
  const { tab } = useParams<{ tab?: string }>()
  const navigate = useNavigate()

  const [draft, setDraft] = useState(settings)
  const [cityInput, setCityInput] = useState('')
  const [cityFeeInput, setCityFeeInput] = useState('0')
  const [editingCityIndex, setEditingCityIndex] = useState<number | null>(null)
  const [editingCityValue, setEditingCityValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [backingUp, setBackingUp] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [initializing, setInitializing] = useState(false)
  const [initializeConfirmOpen, setInitializeConfirmOpen] = useState(false)
  const [initializePhrase, setInitializePhrase] = useState('')
  const [clearVisitsConfirmOpen, setClearVisitsConfirmOpen] = useState(false)
  const [clearingVisits, setClearingVisits] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [backupProgress, setBackupProgress] = useState<BackupTableProgress[]>([])
  const [backupDirectoryHandle, setBackupDirectoryHandle] = useState<any>(null)
  const [backupHistory, setBackupHistory] = useState<BackupHistoryEntry[]>(() => readBackupHistory())
  const [restorePreview, setRestorePreview] = useState<ParsedBackupPreview | null>(null)
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null)
  const [deleteHistoryEntry, setDeleteHistoryEntry] = useState<BackupHistoryEntry | null>(null)
  const [storeUsage, setStoreUsage] = useState<StoreUsageSnapshot | null>(null)
  const [loadingStoreUsage, setLoadingStoreUsage] = useState(false)
  const [storageFiles, setStorageFiles] = useState<Record<string, StorageFileEntry[]>>({})
  const [loadingStorageFiles, setLoadingStorageFiles] = useState(false)
  const [storageDeleteTarget, setStorageDeleteTarget] = useState<{ id: string; label: string; bucket: string; prefix?: string } | null>(null)
  const [storageBuckets, setStorageBuckets] = useState<Array<{ id: string; bucket: string; prefix: string; label: string }>>([])

  const DEFAULT_STORAGE_BUCKETS = [
    { id: 'payment-receipts', bucket: 'payment-receipts', prefix: '', label: 'صور إشعارات الدفع' },
    { id: 'payment-receipts-fallback', bucket: 'product-images', prefix: 'receipts/', label: 'إشعارات الدفع الاحتياطية' },
    { id: 'product-images', bucket: 'product-images', prefix: 'products/', label: 'صور المنتجات' },
    { id: 'category-images', bucket: 'category-images', prefix: 'categories/', label: 'صور الأقسام' },
  ]

  useEffect(() => setDraft(settings), [settings])

  useEffect(() => {
    if (tab === 'coupons') navigate('/admin/coupons', { replace: true })
    else if (tab === 'promotions') navigate('/admin/promotions', { replace: true })
  }, [tab, navigate])

  const visibleSettingsTabs = useMemo(() => {
    const permForTab: Record<SettingsTabId, Parameters<typeof hasPermission>[1]> = {
      general: 'manage_settings',
      communication: 'manage_settings',
      shipping: 'manage_settings',
      storage: 'manage_settings',
      payment: 'manage_payment_settings',
      currencies: 'manage_payment_settings',
      signature: 'manage_signature',
      backup: 'manage_backup',
    }
    const filtered = SETTINGS_TABS.filter(item => hasPermission(user, permForTab[item.id]))
    return filtered.length > 0 ? filtered : SETTINGS_TABS
  }, [user])

  // Determine active tab from URL param or default to first allowed tab
  const isValidTab = (t?: string): t is SettingsTabId =>
    Boolean(t && visibleSettingsTabs.some(item => item.id === t))

  const activeTab: SettingsTabId = isValidTab(tab) ? tab : visibleSettingsTabs[0].id

  const refreshStorageFiles = useCallback(async () => {
    setLoadingStorageFiles(true)
    try {
      const discovered = await listStorageBuckets()
      const knownLabels: Record<string, string> = {
        'payment-receipts': 'صور إشعارات الدفع',
        'product-images': 'صور المنتجات',
        'category-images': 'صور الأقسام',
      }
      const discoveredNames = new Set(discovered.map(bucket => bucket.id))
      // Keep known buckets split by their managed folders. This prevents a
      // root-level product-images action from accidentally deleting receipts,
      // promotions, and product images together.
      const knownConfigs = DEFAULT_STORAGE_BUCKETS.filter(item => discoveredNames.has(item.bucket))
      const discoveredBuckets = discovered
        .filter(bucket => !knownLabels[bucket.id])
        .map((bucket: StorageBucketEntry) => ({
          id: bucket.id,
          bucket: bucket.id,
          prefix: '',
          label: 'ملفات إضافية',
        }))
      const configs = discovered.length > 0 ? [...knownConfigs, ...discoveredBuckets] : DEFAULT_STORAGE_BUCKETS
      setStorageBuckets(configs)
      const entries = await Promise.all(configs.map(async bucket => [bucket.id, await listStorageFiles(bucket.bucket, bucket.prefix)] as const))
      setStorageFiles(Object.fromEntries(entries))
    } catch (error) {
      console.error('Storage files error:', error)
      notify('تعذر قراءة ملفات المتجر. تحقق من الصلاحيات وحاول مجدداً.', 'error')
    } finally {
      setLoadingStorageFiles(false)
    }
  }, [notify])

  const refreshStoreUsage = useCallback(async () => {
    setLoadingStoreUsage(true)
    try {
      const [snapshot] = await Promise.all([getStoreUsage(), refreshStorageFiles()])
      setStoreUsage(snapshot)
    } catch (error) {
      console.error('Store usage error:', error)
      notify('تعذر قراءة مساحة البيانات والملفات. تحقق من الصلاحيات وحاول مجدداً.', 'error')
    } finally {
      setLoadingStoreUsage(false)
    }
  }, [notify, refreshStorageFiles])

  function switchTab(nextTab: SettingsTabId) {
    navigate(`/admin/settings/${nextTab}`)
  }

  const currentTabIndex = SETTINGS_TABS.findIndex(t => t.id === activeTab)
  const nextTabInfo = currentTabIndex < SETTINGS_TABS.length - 1 ? SETTINGS_TABS[currentTabIndex + 1] : null
  const prevTabInfo = currentTabIndex > 0 ? SETTINGS_TABS[currentTabIndex - 1] : null

  // Check if draft has unsaved changes compared to saved settings
  const hasUnsavedChanges = JSON.stringify(draft) !== JSON.stringify(settings)

  const usdPreviewRate = Number(draft.usdRate) > 0 ? Number(draft.usdRate) : DEFAULT_SITE_SETTINGS.usdRate
  const eurPreviewRate = Number(draft.eurRate) > 0 ? Number(draft.eurRate) : DEFAULT_SITE_SETTINGS.eurRate

  const field = (key: keyof SiteSettings, value: string | number | boolean) =>
    setDraft(current => ({ ...current, [key]: value }))
  const socialField = (key: keyof SiteSettings['socialLinks'], value: string) =>
    setDraft(current => ({ ...current, socialLinks: { ...current.socialLinks, [key]: value } }))

  // Signature helpers
  const signature: InvoiceSignature = draft.invoiceSignature ?? {}
  const hasSignature = Boolean(signature.drawing || signature.image)

  const handleUpdateSignature = (patch: Partial<InvoiceSignature>) => {
    setDraft(current => ({
      ...current,
      invoiceSignature: {
        ...(current.invoiceSignature ?? {}),
        ...patch,
      },
    }))
  }

  const handleUploadSignatureImage = async (file: File) => {
    try {
      const dataUrl = await readSignatureImage(file)
      handleUpdateSignature({ image: dataUrl })
      notify('تمت معالجة صورة التوقيع/الختم بنجاح.')
    } catch (err) {
      notify((err as Error).message || 'تعذر معالجة صورة التوقيع', 'error')
    }
  }

  const handleClearAllSignature = () => {
    setDraft(current => ({
      ...current,
      invoiceSignature: {},
    }))
    clearSavedSignature()
    notify('تم مسح التوقيع والختم. اضغط «حفظ التغييرات» لتأكيد الحذف نهائياً.')
  }
  const [isAddPresetOpen, setIsAddPresetOpen] = useState(false)

  // Detect if any payment method in draft has corrupted encoding
  const hasCorruptedPaymentNames = useMemo(() => {
    return draft.paymentMethods.some(
      m => isCorruptedEncoding(m.label) || isCorruptedEncoding(m.accountName)
    )
  }, [draft.paymentMethods])

  const repairCorruptedPaymentMethods = () => {
    setDraft(current => ({
      ...current,
      paymentMethods: sanitizePaymentMethods(current.paymentMethods),
    }))
    notify('تم إصلاح النصوص التالفة في طرق الدفع بنجاح. اضغط "حفظ التغييرات" لتثبيتها.', 'success')
  }

  const paymentField = (id: string, patch: Partial<PaymentMethod>) =>
    setDraft(current => ({
      ...current,
      paymentMethods: current.paymentMethods.map(method => method.id === id ? { ...method, ...patch } : method),
    }))

  const addPaymentMethod = (preset?: Partial<PaymentPreset>) => {
    const newMethod = createNewPaymentMethod(preset)
    setDraft(current => ({
      ...current,
      paymentMethods: [...current.paymentMethods, newMethod],
    }))
    setIsAddPresetOpen(false)
    notify(`تمت إضافة «${newMethod.label}» إلى طرق الدفع. يمكنك تعديل بياناتها وتفعيلها.`, 'success')
  }

  const deletePaymentMethod = (id: string) => {
    const target = draft.paymentMethods.find(m => m.id === id)
    if (draft.paymentMethods.length <= 1) {
      notify('يجب الإبقاء على طريقة دفع واحدة على الأقل في المتجر.', 'error')
      return
    }
    setDraft(current => ({
      ...current,
      paymentMethods: current.paymentMethods.filter(m => m.id !== id),
    }))
    notify(`تم حذف طريقة الدفع «${target?.label || ''}». احفظ التغييرات لتأكيد الحذف.`, 'success')
  }

  const movePaymentMethod = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= draft.paymentMethods.length) return
    const updated = [...draft.paymentMethods]
    const [moved] = updated.splice(index, 1)
    updated.splice(targetIndex, 0, moved)
    setDraft(current => ({ ...current, paymentMethods: updated }))
  }

  const resetPaymentMethods = () => {
    if (window.confirm('هل تريد استعادة قائمة طرق الدفع الافتراضية؟ سيتم استبدال القائمة الحالية.')) {
      setDraft(current => ({
        ...current,
        paymentMethods: [...DEFAULT_SITE_SETTINGS.paymentMethods],
      }))
      notify('تمت استعادة طرق الدفع الافتراضية. اضغط "حفظ التغييرات" للاعتماد.')
    }
  }

  function addDeliveryCity() {
    const city = cityInput.trim()
    if (!city) return
    if (draft.deliveryCities.some(c => c.name.toLowerCase() === city.toLowerCase())) {
      notify(`المدينة "${city}" مضافة بالفعل مسبقاً.`, 'error')
      return
    }
    setDraft(current => ({
      ...current,
      deliveryCities: [...current.deliveryCities, { name: city, fee: Math.max(0, Number(cityFeeInput) || 0) }],
    }))
    setCityInput('')
    setCityFeeInput('0')
  }

  function removeDeliveryCity(index: number) {
    const cityName = draft.deliveryCities[index]?.name
    setDraft(current => ({
      ...current,
      deliveryCities: current.deliveryCities.filter((_, i) => i !== index),
    }))
    if (editingCityIndex === index) {
      setEditingCityIndex(null)
      setEditingCityValue('')
    }
    notify(`تم حذف "${cityName}" من مدن التوصيل.`)
  }

  function startEditingCity(index: number, currentName: string) {
    setEditingCityIndex(index)
    setEditingCityValue(currentName)
  }

  function saveEditingCity(index: number) {
    const trimmed = editingCityValue.trim()
    if (!trimmed) {
      notify('يرجى إدخال اسم المدينة.', 'error')
      return
    }
    const exists = draft.deliveryCities.some((c, i) => i !== index && c.name.toLowerCase() === trimmed.toLowerCase())
    if (exists) {
      notify(`المدينة "${trimmed}" مضافة بالفعل في القائمة.`, 'error')
      return
    }
    setDraft(current => {
      const list = [...current.deliveryCities]
      list[index] = { ...list[index], name: trimmed }
      return { ...current, deliveryCities: list }
    })
    setEditingCityIndex(null)
    setEditingCityValue('')
    notify(`تم تعديل اسم المدينة بنجاح إلى "${trimmed}".`)
  }

  function cancelEditingCity() {
    setEditingCityIndex(null)
    setEditingCityValue('')
  }

  function updateDeliveryCityFee(index: number, value: string) {
    const fee = Math.max(0, Number(value) || 0)
    setDraft(current => {
      const list = [...current.deliveryCities]
      list[index] = { ...list[index], fee }
      return { ...current, deliveryCities: list }
    })
  }

  function moveDeliveryCity(index: number, direction: 'up' | 'down') {
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= draft.deliveryCities.length) return
    setDraft(current => {
      const list = [...current.deliveryCities]
      const temp = list[index]
      list[index] = list[targetIndex]
      list[targetIndex] = temp
      return { ...current, deliveryCities: list }
    })
    if (editingCityIndex === index) {
      setEditingCityIndex(targetIndex)
    } else if (editingCityIndex === targetIndex) {
      setEditingCityIndex(index)
    }
  }

  function resetDeliveryCitiesToDefault() {
    setDraft(current => ({
      ...current,
      deliveryCities: [...DEFAULT_SITE_SETTINGS.deliveryCities],
    }))
    setEditingCityIndex(null)
    setEditingCityValue('')
    notify('تمت استعادة قائمة المدن الافتراضية بنجاح.')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const socialLinks = Object.fromEntries(
      Object.entries(draft.socialLinks).map(([platform, url]) => [platform, url.trim()])
    ) as SiteSettings['socialLinks']

    const invalidSocialLink = Object.values(socialLinks).find(url => {
      if (!url) return false
      try {
        const parsed = new URL(url)
        return parsed.protocol !== 'https:' && parsed.protocol !== 'http:'
      } catch {
        return true
      }
    })
    if (invalidSocialLink) {
      switchTab('communication')
      notify('أدخل رابطاً كاملاً وآمناً يبدأ بـ https:// أو http:// لحسابات التواصل.', 'error')
      return
    }

    const paymentMethods = draft.paymentMethods.map(method => ({
      ...method,
      label: (method.label || '').trim() || 'طريقة دفع',
      accountName: (method.accountName ?? '').trim(),
      accountNumber: (method.accountNumber ?? '').trim(),
      iban: (method.iban ?? '').trim(),
      branch: (method.branch ?? '').trim(),
      instructions: (method.instructions ?? method.details ?? '').trim(),
      paymentLink: (method.paymentLink ?? '').trim(),
      details: (method.instructions ?? method.details ?? '').trim(),
    }))

    if (!paymentMethods.some(method => method.enabled)) {
      switchTab('payment')
      notify('يرجى تفعيل طريقة دفع واحدة على الأقل قبل حفظ الإعدادات.', 'error')
      return
    }

    const invalidPaymentMethod = paymentMethods.find(method => {
      if (!method.enabled) return false
      if (method.paymentLink) {
        try {
          const parsed = new URL(method.paymentLink)
          if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return true
        } catch {
          return true
        }
      }
      const isBank = method.type === 'bank' || method.id === 'bank_palestine'
      const isCustom = method.type === 'custom' || method.id === 'other'
      if (isCustom) return !method.instructions && !method.details
      if (isBank) {
        return !method.accountName || (!method.accountNumber && !method.iban)
      }
      return !method.accountNumber && !method.accountName
    })
    if (invalidPaymentMethod) {
      switchTab('payment')
      const label = invalidPaymentMethod.label || 'طريقة الدفع'
      notify(`أضف بيانات الدفع المطلوبة للبند «${label}» قبل تفعيله.`, 'error')
      return
    }

    const normalized = {
      ...draft,
      whatsappNumber: draft.whatsappNumber.replace(/[^0-9]/g, ''),
      deliveryCities: draft.deliveryCities.map(city => ({ name: city.name.trim(), fee: Math.max(0, Number(city.fee) || 0) })).filter(city => city.name),
      paymentMethods,
      socialLinks,
    }

    if (!Number.isFinite(normalized.usdRate) || normalized.usdRate <= 0 || !Number.isFinite(normalized.eurRate) || normalized.eurRate <= 0) {
      switchTab('currencies')
      notify('أدخل سعر صرف صحيحاً وأكبر من صفر للدولار واليورو.', 'error')
      return
    }

    if (normalized.orderRouting === 'whatsapp' && !normalized.whatsappNumber) {
      switchTab('communication')
      notify('أدخل رقم واتساب بصيغة دولية قبل تفعيل التحويل إلى واتساب.', 'error')
      return
    }

    setSaving(true)
    try {
      await onSave(normalized)
      if (normalized.invoiceSignature && (normalized.invoiceSignature.drawing || normalized.invoiceSignature.image)) {
        saveSignatureToStorage(normalized.invoiceSignature)
      } else {
        clearSavedSignature()
      }
      notify('تم حفظ إعدادات المتجر وتطبيقها فوراً على واجهة المتجر بنجاح.')
    } catch (error) {
      const code = (error as { code?: string }).code
      notify(
        code === 'permission-denied'
          ? 'تم رفض الحفظ. تحقق من تسجيل الدخول بحساب الإدارة.'
          : 'تعذر حفظ الإعدادات. تحقق من الاتصال وحاول مجدداً.',
        'error'
      )
    } finally {
      setSaving(false)
    }
  }

  // ── Backup: export all 16 Supabase tables to JSON with live tracking ───────
  async function handleBackup() {
    setBackingUp(true)
    setRestorePreview(null)
    try {
      const performedBy = user?.name || 'المدير'
      const { entry, blob, fileName, excelBlob, excelFileName } = await runFullBackup(performedBy, setBackupProgress)
      setBackupHistory(readBackupHistory())

      let savedToFolder = false
      if (backupDirectoryHandle) {
        try {
          await saveBackupBlobToDirectory(backupDirectoryHandle, blob, fileName)
          await saveBackupBlobToDirectory(backupDirectoryHandle, excelBlob, excelFileName)
          savedToFolder = true
        } catch (error) {
          console.warn('Could not save backup to selected folder; falling back to downloads.', error)
          setBackupDirectoryHandle(null)
        }
      }
      if (!savedToFolder) {
        downloadBackupBlob(blob, fileName)
        downloadBackupBlob(excelBlob, excelFileName)
      }

      if (entry.status === 'success') {
        notify(`✅ تم حفظ النسخة الاحتياطية الشاملة (${entry.totalRows} سجل من ${entry.tablesCount} جدول)${savedToFolder ? ' داخل المجلد المختار.' : '.'}`)
      } else {
        notify(`⚠️ تم تنزيل النسخة الاحتياطية (${entry.totalRows} سجل) مع تعذر: ${entry.failedTables.join('، ')}`, 'error')
      }
    } catch (err) {
      console.error('Backup error:', err)
      notify('❌ تعذر إنشاء النسخة الاحتياطية. تحقق من الاتصال وحاول مجدداً.', 'error')
    } finally {
      setBackingUp(false)
    }
  }

  function downloadBackupBlob(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  async function saveBackupBlobToDirectory(directoryHandle: any, blob: Blob, fileName: string) {
    const permission = await directoryHandle.queryPermission?.({ mode: 'readwrite' })
    if (permission !== 'granted') {
      const requested = await directoryHandle.requestPermission?.({ mode: 'readwrite' })
      if (requested !== 'granted') throw new Error('BACKUP_FOLDER_PERMISSION_DENIED')
    }
    const fileHandle = await directoryHandle.getFileHandle(fileName, { create: true })
    const writable = await fileHandle.createWritable()
    await writable.write(blob)
    await writable.close()
  }

  async function chooseBackupDirectory() {
    if (typeof window.showDirectoryPicker !== 'function') {
      notify('هذا المتصفح لا يدعم الحفظ المباشر داخل مجلد. استخدم Chrome أو Edge حديثاً.', 'error')
      return
    }
    try {
      const directoryHandle = await window.showDirectoryPicker({ id: 'borno-backups', mode: 'readwrite' })
      setBackupDirectoryHandle(directoryHandle)
      notify('تم اختيار مجلد النسخ الاحتياطية. ستُحفظ النسخ القادمة داخله.')
    } catch (error: any) {
      if (error?.name !== 'AbortError') notify('تعذر اختيار مجلد النسخ الاحتياطية.', 'error')
    }
  }

  // ── Restore Step 1: parse JSON & show preview before applying ──────────────
  async function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    if (!file.name.endsWith('.json')) {
      notify('يُرجى اختيار ملف .json صادر من نظام النسخ الاحتياطي.', 'error')
      return
    }

    try {
      const preview = await parseBackupFile(file)
      if (preview.tables.length === 0) {
        notify('الملف لا يحتوي على جداول معروفة للاستعادة.', 'error')
        return
      }
      setRestorePreview(preview)
      setBackupProgress([])
    } catch {
      notify('الملف المختار تالف أو غير صالح. تأكد من الملف وأعد المحاولة.', 'error')
    }
  }

  // ── Restore Step 2: execute restore with live per-table tracking ───────────
  async function confirmRestore() {
    if (!restorePreview) return
    setRestoring(true)
    try {
      const performedBy = user?.name || 'المدير'
      const entry = await runFullRestore(restorePreview, performedBy, setBackupProgress)
      setBackupHistory(readBackupHistory())
      setRestorePreview(null)

      if (entry.status === 'success') {
        notify(`✅ تمت استعادة ${entry.totalRows} سجل عبر ${entry.tablesCount} جدول بنجاح! يُنصح بتحديث الصفحة.`)
      } else {
        notify(`⚠️ تمت الاستعادة الجزئية (${entry.totalRows} سجل) — تعذر: ${entry.failedTables.join('، ')}`, 'error')
      }
    } catch (err) {
      console.error('Restore error:', err)
      notify('❌ تعذرت الاستعادة — تحقق من الاتصال والصلاحيات.', 'error')
    } finally {
      setRestoring(false)
    }
  }

  async function handleInitializeStore() {
    if (initializing || backingUp || restoring) return
    setInitializePhrase('')
    setInitializeConfirmOpen(true)
  }

  async function confirmClearVisits() {
    if (clearingVisits) return
    setClearingVisits(true)
    try {
      await supabaseRequest('visits', { method: 'DELETE' }, '?id=not.is.null')
      localStorage.removeItem('mz_real_store_visits_v1')
      sessionStorage.removeItem('mz_visited_session_pages')
      setClearVisitsConfirmOpen(false)
      notify('تم تصفير الزيارات والإحصائيات فقط بنجاح.', 'success')
    } catch (error) {
      console.error('Clear analytics visits error:', error)
      notify('تعذر تصفير الزيارات. لم يتم تغيير أي بيانات.', 'error')
    } finally {
      setClearingVisits(false)
    }
  }

  async function deleteStorageFilesAndVerify(bucket: string, prefix: string, files: StorageFileEntry[]) {
    if (files.length === 0) return []
    try {
      await deleteStorageFiles(bucket, files.map(file => file.name))
    } catch (error) {
      // Some Storage versions reject a batch containing one stale object.
      // Continue with individual deletion so one file cannot block the rest.
      console.warn('Batch storage deletion failed; retrying individually.', error)
    }
    await new Promise(resolve => window.setTimeout(resolve, 400))
    let remaining = await listStorageFiles(bucket, prefix)
    for (const file of remaining) {
      try {
        await deleteStorageObject(bucket, file.name)
      } catch (error) {
        console.warn(`Could not delete storage object ${bucket}/${file.name}`, error)
      }
    }
    await new Promise(resolve => window.setTimeout(resolve, 400))
    remaining = await listStorageFiles(bucket, prefix)
    return remaining
  }

  async function confirmInitializeStore() {
    if (initializePhrase.trim() !== 'تهيئة') {
      notify('اكتب كلمة «تهيئة» حرفياً للتأكيد.', 'error')
      return
    }
    setInitializing(true)
    setBackingUp(true)
    try {
      const performedBy = user?.name || 'المدير'
      const backup = await runFullBackup(performedBy, setBackupProgress)
      setBackupHistory(readBackupHistory())

      if (backup.entry.status !== 'success') {
        throw new Error(`تعذر نسخ جميع الجداول: ${backup.entry.failedTables.join('، ')}`)
      }

      const download = (blob: Blob, fileName: string) => {
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = fileName
        document.body.appendChild(anchor)
        anchor.click()
        document.body.removeChild(anchor)
        URL.revokeObjectURL(url)
      }
      let savedInitializeBackupToFolder = false
      if (backupDirectoryHandle) {
        try {
          await saveBackupBlobToDirectory(backupDirectoryHandle, backup.blob, backup.fileName)
          await saveBackupBlobToDirectory(backupDirectoryHandle, backup.excelBlob, backup.excelFileName)
          savedInitializeBackupToFolder = true
        } catch (error) {
          console.warn('Could not save initialization backup to selected folder.', error)
          setBackupDirectoryHandle(null)
        }
      }
      if (!savedInitializeBackupToFolder) {
        download(backup.blob, backup.fileName)
        download(backup.excelBlob, backup.excelFileName)
      }

      // Storage files must be removed through the Storage API, not SQL.
      // SQL deletes metadata only and can leave orphaned physical objects.
      let deletedStorageFiles = 0
      const bucketsToClear = storageBuckets.length > 0 ? storageBuckets : DEFAULT_STORAGE_BUCKETS
      for (const bucket of bucketsToClear) {
        const files = await listStorageFiles(bucket.bucket, bucket.prefix)
        if (files.length === 0) continue
        const remaining = await deleteStorageFilesAndVerify(bucket.bucket, bucket.prefix, files)
        if (remaining.length > 0) throw new Error(`تعذر حذف ${remaining.length} ملفًا من «${bucket.label}». تحقق من صلاحيات Storage.`)
        deletedStorageFiles += files.length
      }

      await initializeStoreData()
      clearStoreCaches()
      setBackupProgress([])
      setRestorePreview(null)
      setInitializeConfirmOpen(false)
      setInitializePhrase('')
      notify(`تم حفظ نسختي JSON وExcel${savedInitializeBackupToFolder ? ' داخل المجلد المختار' : ''} وحذف ${deletedStorageFiles.toLocaleString('ar-EG')} ملفًا ثم تمت تهيئة المتجر بنجاح.`, 'success')
      window.setTimeout(() => window.location.reload(), 1200)
    } catch (err) {
      console.error('Store initialization error:', err)
      const message = err instanceof Error ? err.message : String(err || '')
        notify(message ? `تعذرت تهيئة المتجر: ${message}` : 'تعذرت تهيئة المتجر. تحقق من الاتصال والصلاحيات ثم حاول مجدداً.', 'error')
    } finally {
      setBackingUp(false)
      setInitializing(false)
    }
  }

  async function confirmStorageBucketDelete() {
    if (!storageDeleteTarget) return
    const target = storageDeleteTarget
    const files = storageFiles[target.id] || []
    setLoadingStorageFiles(true)
    try {
      if (files.length === 0) throw new Error('لم يتم العثور على ملفات حالية في هذا المسار.')
      const remaining = await deleteStorageFilesAndVerify(target.bucket, target.prefix || '', files)
      if (remaining.length > 0) throw new Error(`بقي ${remaining.length} ملفًا بعد محاولة الحذف. تحقق من الصلاحيات.`)
      setStorageFiles(current => ({ ...current, [target.id]: [] }))
      setStorageDeleteTarget(null)
      notify(`تم حذف ${files.length.toLocaleString('ar-EG')} ملفًا من «${target.label}» والتحقق من اختفائها فعليًا.`, 'success')
      const snapshot = await getStoreUsage()
      setStoreUsage(snapshot)
    } catch (error) {
      console.error('Storage delete error:', error)
      notify(error instanceof Error ? `تعذر حذف ملفات ${target.label}: ${error.message}` : `تعذر حذف ملفات ${target.label}.`, 'error')
    } finally {
      setLoadingStorageFiles(false)
    }
  }

  const currentTab = SETTINGS_TABS.find(t => t.id === activeTab) || SETTINGS_TABS[0]

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in pb-12">

      {/* ════════════════════════════════════════════
          PAGE HEADER & QUICK STATUS
         ════════════════════════════════════════════ */}
      <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-xs">
        <div>
          <div className="eyebrow mb-1.5 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#B2456E]" />
            <span>لوحة التحكم • إعدادات وتخصيص المتجر</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
            إعدادات متجر فيولا
          </h1>
          <p className="text-xs text-[#855A6B] m-0 mt-1 max-w-xl leading-relaxed">
            {currentTab.description}
          </p>
        </div>

        {/* Status badges */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${draft.ordersEnabled !== false
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
              : 'bg-amber-50 text-amber-900 border border-amber-300'
            }`}>
            <span className={`w-2 h-2 rounded-full ${draft.ordersEnabled !== false ? 'bg-emerald-600 animate-pulse' : 'bg-amber-600'}`} />
            <span>{draft.ordersEnabled !== false ? 'الطلبات مفعّلة' : 'الطلبات متوقفة'}</span>
          </span>

          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${draft.freeShippingEnabled === false
              ? 'bg-amber-50 text-amber-900 border-amber-300'
              : 'bg-[#FBF5F6] text-[#B2456E] border-[#EED5DF]'
            }`}>
            <Truck className="w-3 h-3" />
            <span>
              {draft.freeShippingEnabled === false
                ? 'الشحن المجاني: متوقف'
                : draft.freeShippingThreshold === 0
                  ? 'شحن مجاني: لكل الطلبات'
                  : `شحن مجاني: ${draft.freeShippingThreshold} ₪`}
            </span>
          </span>

          {hasUnsavedChanges && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-300 animate-pulse">
              <AlertCircle className="w-3 h-3 text-amber-700" />
              <span>تعديلات غير محفوظة</span>
            </span>
          )}
        </div>
      </div>

      {/* ════════════════════════════════════════════
          HORIZONTAL CATEGORY TABS (INTERACTIVE CAROUSEL)
         ════════════════════════════════════════════ */}
      <InteractiveSettingsTabs
        tabs={visibleSettingsTabs}
        activeTab={activeTab}
        onSelectTab={switchTab}
      />

      {/* ════════════════════════════════════════════
          MAIN TAB CONTENT (FORM)
         ════════════════════════════════════════════ */}
      <form onSubmit={submit} className="space-y-6">

        {/* ── TAB 1: GENERAL & STORE INFO ── */}
        {activeTab === 'general' && (
          <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
            {/* Tab header */}
            <div className="flex items-center gap-3 pb-4 border-b border-[#EED5DF]">
              <div className="w-10 h-10 rounded-2xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  الإعدادات العامة وهيكل المتجر
                </h3>
                <p className="text-xs text-[#855A6B] m-0 mt-0.5">
                  تحكم بحالة استقبال الطلبات، واسم المتجر، وبيانات التواصل الأساسية التي تظهر في المتجر والفواتير.
                </p>
              </div>
            </div>

            {/* Orders Master Switch */}
            <div className={`p-4 sm:p-5 rounded-2xl border-2 transition-all ${draft.ordersEnabled !== false
                ? 'bg-emerald-500/10 border-emerald-500/25'
                : 'bg-amber-500/10 border-amber-500/40'
              }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-colors shadow-xs ${draft.ordersEnabled !== false ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                    }`}>
                    <Power className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-[#4F1B30] m-0">نظام استقبال وتأكيد الطلبات</h4>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${draft.ordersEnabled !== false
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                        }`}>
                        {draft.ordersEnabled !== false ? 'مفعّل ونشط' : 'متوقف مؤقتاً'}
                      </span>
                    </div>
                    <p className="text-xs text-[#855A6B] m-0 mt-1">
                      {draft.ordersEnabled !== false
                        ? 'الزبائن قادرون على إتمام وحفظ الطلبات عبر المتجر بصورة طبيعية.'
                        : 'استقبال الطلبات متوقف حالياً؛ سيظهر تنبيه لطيف للزبائن ويتم تعطيل زر إتمام الشراء.'}
                    </p>
                  </div>
                </div>

                {/* Toggle Switch */}
                <div className="flex items-center gap-3 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => field('ordersEnabled', draft.ordersEnabled === false ? true : false)}
                    className={`relative inline-flex h-8 w-15 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out p-0.5 ${draft.ordersEnabled !== false ? 'bg-emerald-600' : 'bg-stone-300'
                      }`}
                    role="switch"
                    aria-checked={draft.ordersEnabled !== false}
                  >
                    <span
                      className={`inline-block h-6.5 w-6.5 rounded-full bg-white shadow-md transform transition-transform duration-200 ${draft.ordersEnabled !== false ? 'ms-auto' : 'me-auto'
                        }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Inputs Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              {/* Store Name */}
              <div>
                <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5">
                  اسم المتجر
                </label>
                <input
                  required
                  value={draft.storeName}
                  onChange={e => field('storeName', e.target.value)}
                  placeholder="شركة فيولا للمنتجات الطبيعية"
                  className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all"
                />
              </div>

              {/* Contact Phone */}
              <div>
                <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#B2456E]" />
                  <span>رقم الهاتف المعتمد</span>
                </label>
                <input
                  value={draft.phone}
                  onChange={e => field('phone', e.target.value)}
                  placeholder="059xxxxxxx"
                  dir="ltr"
                  className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all text-left"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#B2456E]" />
                  <span>البريد الإلكتروني الرسمي</span>
                </label>
                <input
                  type="email"
                  value={draft.email}
                  onChange={e => field('email', e.target.value)}
                  placeholder="info@alborno-gifts.ps"
                  dir="ltr"
                  className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all text-left"
                />
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#B2456E]" />
                  <span>عنوان المشغل / المقر</span>
                </label>
                <input
                  value={draft.address}
                  onChange={e => field('address', e.target.value)}
                  placeholder="فلسطين — توصيل لجميع المحافظات"
                  className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#FBF5F6] border border-[#EED5DF] text-xs text-[#855A6B]">
              <Info className="w-4 h-4 text-[#B2456E] shrink-0 mt-0.5" />
              <span>تظهر هذه البيانات مباشرة في تذييل صفحات المتجر وصفحات تأكيد الطلب للزبائن.</span>
            </div>

            <SaveBar saving={saving} hasUnsavedChanges={hasUnsavedChanges} onReset={() => setDraft(settings)} nextTab={nextTabInfo} onNext={() => nextTabInfo && switchTab(nextTabInfo.id)} />
          </div>
        )}

        {/* ── TAB 2: SHIPPING & DELIVERY ── */}
        {activeTab === 'shipping' && (
          <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
            {/* Tab header */}
            <div className="flex items-center gap-3 pb-4 border-b border-[#EED5DF]">
              <div className="w-10 h-10 rounded-2xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  الشحن ومناطق التوصيل
                </h3>
                <p className="text-xs text-[#855A6B] m-0 mt-0.5">
                  حدّد شروط الشحن المجاني وقائمة المدن والمناطق وترتيبها في قائمة إتمام الطلب.
                </p>
              </div>
            </div>

            {/* In-store Pickup Service */}
            <div className={`p-4 sm:p-5 rounded-2xl border-2 transition-all ${draft.pickupEnabled !== false ? 'bg-violet-500/10 border-violet-500/25' : 'bg-[#FBF5F6]/60 border-[#EED5DF]'}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${draft.pickupEnabled !== false ? 'bg-violet-600 text-white' : 'bg-[#F7E3EA] text-[#855A6B]'}`}>
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-[#4F1B30] m-0">الاستلام من المعرض</h4>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${draft.pickupEnabled !== false ? 'bg-violet-50 text-violet-800 border border-violet-200' : 'bg-[#F7E3EA] text-[#855A6B]'}`}>
                        {draft.pickupEnabled !== false ? 'مفعّل' : 'متوقف'}
                      </span>
                    </div>
                    <p className="text-xs text-[#855A6B] m-0 mt-1 leading-relaxed">
                      {draft.pickupEnabled !== false ? 'يظهر خيار الاستلام من المعرض للزبون في آخر خطوة من الطلب مع تحديد الموعد.' : 'يُخفى خيار الاستلام من المعرض من المتجر وتصبح الطلبات بالتوصيل فقط.'}
                    </p>
                  </div>
                </div>
                <button type="button" onClick={() => field('pickupEnabled', draft.pickupEnabled === false)} className={`relative inline-flex h-8 w-15 shrink-0 rounded-full border-2 border-transparent p-0.5 cursor-pointer ${draft.pickupEnabled !== false ? 'bg-violet-600' : 'bg-[#334155]'}`} role="switch" aria-checked={draft.pickupEnabled !== false} aria-label="تفعيل أو إيقاف الاستلام من المعرض">
                  <span className={`inline-block h-6.5 w-6.5 rounded-full bg-white shadow-md ${draft.pickupEnabled !== false ? 'ms-auto' : 'me-auto'}`} />
                </button>
              </div>
            </div>

            {/* Free Shipping Service */}
            <div className={`p-4 sm:p-5 rounded-2xl border-2 transition-all ${draft.freeShippingEnabled !== false
                ? 'bg-emerald-500/10 border-emerald-500/25'
                : 'bg-[#FBF5F6]/60 border-[#EED5DF]'
              }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-colors shadow-xs ${draft.freeShippingEnabled !== false ? 'bg-emerald-600 text-white' : 'bg-[#F7E3EA] text-[#855A6B]'
                    }`}>
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-[#4F1B30] m-0">خدمة الشحن المجاني</h4>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${draft.freeShippingEnabled !== false
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-[#F7E3EA] text-[#855A6B]'
                        }`}>
                        {draft.freeShippingEnabled !== false ? 'مفعّلة' : 'متوقفة'}
                      </span>
                    </div>
                    <p className="text-xs text-[#855A6B] m-0 mt-1 leading-relaxed">
                      {draft.freeShippingEnabled !== false
                        ? 'يظهر للزبائن شريط تقدّم الشحن المجاني في المتجر والسلة، ويُحتسب الطلب المجاني حسب الحد أدناه.'
                        : 'لن يظهر شريط الشحن المجاني للزبائن، وستُحسب جميع الطلبات كشحن عادي.'}
                    </p>
                  </div>
                </div>

                {/* Toggle Switch */}
                <div className="flex items-center gap-3 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => field('freeShippingEnabled', draft.freeShippingEnabled === false)}
                    className={`relative inline-flex h-8 w-15 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out p-0.5 ${draft.freeShippingEnabled !== false ? 'bg-emerald-600' : 'bg-[#334155]'
                      }`}
                    role="switch"
                    aria-checked={draft.freeShippingEnabled !== false}
                    aria-label="تفعيل أو إيقاف خدمة الشحن المجاني"
                  >
                    <span
                      className={`inline-block h-6.5 w-6.5 rounded-full bg-white shadow-md transform transition-transform duration-200 ${draft.freeShippingEnabled !== false ? 'ms-auto' : 'me-auto'
                        }`}
                    />
                  </button>
                </div>
              </div>

              <div className={`mt-5 pt-4 border-t border-[#EED5DF]/70 space-y-2 transition-opacity ${draft.freeShippingEnabled !== false ? 'opacity-100' : 'opacity-55'
                }`}>
                <label htmlFor="free-shipping-threshold" className="block text-xs font-bold text-[#4F1B30]">
                  حد الشحن المجاني التلقائي (شيكل)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="free-shipping-threshold"
                    type="number"
                    min="0"
                    disabled={draft.freeShippingEnabled === false}
                    value={String(draft.freeShippingThreshold)}
                    onChange={e => field('freeShippingThreshold', Number(e.target.value) || 0)}
                    className="max-w-xs bg-white border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] transition-all font-bold disabled:cursor-not-allowed disabled:bg-[#FBF5F6] disabled:text-[#855A6B]"
                  />
                  <span className="text-xs text-[#855A6B]">شيكل</span>
                </div>
                <p className="text-[11px] text-[#855A6B] m-0 leading-relaxed">
                  {draft.freeShippingEnabled === false
                    ? 'الخدمة متوقفة حالياً ولن تُطبّق على الطلبات الجديدة. يمكنك إعادة تفعيلها في أي وقت دون فقدان الحد المحفوظ.'
                    : draft.freeShippingThreshold === 0
                      ? 'عند تعيين الحد على 0، يصبح الشحن مجانياً لجميع الطلبات.'
                      : 'يظهر شريط تلقائي يخبر الزبائن بالحد المتبقي للشحن المجاني في السلة لتشجيعهم على إكمال الشراء.'}
                </p>
              </div>
            </div>

            {/* Delivery Fees */}
            <div className={`p-4 sm:p-5 rounded-2xl border-2 ${draft.deliveryFeeEnabled ? 'bg-sky-500/10 border-sky-500/25' : 'bg-[#FBF5F6]/60 border-[#EED5DF]'}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5"><div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0"><Truck className="w-5 h-5" /></div><div><div className="flex items-center gap-2"><h4 className="text-sm font-bold text-[#4F1B30] m-0">رسوم التوصيل حسب المدينة</h4><span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-sky-200 text-sky-700">{draft.deliveryFeeEnabled ? 'مفعّلة' : 'متوقفة'}</span></div><p className="text-xs text-[#855A6B] m-0 mt-1">حدد سعرًا مختلفًا لكل مدينة، أو اترك السعر 0 للتوصيل المجاني.</p></div></div>
                <button type="button" onClick={() => field('deliveryFeeEnabled', !draft.deliveryFeeEnabled)} className={`relative inline-flex h-8 w-15 shrink-0 rounded-full border-2 border-transparent p-0.5 cursor-pointer ${draft.deliveryFeeEnabled ? 'bg-sky-600' : 'bg-[#334155]'}`} role="switch" aria-checked={Boolean(draft.deliveryFeeEnabled)}><span className={`inline-block h-6.5 w-6.5 rounded-full bg-white shadow-md ${draft.deliveryFeeEnabled ? 'ms-auto' : 'me-auto'}`} /></button>
              </div>
              <div className={`mt-4 pt-4 border-t border-[#EED5DF]/70 grid grid-cols-1 md:grid-cols-2 gap-3 ${draft.deliveryFeeEnabled ? '' : 'opacity-55'}`}>
                <label className="flex items-center gap-2 text-xs font-semibold text-[#4F1B30]"><input type="checkbox" checked={draft.deliveryFeeAddToInvoice !== false} onChange={e => field('deliveryFeeAddToInvoice', e.target.checked)} disabled={!draft.deliveryFeeEnabled} /> إضافة الرسوم إلى إجمالي الفاتورة</label>
                <label className="flex items-center gap-2 text-xs font-semibold text-[#4F1B30]"><input type="checkbox" checked={draft.deliveryFeeOnCashOnDelivery !== false} onChange={e => field('deliveryFeeOnCashOnDelivery', e.target.checked)} disabled={!draft.deliveryFeeEnabled} /> احتساب الرسوم عند الدفع عند الاستلام</label>
              </div>
            </div>

            {/* Delivery Cities Management */}
            <div className="space-y-4 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#B2456E]" />
                  <h4 className="font-serif text-base font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                    مدن ومناطق التوصيل
                  </h4>
                  <span className="text-xs bg-[#F7E3EA] text-[#B2456E] font-semibold px-2.5 py-0.5 rounded-full">
                    {draft.deliveryCities.length} مدينة
                  </span>
                </div>

                {draft.deliveryCities.length > 0 && (
                  <button
                    type="button"
                    onClick={resetDeliveryCitiesToDefault}
                    className="inline-flex items-center gap-1 text-[11px] text-[#855A6B] hover:text-[#B2456E] transition-colors cursor-pointer"
                    title="استعادة القائمة الافتراضية"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>استعادة المدن الافتراضية</span>
                  </button>
                )}
              </div>

              <p className="text-xs text-[#855A6B] m-0">
                تحكم في أسماء المدن وأسعار التوصيل وترتيب ظهورها للعميل في نافذة إتمام الطلب.
              </p>

              {/* Add City Input */}
              <div className="flex gap-2">
                <input
                  value={cityInput}
                  onChange={event => setCityInput(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      addDeliveryCity()
                    }
                  }}
                  placeholder="اسم مدينة أو منطقة جديدة (مثال: دير البلح — البلد)"
                  className="flex-1 bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all shadow-inner"
                />
                <input type="number" min="0" value={cityFeeInput} onChange={e => setCityFeeInput(e.target.value)} placeholder="السعر" disabled={!draft.deliveryFeeEnabled} className="w-24 bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] disabled:opacity-50" title="سعر التوصيل بالشيكل" />
                <button
                  type="button"
                  onClick={addDeliveryCity}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#B2456E] hover:bg-[#943459] active:scale-[0.98] px-4 py-2.5 text-xs font-bold text-white transition-all shadow-sm shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة</span>
                </button>
              </div>

              {/* Cities List */}
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {draft.deliveryCities.map((city, index) => {
                  const isEditing = editingCityIndex === index
                  const isFirst = index === 0
                  const isLast = index === draft.deliveryCities.length - 1

                  return (
                    <div
                      key={`${city.name}-${index}`}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-[#EED5DF] bg-[#FBF5F6] hover:bg-white transition-all shadow-xs group"
                    >
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        {/* Position Number */}
                        <span className="w-6 h-6 rounded-lg bg-[#EED5DF] text-[#B2456E] text-[11px] font-bold flex items-center justify-center shrink-0 select-none">
                          {index + 1}
                        </span>

                        {/* City Name or Edit Input */}
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <input
                              type="text"
                              value={editingCityValue}
                              onChange={e => setEditingCityValue(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  saveEditingCity(index)
                                } else if (e.key === 'Escape') {
                                  cancelEditingCity()
                                }
                              }}
                              autoFocus
                              className="w-full bg-white border border-[#B2456E] rounded-lg px-2.5 py-1 text-xs text-[#4F1B30] outline-none shadow-inner"
                            />
                            <button
                              type="button"
                              onClick={() => saveEditingCity(index)}
                              className="p-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                              title="حفظ التعديل (Enter)"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditingCity}
                              className="p-1 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 transition-colors cursor-pointer"
                              title="إلغاء التعديل (Esc)"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0"><span className="text-xs font-medium text-[#4F1B30] truncate">{city.name}</span><input type="number" min="0" value={city.fee} onChange={e => updateDeliveryCityFee(index, e.target.value)} disabled={!draft.deliveryFeeEnabled} className="w-20 bg-white border border-[#EED5DF] rounded-lg px-2 py-1 text-[10px] text-[#4F1B30] outline-none focus:border-[#B2456E] disabled:opacity-50" aria-label={`سعر توصيل ${city.name}`} /><span className="text-[10px] text-[#855A6B]">₪</span></div>
                        )}
                      </div>

                      {/* Actions: Move Up, Move Down, Edit, Delete */}
                      {!isEditing && (
                        <div className="flex items-center gap-1 shrink-0">
                          {/* Move Up */}
                          <button
                            type="button"
                            disabled={isFirst}
                            onClick={() => moveDeliveryCity(index, 'up')}
                            className={`p-1.5 rounded-lg border border-transparent transition-all cursor-pointer ${isFirst
                                ? 'text-gray-300 cursor-not-allowed'
                                : 'text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] active:scale-95'
                              }`}
                            title="تحريك لأعلى"
                            aria-label={`تحريك ${city.name} لأعلى`}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>

                          {/* Move Down */}
                          <button
                            type="button"
                            disabled={isLast}
                            onClick={() => moveDeliveryCity(index, 'down')}
                            className={`p-1.5 rounded-lg border border-transparent transition-all cursor-pointer ${isLast
                                ? 'text-gray-300 cursor-not-allowed'
                                : 'text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] active:scale-95'
                              }`}
                            title="تحريك لأسفل"
                            aria-label={`تحريك ${city.name} لأسفل`}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>

                          {/* Edit Button */}
                          <button
                            type="button"
                            onClick={() => startEditingCity(index, city.name)}
                            className="p-1.5 rounded-lg text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] active:scale-95 transition-all cursor-pointer"
                            title="تعديل اسم المدينة"
                            aria-label={`تعديل اسم ${city.name}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Button */}
                          <button
                            type="button"
                            onClick={() => removeDeliveryCity(index)}
                            className="p-1.5 rounded-lg text-[#855A6B] hover:text-red-400 hover:bg-red-500/10 active:scale-95 transition-all cursor-pointer"
                            title="حذف المدينة"
                            aria-label={`حذف ${city.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}

                {draft.deliveryCities.length === 0 && (
                  <div className="text-center py-6 px-4 rounded-xl border border-dashed border-[#EED5DF] bg-[#FBF5F6]">
                    <p className="text-xs text-[#855A6B] mb-2">لم تُضف أي مدن بعد في قائمة التوصيل.</p>
                    <button
                      type="button"
                      onClick={resetDeliveryCitiesToDefault}
                      className="inline-flex items-center gap-1.5 text-xs text-[#B2456E] hover:underline font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة المدن الافتراضية</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <SaveBar saving={saving} hasUnsavedChanges={hasUnsavedChanges} onReset={() => setDraft(settings)} prevTab={prevTabInfo} onPrev={() => prevTabInfo && switchTab(prevTabInfo.id)} nextTab={nextTabInfo} onNext={() => nextTabInfo && switchTab(nextTabInfo.id)} />
          </div>
        )}

        {/* ── TAB 3: PAYMENT METHODS ── */}
        {activeTab === 'payment' && (
          <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
            {/* Tab header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EED5DF]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                    طرق الدفع والمحافظ البنكية
                  </h3>
                  <p className="text-xs text-[#855A6B] m-0 mt-0.5">
                    تحكم كامل بإضافة، تعديل وحذف المحافظ الإلكترونية والحسابات البنكية وكاش الاستلام.
                  </p>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsAddPresetOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#B2456E] hover:bg-[#943459] text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة محفظة أو بنك جديد</span>
                </button>
                <button
                  type="button"
                  onClick={resetPaymentMethods}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F7E3EA] border border-[#EED5DF] text-[#855A6B] hover:text-[#4F1B30] text-xs font-semibold hover:border-slate-600 transition-all cursor-pointer"
                  title="استعادة الطرق الافتراضية"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">استعادة الافتراضي</span>
                </button>
              </div>
            </div>

            {/* Alert banner if corrupted encoding is detected */}
            {hasCorruptedPaymentNames && (
              <div className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-amber-300 bg-amber-50 text-amber-950 text-xs">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-5 h-5 text-amber-700 shrink-0" />
                  <div>
                    <p className="font-bold m-0">تم رصد نصوص تالفة (علامات استفهام ???) في أسماء المحافظ</p>
                    <p className="text-[11px] text-amber-800 m-0 mt-0.5">يمكنك الضغط على الزر لإصلاح الأسماء تلقائياً باللغة العربية السليمة.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={repairCorruptedPaymentMethods}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 transition-colors shrink-0 cursor-pointer shadow-sm"
                >
                  إصلاح الأسماء الآن
                </button>
              </div>
            )}

            {/* Payment methods cards grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {draft.paymentMethods.map((method, index) => (
                <PaymentMethodEditor
                  key={method.id}
                  method={method}
                  index={index}
                  totalCount={draft.paymentMethods.length}
                  onToggle={enabled => paymentField(method.id, { enabled })}
                  onFieldChange={(key, value) => paymentField(method.id, { [key]: value })}
                  onDelete={() => deletePaymentMethod(method.id)}
                  onMove={dir => movePaymentMethod(index, dir)}
                />
              ))}
            </div>

            {draft.paymentMethods.length === 0 && (
              <div className="text-center py-12 border border-dashed border-[#EED5DF] rounded-2xl p-6">
                <p className="text-sm text-[#855A6B] m-0 mb-3">لم يتم ضبط أي طريقة دفع بعد.</p>
                <button
                  type="button"
                  onClick={() => setIsAddPresetOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#B2456E] text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  إضافة طريقة دفع الآن
                </button>
              </div>
            )}

            <SaveBar saving={saving} hasUnsavedChanges={hasUnsavedChanges} onReset={() => setDraft(settings)} prevTab={prevTabInfo} onPrev={() => prevTabInfo && switchTab(prevTabInfo.id)} nextTab={nextTabInfo} onNext={() => nextTabInfo && switchTab(nextTabInfo.id)} />
          </div>
        )}

        {/* ── TAB 4: COMMUNICATION & ORDER ROUTING ── */}
        {activeTab === 'communication' && (
          <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
            {/* Tab header */}
            <div className="flex items-center gap-3 pb-4 border-b border-[#EED5DF]">
              <div className="w-10 h-10 rounded-2xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  التواصل وتوجيه واستلام الطلبات
                </h3>
                <p className="text-xs text-[#855A6B] m-0 mt-0.5">
                  تحديد مسار إرسال الطلبات للعملاء (واتساب أو لوحة التحكم)، ورقم واتساب المعتمد، وحسابات التواصل الاجتماعي.
                </p>
              </div>
            </div>

            {/* Order Routing Choice */}
            <div>
              <h4 className="font-serif text-base font-bold text-[#4F1B30] m-0 mb-1" style={{ fontFamily: 'Cairo, sans-serif' }}>
                طريقة توجيه واستلام الطلبات
              </h4>
              <p className="text-xs text-[#855A6B] m-0 mb-4">
                في كلتا الحالتين يتم حفظ الطلب دائماً في قاعدة البيانات ولوحة التحكم لضمان عدم ضياع أي طلب.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Dashboard Routing */}
                <label
                  onClick={() => field('orderRouting', 'dashboard')}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col gap-2 ${draft.orderRouting === 'dashboard'
                      ? 'border-[#B2456E] bg-[#FBF5F6]'
                      : 'border-[#EED5DF] bg-white hover:border-[#B2456E]'
                    }`}
                >
                  <div className="flex items-center gap-2">
                    <LayoutDashboard className="w-5 h-5 text-[#B2456E]" />
                    <span className="font-bold text-sm text-[#4F1B30]">لوحة التحكم المباشرة</span>
                  </div>
                  <p className="text-xs text-[#855A6B] m-0 leading-relaxed">
                    يُسجل الطلب فوراً في قسم الطلبات باللوحة، مع إمكانية تحديث حالته والتواصل لاحقاً.
                  </p>
                </label>

                {/* WhatsApp Routing */}
                <label
                  onClick={() => field('orderRouting', 'whatsapp')}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col gap-2 ${draft.orderRouting === 'whatsapp'
                      ? 'border-emerald-600 bg-emerald-500/10'
                      : 'border-[#EED5DF] bg-white hover:border-emerald-500/200'
                    }`}
                >
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-5 h-5 text-emerald-400" />
                    <span className="font-bold text-sm text-[#4F1B30]">تحويل تلقائي إلى واتساب</span>
                  </div>
                  <p className="text-xs text-[#855A6B] m-0 leading-relaxed">
                    يُحفظ الطلب باللوحة، وتُفتح نافذة واتساب للعميل برسالة منسقة بأسماء القطع والإجمالي.
                  </p>
                </label>
              </div>
            </div>

            {/* WhatsApp Number for Orders */}
            <div className="p-4 sm:p-5 rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/60">
              <label className="block text-xs font-bold text-[#4F1B30] mb-1.5 flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-emerald-400" />
                <span>رقم واتساب المعتمد للطلبات والتواصل</span>
              </label>
              <input
                value={draft.whatsappNumber}
                onChange={e => field('whatsappNumber', e.target.value)}
                placeholder="970591234567 (أرقام دولية بلا +)"
                dir="ltr"
                className="max-w-md w-full bg-white border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] transition-all text-left font-mono"
              />
              <small className="block mt-1.5 text-[#855A6B] text-[11px]">
                صيغة دولية كاملة بدون مسافات أو علامة +، مثلاً: 970591234567
              </small>
            </div>

            {/* Social Media Links */}
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-4 h-4 text-[#B2456E]" />
                <h4 className="font-serif text-base font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  روابط منصات التواصل الاجتماعي
                </h4>
              </div>
              <p className="text-xs text-[#855A6B] m-0 mb-4">
                أضف رابط الحساب كاملاً. ستظهر الأيقونة تلقائياً في تذييل المتجر عند تعبئة الرابط.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <SocialLinkField icon={Camera} label="إنستغرام" placeholder="https://instagram.com/your-account" value={draft.socialLinks?.instagram ?? ''} onChange={value => socialField('instagram', value)} />
                <SocialLinkField icon={ThumbsUp} label="فيسبوك" placeholder="https://facebook.com/your-page" value={draft.socialLinks?.facebook ?? ''} onChange={value => socialField('facebook', value)} />
                <SocialLinkField icon={Music2} label="تيك توك" placeholder="https://tiktok.com/@your-account" value={draft.socialLinks?.tiktok ?? ''} onChange={value => socialField('tiktok', value)} />
              </div>
            </div>

            <SaveBar saving={saving} hasUnsavedChanges={hasUnsavedChanges} onReset={() => setDraft(settings)} prevTab={prevTabInfo} onPrev={() => prevTabInfo && switchTab(prevTabInfo.id)} nextTab={nextTabInfo} onNext={() => nextTabInfo && switchTab(nextTabInfo.id)} />
          </div>
        )}

        {/* ── TAB 5: CURRENCIES & EXCHANGE RATES ── */}
        {activeTab === 'currencies' && (
          <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
            {/* Tab header */}
            <div className="flex items-center gap-3 pb-4 border-b border-[#EED5DF]">
              <div className="w-10 h-10 rounded-2xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  أسعار صرف العملات المتعددة (مقابل الشيكل)
                </h3>
                <p className="text-xs text-[#855A6B] m-0 mt-0.5">
                  تحديد أسعار الصرف الحية للعملات الأجنبية لعرض الأسعار للعملاء من خارج فلسطين.
                </p>
              </div>
            </div>

            <p className="text-xs text-[#855A6B] m-0 leading-relaxed">
              أسعار المنتجات والإجماليات الأساسية تُحفظ وتُدار بالشيكل. يغيّر هذا الإعداد قيمة العرض بالدولار أو اليورو فقط، وتُحفظ نسخة من العملة وسعر الصرف داخل كل طلب حتى لا تتغير مع تعديلات الأسعار لاحقاً.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* USD Rate */}
              <div className="p-5 rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/60 space-y-2">
                <label className="block text-xs font-bold text-[#4F1B30] flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <DollarSign className="w-4 h-4 text-emerald-400" />
                    <span>سعر صرف الدولار (USD)</span>
                  </span>
                  <span className="text-[11px] text-[#B2456E] font-semibold">1$ = كم شيكل؟</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    required
                    value={String(draft.usdRate ?? DEFAULT_SITE_SETTINGS.usdRate)}
                    onChange={e => field('usdRate', parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] transition-all font-bold"
                    placeholder={String(DEFAULT_SITE_SETTINGS.usdRate)}
                  />
                  <span className="absolute left-3.5 top-2.5 text-xs text-[#855A6B] font-medium">شيكل</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#EED5DF] text-[11px] text-[#855A6B] mt-2">
                  معاينة: قطعة بسعر 100 شيكل ستظهر للزبون بـ{' '}
                  <strong className="text-emerald-700 font-bold">
                    ${(100 / usdPreviewRate).toFixed(2)}
                  </strong>
                </div>
              </div>

              {/* EUR Rate */}
              <div className="p-5 rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/60 space-y-2">
                <label className="block text-xs font-bold text-[#4F1B30] flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Euro className="w-4 h-4 text-blue-400" />
                    <span>سعر صرف اليورو (EUR)</span>
                  </span>
                  <span className="text-[11px] text-[#B2456E] font-semibold">1€ = كم شيكل؟</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    required
                    value={String(draft.eurRate ?? DEFAULT_SITE_SETTINGS.eurRate)}
                    onChange={e => field('eurRate', parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] transition-all font-bold"
                    placeholder={String(DEFAULT_SITE_SETTINGS.eurRate)}
                  />
                  <span className="absolute left-3.5 top-2.5 text-xs text-[#855A6B] font-medium">شيكل</span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#EED5DF] text-[11px] text-[#855A6B] mt-2">
                  معاينة: قطعة بسعر 100 شيكل ستظهر للزبون بـ{' '}
                  <strong className="text-blue-700 font-bold">
                    €{(100 / eurPreviewRate).toFixed(2)}
                  </strong>
                </div>
              </div>
            </div>

            <SaveBar saving={saving} hasUnsavedChanges={hasUnsavedChanges} onReset={() => setDraft(settings)} prevTab={prevTabInfo} onPrev={() => prevTabInfo && switchTab(prevTabInfo.id)} nextTab={nextTabInfo} onNext={() => nextTabInfo && switchTab(nextTabInfo.id)} />
          </div>
        )}

        {/* ── TAB: SIGNATURE & AUTHORIZATION ── */}
        {activeTab === 'signature' && (
          <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
            {/* Tab header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EED5DF]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0 shadow-2xs">
                  <PenLine className="w-6 h-6 stroke-[2.2]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-lg sm:text-xl font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                      التوقيع والاعتماد
                    </h3>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                      hasSignature
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      {hasSignature ? 'يوجد توقيع معتمد ومحفوظ' : 'لم يتم حفظ توقيع بعد'}
                    </span>
                  </div>
                  <p className="text-xs text-[#855A6B] m-0 mt-1">
                    ارسم توقيعك باليد أو ارفع صورة، ويمكنك استخدام الاثنين معاً. يُحفظ التوقيع لإعادة استخدامه.
                  </p>
                </div>
              </div>

              {hasSignature && (
                <button
                  type="button"
                  onClick={handleClearAllSignature}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition-colors cursor-pointer self-start sm:self-auto shadow-2xs"
                >
                  <Eraser className="w-4 h-4" />
                  <span>مسح التوقيع والختم</span>
                </button>
              )}
            </div>

            {/* Explanatory banner */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-right flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold text-emerald-950 m-0">توقيع موحد ومعتمد تلقائياً لجميع الفواتير</p>
                <p className="text-emerald-800 m-0 leading-relaxed">
                  عند حفظ التوقيع هنا، سيتم تخزينه في إعدادات المتجر ليظهر فوراً وتلقائياً على جميع فواتير المبيعات وسندات القبض التي تُنشئها الإدارة دون الحاجة لإعادة التوقيع في كل فاتورة.
                </p>
              </div>
            </div>

            {/* Interactive Panels: Drawing + Image Upload */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Panel 1: Handwritten Signature */}
              <div className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/60 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Edit3 className="w-4 h-4 text-[#B2456E]" />
                    <span className="text-xs font-bold text-[#4F1B30]">1. التوقيع بخط اليد</span>
                  </div>
                  {signature.drawing && (
                    <button
                      type="button"
                      onClick={() => handleUpdateSignature({ drawing: undefined })}
                      className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                    >
                      إعادة الرسم
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#855A6B] m-0">
                  ارسم توقيعك بالإصبع على شاشة اللمس أو بالماوس:
                </p>
                <div className="rounded-2xl overflow-hidden border border-[#EED5DF] bg-white shadow-xs">
                  <SignaturePad
                    value={signature.drawing}
                    onChange={value => handleUpdateSignature({ drawing: value || undefined })}
                  />
                </div>
              </div>

              {/* Panel 2: Stamp / Signature Image */}
              <div className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/60 p-5 space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[#B2456E]" />
                      <span className="text-xs font-bold text-[#4F1B30]">2. رفع صورة توقيع أو ختم رسمي</span>
                    </div>
                    {signature.image && (
                      <button
                        type="button"
                        onClick={() => handleUpdateSignature({ image: undefined })}
                        className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                      >
                        حذف الصورة
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#855A6B] m-0 mt-1">
                    يمكنك رفع ختم المتجر أو التوقيع الممسوح ضوئياً:
                  </p>
                </div>

                <label className="flex flex-col items-center justify-center gap-2.5 h-44 rounded-2xl border-2 border-dashed border-[#EED5DF] bg-white cursor-pointer hover:border-[#B2456E] hover:bg-[#F7E3EA]/30 transition-all overflow-hidden p-3 group">
                  {signature.image ? (
                    <div className="relative w-full h-full flex items-center justify-center">
                      <img
                        src={signature.image}
                        alt="التوقيع أو الختم المرفوع"
                        className="max-h-36 max-w-full object-contain"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-xl">
                        <span className="text-xs font-bold text-white bg-black/60 px-3 py-1.5 rounded-lg">
                          انقر لاختيار صورة بديلة
                        </span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="w-12 h-12 rounded-2xl bg-[#FBF5F6] text-[#B2456E] border border-[#EED5DF] flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <span className="text-xs font-bold text-[#4F1B30] block">
                          اضغط لاختيار صورة الختم أو التوقيع
                        </span>
                        <span className="text-[10px] text-[#855A6B] block mt-0.5">
                          يدعم PNG بخلفية بيضاء أو شفافة، JPG أو WEBP
                        </span>
                      </div>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      const file = e.target.files?.[0]
                      if (file) void handleUploadSignatureImage(file)
                      e.target.value = ''
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Live Invoice Signature Preview */}
            <div className="rounded-3xl border border-[#EED5DF] bg-white p-5 sm:p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[#EED5DF]">
                <div className="flex items-center gap-2">
                  <ReceiptText className="w-4 h-4 text-[#B2456E]" />
                  <span className="text-xs font-bold text-[#4F1B30]">
                    معاينة حية لشكل الاعتماد على الفاتورة وسند القبض
                  </span>
                </div>
                <span className="text-[11px] text-[#855A6B]">
                  هكذا سيظهر التوقيع والختم أسفل الفاتورة المطبوعة
                </span>
              </div>

              <div className="max-w-xl mx-auto rounded-2xl border-2 border-dashed border-[#EED5DF] bg-[#FBF5F6]/30 p-5 text-center">
                <div className="grid grid-cols-2 gap-4 items-end min-h-[100px]">
                  {/* Stamp side */}
                  <div className="flex flex-col items-center justify-end">
                    {signature.image ? (
                      <img
                        src={signature.image}
                        alt="الختم المعتمد"
                        className="max-h-24 max-w-full object-contain mb-1"
                      />
                    ) : (
                      <div className="h-20 w-32 rounded-xl border border-dashed border-[#EED5DF] flex items-center justify-center text-[10px] text-[#855A6B]">
                        مكان الختم الرسمي
                      </div>
                    )}
                    <span className="text-[10px] font-bold text-[#855A6B] border-t border-[#EED5DF] pt-1 w-full text-center">
                      ختم المتجر والاعتماد
                    </span>
                  </div>

                  {/* Handwritten signature side */}
                  <div className="flex flex-col items-center justify-end">
                    {signature.drawing ? (
                      <img
                        src={signature.drawing}
                        alt="التوقيع اليدوي"
                        className="max-h-24 max-w-full object-contain mb-1"
                      />
                    ) : (
                      <div className="h-20 w-32 rounded-xl border border-dashed border-[#EED5DF] flex items-center justify-center text-[10px] text-[#855A6B]">
                        مكان التوقيع اليدوي
                      </div>
                    )}
                    <span className="text-[10px] font-bold text-[#855A6B] border-t border-[#EED5DF] pt-1 w-full text-center">
                      توقيع المدير المسؤول
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <SaveBar
              saving={saving}
              hasUnsavedChanges={hasUnsavedChanges}
              onReset={() => setDraft(settings)}
              prevTab={prevTabInfo}
              onPrev={() => prevTabInfo && switchTab(prevTabInfo.id)}
              nextTab={nextTabInfo}
              onNext={() => nextTabInfo && switchTab(nextTabInfo.id)}
            />
          </div>
        )}


        {/* ── TAB 6: DATA & STORAGE USAGE ── */}
        {activeTab === 'storage' && (() => {
          const databaseQuota = Number(import.meta.env.VITE_SUPABASE_DATABASE_QUOTA_BYTES || 0)
          const storageQuota = Number(import.meta.env.VITE_SUPABASE_STORAGE_QUOTA_BYTES || 0)
          const usageCard = (title: string, value: number, quota: number, icon: React.ReactNode, tone: string) => {
            const percent = quota > 0 ? Math.min(100, Math.round((value / quota) * 100)) : null
            return (
              <div className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/70 p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tone}`}>{icon}</div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-[#855A6B] m-0">{title}</p>
                    <p className="text-2xl font-black text-[#4F1B30] m-0 mt-1">{formatBytes(value)}</p>
                  </div>
                </div>
                <div className="mt-4 h-2 rounded-full bg-white overflow-hidden border border-[#EED5DF]">
                  <div className="h-full rounded-full bg-[#B2456E] transition-all" style={{ width: `${percent ?? 0}%` }} />
                </div>
                <p className="text-[11px] text-[#855A6B] m-0 mt-2">
                  {percent === null ? 'حد الخطة غير متاح تلقائيًا' : `${percent}% مستخدم • المتبقي ${formatBytes(Math.max(0, quota - value))}`}
                </p>
              </div>
            )
          }

          return (
            <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EED5DF]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0"><Database className="w-5 h-5" /></div>
                  <div>
                    <h2 className="text-lg font-black text-[#4F1B30] m-0">مساحة البيانات والملفات</h2>
                    <p className="text-xs text-[#855A6B] m-0 mt-1">قياس مباشر لحجم البيانات والملفات.</p>
                  </div>
                </div>
                <button type="button" onClick={() => void refreshStoreUsage()} disabled={loadingStoreUsage || loadingStorageFiles} className="px-3 py-2 rounded-xl border border-[#EED5DF] text-xs font-bold text-[#B2456E] hover:bg-[#F7E3EA] cursor-pointer disabled:opacity-50">{loadingStoreUsage || loadingStorageFiles ? 'جارٍ التحديث...' : 'تحديث القياس'}</button>
              </div>

              {loadingStoreUsage && !storeUsage ? (
                <div className="rounded-2xl bg-[#FBF5F6] p-8 text-center text-sm font-bold text-[#855A6B]">جارٍ قياس الاستخدام...</div>
              ) : storeUsage ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {usageCard('حجم قاعدة البيانات', storeUsage.databaseBytes, databaseQuota, <Database className="w-5 h-5" />, 'bg-blue-50 text-blue-700')}
                    {usageCard('حجم ملفات الصور', storeUsage.storageBytes, storageQuota, <ImagePlus className="w-5 h-5" />, 'bg-amber-50 text-amber-700')}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-2xl border border-[#EED5DF] p-4"><p className="text-[11px] text-[#855A6B] m-0">عدد ملفات الصور</p><p className="text-xl font-black text-[#4F1B30] m-0 mt-1">{storeUsage.storageFiles.toLocaleString('ar-EG')}</p></div>
                    <div className="rounded-2xl border border-[#EED5DF] p-4"><p className="text-[11px] text-[#855A6B] m-0">آخر قياس</p><p className="text-sm font-black text-[#4F1B30] m-0 mt-1">{new Date(storeUsage.measuredAt).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</p></div>
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-[11px] text-amber-800 m-0">ملاحظة</p><p className="text-[11px] font-bold text-amber-950 m-0 mt-1 leading-relaxed">المتبقي يعتمد على سعة الخطة الحالية، ويمكن ضبطها اختيارياً في إعدادات المتجر.</p></div>
                  </div>
                  <div className="rounded-2xl border border-[#EED5DF] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-black text-[#4F1B30] m-0">إدارة ملفات الصور والإيصالات</h3>
                        <p className="text-[11px] text-[#855A6B] m-0 mt-1">يمكنك مسح ملفات أي مجلد بالكامل. الروابط الخارجية لا تتأثر.</p>
                      </div>
                      {loadingStorageFiles && <span className="text-[11px] font-bold text-[#B2456E]">جارٍ التحديث...</span>}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {(storageBuckets.length > 0 ? storageBuckets : DEFAULT_STORAGE_BUCKETS)
                        .filter(bucket => bucket.id !== 'payment-receipts-fallback' || (storageFiles[bucket.id] || []).length > 0)
                        .map(bucket => {
                        const files = storageFiles[bucket.id] || []
                        const size = files.reduce((sum, file) => sum + file.size, 0)
                        return (
                          <div key={bucket.id} className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/70 p-4">
                            <p className="text-xs font-black text-[#4F1B30] m-0">{bucket.label}</p>
                            <p className="text-[11px] text-[#855A6B] m-0 mt-2">{files.length.toLocaleString('ar-EG')} ملف • {formatBytes(size)}</p>
                            <button type="button" disabled={loadingStorageFiles || files.length === 0} onClick={() => setStorageDeleteTarget({ id: bucket.id, label: bucket.label, bucket: bucket.bucket, prefix: bucket.prefix })} className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] font-black text-rose-700 hover:bg-rose-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">
                              <Trash2 className="w-3.5 h-3.5" /> مسح الملفات
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-rose-200 bg-rose-50 p-6 text-center text-xs font-bold text-rose-800">لم يتم الحصول على القياس بعد. اضغط على زر التحديث وحاول مجدداً.</div>
              )}
            </div>
          )
        })()}

        {/* ── TAB 7: BACKUP & DATA PROTECTION ── */}
        {activeTab === 'backup' && (() => {
          const lastBackup = backupHistory.find(h => h.type === 'backup')
          const daysSinceLastBackup = lastBackup
            ? Math.floor((Date.now() - new Date(lastBackup.createdAt).getTime()) / (1000 * 60 * 60 * 24))
            : null
          const isBackupFresh = daysSinceLastBackup !== null && daysSinceLastBackup < 7
          const completedCount = backupProgress.filter(p => p.status === 'done' || p.status === 'error').length
          const progressPct = backupProgress.length > 0 ? Math.round((completedCount / backupProgress.length) * 100) : 0

          return (
          <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
            {/* Tab header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EED5DF]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                    النسخ الاحتياطي الشامل والتتبع
                  </h3>
                  <p className="text-xs text-[#855A6B] m-0 mt-0.5">
                    نسخ احتياطي كامل لجميع جداول قاعدة البيانات ({BACKUP_TABLES.length} جدولاً) مع تتبع حي وسجل عمليات.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin/logs')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B2456E] hover:text-[#943459] bg-[#F7E3EA] border border-[#EED5DF] rounded-xl px-3 py-2 transition-colors cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                <span>سجل تدقيق النظام</span>
              </button>
            </div>

            {/* Destructive store initialization */}
            <div className="rounded-2xl border-2 border-rose-200 bg-rose-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-black text-rose-950 m-0">تهيئة بيانات المتجر</p>
                  <p className="text-[11px] text-rose-800 m-0 mt-1 leading-relaxed">
                    حذف البيانات التشغيلية بالكامل مع الحفاظ على المستخدمين/الموظفين وإعدادات المتجر. الإجراء لا يمكن التراجع عنه.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleInitializeStore()}
                disabled={initializing || backingUp || restoring}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold px-4 py-2.5 transition-colors disabled:opacity-60 cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                <span>{initializing ? 'جارٍ التهيئة...' : 'تهيئة المتجر الآن'}</span>
              </button>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-black text-amber-950 m-0">تصفير الزيارات والإحصائيات فقط</p>
                  <p className="text-[11px] text-amber-800 m-0 mt-1 leading-relaxed">
                    يحذف سجل زيارات المتجر ويمسح كاش الزيارات فقط. لا يؤثر على الطلبات أو الفواتير أو المنتجات أو المخزون.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setClearVisitsConfirmOpen(true)}
                disabled={clearingVisits || initializing || backingUp || restoring}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-4 py-2.5 transition-colors disabled:opacity-60 cursor-pointer shrink-0"
              >
                <Database className="w-4 h-4" />
                <span>تصفير الزيارات</span>
              </button>
            </div>

            {/* Last Backup Status Banner */}
            <div className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              !lastBackup
                ? 'bg-amber-50/80 border-amber-200'
                : isBackupFresh
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-amber-50/80 border-amber-200'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  !lastBackup || !isBackupFresh ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                }`}>
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-black text-[#4F1B30] m-0">
                    {lastBackup
                      ? `آخر نسخة احتياطية: ${new Date(lastBackup.createdAt).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}`
                      : 'لم يتم إنشاء نسخة احتياطية من هذا الجهاز بعد'}
                  </p>
                  <p className="text-[11px] text-[#855A6B] m-0 mt-0.5 font-medium">
                    {lastBackup
                      ? `بواسطة ${lastBackup.performedBy} • ${lastBackup.totalRows.toLocaleString('ar-EG')} سجل • ${formatBytes(lastBackup.fileSizeBytes)} (${daysSinceLastBackup === 0 ? 'اليوم' : `منذ ${daysSinceLastBackup} يوم`})`
                      : 'يُنصح بأخذ نسخة احتياطية أسبوعياً لحماية بيانات المتجر والطلبات.'}
                  </p>
                </div>
              </div>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black shrink-0 self-start sm:self-center ${
                !lastBackup
                  ? 'bg-amber-200/80 text-amber-900'
                  : isBackupFresh
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-500 text-white'
              }`}>
                <Database className="w-3.5 h-3.5" />
                <span>{!lastBackup ? 'بحاجة لنسخ' : isBackupFresh ? 'محدّثة وآمنة' : 'يُنصح بالتحديث'}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Export Card */}
              <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 flex flex-col gap-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Download className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#4F1B30] m-0">تنزيل نسخة احتياطية شاملة</p>
                    <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">تشمل كل الجداول ({BACKUP_TABLES.length} جدولاً) بدون حد صفوف</p>
                  </div>
                </div>
                <p className="text-xs text-emerald-900 font-medium leading-relaxed m-0">
                  تشمل: المنتجات والخيارات، الأقسام، الطلبات، الفواتير، العملاء، الكوبونات، العروض، التقييمات، إعدادات المتجر، المحافظ، الموظفين، سجل التدقيق، المشتركين، الزيارات، ودفعات وحركات المخزون.
                </p>
                <button
                  type="button"
                  onClick={() => void chooseBackupDirectory()}
                  disabled={backingUp || restoring}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-white/80 hover:bg-white text-emerald-800 text-xs font-bold px-4 py-2.5 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>{backupDirectoryHandle ? 'تغيير مجلد النسخ الاحتياطية' : 'اختيار مجلد النسخ الاحتياطية'}</span>
                </button>
                <p className="text-[11px] text-emerald-800 m-0">
                  {backupDirectoryHandle ? 'سيتم حفظ JSON وExcel داخل المجلد المختار.' : 'اختياري: اختر مجلدًا واحدًا لحفظ كل النسخ القادمة داخله.'}
                </p>
                <button
                  type="button"
                  onClick={handleBackup}
                  disabled={backingUp || restoring}
                  className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-bold px-5 py-3 transition-all shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{backingUp ? 'جارٍ التصدير والتنزيل...' : 'تنزيل النسخة الاحتياطية الآن'}</span>
                </button>
              </div>

              {/* Import Card */}
              <div className="p-5 rounded-2xl border border-amber-200 bg-amber-50/70 flex flex-col gap-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#4F1B30] m-0">استيراد واستعادة البيانات</p>
                    <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">معاينة محتوى الملف قبل الاستعادة</p>
                  </div>
                </div>
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-100/80 border border-amber-300">
                  <AlertCircle className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-950 font-semibold leading-relaxed m-0">
                    يتم دمج وتحديث السجلات من ملف النسخة الاحتياطية مع عرض تفاصيل الجداول وعدد السجلات للمراجعة قبل التنفيذ.
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={handleRestoreFile}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={restoring || backingUp}
                  className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white text-xs font-bold px-5 py-3 transition-all shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>{restoring ? 'جارٍ الاستعادة والتطبيق...' : 'اختيار ملف الاستعادة (.json)'}</span>
                </button>
              </div>
            </div>

            {/* Restore Preview & Confirmation Panel */}
            {restorePreview && (
              <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/60 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-[#4F1B30] m-0">
                      معاينة ملف الاستعادة: {restorePreview.fileName}
                    </h4>
                    <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">
                      الحجم: {formatBytes(restorePreview.fileSizeBytes)}
                      {restorePreview.exportedAt && ` • تاريخ التصدير: ${new Date(restorePreview.exportedAt).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}`}
                      {` • إجمالي السجلات: ${restorePreview.tables.reduce((s, t) => s + t.rows.length, 0).toLocaleString('ar-EG')}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRestorePreview(null)}
                      disabled={restoring}
                      className="rounded-xl border border-[#EED5DF] bg-white px-3.5 py-2 text-xs font-bold text-[#855A6B] hover:text-[#4F1B30] cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={confirmRestore}
                      disabled={restoring}
                      className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
                    >
                      {restoring ? 'جارٍ الاستعادة...' : 'تأكيد بدء الاستعادة الآن'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {restorePreview.tables.map(t => (
                    <div key={t.table} className="rounded-xl bg-white border border-amber-200 px-3 py-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#4F1B30] truncate">{t.label}</span>
                      <span className="text-[11px] font-black text-amber-700 shrink-0">{t.rows.length}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Live Progress Tracker */}
            {backupProgress.length > 0 && (
              <div className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#4F1B30]">
                    {backingUp || restoring ? 'جارٍ تتبع العملية...' : 'نتيجة العملية الأخيرة'}
                  </span>
                  <span className="text-xs font-black text-[#B2456E]">
                    {completedCount} / {backupProgress.length} ({progressPct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#EED5DF]/60 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-l from-[#B2456E] to-emerald-500 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {backupProgress.map(item => (
                    <div
                      key={item.table}
                      className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[11px] ${
                        item.status === 'done'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : item.status === 'error'
                            ? 'bg-rose-50 border-rose-200 text-rose-800'
                            : item.status === 'running'
                              ? 'bg-amber-50 border-amber-200 text-amber-900'
                              : 'bg-white border-[#EED5DF] text-[#855A6B]'
                      }`}
                    >
                      <span className="font-bold truncate">{item.label}</span>
                      <span className="font-black shrink-0">
                        {item.status === 'done' ? `✓ ${item.rows}` : item.status === 'error' ? '✗' : item.status === 'running' ? '...' : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Backup & Restore Tracking History */}
            <div className="pt-4 border-t border-[#EED5DF] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#B2456E]" />
                  <h4 className="text-sm font-black text-[#4F1B30] m-0">
                    سجل تتبع النسخ الاحتياطي والاستعادة ({backupHistory.length})
                  </h4>
                </div>
                {backupHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      clearBackupHistory()
                      setBackupHistory([])
                      notify('تم مسح سجل النسخ الاحتياطي المحلي.')
                    }}
                    className="text-[11px] font-bold text-[#855A6B] hover:text-[#B2456E] cursor-pointer"
                  >
                    مسح السجل
                  </button>
                )}
              </div>

              {backupHistory.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#EED5DF] bg-[#FBF5F6] p-6 text-center text-xs text-[#855A6B] font-medium">
                  لا توجد عمليات نسخ احتياطي مسجلة بعد. اضغط «تنزيل النسخة الاحتياطية الآن» لبدء التتبع.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {backupHistory.map(entry => {
                    const isExpanded = expandedHistoryId === entry.id
                    return (
                      <div key={entry.id} className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/70 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                              entry.type === 'backup'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {entry.type === 'backup' ? 'نسخ احتياطي' : 'استعادة'}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                              entry.status === 'success'
                                ? 'bg-emerald-600 text-white'
                                : entry.status === 'partial'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-rose-600 text-white'
                            }`}>
                              {entry.status === 'success' ? 'مكتمل' : entry.status === 'partial' ? 'جزئي' : 'فشل'}
                            </span>
                            <span className="text-xs font-bold text-[#4F1B30] truncate">{entry.fileName}</span>
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-[#855A6B] font-semibold">
                            <span>{entry.totalRows.toLocaleString('ar-EG')} سجل</span>
                            <span>{formatBytes(entry.fileSizeBytes)}</span>
                            <span>{new Date(entry.createdAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</span>
                            <button
                              type="button"
                              onClick={() => setDeleteHistoryEntry(entry)}
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                              title="حذف السجل"
                              aria-label="حذف سجل النسخ الاحتياطي"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedHistoryId(isExpanded ? null : entry.id)}
                              className="inline-flex items-center gap-1 text-[#B2456E] font-bold cursor-pointer"
                            >
                              <span>التفاصيل</span>
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-3 pt-3 border-t border-[#EED5DF] space-y-2">
                            <p className="text-[11px] text-[#855A6B] m-0">
                              المنفّذ: <strong className="text-[#4F1B30]">{entry.performedBy}</strong> • الجداول الناجحة: <strong className="text-[#4F1B30]">{entry.tablesCount}</strong>
                              {entry.failedTables.length > 0 && (
                                <span className="text-rose-700"> • تعذر: {entry.failedTables.join('، ')}</span>
                              )}
                            </p>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              {entry.tableStats.map(st => (
                                <div key={st.table} className="rounded-lg bg-white border border-[#EED5DF] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px]">
                                  <span className="font-bold text-[#4F1B30] truncate">{st.label}</span>
                                  <span className={`font-black shrink-0 ${st.status === 'error' ? 'text-rose-600' : 'text-emerald-700'}`}>
                                    {st.status === 'error' ? 'فشل' : st.rows}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#EED5DF] flex items-center justify-between">
              {prevTabInfo && (
                <button
                  type="button"
                  onClick={() => switchTab(prevTabInfo.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#855A6B] hover:text-[#B2456E] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>السابق: {prevTabInfo.shortLabel}</span>
                </button>
              )}
            </div>
          </div>
          )
        })()}

      </form>

      {isAddPresetOpen && (
        <AddPaymentPresetModal
          onClose={() => setIsAddPresetOpen(false)}
          onSelect={preset => addPaymentMethod(preset)}
        />
      )}

      <ConfirmDialog
        isOpen={clearVisitsConfirmOpen}
        title="تأكيد تصفير الزيارات"
        message="سيتم حذف سجل زيارات المتجر ومسح كاش الزيارات فقط. لن تتأثر الطلبات أو الفواتير أو المنتجات أو العملاء أو المخزون."
        confirmText="تصفير الزيارات"
        loading={clearingVisits}
        onConfirm={() => void confirmClearVisits()}
        onCancel={() => { if (!clearingVisits) setClearVisitsConfirmOpen(false) }}
      />

      {initializeConfirmOpen && (
        <Modal onClose={() => !initializing && setInitializeConfirmOpen(false)} size="md">
          <div className="p-6 sm:p-7 text-right" dir="rtl">
            <div className="flex items-start gap-3 border-b border-[#EED5DF] pb-4">
              <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-black text-rose-950 m-0">تأكيد تهيئة بيانات المتجر</h3>
                <p className="text-xs text-rose-800 leading-relaxed m-0 mt-1">هذا الإجراء نهائي ولا يمكن التراجع عنه.</p>
              </div>
              <button type="button" onClick={() => setInitializeConfirmOpen(false)} disabled={initializing} className="w-8 h-8 rounded-lg text-[#855A6B] hover:bg-[#F7E3EA] flex items-center justify-center cursor-pointer disabled:opacity-50" aria-label="إغلاق">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 space-y-2">
              <div className="flex items-start gap-2 text-xs font-bold text-rose-950"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />سيتم حذف الطلبات والفواتير والمنتجات والعملاء والمخزون والعروض والكوبونات والتقييمات وسجل التدقيق.</div>
              <p className="text-xs text-rose-800 m-0 leading-relaxed">سيتم الحفاظ على المستخدمين/الموظفين وإعدادات المتجر.</p>
            </div>
            <label className="block mt-5 text-xs font-bold text-[#4F1B30]">
              اكتب <span className="font-mono text-rose-700">تهيئة</span> للتأكيد النهائي
              <input value={initializePhrase} onChange={e => setInitializePhrase(e.target.value)} disabled={initializing} autoFocus className="mt-2 w-full rounded-xl border border-[#EED5DF] bg-[#FBF5F6] px-3 py-2.5 text-sm outline-none focus:border-rose-500" placeholder="اكتب: تهيئة" />
            </label>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setInitializeConfirmOpen(false)} disabled={initializing} className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#855A6B] hover:bg-[#F7E3EA] cursor-pointer disabled:opacity-50">إلغاء</button>
              <button type="button" onClick={() => void confirmInitializeStore()} disabled={initializing || backingUp || initializePhrase.trim() !== 'تهيئة'} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                <Trash2 className="w-4 h-4" />{backingUp ? 'جارٍ تنزيل النسخة الاحتياطية...' : initializing ? 'جارٍ التهيئة...' : 'تنفيذ التهيئة الآن'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {deleteHistoryEntry && (
        <Modal onClose={() => setDeleteHistoryEntry(null)} size="sm">
          <div className="p-6 text-right" dir="rtl">
            <div className="flex items-start gap-3 border-b border-[#EED5DF] pb-4">
              <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-black text-[#4F1B30] m-0">تأكيد حذف سجل النسخة</h3>
                <p className="text-xs text-[#855A6B] leading-relaxed m-0 mt-1">سيتم حذف السجل من القائمة المحلية فقط.</p>
              </div>
              <button type="button" onClick={() => setDeleteHistoryEntry(null)} className="w-8 h-8 rounded-lg text-[#855A6B] hover:bg-[#F7E3EA] flex items-center justify-center cursor-pointer" aria-label="إغلاق">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-bold text-amber-950 m-0 leading-relaxed">هل تريد حذف هذا السجل؟</p>
              <p className="text-xs text-amber-900 m-0 mt-2 break-all leading-relaxed">{deleteHistoryEntry.fileName}</p>
              <p className="text-[11px] text-amber-800 m-0 mt-2 leading-relaxed">لن يتم حذف ملف JSON أو Excel الذي تم تنزيله على جهازك.</p>
            </div>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setDeleteHistoryEntry(null)} className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#855A6B] hover:bg-[#F7E3EA] cursor-pointer">إلغاء</button>
              <button
                type="button"
                onClick={() => {
                  const entry = deleteHistoryEntry
                  setBackupHistory(deleteBackupHistoryEntry(entry.id))
                  if (expandedHistoryId === entry.id) setExpandedHistoryId(null)
                  setDeleteHistoryEntry(null)
                  notify('تم حذف السجل من القائمة المحلية.')
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> حذف السجل
              </button>
            </div>
          </div>
        </Modal>
      )}

      {storageDeleteTarget && (
        <Modal onClose={() => !loadingStorageFiles && setStorageDeleteTarget(null)} size="sm">
          <div className="p-6 text-right" dir="rtl">
            <div className="flex items-start gap-3 border-b border-[#EED5DF] pb-4">
              <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0"><Trash2 className="w-5 h-5" /></div>
              <div className="flex-1"><h3 className="text-lg font-black text-[#4F1B30] m-0">تأكيد مسح الملفات</h3><p className="text-xs text-[#855A6B] m-0 mt-1">هذا الإجراء يحذف الملفات نهائيًا.</p></div>
              <button type="button" onClick={() => setStorageDeleteTarget(null)} disabled={loadingStorageFiles} className="w-8 h-8 rounded-lg text-[#855A6B] hover:bg-[#F7E3EA] flex items-center justify-center cursor-pointer disabled:opacity-50"><X className="w-4 h-4" /></button>
            </div>
            <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-950">
              سيتم حذف <strong>{(storageFiles[storageDeleteTarget.id] || []).length.toLocaleString('ar-EG')}</strong> ملف من <strong>{storageDeleteTarget.label}</strong> نهائيًا. لا يمكن التراجع عن العملية.
            </div>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setStorageDeleteTarget(null)} disabled={loadingStorageFiles} className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#855A6B] hover:bg-[#F7E3EA] cursor-pointer">إلغاء</button>
              <button type="button" onClick={() => void confirmStorageBucketDelete()} disabled={loadingStorageFiles} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"><Trash2 className="w-4 h-4" />{loadingStorageFiles ? 'جارٍ المسح...' : 'مسح الملفات الآن'}</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

function InteractiveSettingsTabs({
  tabs,
  activeTab,
  onSelectTab,
}: {
  tabs: SettingsTabInfo[]
  activeTab: SettingsTabId
  onSelectTab: (tabId: SettingsTabId) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)
  const isDraggingRef = useRef(false)
  const startXRef = useRef(0)
  const scrollLeftRef = useRef(0)
  const hasDraggedRef = useRef(false)

  // Check scroll position to toggle arrow buttons and edge fade gradients
  const updateScrollState = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    const { scrollWidth, clientWidth, scrollLeft } = el
    const maxScroll = scrollWidth - clientWidth
    if (maxScroll <= 2) {
      setCanScrollPrev(false)
      setCanScrollNext(false)
      return
    }

    const normalizedScroll = Math.abs(scrollLeft)
    setCanScrollPrev(normalizedScroll > 4)
    setCanScrollNext(normalizedScroll < maxScroll - 4)
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    updateScrollState()
    const observer = new ResizeObserver(updateScrollState)
    observer.observe(el)
    el.addEventListener('scroll', updateScrollState, { passive: true })
    window.addEventListener('resize', updateScrollState)
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', updateScrollState)
      window.removeEventListener('resize', updateScrollState)
    }
  }, [updateScrollState])

  // Automatically scroll the active tab into center smoothly on change
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const activeEl = el.querySelector<HTMLElement>('[data-active="true"]')
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    }
  }, [activeTab])

  // Mouse wheel horizontal scroll support
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = containerRef.current
    if (!el) return
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault()
      // In RTL, deltaY maps to horizontal scroll
      el.scrollBy({ left: -e.deltaY * 1.2, behavior: 'auto' })
    }
  }

  // Mouse drag-to-scroll support
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = containerRef.current
    if (!el) return
    isDraggingRef.current = true
    hasDraggedRef.current = false
    startXRef.current = e.pageX - el.offsetLeft
    scrollLeftRef.current = el.scrollLeft
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return
    const el = containerRef.current
    if (!el) return
    e.preventDefault()
    const x = e.pageX - el.offsetLeft
    const walk = (x - startXRef.current) * 1.5
    if (Math.abs(walk) > 5) {
      hasDraggedRef.current = true
    }
    el.scrollLeft = scrollLeftRef.current - walk
  }

  const handleMouseUp = () => {
    isDraggingRef.current = false
  }

  const scrollByAmount = (direction: 'next' | 'prev') => {
    const el = containerRef.current
    if (!el) return
    // In RTL Arabic, next tab is to the left (-scroll) and prev tab is to the right (+scroll)
    const delta = direction === 'next' ? -220 : 220
    el.scrollBy({ left: delta, behavior: 'smooth' })
  }

  const currentIndex = tabs.findIndex(t => t.id === activeTab)

  return (
    <div className="relative bg-white rounded-2xl border border-[#EED5DF] p-2 shadow-md">
      <div className="flex items-center gap-1.5">
        {/* Right Arrow (Scroll towards previous/first tabs in RTL) */}
        <button
          type="button"
          onClick={() => scrollByAmount('prev')}
          disabled={!canScrollPrev}
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-all cursor-pointer ${canScrollPrev
              ? 'bg-[#FBF5F6] border-[#EED5DF] text-[#B2456E] hover:bg-[#F7E3EA] hover:border-[#B2456E] shadow-xs'
              : 'border-transparent text-[#855A6B]/30 cursor-not-allowed opacity-30'
            }`}
          title="التمرير لليمين (الأقسام السابقة)"
          aria-label="التبويبات السابقة"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Scrollable Container with Edge Fade Overlays */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          {/* Right edge fade (in RTL: start fade) */}
          {canScrollPrev && (
            <div className="absolute right-0 inset-y-0 w-8 bg-gradient-to-l from-white to-transparent z-10 pointer-events-none" />
          )}

          {/* Left edge fade (in RTL: end fade) */}
          {canScrollNext && (
            <div className="absolute left-0 inset-y-0 w-8 bg-gradient-to-r from-white to-transparent z-10 pointer-events-none" />
          )}

          <div
            ref={containerRef}
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 px-1 cursor-grab active:cursor-grabbing select-none scroll-smooth"
          >
            {tabs.map((tabItem, idx) => {
              const TabIcon = tabItem.icon
              const isCurrent = tabItem.id === activeTab

              return (
                <button
                  key={tabItem.id}
                  type="button"
                  data-active={isCurrent ? 'true' : 'false'}
                  onClick={() => {
                    if (!hasDraggedRef.current) {
                      onSelectTab(tabItem.id)
                    }
                  }}
                  className={`group relative flex items-center gap-2.5 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 cursor-pointer ${isCurrent
                      ? 'bg-gradient-to-l from-[#B2456E] to-[#943459] text-white shadow-md'
                      : 'text-[#855A6B] hover:bg-[#F7E3EA] hover:text-[#B2456E] bg-[#FBF5F6] border border-[#EED5DF]'
                    }`}
                >
                  <div
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${isCurrent
                        ? 'bg-white/20 text-white'
                        : 'bg-[#F7E3EA] text-[#B2456E]'
                      }`}
                  >
                    <TabIcon className="w-3.5 h-3.5 shrink-0" />
                  </div>

                  <span className="whitespace-nowrap">{tabItem.shortLabel}</span>

                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono transition-colors ${isCurrent
                        ? 'bg-white/25 text-white'
                        : 'bg-white text-[#855A6B] border border-[#EED5DF]'
                      }`}
                  >
                    {idx + 1}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Left Arrow (Scroll towards next/later tabs in RTL) */}
        <button
          type="button"
          onClick={() => scrollByAmount('next')}
          disabled={!canScrollNext}
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-all cursor-pointer ${canScrollNext
              ? 'bg-[#FBF5F6] border-[#EED5DF] text-[#B2456E] hover:bg-[#F7E3EA] hover:border-[#B2456E] shadow-xs'
              : 'border-transparent text-[#855A6B]/30 cursor-not-allowed opacity-30'
            }`}
          title="التمرير لليسار (الأقسام التالية)"
          aria-label="التبويبات التالية"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Mini Active Tab Progress Indicator */}
      <div className="mt-1.5 pt-1.5 border-t border-[#EED5DF]/50 px-2 flex items-center justify-between text-[11px] text-[#855A6B]">
        <span>القسم {currentIndex + 1} من {tabs.length}: <strong className="text-[#B2456E]">{tabs[currentIndex]?.label}</strong></span>
        <div className="flex items-center gap-1.5">
          {tabs.map((t, i) => (
            <span
              key={t.id}
              onClick={() => onSelectTab(t.id)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${i === currentIndex
                  ? 'w-6 bg-[#B2456E]'
                  : 'w-2 bg-[#EED5DF] hover:bg-[#B2456E]/40'
                }`}
              title={t.shortLabel}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function SaveBar({
  saving,
  hasUnsavedChanges,
  onReset,
  prevTab,
  onPrev,
  nextTab,
  onNext,
}: {
  saving: boolean
  hasUnsavedChanges: boolean
  onReset?: () => void
  prevTab?: SettingsTabInfo | null
  onPrev?: () => void
  nextTab?: SettingsTabInfo | null
  onNext?: () => void
}) {
  return (
    <div className="pt-5 border-t border-[#EED5DF] flex flex-col sm:flex-row items-center justify-between gap-4">
      {/* Navigation shortcuts */}
      <div className="flex items-center gap-2 order-2 sm:order-1">
        {prevTab && (
          <button
            type="button"
            onClick={onPrev}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#855A6B] hover:text-[#B2456E] px-3 py-2 rounded-xl hover:bg-[#F7E3EA] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
            <span>{prevTab.shortLabel}</span>
          </button>
        )}
        {nextTab && (
          <button
            type="button"
            onClick={onNext}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#855A6B] hover:text-[#B2456E] px-3 py-2 rounded-xl hover:bg-[#F7E3EA] transition-colors cursor-pointer"
          >
            <span>{nextTab.shortLabel}</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Save Action & Unsaved indicator */}
      <div className="flex items-center gap-3 order-1 sm:order-2 self-end sm:self-auto">
        {hasUnsavedChanges && onReset && (
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-semibold text-[#855A6B] hover:text-red-400 px-3 py-2 rounded-xl transition-colors cursor-pointer"
          >
            تراجع عن التعديلات
          </button>
        )}

        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-[#B2456E] hover:bg-[#943459] active:scale-[0.98] text-white text-xs font-bold px-8 py-3.5 shadow-sm hover:shadow-md transition-all flex items-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جارٍ حفظ الإعدادات...' : 'حفظ إعدادات المتجر'}</span>
        </button>
      </div>
    </div>
  )
}

function SocialLinkField({ icon: Icon, label, placeholder, value, onChange }: {
  icon: typeof Camera
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5 flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5 text-[#B2456E]" />
        <span>{label}</span>
      </label>
      <input
        type="url"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        dir="ltr"
        className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all text-left"
      />
    </div>
  )
}

function PaymentMethodEditor({
  method,
  index,
  totalCount,
  onToggle,
  onFieldChange,
  onDelete,
  onMove,
}: {
  method: PaymentMethod
  index: number
  totalCount: number
  onToggle: (enabled: boolean) => void
  onFieldChange: (key: keyof PaymentMethod, value: any) => void
  onDelete: () => void
  onMove: (dir: 'up' | 'down') => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  const type: PaymentMethodType =
    method.type || (method.id === 'bank_palestine' ? 'bank' : method.id === 'other' ? 'custom' : 'wallet')
  const isBank = type === 'bank'
  const isCustom = type === 'custom'
  const isWallet = type === 'wallet'

  const configured = isCustom
    ? Boolean((method.instructions ?? method.details ?? '').trim() && method.label.trim())
    : isBank
      ? Boolean(method.accountName?.trim() && (method.accountNumber?.trim() || method.iban?.trim()) && method.label.trim())
      : Boolean((method.accountNumber?.trim() || method.accountName?.trim()) && method.label.trim())

  const fieldClass =
    'w-full bg-white border border-[#EED5DF] rounded-xl px-3 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] transition-all disabled:cursor-not-allowed disabled:bg-[#FBF5F6]'

  return (
    <div
      className={`p-4 sm:p-5 rounded-2xl border transition-all ${method.enabled
          ? 'border-[#06B6D4]/50 bg-[#FBF5F6]/70 shadow-sm'
          : 'border-[#EED5DF] bg-white/80 opacity-80'
        }`}
    >
      {/* Top Header: Icon, Editable Name, Up/Down, Delete, Toggle */}
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#EED5DF]/70">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${isWallet
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                : isBank
                  ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
              }`}
          >
            {isWallet ? <Wallet className="w-4 h-4" /> : isBank ? <Landmark className="w-4 h-4" /> : <Coins className="w-4 h-4" />}
          </div>

          <div className="flex-1 min-w-0">
            <input
              type="text"
              value={method.label}
              onChange={e => onFieldChange('label', e.target.value)}
              placeholder="اسم المحفظة أو البنك (مثال: جوال باي)"
              className="w-full bg-white border border-[#EED5DF] focus:border-[#B2456E] rounded-lg px-2.5 py-1 text-xs font-bold text-[#4F1B30] outline-none transition-colors"
              title="انقر لتعديل اسم المحفظة أو البنك مباشرة"
            />
            <p
              className={`text-[10px] m-0 mt-1 font-semibold ${method.enabled
                  ? configured
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                  : 'text-[#855A6B]'
                }`}
            >
              {method.enabled
                ? configured
                  ? '● مفعّلة — جاهزة للعملاء'
                  : '▲ مفعّلة — تحتاج بيانات التحويل'
                : '○ معطلة في المتجر'}
            </p>
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Move Up */}
          <button
            type="button"
            onClick={() => onMove('up')}
            disabled={index === 0}
            className="w-7 h-7 rounded-lg bg-white border border-[#EED5DF] text-[#855A6B] hover:text-[#4F1B30] flex items-center justify-center disabled:opacity-25 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="نقل لأعلى"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          {/* Move Down */}
          <button
            type="button"
            onClick={() => onMove('down')}
            disabled={index === totalCount - 1}
            className="w-7 h-7 rounded-lg bg-white border border-[#EED5DF] text-[#855A6B] hover:text-[#4F1B30] flex items-center justify-center disabled:opacity-25 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="نقل لأسفل"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>

          {/* Delete Button */}
          {confirmDelete ? (
            <div className="flex items-center gap-1 bg-rose-500/20 border border-rose-500/40 rounded-lg p-0.5">
              <button
                type="button"
                onClick={onDelete}
                className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white hover:bg-rose-500 cursor-pointer"
                title="تأكيد الحذف"
              >
                تأكيد
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-1 py-0.5 rounded text-[10px] text-[#855A6B] hover:text-[#4F1B30] cursor-pointer"
                title="إلغاء"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="w-7 h-7 rounded-lg bg-white border border-[#EED5DF] text-rose-600 hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
              title="حذف طريقة الدفع هذه"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Enable Toggle Switch */}
          <button
            type="button"
            onClick={() => onToggle(!method.enabled)}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors p-0.5 ${method.enabled ? 'bg-emerald-600' : 'bg-slate-400'
              }`}
            role="switch"
            aria-checked={method.enabled}
            title={method.enabled ? 'تعطيل الطريقة' : 'تفعيل الطريقة'}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${method.enabled ? 'ms-auto' : 'me-auto'
                }`}
            />
          </button>
        </div>
      </div>

      {/* Type Selector Pills */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#FBF5F6] border border-[#EED5DF] mb-3">
        <button
          type="button"
          onClick={() => onFieldChange('type', 'wallet')}
          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${isWallet
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-xs'
              : 'text-[#855A6B] hover:text-[#4F1B30]'
            }`}
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>محفظة</span>
        </button>
        <button
          type="button"
          onClick={() => onFieldChange('type', 'bank')}
          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${isBank
              ? 'bg-cyan-50 text-cyan-800 border border-cyan-300 shadow-xs'
              : 'text-[#855A6B] hover:text-[#4F1B30]'
            }`}
        >
          <Landmark className="w-3.5 h-3.5" />
          <span>حساب بنكي</span>
        </button>
        <button
          type="button"
          onClick={() => onFieldChange('type', 'custom')}
          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${isCustom
              ? 'bg-amber-50 text-amber-900 border border-amber-300 shadow-xs'
              : 'text-[#855A6B] hover:text-[#4F1B30]'
            }`}
        >
          <Coins className="w-3.5 h-3.5" />
          <span>كاش / مخصصة</span>
        </button>
      </div>

      {/* Inputs based on type */}
      <div className="space-y-3">
        <PaymentInput
          label={isBank ? 'اسم صاحب الحساب الثلاثي' : isCustom ? 'اسم المستلم / المسؤول (اختياري)' : 'اسم صاحب المحفظة'}
          value={method.accountName}
          onChange={value => onFieldChange('accountName', value)}
          disabled={!method.enabled}
          placeholder={isBank ? 'مثال: محمد أحمد علي' : 'مثال: اسم صاحب الحساب / المحفظة'}
        />

        <PaymentInput
          label={isBank ? 'رقم الحساب' : isCustom ? 'رقم الهاتف أو الحساب (اختياري)' : 'رقم الجوال / المحفظة'}
          value={method.accountNumber}
          onChange={value => onFieldChange('accountNumber', value)}
          disabled={!method.enabled}
          placeholder={isBank ? 'أدخل رقم الحساب' : 'مثال: 0591234567'}
          dir="ltr"
        />

        {isBank && (
          <PaymentInput
            label="الـ IBAN (اختياري إذا كان رقم الحساب كافياً)"
            value={method.iban}
            onChange={value => onFieldChange('iban', value)}
            disabled={!method.enabled}
            placeholder="PS00XXXXXXXXXXXXXXXXXXXX"
            dir="ltr"
          />
        )}

        {isBank && (
          <PaymentInput
            label="اسم الفرع / البنك"
            value={method.branch}
            onChange={value => onFieldChange('branch', value)}
            disabled={!method.enabled}
            placeholder="مثال: فرع غزة الرئيسي"
          />
        )}

        <PaymentInput
          label="رابط الدفع المباشر أو التطبيق (اختياري)"
          value={method.paymentLink}
          onChange={value => onFieldChange('paymentLink', value)}
          disabled={!method.enabled}
          placeholder="https://..."
          dir="ltr"
        />

        <div>
          <label className="block text-[11px] font-semibold text-[#855A6B] mb-1.5">
            {isCustom ? 'شرح طريقة الدفع وخطوات التأكيد للعميل *' : 'تعليمات الدفع (اختياري)'}
          </label>
          <textarea
            rows={isCustom ? 3 : 2}
            value={method.instructions ?? method.details ?? ''}
            onChange={event => onFieldChange('instructions', event.target.value)}
            placeholder={
              isCustom
                ? 'اكتب طريقة الدفع والخطوات التي يجب أن يتبعها العميل'
                : 'مثال: أرسل رقم العملية أو لقطة شاشة بعد التحويل عبر واتساب'
            }
            className={`${fieldClass} resize-none`}
            disabled={!method.enabled}
          />
        </div>
      </div>
    </div>
  )
}

function AddPaymentPresetModal({
  onClose,
  onSelect,
}: {
  onClose: () => void
  onSelect: (preset?: Partial<PaymentPreset>) => void
}) {
  const [activeCategory, setActiveCategory] = useState<'all' | 'wallet' | 'bank' | 'custom'>('all')

  const filtered = PAYMENT_PRESETS.filter(p => activeCategory === 'all' || p.type === activeCategory)

  return (
    <Modal onClose={onClose} size="md" structured className="p-0 border border-[#EED5DF]">
      <div className="flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="bg-[#FBF5F6] px-5 py-4 border-b border-[#EED5DF] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0 border border-[#B2456E]/20">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                إضافة محفظة أو بنك جديد
              </h3>
              <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">
                اختر نموذجاً معتمداً للبنوك والمحافظ الفلسطينية أو أضف طريقة مخصصة.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white border border-[#EED5DF] text-[#855A6B] hover:text-[#4F1B30] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Filter categories */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#FBF5F6] border border-[#EED5DF]">
            {[
              { id: 'all', label: 'الكل' },
              { id: 'wallet', label: '📱 المحافظ' },
              { id: 'bank', label: '🏦 البنوك' },
              { id: 'custom', label: '💵 كاش ومخصصة' },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id as any)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeCategory === tab.id
                    ? 'bg-[#B2456E] text-white shadow-xs'
                    : 'text-[#855A6B] hover:text-[#4F1B30]'
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Preset Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filtered.map(preset => {
              const isBank = preset.type === 'bank'
              const isWallet = preset.type === 'wallet'
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelect(preset)}
                  className="text-right p-3.5 rounded-2xl border border-[#EED5DF] bg-[#FBF5F6] hover:border-[#B2456E] hover:bg-[#F7E3EA]/70 transition-all group flex items-start gap-3 cursor-pointer"
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${isWallet
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                        : isBank
                          ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                      }`}
                  >
                    {isWallet ? <Wallet className="w-4 h-4" /> : isBank ? <Landmark className="w-4 h-4" /> : <Coins className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#4F1B30] group-hover:text-[#B2456E] transition-colors m-0 truncate">
                      {preset.label}
                    </p>
                    <p className="text-[10px] text-[#855A6B] m-0 mt-0.5 line-clamp-1">
                      {isWallet ? 'محفظة إلكترونية' : isBank ? 'حساب مصرفي فلسطيني' : 'طريقة دفع خاصة / كاش'}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-[#FBF5F6] px-5 py-3.5 border-t border-[#EED5DF] flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => onSelect()}
            className="text-xs text-[#B2456E] hover:underline font-semibold cursor-pointer"
          >
            + إنشاء طريقة دفع مخصصة وفارغة
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white border border-[#EED5DF] text-xs font-semibold text-[#855A6B] hover:text-[#4F1B30] cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>
    </Modal>
  )
}

function PaymentInput({
  label,
  value,
  onChange,
  disabled,
  placeholder,
  dir,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled: boolean
  placeholder: string
  dir?: 'ltr' | 'rtl'
}) {
  return (
    <label className="block mt-3 first:mt-0">
      <span className="block text-[11px] font-semibold text-[#855A6B] mb-1.5">{label}</span>
      <input
        value={value}
        onChange={event => onChange(event.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        dir={dir}
        className="w-full bg-white border border-[#EED5DF] rounded-xl px-3 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] transition-all disabled:cursor-not-allowed disabled:bg-[#FBF5F6]"
      />
    </label>
  )
}
