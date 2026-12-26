export type StaffPermission =
  | 'view_analytics'
  | 'manage_orders'
  | 'delete_orders'
  | 'manage_invoices'
  | 'delete_invoices'
  | 'manage_wallets'
  | 'export_data'
  | 'manage_customers'
  | 'manage_reviews'
  | 'manage_products'
  | 'delete_products'
  | 'manage_categories'
  | 'manage_inventory'
  | 'manage_promotions'
  | 'manage_coupons'
  | 'manage_staff'
  | 'view_logs'
  | 'manage_settings'
  | 'manage_communication'
  | 'manage_shipping'
  | 'manage_storage'
  | 'manage_payment_settings'
  | 'manage_currencies'
  | 'manage_signature'
  | 'manage_backup'

export type StaffPermissionCategory =
  | 'overview'
  | 'sales_finance'
  | 'customers_reviews'
  | 'catalog_inventory'
  | 'marketing'
  | 'team_system'
  | 'settings'

export const STAFF_PERMISSION_GROUPS: { id: StaffPermissionCategory; label: string }[] = [
  { id: 'overview', label: 'الرئيسية والتقارير' },
  { id: 'sales_finance', label: 'المبيعات والمالية' },
  { id: 'catalog_inventory', label: 'الكتالوج والمخزن' },
  { id: 'customers_reviews', label: 'العملاء والتقييمات' },
  { id: 'marketing', label: 'التسويق والعروض' },
  { id: 'team_system', label: 'الفريق والنظام' },
  { id: 'settings', label: 'الإعدادات والأمان' },
]

export interface StaffPermissionMeta {
  id: StaffPermission
  label: string
  description: string
  category: StaffPermissionCategory
}

export const STAFF_PERMISSIONS_LIST: StaffPermissionMeta[] = [
  // 1. الرئيسية والتقارير
  { id: 'view_analytics', label: 'تحليل الزيارات', description: 'الاطلاع على حركة الزوار والأجهزة ومصادر الزيارات وساعات الذروة', category: 'overview' },

  // 2. المبيعات والمالية
  { id: 'manage_orders', label: 'الطلبات والمبيعات', description: 'استعراض وتحديث حالات الطلبات وطباعة الإيصالات والتواصل مع الزبائن', category: 'sales_finance' },
  { id: 'delete_orders', label: 'حذف الطلبات', description: 'حذف الطلبات نهائياً من سجل الطلبات بعد التأكيد', category: 'sales_finance' },
  { id: 'manage_invoices', label: 'الفواتير وإصدارها', description: 'استعراض أرشيف الفواتير وإنشاء وتعديل فواتير البيع والشراء', category: 'sales_finance' },
  { id: 'delete_invoices', label: 'حذف الفواتير', description: 'حذف الفواتير الصادرة من أرشيف الفواتير بعد التأكيد', category: 'sales_finance' },
  { id: 'manage_wallets', label: 'المحافظ والتحصيل', description: 'متابعة أرصدة المحافظ البنكية والإلكترونية ومطابقة التحصيلات المالية', category: 'sales_finance' },
  { id: 'export_data', label: 'تصدير البيانات (Excel)', description: 'تصدير قوائم الطلبات والعملاء إلى ملفات Excel', category: 'sales_finance' },

  // 3. العملاء والتقييمات
  { id: 'manage_customers', label: 'الزبائن والعملاء', description: 'استعراض قاعدة بيانات العملاء وسجل طلباتهم', category: 'customers_reviews' },
  { id: 'manage_reviews', label: 'آراء الزبائن', description: 'مراجعة تقييمات العملاء وتفعيل ظهورها على المتجر أو إخفاؤها أو حذفها', category: 'customers_reviews' },

  // 4. الكتالوج والمخزن
  { id: 'manage_products', label: 'إدارة المنتجات (عرض وتعديل)', description: 'استعراض وإضافة وتعديل المنتجات والخيارات والأسعار والصور', category: 'catalog_inventory' },
  { id: 'delete_products', label: 'حذف المنتجات', description: 'حذف المنتجات نهائياً من كتالوج المتجر', category: 'catalog_inventory' },
  { id: 'manage_categories', label: 'أقسام المتجر', description: 'إضافة وتعديل وحذف أقسام المتجر وصورها وترتيب عرضها', category: 'catalog_inventory' },
  { id: 'manage_inventory', label: 'المخزن وتتبع الدفعات', description: 'إدارة دفعات التوريد وحركات المخزون ومراقبة النواقص', category: 'catalog_inventory' },

  // 5. التسويق والعروض
  { id: 'manage_promotions', label: 'العروض الترويجية', description: 'إنشاء وتعديل وإدارة بنرات العروض والحملات الترويجية', category: 'marketing' },
  { id: 'manage_coupons', label: 'كوبونات الخصم', description: 'إنشاء وتعديل وتفعيل كوبونات وأكواد الخصم للعملاء', category: 'marketing' },

  // 6. الفريق والنظام
  { id: 'manage_staff', label: 'فريق العمل والصلاحيات', description: 'إضافة موظفين جدد وتحديد صلاحياتهم وتعديل أو إيقاف حساباتهم', category: 'team_system' },
  { id: 'view_logs', label: 'سجل العمليات والنشاط', description: 'مراقبة كافة العمليات والتعديلات التي تمت من طرف أي مستخدم', category: 'team_system' },

  // 7. الإعدادات والأمان
  { id: 'manage_settings', label: 'الإعدادات العامة', description: 'تعديل بيانات المتجر الأساسية وحالة استقبال الطلبات', category: 'settings' },
  { id: 'manage_communication', label: 'التواصل وتوجيه الطلبات', description: 'تعديل أرقام التواصل وتوجيه الطلبات وواتساب', category: 'settings' },
  { id: 'manage_shipping', label: 'الشحن ومناطق التوصيل', description: 'تعديل الشحن والمدن ورسوم التوصيل والاستلام من المعرض', category: 'settings' },
  { id: 'manage_storage', label: 'مساحة البيانات والملفات', description: 'إدارة ملفات الصور وإشعارات الدفع وقياس المساحة', category: 'settings' },
  { id: 'manage_payment_settings', label: 'طرق الدفع والتحصيل', description: 'إدارة طرق الدفع والحسابات وتعليمات التحويل', category: 'settings' },
  { id: 'manage_currencies', label: 'العملات وأسعار الصرف', description: 'تعديل العملات وأسعار الصرف المعروضة للزبائن', category: 'settings' },
  { id: 'manage_signature', label: 'التوقيع والاعتماد', description: 'تعديل وحفظ التوقيع الرسمي المعتمد على الفواتير', category: 'settings' },
  { id: 'manage_backup', label: 'النسخ الاحتياطي والاستعادة', description: 'تصدير نسخ احتياطية شاملة للبيانات واستعادتها ومتابعة سجلها', category: 'settings' },
]

export type StaffRole = 'super_admin' | 'sales' | 'inventory' | 'accountant' | 'support' | 'custom'

export interface StaffMember {
  id: string
  authUserId?: string
  name: string
  username: string
  email?: string
  phone?: string
  password?: string
  role: StaffRole
  roleTitle: string
  permissions: StaffPermission[]
  status: 'active' | 'inactive'
  notes?: string
  createdAt: string
  updatedAt?: string
  lastLoginAt?: string
}

export type AuditActionType =
  | 'auth_login'
  | 'auth_logout'
  | 'product_create'
  | 'product_update'
  | 'product_delete'
  | 'category_create'
  | 'category_update'
  | 'category_delete'
  | 'order_create'
  | 'order_update'
  | 'order_status_update'
  | 'order_payment_confirm'
  | 'order_receipt_upload'
  | 'order_cancel'
  | 'order_delete'
  | 'invoice_create'
  | 'invoice_update'
  | 'invoice_delete'
  | 'coupon_create'
  | 'coupon_update'
  | 'coupon_delete'
  | 'promotion_create'
  | 'promotion_update'
  | 'promotion_delete'
  | 'settings_update'
  | 'staff_create'
  | 'staff_update'
  | 'staff_delete'
  | 'staff_status_toggle'

export interface AuditLog {
  id: string
  userId?: string
  userEmail: string
  userName: string
  action: AuditActionType
  actionLabel: string
  entity: 'product' | 'order' | 'invoice' | 'category' | 'coupon' | 'promotion' | 'settings' | 'staff' | 'auth'
  entityId?: string
  entityName?: string
  details: string
  ipAddress?: string
  createdAt: string
}

export type AdminUser = {
  email: string
  username?: string
  idToken: string
  authUserId?: string
  name?: string
  role?: StaffRole
  roleTitle?: string
  permissions?: StaffPermission[]
  isSuperAdmin?: boolean
}

export type Category = {
  id: string
  name: string
  slug: string
  description?: string
  imageUrl?: string
  isVisible: boolean
  order: number
  createdAt?: string
}

export type ProductImage = {
  url: string
  fileId?: string
  alt: string
  order: number
}

export type ProductOption = {
  id: string
  name: string
  values: string[]
}

export type ProductVariant = {
  id: string
  productId: string
  title: string
  sku?: string
  price: number
  salePrice?: number
  costPrice?: number
  stockQuantity: number
  lowStockThreshold?: number
  optionsValues: Record<string, string>
  colorHex?: string
  imageUrl?: string
  isAvailable?: boolean
}

export type InventoryBatch = {
  id: string
  productId: string
  productName: string
  variantId?: string
  variantTitle?: string
  batchNumber: string
  quantityReceived: number
  quantityRemaining: number
  unitCost?: number
  supplierName?: string
  notes?: string
  receivedAt: string
  expiryDate?: string
  createdAt: string
}

export type InventoryTransaction = {
  id: string
  productId: string
  productName: string
  variantId?: string
  variantTitle?: string
  orderId?: string
  batchId?: string
  type: 'inward_batch' | 'order_sale' | 'order_cancel' | 'manual_adjustment' | 'return'
  quantityChange: number
  balanceAfter: number
  reason: string
  createdBy?: string
  createdAt: string
}

export type Product = {
  id: string
  name: string
  slug: string
  description: string
  price: number
  categoryId: string
  categoryName: string
  isAvailable: boolean
  isPublished: boolean
  images: ProductImage[]
  badge?: string
  isFeatured?: boolean
  salePrice?: number
  saleStartDate?: string
  saleEndDate?: string
  order?: number
  createdAt?: string
  updatedAt?: string
  hasVariants?: boolean
  options?: ProductOption[]
  variants?: ProductVariant[]
  stockQuantity?: number
  lowStockThreshold?: number
  costPrice?: number
}

export type OrderStatus = 'جديد' | 'قيد التجهيز' | 'تم التواصل' | 'مكتمل' | 'ملغي'
export type ShippingStatus = 'free' | 'standard'
export type DeliveryCity = {
  name: string
  fee: number
}
export type PaymentStatus = 'pending' | 'paid' | 'cancelled'
export type PaymentMethodType = 'wallet' | 'bank' | 'custom'
export type PaymentMethodId = 'jawwalpay' | 'palpay' | 'bank_palestine' | 'other' | (string & {})

export type PaymentMethodDetails = {
  accountName: string
  accountNumber: string
  iban: string
  branch: string
  instructions: string
  paymentLink: string
}

export type PaymentMethod = PaymentMethodDetails & {
  id: PaymentMethodId
  label: string
  enabled: boolean
  type?: PaymentMethodType
  /** Legacy field kept for settings saved by older versions. */
  details: string
}

export type OrderItem = {
  productId: string
  productName: string
  price: number
  quantity?: number
  image: string
  variantId?: string
  variantTitle?: string
  variantSku?: string
  optionsValues?: Record<string, string>
}

export type Order = {
  id: string
  customer: string
  phone?: string
  email?: string
  governorate?: string
  city?: string
  address?: string
  deliveryNotes?: string
  fulfillmentMethod?: 'delivery' | 'pickup'
  pickupAt?: string
  notes?: string
  items: OrderItem[]
  total: number
  itemsCount: number
  displayCurrency?: CurrencyCode
  displayRate?: number
  displayTotal?: number
  shippingStatus?: ShippingStatus
  shippingThreshold?: number
  shippingFee?: number
  shippingFeeIncluded?: boolean
  paymentStatus?: PaymentStatus
  requestedPaymentMethod?: PaymentMethodId
  paymentMethod?: PaymentMethodId
  paymentMethodLabel?: string
  paymentDetails?: PaymentMethodDetails
  paymentReference?: string
  paymentReceiptUrl?: string
  paymentConfirmedAt?: string
  couponCode?: string
  discountAmount?: number
  status: OrderStatus
  createdAt: string
  updatedAt?: string
}

export type CouponType = 'percentage' | 'fixed'

export type Coupon = {
  id: string
  code: string
  type: CouponType
  value: number
  startDate: string
  endDate: string
  usageLimit?: number
  usedCount: number
  isActive: boolean
}

export type Promotion = {
  id: string
  title: string
  description?: string
  imageUrl: string
  targetLink?: string
  startDate: string
  endDate: string
  isActive: boolean
}

export type InvoiceType = 'sale' | 'purchase'

export type InvoiceItem = {
  id: string
  productId?: string
  name: string
  /** Product/variant thumbnail captured when the invoice is issued. */
  image?: string
  price: number
  quantity: number
  /** Discount amount in ILS applied to the whole line. */
  discount: number
}

export type InvoiceSignature = {
  /** Handwritten signature exported from the signature pad (PNG data URL). */
  drawing?: string
  /** Uploaded signature or stamp image (data URL). */
  image?: string
}

export type Invoice = {
  id: string
  invoiceNumber: string
  type: InvoiceType
  /** Original order id when this invoice was issued from an order. */
  orderId?: string
  customerName: string
  customerPhone: string
  deliveryAddress: string
  items: InvoiceItem[]
  /** Extra discount amount in ILS applied to the whole invoice. */
  extraDiscount: number
  notes?: string
  signature?: InvoiceSignature
  paymentMethod?: string
  paymentMethodLabel?: string
  createdAt: string
  updatedAt?: string
}

export type InvoiceDraft = Omit<Invoice, 'id'>

export type CartItem = Product & {
  quantity: number
  selectedVariant?: ProductVariant
  cartKey?: string
}

export type ToastType = 'success' | 'error' | 'info'

export type Toast = {
  id: string
  message: string
  type: ToastType
}

export type OrderRouting = 'dashboard' | 'whatsapp'

export type CurrencyCode = 'ILS' | 'USD' | 'EUR'

export type SocialLinks = {
  instagram: string
  facebook: string
  tiktok: string
}

export type SiteSettings = {
  storeName: string
  whatsappNumber: string
  phone: string
  email: string
  address: string
  orderRouting: OrderRouting
  /** When false, automatic free shipping is suspended without losing the saved threshold. */
  freeShippingEnabled?: boolean
  freeShippingThreshold: number
  deliveryCities: DeliveryCity[]
  /** Controls whether customers can choose in-store pickup at checkout. */
  pickupEnabled?: boolean
  deliveryFeeEnabled?: boolean
  deliveryFeeAddToInvoice?: boolean
  deliveryFeeOnCashOnDelivery?: boolean
  paymentMethods: PaymentMethod[]
  ordersEnabled: boolean
  usdRate: number
  eurRate: number
  socialLinks: SocialLinks
  /** Default invoice signature (handwritten and/or uploaded) shared across devices. */
  invoiceSignature?: InvoiceSignature
  /** Global ordering of products by ID */
  productOrder?: string[]
  /** Mobile external notifications via Telegram Bot */
  telegramBotToken?: string
  telegramChatId?: string
  telegramNotificationsEnabled?: boolean
  adminAlertPhone?: string
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  storeName: 'شركة فيولا للمنتجات الطبيعية',
  whatsappNumber: '',
  phone: '',
  email: 'info@viola.ps',
  address: 'فلسطين — توصيل لكافة المناطق',
  orderRouting: 'dashboard',
  freeShippingEnabled: true,
  freeShippingThreshold: 350,
  deliveryCities: [
    { name: 'غزة', fee: 0 }, { name: 'النصر', fee: 0 }, { name: 'الرمال', fee: 0 }, { name: 'التجمع', fee: 0 },
    { name: 'دير البلح', fee: 0 }, { name: 'خان يونس', fee: 0 }, { name: 'رفح', fee: 0 }, { name: 'شمال غزة', fee: 0 },
  ],
  pickupEnabled: true,
  deliveryFeeEnabled: false,
  deliveryFeeAddToInvoice: true,
  deliveryFeeOnCashOnDelivery: true,
  paymentMethods: [
    { id: 'jawwalpay', label: 'جوال باي (Jawwal Pay)', enabled: true, type: 'wallet', accountName: '', accountNumber: '', iban: '', branch: '', instructions: '', paymentLink: '', details: '' },
    { id: 'palpay', label: 'بال باي (PalPay)', enabled: true, type: 'wallet', accountName: '', accountNumber: '', iban: '', branch: '', instructions: '', paymentLink: '', details: '' },
    { id: 'bank_palestine', label: 'بنك فلسطين (Bank of Palestine)', enabled: true, type: 'bank', accountName: '', accountNumber: '', iban: '', branch: '', instructions: '', paymentLink: '', details: '' },
    { id: 'other', label: 'طريقة دفع مخصصة / كاش', enabled: false, type: 'custom', accountName: '', accountNumber: '', iban: '', branch: '', instructions: '', paymentLink: '', details: '' },
  ],
  ordersEnabled: true,
  usdRate: 3.65,
  eurRate: 3.95,
  productOrder: [],
  telegramBotToken: '',
  telegramChatId: '',
  telegramNotificationsEnabled: false,
  adminAlertPhone: '',
  socialLinks: {
    instagram: '',
    facebook: '',
    tiktok: '',
  },
}

export type NewsletterSubscriber = {
  id: string
  /** Friend's name — for subscriptions made through the WhatsApp list. */
  name?: string
  /** WhatsApp number, stored as international digits (e.g. 970599123456). */
  phone?: string
  /** Legacy field kept for older subscriptions created before the WhatsApp list. */
  email?: string
  createdAt: string
  source?: string
  status?: 'active' | 'unsubscribed'
}

export type CustomerReview = {
  id: string
  customerName: string
  city?: string
  rating: number
  comment: string
  orderId?: string
  isVisible: boolean
  createdAt: string
}
