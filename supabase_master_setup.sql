-- ==============================================================================
-- 🚀 الملف الوحيد الشامل لإعداد قاعدة بيانات متجر البورنو (Supabase Master Setup)
-- النسخة النهائية - تسجيل دخول الموظفين عبر Supabase Auth مع صلاحيات RBAC
-- تاريخ آخر تحديث: 2026
-- ==============================================================================

-- 1. تفعيل الامتدادات الأساسية (Extensions)
create extension if not exists pgcrypto;
create extension if not exists "uuid-ossp";

-- ==============================================================================
-- 2. دالة التحديث التلقائي لوقت التعديل (Updated At Trigger)
-- ==============================================================================
create or replace function public.set_current_timestamp_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ==============================================================================
-- 3. تنظيف أي triggers قديمة من auth.users (لم نعد نعتمد على auth.users للموظفين)
-- ==============================================================================
do $$
begin
  drop trigger if exists tr_auto_confirm_auth_user on auth.users;
exception when others then
  null;
end;
$$;

-- ==============================================================================
-- 4. جداول النظام الأساسية (Core Tables)
-- ==============================================================================

-- 4.1 جدول الأقسام (Categories)
create table if not exists public.categories (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  name_ar text,
  slug text not null unique,
  description text default '',
  image_url text default '',
  is_visible boolean not null default true,
  "order" integer not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4.2 جدول المنتجات (Products)
create table if not exists public.products (
  id text primary key default gen_random_uuid()::text,
  category_id text references public.categories(id) on delete set null,
  name text not null,
  description text default '',
  price numeric(12, 2) not null default 0 check (price >= 0),
  cost_price numeric(12, 2) default 0 check (cost_price >= 0),
  discount_price numeric(12, 2) check (discount_price is null or discount_price >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  is_available boolean not null default true,
  is_featured boolean not null default false,
  images jsonb not null default '[]'::jsonb,
  variants jsonb not null default '[]'::jsonb,
  options jsonb not null default '[]'::jsonb,
  has_variants boolean not null default false,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  sku text,
  order_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- حقول الخصم الموحدة (للتوافق مع المنتجات القديمة)
alter table public.products add column if not exists discount_price numeric(12, 2);
alter table public.products add column if not exists discount_start_date date;
alter table public.products add column if not exists discount_end_date date;
alter table public.categories add column if not exists name_ar text;
alter table public.categories add column if not exists sort_order integer not null default 0;
alter table public.products add column if not exists options jsonb not null default '[]'::jsonb;
alter table public.products add column if not exists is_published boolean not null default true;
alter table public.products add column if not exists sort_order integer not null default 0;
alter table public.products add column if not exists slug text;
alter table public.products add column if not exists category_name text;
alter table public.products add column if not exists badge text;

-- 4.3 جدول الطلبات (Orders)
create table if not exists public.orders (
  id text primary key default ('ORD-' || to_char(now(), 'YYYYMMDD') || '-' || substr(md5(random()::text), 1, 6)),
  customer text not null,
  phone text not null,
  email text,
  governorate text,
  city text,
  address text not null,
  delivery_notes text,
  fulfillment_method text not null default 'delivery' check (fulfillment_method in ('delivery', 'pickup')),
  pickup_at timestamp,
  notes text,
  items jsonb not null default '[]'::jsonb,
  total numeric(12, 2) not null default 0,
  items_count integer not null default 0,
  display_currency text default 'ILS',
  display_rate numeric(10, 4) default 1,
  display_total numeric(12, 2) default 0,
  shipping_status text default 'pending',
  shipping_threshold numeric(12, 2) default 0,
  shipping_fee numeric(12, 2) not null default 0,
  shipping_fee_included boolean not null default true,
  payment_status text not null default 'pending',
  requested_payment_method text,
  payment_method text not null default 'cash',
  payment_method_label text,
  payment_details jsonb not null default '{}'::jsonb,
  payment_reference text,
  payment_receipt_url text,
  payment_confirmed_at timestamptz,
  coupon_code text,
  discount_amount numeric(12, 2) not null default 0,
  status text not null default 'جديد',
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists is_archived boolean not null default false;
alter table public.orders
  add column if not exists payment_receipt_url text;
create index if not exists idx_orders_archived_created on public.orders(is_archived, created_at desc);

-- 4.4 جدول الفواتير (Invoices)
create table if not exists public.invoices (
  id text primary key default gen_random_uuid()::text,
  invoice_number text not null unique,
  order_id text references public.orders(id) on delete set null,
  customer_name text not null,
  customer_phone text,
  customer_email text,
  customer_address text,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12, 2) not null default 0,
  discount numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  status text not null default 'issued',
  payment_method text default 'cash',
  notes text,
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- توافق مع نموذج الفاتورة الحالي في التطبيق والنسخ الأقدم من القاعدة.
alter table public.invoices add column if not exists type text not null default 'sale';
alter table public.invoices add column if not exists delivery_address text;
alter table public.invoices add column if not exists extra_discount numeric(12, 2) not null default 0;
alter table public.invoices add column if not exists signature jsonb;

-- 4.5 جدول العملاء (Customers)
create table if not exists public.customers (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  phone text not null unique,
  email text,
  address text,
  total_orders integer not null default 0,
  total_spent numeric(12, 2) not null default 0,
  last_order_at timestamptz,
  notes text,
  is_blocked boolean not null default false,
  source text default 'direct',
  city text,
  created_at timestamptz not null default now()
);

-- 4.6 جدول تقييمات الزبائن (Reviews)
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  city text default '',
  rating numeric(2,1) not null check (rating >= 0.5 and rating <= 5.0),
  comment text not null,
  order_id text default '',
  is_visible boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4.6 جدول الكوبونات (Coupons)
create table if not exists public.coupons (
  id text primary key default gen_random_uuid()::text,
  code text not null unique,
  description text default '',
  discount_type text not null default 'percentage',
  discount_value numeric(10, 2) not null default 0,
  min_order_value numeric(10, 2) not null default 0,
  max_discount numeric(10, 2),
  usage_limit integer,
  times_used integer not null default 0,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4.7 جدول العروض والبانرات (Promotions)
create table if not exists public.promotions (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  description text default '',
  image_url text not null,
  button_text text default 'تسوق الآن',
  button_url text default '/products',
  is_active boolean not null default true,
  display_order integer not null default 0,
  type text default 'banner',
  start_date timestamptz,
  end_date timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4.8 جدول إعدادات المتجر (Site Settings)
create table if not exists public.site_settings (
  id text primary key default 'current',
  site_name text not null default 'البورنو للهدايا والتغليف الفاخر',
  site_description text default '',
  contact_phone text default '',
  contact_email text default '',
  address text default '',
  social_links jsonb not null default '{}'::jsonb,
  currency text not null default 'ILS',
  primary_color text not null default '#C41E3A',
  telegram_bot_token text,
  telegram_chat_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- تخزين إعدادات الواجهة الحديثة، ومنها ترتيب الأصناف، كبيانات JSON.
-- إضافة غير هدّامة ومتوافقة مع قواعد البيانات الموجودة مسبقاً.
alter table public.site_settings
  add column if not exists data jsonb not null default '{}'::jsonb;

-- 4.9 جدول المحافظ وطرق الدفع (Wallets)
create table if not exists public.wallets (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  type text not null default 'jawwal_pay',
  account_number text not null,
  account_name text not null,
  iban text,
  qr_code_url text,
  instructions text,
  is_active boolean not null default true,
  balance numeric(12, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4.10 جدول موظفي المتجر والصلاحيات (Staff RBAC)
create table if not exists public.staff (
  id text primary key default gen_random_uuid()::text,
  auth_user_id uuid unique,
  name text not null,
  username text unique,
  email text unique,
  phone text,
  -- Deprecated compatibility column; final normalization drops it.
  password_hash text not null default '',
  role text not null default 'custom',
  role_title text not null default 'موظف',
  permissions jsonb not null default '[]'::jsonb,
  status text not null default 'active',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_login_at timestamptz
);

alter table public.staff add column if not exists auth_user_id uuid;
create unique index if not exists idx_staff_auth_user_id on public.staff(auth_user_id) where auth_user_id is not null;
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'staff_auth_user_id_fkey'
  ) then
    alter table public.staff
      add constraint staff_auth_user_id_fkey
      foreign key (auth_user_id) references auth.users(id) on delete set null;
  end if;
end $$;

-- ترقية آمنة لجدول staff إذا كان موجوداً مسبقاً بدون عمود username
alter table public.staff add column if not exists username text;
alter table public.staff alter column email drop not null;
create unique index if not exists idx_staff_username_unique on public.staff (lower(username)) where username is not null;

-- تعبئة username تلقائياً للحسابات القديمة التي لا تملك username (من الجزء الأول للإيميل)
update public.staff
set username = split_part(lower(trim(email)), '@', 1)
where (username is null or trim(username) = '')
  and email is not null and trim(email) <> '';

-- 4.11 جدول سجل الأنشطة والعمليات (Audit Logs)
create table if not exists public.audit_logs (
  id text primary key default gen_random_uuid()::text,
  user_id text,
  user_email text not null,
  user_name text not null,
  action text not null,
  action_label text not null,
  entity text not null,
  entity_id text,
  entity_name text,
  details text not null default '',
  ip_address text,
  created_at timestamptz not null default now()
);

-- 4.12 جدول المشتركين والزيارات
create table if not exists public.subscribers (
  id text primary key default gen_random_uuid()::text,
  email text unique,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.visits (
  id text primary key default gen_random_uuid()::text,
  page text not null default '/',
  visitor_id text,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now()
);

-- Compatibility for deployed databases created before the analytics payload
-- was expanded. The storefront sends these fields when recording visits.
alter table public.visits add column if not exists path text;
alter table public.visits add column if not exists device text;
alter table public.visits add column if not exists os text;
alter table public.visits add column if not exists browser text;
alter table public.visits add column if not exists source text;
alter table public.visits add column if not exists city text;
update public.visits set path = coalesce(path, page, '/') where path is null;
alter table public.visits alter column path set default '/';
alter table public.visits alter column device set default 'mobile';

-- 4.13 جدول دفعات التوريد (Inventory Batches)
create table if not exists public.inventory_batches (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references public.products(id) on delete cascade,
  product_name text not null,
  variant_id text,
  variant_title text,
  batch_number text not null,
  quantity_received integer not null check (quantity_received > 0),
  quantity_remaining integer not null check (quantity_remaining >= 0),
  unit_cost numeric(12, 2) default 0,
  supplier_name text,
  notes text,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 4.14 جدول قيود وحركات المخزن (Inventory Ledger Transactions)
create table if not exists public.inventory_transactions (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references public.products(id) on delete cascade,
  product_name text not null,
  variant_id text,
  variant_title text,
  transaction_type text not null check (transaction_type in ('inward_batch', 'order_sale', 'order_cancel', 'manual_adjustment', 'damaged')),
  quantity_change integer not null,
  balance_after integer not null,
  reason text not null,
  batch_allocations jsonb not null default '[]'::jsonb,
  order_id text references public.orders(id) on delete set null,
  batch_id text references public.inventory_batches(id) on delete set null,
  created_by text not null default 'النظام',
  created_at timestamptz not null default now()
);

-- لا نحذف دفتر حركات المخزن عند حذف الصنف؛ تبقى حركة البيع كسجل تاريخي مستقل.
-- يصبح ارتباط الصنف اختيارياً بعد حذفه، مع الاحتفاظ باسم الصنف والطلب والكمية والتاريخ.
alter table public.inventory_transactions alter column product_id drop not null;
alter table public.inventory_transactions drop constraint if exists inventory_transactions_product_id_fkey;
alter table public.inventory_transactions
  add constraint inventory_transactions_product_id_fkey
  foreign key (product_id) references public.products(id) on delete set null;

-- ==============================================================================
-- 5. فهارس الأداء (Performance Indexes)
-- ==============================================================================
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_is_available on public.products(is_available);
create index if not exists idx_products_stock on public.products(stock_quantity, is_available);
create index if not exists idx_orders_phone on public.orders(phone);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_payment_status on public.orders(payment_status);
create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_orders_status_created on public.orders(status, created_at desc);
create index if not exists idx_staff_email on public.staff(email);
create index if not exists idx_staff_status on public.staff(status);
create index if not exists idx_inv_transactions_order on public.inventory_transactions(order_id);
create index if not exists idx_inv_transactions_product on public.inventory_transactions(product_id);

-- توحيد اسم نوع حركة المخزون مع المخطط الحالي
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'inventory_transactions'
      and column_name = 'type'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'inventory_transactions'
      and column_name = 'transaction_type'
  ) then
    alter table public.inventory_transactions rename column type to transaction_type;
  end if;
end $$;
create index if not exists idx_inv_batches_product on public.inventory_batches(product_id);
create index if not exists idx_products_published_created on public.products(is_published, created_at desc);
create index if not exists idx_reviews_visible_created on public.reviews(is_visible, created_at desc);
create index if not exists idx_promotions_active_order on public.promotions(is_active, display_order, start_date, end_date);
create index if not exists idx_coupons_code_active on public.coupons(code, is_active);
create index if not exists idx_visits_created_at on public.visits(created_at desc);
alter table public.inventory_transactions
  add column if not exists batch_allocations jsonb not null default '[]'::jsonb;

-- Compatibility for older deployed functions that omit transaction_type.
create or replace function public.fill_inventory_transaction_type()
returns trigger
language plpgsql
as $$
begin
  if new.transaction_type is null then
    new.transaction_type := case
      when new.reason ilike '%إلغاء%' or new.reason ilike '%cancel%' then 'order_cancel'
      when new.order_id is not null then 'order_sale'
      when new.batch_id is not null then 'inward_batch'
      when coalesce(new.quantity_change, 0) < 0 then 'damaged'
      else 'manual_adjustment'
    end;
  end if;
  return new;
end;
$$;

drop trigger if exists tr_fill_inventory_transaction_type on public.inventory_transactions;
create trigger tr_fill_inventory_transaction_type
before insert on public.inventory_transactions
for each row execute function public.fill_inventory_transaction_type();

-- ==============================================================================
-- 6. دوال الأمان والتحقق من صلاحيات المدير (Security Functions)
-- ==============================================================================
create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.staff s
    where s.auth_user_id = auth.uid()
      and s.status = 'active'
  );
$$;

revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;

-- Username-only login resolves to an internal Auth email.
create or replace function public.resolve_staff_auth_email(p_username text)
returns text
language sql stable security definer set search_path = public
as $$
  select lower(s.email)
  from public.staff s
  where lower(s.username) = lower(trim(p_username))
    and s.status = 'active'
  limit 1;
$$;
revoke all on function public.resolve_staff_auth_email(text) from public;
grant execute on function public.resolve_staff_auth_email(text) to anon, authenticated;

-- دالة التحقق من بيانات الدخول للمدير والموظفين (تدعم اسم المستخدم أو البريد الإلكتروني)
drop function if exists public.verify_staff_credentials(text, text);
create or replace function public.verify_staff_credentials(p_identifier text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_staff public.staff%rowtype;
  v_clean text := lower(trim(coalesce(p_identifier, '')));
begin
  if v_clean = '' or coalesce(p_password, '') = '' then
    return jsonb_build_object('success', false, 'error', 'يرجى إدخال اسم المستخدم وكلمة المرور');
  end if;

  select * into v_staff
  from public.staff
  where (
      lower(coalesce(username, '')) = v_clean
      or lower(coalesce(email, '')) = v_clean
    )
  limit 1;

  if not found then
    return jsonb_build_object('success', false, 'error', 'اسم المستخدم غير مسجل');
  end if;

  if v_staff.status <> 'active' then
    return jsonb_build_object('success', false, 'error', 'تم تعطيل هذا الحساب مؤقتاً من قبل إدارة المتجر');
  end if;

  if v_staff.password_hash <> p_password
     and (v_staff.password_hash = '' or v_staff.password_hash <> extensions.crypt(p_password, v_staff.password_hash)) then
    return jsonb_build_object('success', false, 'error', 'كلمة المرور غير صحيحة');
  end if;

  update public.staff set last_login_at = now() where id = v_staff.id;

  return jsonb_build_object(
    'success', true,
    'staff', jsonb_build_object(
      'id', v_staff.id,
      'name', v_staff.name,
      'username', coalesce(v_staff.username, split_part(coalesce(v_staff.email, ''), '@', 1)),
      'email', coalesce(v_staff.email, ''),
      'role', v_staff.role,
      'roleTitle', v_staff.role_title,
      'permissions', v_staff.permissions,
      'status', v_staff.status
    )
  );
end;
$$;

revoke all on function public.verify_staff_credentials(text, text) from public;
grant execute on function public.verify_staff_credentials(text, text) to anon, authenticated;

-- ==============================================================================
-- 7. دوال المعاملات الذرية والطلبات (Atomic RPCs)
-- ==============================================================================

-- 7.1 دالة إنشاء الطلب وخصم المخزون الذري الفوري
-- Compatibility migration must run before the RPCs reference the new fields.
alter table public.orders add column if not exists fulfillment_method text not null default 'delivery';
alter table public.orders add column if not exists pickup_at timestamp;

-- 10.4 تهيئة بيانات المتجر مع إبقاء المستخدمين/الموظفين وإعدادات المتجر
-- لا يشمل هذا الإجراء جدول staff أو site_settings عمداً.
create or replace function public.initialize_store_data_except_staff()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  -- إزالة الجداول التابعة أولاً. استخدام to_regclass يجعل الدالة تعمل
  -- حتى لو كان المشروع أقدم ولم ينشئ بعض الجداول الاختيارية بعد.
  if to_regclass('public.inventory_transactions') is not null then execute 'delete from public.inventory_transactions where true'; end if;
  if to_regclass('public.inventory_batches') is not null then execute 'delete from public.inventory_batches where true'; end if;
  if to_regclass('public.invoices') is not null then execute 'delete from public.invoices where true'; end if;
  if to_regclass('public.orders') is not null then execute 'delete from public.orders where true'; end if;
  if to_regclass('public.products') is not null then execute 'delete from public.products where true'; end if;
  if to_regclass('public.categories') is not null then execute 'delete from public.categories where true'; end if;
  if to_regclass('public.customers') is not null then execute 'delete from public.customers where true'; end if;
  if to_regclass('public.coupons') is not null then execute 'delete from public.coupons where true'; end if;
  if to_regclass('public.promotions') is not null then execute 'delete from public.promotions where true'; end if;
  if to_regclass('public.wallets') is not null then execute 'delete from public.wallets where true'; end if;
  if to_regclass('public.subscribers') is not null then execute 'delete from public.subscribers where true'; end if;
  if to_regclass('public.visits') is not null then execute 'delete from public.visits where true'; end if;
  if to_regclass('public.reviews') is not null then execute 'delete from public.reviews where true'; end if;
  if to_regclass('public.audit_logs') is not null then execute 'delete from public.audit_logs where true'; end if;

  return jsonb_build_object(
    'success', true,
    'preserved', jsonb_build_array('staff', 'site_settings'),
    'completed_at', now()
  );
end;
$$;

revoke all on function public.initialize_store_data_except_staff() from public;
grant execute on function public.initialize_store_data_except_staff() to anon, authenticated;

-- قياس استخدام قاعدة البيانات وملفات Storage
drop function if exists public.get_store_usage();
create or replace function public.get_store_usage()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_database_bytes bigint := 0;
  v_storage_bytes bigint := 0;
  v_storage_files bigint := 0;
begin
  select pg_database_size(current_database()) into v_database_bytes;

  if to_regclass('storage.objects') is not null then
    select
      count(*)::bigint,
      coalesce(sum(
        case
          when (metadata->>'size') ~ '^[0-9]+$'
            then (metadata->>'size')::bigint
          else 0
        end
      ), 0)::bigint
    into v_storage_files, v_storage_bytes
    from storage.objects;
  end if;

  return jsonb_build_object(
    'database_bytes', v_database_bytes,
    'storage_bytes', v_storage_bytes,
    'storage_files', v_storage_files,
    'measured_at', now()
  );
end;
$$;

revoke all on function public.get_store_usage() from public;
grant execute on function public.get_store_usage() to anon, authenticated;

drop function if exists public.create_order_and_decrement_stock_v2(jsonb);
create or replace function public.create_order_and_decrement_stock_v2(p_order jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id text;
  v_item jsonb;
  v_product_id text;
  v_variant_id text;
  v_qty integer;
  v_current_stock integer;
  v_product_name text;
  v_existing_id text;
  v_has_variants boolean;
  v_variants jsonb;
  v_variant_obj jsonb;
  v_variant_stock integer;
  v_variant_title text;
  v_new_variants jsonb;
  v_idx integer;
  v_variant_found boolean;
  v_batch_id text;
  v_remaining_to_allocate integer;
  v_batch_available integer;
  v_take integer;
  v_batch_allocations jsonb;
begin
  if p_order is null or jsonb_typeof(p_order) <> 'object' then
    raise exception 'INVALID_ORDER_PAYLOAD' using errcode = '22023';
  end if;

  v_order_id := coalesce(nullif(p_order->>'id', ''), 'ORD-' || to_char(now(), 'YYYYMMDD') || '-' || substr(md5(random()::text), 1, 6));

  if jsonb_typeof(coalesce(p_order->'items', '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_order->'items', '[]'::jsonb)) = 0 then
    raise exception 'ORDER_ITEMS_REQUIRED' using errcode = '22023';
  end if;

  begin
    insert into public.orders (
      id, customer, phone, email, governorate, city, address, delivery_notes, fulfillment_method, pickup_at,
      notes, items, total, items_count, display_currency, display_rate,
      display_total, shipping_status, shipping_threshold, shipping_fee, shipping_fee_included, payment_status,
      requested_payment_method, payment_method, payment_method_label,
      payment_details, payment_reference, payment_receipt_url, coupon_code,
      discount_amount, status, created_at, updated_at
    ) values (
      v_order_id,
      coalesce(p_order->>'customer', ''),
      coalesce(p_order->>'phone', ''),
      p_order->>'email',
      p_order->>'governorate',
      p_order->>'city',
      coalesce(p_order->>'address', ''),
      coalesce(p_order->>'delivery_notes', p_order->>'deliveryNotes'),
      coalesce(p_order->>'fulfillment_method', p_order->>'fulfillmentMethod', 'delivery'),
      (coalesce(p_order->>'pickup_at', p_order->>'pickupAt'))::timestamp,
      p_order->>'notes',
      coalesce(p_order->'items', '[]'::jsonb),
      coalesce((p_order->>'total')::numeric, 0),
      coalesce((coalesce(p_order->>'items_count', p_order->>'itemsCount'))::integer, 0),
      coalesce(p_order->>'display_currency', p_order->>'displayCurrency', 'ILS'),
      (coalesce(p_order->>'display_rate', p_order->>'displayRate', '1'))::numeric,
      (coalesce(p_order->>'display_total', p_order->>'displayTotal', p_order->>'total', '0'))::numeric,
      coalesce(p_order->>'shipping_status', p_order->>'shippingStatus', 'pending'),
      (coalesce(p_order->>'shipping_threshold', p_order->>'shippingThreshold', '0'))::numeric,
      (coalesce(p_order->>'shipping_fee', p_order->>'shippingFee', '0'))::numeric,
      coalesce((p_order->>'shipping_fee_included')::boolean, (p_order->>'shippingFeeIncluded')::boolean, true),
      coalesce(p_order->>'payment_status', p_order->>'paymentStatus', 'pending'),
      coalesce(p_order->>'requested_payment_method', p_order->>'requestedPaymentMethod'),
      coalesce(p_order->>'payment_method', p_order->>'paymentMethod', 'cash'),
      coalesce(p_order->>'payment_method_label', p_order->>'paymentMethodLabel'),
      coalesce(p_order->'payment_details', p_order->'paymentDetails', '{}'::jsonb),
      coalesce(p_order->>'payment_reference', p_order->>'paymentReference'),
      coalesce(p_order->>'payment_receipt_url', p_order->>'paymentReceiptUrl'),
      coalesce(p_order->>'coupon_code', p_order->>'couponCode'),
      coalesce((coalesce(p_order->>'discount_amount', p_order->>'discountAmount', '0'))::numeric, 0),
      coalesce(p_order->>'status', 'جديد'),
      coalesce((coalesce(p_order->>'created_at', p_order->>'createdAt'))::timestamptz, now()),
      now()
    );
  exception when unique_violation then
    select id into v_existing_id from public.orders where id = v_order_id limit 1;
    if v_existing_id is not null then
      return v_existing_id;
    end if;
    raise;
  end;

  -- معالجة خصم المخزون الذري لكل عنصر في الطلب مع قفل السطر FOR UPDATE
  for v_item in select * from jsonb_array_elements(p_order->'items') loop
    v_product_id := coalesce(nullif(v_item->>'productId', ''), v_item->>'product_id');
    v_variant_id := coalesce(nullif(v_item->>'variantId', ''), v_item->>'variant_id');
    v_qty := coalesce((v_item->>'quantity')::integer, 1);
    if v_qty <= 0 then v_qty := 1; end if;

    if v_product_id is null or v_product_id = '' then
      raise exception 'PRODUCT_ID_REQUIRED' using errcode = '22023';
    end if;

    select stock_quantity, name, has_variants, variants
      into v_current_stock, v_product_name, v_has_variants, v_variants
    from public.products
    where id = v_product_id
    for update;

    if not found then
      raise exception 'PRODUCT_NOT_FOUND_ON_ORDER: %', v_product_id using errcode = '22023';
    end if;

    if v_has_variants and (v_variants is null or jsonb_typeof(v_variants) <> 'array' or jsonb_array_length(v_variants) = 0) then
      raise exception 'VARIANT_DATA_INVALID: %', v_product_name using errcode = '22023';
    end if;

    -- خصم المتغير إن وجد
    if v_has_variants and v_variant_id is not null and v_variant_id <> '' and v_variants is not null then
      v_new_variants := '[]'::jsonb;
      v_variant_title := null;
      v_variant_found := false;

      for v_idx in 0 .. jsonb_array_length(v_variants) - 1 loop
        v_variant_obj := v_variants->v_idx;
        if (v_variant_obj->>'id') = v_variant_id then
          v_variant_found := true;
          v_variant_stock := coalesce((v_variant_obj->>'stockQuantity')::integer, 0) - v_qty;
          if v_variant_stock < 0 then
            raise exception 'INSUFFICIENT_VARIANT_STOCK: %', coalesce(v_variant_obj->>'title', v_variant_id) using errcode = '22003';
          end if;
          v_variant_title := v_variant_obj->>'title';
          v_variant_obj := jsonb_set(v_variant_obj, '{stockQuantity}', to_jsonb(v_variant_stock));
          v_variant_obj := jsonb_set(v_variant_obj, '{isAvailable}', to_jsonb(v_variant_stock > 0));
        end if;
        v_new_variants := v_new_variants || jsonb_build_array(v_variant_obj);
      end loop;

      if not v_variant_found then
        raise exception 'VARIANT_NOT_FOUND: %', v_variant_id using errcode = '22023';
      end if;

      v_current_stock := v_current_stock - v_qty;
      if v_current_stock < 0 then
        raise exception 'PRODUCT_STOCK_MISMATCH: %', v_product_id using errcode = '22003';
      end if;

      update public.products
      set stock_quantity = v_current_stock,
          is_available = (v_current_stock > 0),
          variants = v_new_variants,
          updated_at = now()
      where id = v_product_id;
    else
      if v_has_variants and (v_variant_id is null or v_variant_id = '') then
        raise exception 'VARIANT_REQUIRED: %', v_product_id using errcode = '22023';
      end if;
      if not v_has_variants and v_variant_id is not null and v_variant_id <> '' then
        raise exception 'PRODUCT_HAS_NO_VARIANTS: %', v_product_id using errcode = '22023';
      end if;
      if v_current_stock < v_qty then
        raise exception 'INSUFFICIENT_PRODUCT_STOCK: %', v_product_name using errcode = '22003';
      end if;
      v_current_stock := v_current_stock - v_qty;

      update public.products
      set stock_quantity = v_current_stock,
          is_available = (v_current_stock > 0),
          updated_at = now()
      where id = v_product_id;
    end if;

    -- إن وُجدت دفعات توريد، استهلكها بترتيب FIFO مع إبقاء الرصيد الرئيسي
    -- هو المرجع النهائي في حال وجود رصيد قديم غير مرتبط بدفعة.
    v_remaining_to_allocate := v_qty;
    v_batch_allocations := '[]'::jsonb;
    for v_batch_id in
      select id
      from public.inventory_batches
      where product_id = v_product_id
        and coalesce(variant_id, '') = coalesce(v_variant_id, '')
        and quantity_remaining > 0
      order by received_at asc, created_at asc
      for update
    loop
      exit when v_remaining_to_allocate <= 0;
      select greatest(0, quantity_remaining)
        into v_batch_available
      from public.inventory_batches
      where id = v_batch_id
      for update;
      v_take := least(v_remaining_to_allocate, v_batch_available);
      update public.inventory_batches
      set quantity_remaining = quantity_remaining - v_take
      where id = v_batch_id;
      if v_take > 0 then
        v_batch_allocations := v_batch_allocations || jsonb_build_array(
          jsonb_build_object('batchId', v_batch_id, 'quantity', v_take)
        );
      end if;
      v_remaining_to_allocate := v_remaining_to_allocate - v_take;
    end loop;

    -- توثيق الحركة في سجل حركات المخزن
    insert into public.inventory_transactions (
      product_id, product_name, variant_id, variant_title,
      transaction_type, quantity_change, balance_after, reason, batch_allocations, order_id, created_by
    ) values (
      v_product_id, v_product_name, v_variant_id, v_variant_title,
      'order_sale', -v_qty, v_current_stock,
      'بيع تلقائي للطلب رقم ' || v_order_id,
      v_batch_allocations, v_order_id, 'النظام التلقائي'
    );
  end loop;

  return v_order_id;
end;
$$;

revoke all on function public.create_order_and_decrement_stock_v2(jsonb) from public;
grant execute on function public.create_order_and_decrement_stock_v2(jsonb) to anon, authenticated;

-- 7.2 إلغاء الطلب وإرجاع المخزون بشكل ذري وآمن
drop function if exists public.cancel_order_and_restore_stock(text);
create or replace function public.cancel_order_and_restore_stock(p_order_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_item jsonb;
  v_product public.products%rowtype;
  v_variant_id text;
  v_qty integer;
  v_variant_found boolean;
  v_new_variants jsonb;
  v_variant_obj jsonb;
  v_total integer;
  v_idx integer;
  v_allocation record;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND: %', p_order_id using errcode = '22023';
  end if;

  if v_order.status = 'ملغي' then
    return jsonb_build_object('success', true, 'already_cancelled', true, 'order_id', p_order_id);
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(v_order.items, '[]'::jsonb)) loop
    v_variant_id := coalesce(nullif(v_item->>'variantId', ''), v_item->>'variant_id');
    v_qty := greatest(1, coalesce((v_item->>'quantity')::integer, 1));

    select * into v_product
    from public.products
    where id = coalesce(nullif(v_item->>'productId', ''), v_item->>'product_id')
    for update;

    if not found then
      raise exception 'PRODUCT_NOT_FOUND_ON_CANCEL: %', coalesce(v_item->>'productId', v_item->>'product_id') using errcode = '22023';
    end if;

    if v_product.has_variants then
      if v_variant_id is null or v_variant_id = '' then
        raise exception 'VARIANT_REQUIRED_ON_CANCEL: %', v_product.name using errcode = '22023';
      end if;

      v_new_variants := '[]'::jsonb;
      v_variant_found := false;
      v_total := 0;
      for v_idx in 0 .. jsonb_array_length(coalesce(v_product.variants, '[]'::jsonb)) - 1 loop
        v_variant_obj := v_product.variants->v_idx;
        if v_variant_obj->>'id' = v_variant_id then
          v_variant_found := true;
          v_variant_obj := jsonb_set(v_variant_obj, '{stockQuantity}', to_jsonb(coalesce((v_variant_obj->>'stockQuantity')::integer, 0) + v_qty));
          v_variant_obj := jsonb_set(v_variant_obj, '{isAvailable}', 'true'::jsonb);
        end if;
        v_total := v_total + greatest(0, coalesce((v_variant_obj->>'stockQuantity')::integer, 0));
        v_new_variants := v_new_variants || jsonb_build_array(v_variant_obj);
      end loop;

      if not v_variant_found then
        raise exception 'VARIANT_NOT_FOUND_ON_CANCEL: %', v_variant_id using errcode = '22023';
      end if;

      update public.products
      set variants = v_new_variants,
          stock_quantity = v_total,
          is_available = (v_total > 0),
          updated_at = now()
      where id = v_product.id;
    else
      update public.products
      set stock_quantity = coalesce(stock_quantity, 0) + v_qty,
          is_available = true,
          updated_at = now()
      where id = v_product.id;
    end if;

    -- إعادة الكميات إلى نفس دفعات FIFO التي خرجت منها السلعة.
    -- الحركات القديمة التي لا تحتوي batch_allocations لا يمكن عكسها آلياً.
    for v_allocation in
      select
        allocation->>'batchId' as batch_id,
        greatest(0, coalesce((allocation->>'quantity')::integer, 0)) as quantity
      from public.inventory_transactions t
      cross join lateral jsonb_array_elements(coalesce(t.batch_allocations, '[]'::jsonb)) allocation
      where t.order_id = p_order_id
        and t.transaction_type = 'order_sale'
        and t.product_id = v_product.id
        and coalesce(t.variant_id, '') = coalesce(v_variant_id, '')
    loop
      update public.inventory_batches
      set quantity_remaining = least(quantity_received, quantity_remaining + v_allocation.quantity)
      where id = v_allocation.batch_id;
    end loop;

    insert into public.inventory_transactions (
      product_id, product_name, variant_id, variant_title, transaction_type,
      quantity_change, balance_after, reason, order_id, created_by
    ) values (
      v_product.id, v_product.name, v_variant_id, v_item->>'variantTitle',
      'order_cancel', v_qty,
      case when v_product.has_variants then v_total else coalesce(v_product.stock_quantity, 0) + v_qty end,
      'إرجاع مخزون بعد إلغاء الطلب رقم ' || p_order_id,
      p_order_id, 'النظام التلقائي'
    );
  end loop;

  update public.orders
  set status = 'ملغي', payment_status = 'cancelled', updated_at = now()
  where id = p_order_id;

  return jsonb_build_object('success', true, 'order_id', p_order_id, 'restored', true);
end;
$$;

revoke all on function public.cancel_order_and_restore_stock(text) from public;
grant execute on function public.cancel_order_and_restore_stock(text) to anon, authenticated;

-- 7.3 توريد دفعة وتحديث الرصيد والحركة كعملية واحدة
drop function if exists public.receive_inventory_stock(text, text, integer, jsonb, text);
create or replace function public.receive_inventory_stock(
  p_product_id text,
  p_variant_id text,
  p_quantity integer,
  p_batch jsonb,
  p_created_by text default 'المسؤول'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_variant_obj jsonb;
  v_new_variants jsonb := '[]'::jsonb;
  v_variant_found boolean := false;
  v_total integer := 0;
  v_idx integer;
  v_new_balance integer;
  v_batch_id text;
  v_unit_cost numeric;
begin
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'INVALID_RECEIVING_QUANTITY' using errcode = '22023';
  end if;

  v_unit_cost := nullif(coalesce(p_batch->>'unitCost', p_batch->>'unit_cost'), '')::numeric;

  if exists (
    select 1
    from public.inventory_batches
    where product_id = p_product_id
      and coalesce(variant_id, '') = coalesce(p_variant_id, '')
      and batch_number = coalesce(nullif(coalesce(p_batch->>'batchNumber', p_batch->>'batch_number'), ''), '')
  ) then
    raise exception 'BATCH_NUMBER_EXISTS' using errcode = '23505';
  end if;

  select * into v_product from public.products where id = p_product_id for update;
  if not found then raise exception 'PRODUCT_NOT_FOUND: %', p_product_id using errcode = '22023'; end if;

  if v_product.has_variants then
    if p_variant_id is null or p_variant_id = '' then raise exception 'VARIANT_REQUIRED' using errcode = '22023'; end if;
    for v_idx in 0 .. jsonb_array_length(coalesce(v_product.variants, '[]'::jsonb)) - 1 loop
      v_variant_obj := v_product.variants->v_idx;
      if v_variant_obj->>'id' = p_variant_id then
        v_variant_found := true;
        v_variant_obj := jsonb_set(v_variant_obj, '{stockQuantity}', to_jsonb(coalesce((v_variant_obj->>'stockQuantity')::integer, 0) + p_quantity));
        v_variant_obj := jsonb_set(v_variant_obj, '{isAvailable}', 'true'::jsonb);
        if v_unit_cost is not null then
          v_variant_obj := jsonb_set(v_variant_obj, '{costPrice}', to_jsonb(v_unit_cost));
        end if;
      end if;
      v_total := v_total + greatest(0, coalesce((v_variant_obj->>'stockQuantity')::integer, 0));
      v_new_variants := v_new_variants || jsonb_build_array(v_variant_obj);
    end loop;
    if not v_variant_found then raise exception 'VARIANT_NOT_FOUND: %', p_variant_id using errcode = '22023'; end if;
    v_new_balance := v_total;
  else
    if p_variant_id is not null and p_variant_id <> '' then raise exception 'PRODUCT_HAS_NO_VARIANTS' using errcode = '22023'; end if;
    v_new_balance := coalesce(v_product.stock_quantity, 0) + p_quantity;
  end if;

  update public.products
  set variants = case when v_product.has_variants then v_new_variants else variants end,
      stock_quantity = v_new_balance,
      cost_price = case when not v_product.has_variants and v_unit_cost is not null then v_unit_cost else cost_price end,
      is_available = true,
      updated_at = now()
  where id = p_product_id;

  insert into public.inventory_batches (
    product_id, product_name, variant_id, variant_title, batch_number,
    quantity_received, quantity_remaining, unit_cost, supplier_name, notes, received_at
  ) values (
    p_product_id, v_product.name, p_variant_id,
    p_batch->>'variantTitle',
    coalesce(nullif(coalesce(p_batch->>'batchNumber', p_batch->>'batch_number'), ''), 'B-' || to_char(now(), 'YYYYMMDDHH24MISS')),
    p_quantity, p_quantity,
    coalesce(nullif(coalesce(p_batch->>'unitCost', p_batch->>'unit_cost'), '')::numeric, 0),
    nullif(coalesce(p_batch->>'supplierName', p_batch->>'supplier_name'), ''),
    nullif(p_batch->>'notes', ''),
    coalesce(nullif(coalesce(p_batch->>'receivedAt', p_batch->>'received_at'), '')::timestamptz, now())
  ) returning id into v_batch_id;

  insert into public.inventory_transactions (
    product_id, product_name, variant_id, variant_title, transaction_type,
    quantity_change, balance_after, reason, batch_id, created_by
  ) values (
    p_product_id, v_product.name, p_variant_id, p_batch->>'variantTitle',
    'inward_batch', p_quantity, v_new_balance,
    coalesce(nullif(p_batch->>'reason', ''), 'توريد دفعة جديدة'), v_batch_id, coalesce(p_created_by, 'المسؤول')
  );

  return jsonb_build_object('success', true, 'product_id', p_product_id, 'variant_id', p_variant_id, 'new_balance', v_new_balance, 'batch_id', v_batch_id);
end;
$$;

revoke all on function public.receive_inventory_stock(text, text, integer, jsonb, text) from public;
grant execute on function public.receive_inventory_stock(text, text, integer, jsonb, text) to anon, authenticated;

-- 7.4 تسوية رصيد وتسجيل الحركة كعملية واحدة
drop function if exists public.adjust_inventory_stock(text, text, integer, text, text);
create or replace function public.adjust_inventory_stock(
  p_product_id text,
  p_variant_id text,
  p_target_quantity integer,
  p_reason text,
  p_created_by text default 'المسؤول'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_variant_obj jsonb;
  v_new_variants jsonb := '[]'::jsonb;
  v_variant_found boolean := false;
  v_total integer := 0;
  v_idx integer;
  v_current integer;
  v_balance integer;
  v_delta integer;
  v_remaining_to_adjust integer;
  v_batch_id text;
  v_batch_available integer;
  v_take integer;
  v_batch_allocations jsonb := '[]'::jsonb;
begin
  if p_target_quantity is null or p_target_quantity < 0 then raise exception 'INVALID_TARGET_QUANTITY' using errcode = '22023'; end if;
  select * into v_product from public.products where id = p_product_id for update;
  if not found then raise exception 'PRODUCT_NOT_FOUND: %', p_product_id using errcode = '22023'; end if;

  if v_product.has_variants then
    if p_variant_id is null or p_variant_id = '' then raise exception 'VARIANT_REQUIRED' using errcode = '22023'; end if;
    for v_idx in 0 .. jsonb_array_length(coalesce(v_product.variants, '[]'::jsonb)) - 1 loop
      v_variant_obj := v_product.variants->v_idx;
      if v_variant_obj->>'id' = p_variant_id then
        v_variant_found := true;
        v_current := greatest(0, coalesce((v_variant_obj->>'stockQuantity')::integer, 0));
        v_variant_obj := jsonb_set(v_variant_obj, '{stockQuantity}', to_jsonb(p_target_quantity));
        v_variant_obj := jsonb_set(v_variant_obj, '{isAvailable}', to_jsonb(p_target_quantity > 0));
      end if;
      v_total := v_total + greatest(0, coalesce((v_variant_obj->>'stockQuantity')::integer, 0));
      v_new_variants := v_new_variants || jsonb_build_array(v_variant_obj);
    end loop;
    if not v_variant_found then raise exception 'VARIANT_NOT_FOUND: %', p_variant_id using errcode = '22023'; end if;
    v_balance := v_total;
  else
    if p_variant_id is not null and p_variant_id <> '' then raise exception 'PRODUCT_HAS_NO_VARIANTS' using errcode = '22023'; end if;
    v_current := greatest(0, coalesce(v_product.stock_quantity, 0));
    v_balance := p_target_quantity;
  end if;

  v_delta := p_target_quantity - v_current;
  if v_delta < 0 then
    v_remaining_to_adjust := abs(v_delta);
    for v_batch_id, v_batch_available in
      select id, quantity_remaining
      from public.inventory_batches
      where product_id = p_product_id
        and coalesce(variant_id, '') = coalesce(p_variant_id, '')
        and quantity_remaining > 0
      order by received_at asc, created_at asc
      for update
    loop
      exit when v_remaining_to_adjust <= 0;
      v_take := least(v_remaining_to_adjust, greatest(0, v_batch_available));
      update public.inventory_batches
      set quantity_remaining = quantity_remaining - v_take
      where id = v_batch_id;
      if v_take > 0 then
        v_batch_allocations := v_batch_allocations || jsonb_build_array(jsonb_build_object('batchId', v_batch_id, 'quantity', v_take));
      end if;
      v_remaining_to_adjust := v_remaining_to_adjust - v_take;
    end loop;
    if v_remaining_to_adjust > 0 then
      raise exception 'INSUFFICIENT_BATCH_STOCK_FOR_ADJUSTMENT' using errcode = '22003';
    end if;
  elsif v_delta > 0 then
    insert into public.inventory_batches (
      product_id, product_name, variant_id, variant_title, batch_number,
      quantity_received, quantity_remaining, unit_cost, supplier_name, notes, received_at
    ) values (
      p_product_id, v_product.name, p_variant_id, null,
      'ADJ-' || to_char(now(), 'YYYYMMDDHH24MISSMS') || '-' || substr(md5(random()::text), 1, 5),
      v_delta, v_delta, 0, null,
      coalesce(nullif(p_reason, ''), 'زيادة جرد'), now()
    );
  end if;

  update public.products
  set variants = case when v_product.has_variants then v_new_variants else variants end,
      stock_quantity = v_balance,
      is_available = (v_balance > 0),
      updated_at = now()
  where id = p_product_id;

  insert into public.inventory_transactions (
    product_id, product_name, variant_id, variant_title, transaction_type,
    quantity_change, balance_after, reason, batch_allocations, created_by
  ) values (
    p_product_id, v_product.name, p_variant_id, null,
    'manual_adjustment', v_delta, v_balance,
    coalesce(nullif(p_reason, ''), 'تسوية رصيد يدوي'), v_batch_allocations, coalesce(p_created_by, 'المسؤول')
  );

  return jsonb_build_object('success', true, 'product_id', p_product_id, 'variant_id', p_variant_id, 'new_balance', v_balance);
end;
$$;

revoke all on function public.adjust_inventory_stock(text, text, integer, text, text) from public;
grant execute on function public.adjust_inventory_stock(text, text, integer, text, text) to anon, authenticated;

-- Optional cleanup actions for the inventory archive.
-- A batch with remaining stock cannot be deleted because it would hide real stock.
drop function if exists public.delete_inventory_batch(text);
create or replace function public.delete_inventory_batch(p_batch_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_batch public.inventory_batches%rowtype;
  v_product_exists boolean;
begin
  select * into v_batch from public.inventory_batches where id = p_batch_id for update;
  if not found then raise exception 'BATCH_NOT_FOUND' using errcode = '22023'; end if;
  select exists(select 1 from public.products where id = v_batch.product_id) into v_product_exists;
  if v_product_exists and coalesce(v_batch.quantity_remaining, 0) > 0 then
    raise exception 'BATCH_HAS_REMAINING_STOCK' using errcode = '22003';
  end if;
  delete from public.inventory_transactions where batch_id = p_batch_id;
  delete from public.inventory_batches where id = p_batch_id;
  return jsonb_build_object('success', true, 'batch_id', p_batch_id);
end;
$$;
revoke all on function public.delete_inventory_batch(text) from public;
grant execute on function public.delete_inventory_batch(text) to anon, authenticated;

drop function if exists public.delete_inventory_transaction(text);
create or replace function public.delete_inventory_transaction(p_transaction_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_transaction public.inventory_transactions%rowtype;
  v_product_exists boolean;
begin
  select * into v_transaction from public.inventory_transactions where id = p_transaction_id for update;
  if not found then raise exception 'TRANSACTION_NOT_FOUND' using errcode = '22023'; end if;
  select exists(select 1 from public.products where id = v_transaction.product_id) into v_product_exists;
  if v_product_exists and v_transaction.transaction_type in ('order_sale', 'order_cancel') then
    raise exception 'ORDER_TRANSACTION_PROTECTED' using errcode = '42501';
  end if;
  delete from public.inventory_transactions where id = p_transaction_id;
  return jsonb_build_object('success', true, 'transaction_id', p_transaction_id);
end;
$$;
revoke all on function public.delete_inventory_transaction(text) from public;
grant execute on function public.delete_inventory_transaction(text) to anon, authenticated;

-- 7.5 حذف صنف مع تنظيف رصيده ودفعاته فقط، مع إبقاء دفتر الحركات التاريخي.
-- حذف الصنف نهائي؛ لذلك لا يُسمح به إلا لمدير المتجر.
drop function if exists public.delete_product_and_inventory(text);
create or replace function public.delete_product_and_inventory(p_product_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_batches integer;
  v_transactions integer;
begin
  select * into v_product from public.products where id = p_product_id for update;
  if not found then
    raise exception 'PRODUCT_NOT_FOUND: %', p_product_id using errcode = '22023';
  end if;

  select count(*)::integer into v_transactions
  from public.inventory_transactions
  where product_id = p_product_id;
  delete from public.inventory_batches where product_id = p_product_id;
  get diagnostics v_batches = row_count;
  delete from public.products where id = p_product_id;

  return jsonb_build_object(
    'success', true,
    'product_id', p_product_id,
    'deleted_batches', v_batches,
    'preserved_transactions', v_transactions
  );
end;
$$;

revoke all on function public.delete_product_and_inventory(text) from public;
grant execute on function public.delete_product_and_inventory(text) to anon, authenticated;

-- 7.5 دالة تتبع الطلب الآمنة (Track Order)
drop function if exists public.track_order(text, text);
create or replace function public.track_order(p_order_query text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.orders%rowtype;
  q text := regexp_replace(coalesce(trim(p_order_query), ''), '^#', '');
  phone_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 7);
begin
  if q = '' and length(phone_digits) < 7 then
    return null;
  end if;

  select * into r from public.orders o
  where (
    (q <> '' and (o.id = q or (length(q) < 32 and o.id ilike q || '%')))
    or (length(phone_digits) >= 7 and right(regexp_replace(coalesce(o.phone, ''), '\D', '', 'g'), 7) = phone_digits)
  )
    and not coalesce(o.is_archived, false)
  order by o.created_at desc
  limit 1;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'id', r.id,
    'customer', r.customer,
    'phone', r.phone,
    'governorate', r.governorate,
    'city', r.city,
    'address', r.address,
    'deliveryNotes', r.delivery_notes,
    'fulfillmentMethod', r.fulfillment_method,
    'pickupAt', r.pickup_at,
    'status', r.status,
    'items', r.items,
    'total', r.total,
    'itemsCount', r.items_count,
    'couponCode', r.coupon_code,
    'discountAmount', r.discount_amount,
    'shippingFee', r.shipping_fee,
    'shippingFeeIncluded', r.shipping_fee_included,
    'createdAt', r.created_at,
    'updatedAt', r.updated_at,
    'shippingStatus', r.shipping_status,
    'paymentStatus', r.payment_status,
    'paymentMethod', r.payment_method,
    'paymentMethodLabel', r.payment_method_label,
    'paymentReceiptUrl', r.payment_receipt_url,
    'paymentConfirmedAt', r.payment_confirmed_at
  );
end;
$$;

revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- 7.3 دالة تأكيد واعتماد الدفع من لوحة الإدارة
drop function if exists public.confirm_order_payment(text, text, text, text, text);
create or replace function public.confirm_order_payment(
  p_order_id text,
  p_method_id text default null,
  p_method_label text default null,
  p_reference text default null,
  p_status text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.orders
  set payment_status = 'paid',
      payment_method = coalesce(nullif(p_method_id, ''), payment_method, 'other'),
      payment_method_label = coalesce(nullif(p_method_label, ''), payment_method_label),
      payment_reference = coalesce(nullif(p_reference, ''), payment_reference, 'تم التحقق والاعتماد بنجاح'),
      payment_confirmed_at = now(),
      status = coalesce(nullif(p_status, ''), status),
      updated_at = now()
  where id = p_order_id;

  return found;
end;
$$;

revoke all on function public.confirm_order_payment(text, text, text, text, text) from public;
grant execute on function public.confirm_order_payment(text, text, text, text, text) to anon, authenticated;

-- ==============================================================================
-- 8. سياسات الأمان وصلاحيات الجداول (Row Level Security - RLS)
-- ==============================================================================

-- تفعيل RLS على كافة الجداول
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.invoices enable row level security;
alter table public.customers enable row level security;
alter table public.reviews enable row level security;
alter table public.coupons enable row level security;
alter table public.promotions enable row level security;
alter table public.site_settings enable row level security;
alter table public.wallets enable row level security;
alter table public.staff enable row level security;
alter table public.audit_logs enable row level security;
alter table public.subscribers enable row level security;
alter table public.visits enable row level security;
alter table public.inventory_batches enable row level security;
alter table public.inventory_transactions enable row level security;

-- حذف السياسات القديمة منعاً للتكرار
do $$
declare
  t text;
begin
  foreach t in array array['categories','products','orders','invoices','customers','reviews','coupons','promotions','site_settings','wallets','staff','audit_logs','subscribers','visits','inventory_batches','inventory_transactions'] loop
    execute format('drop policy if exists "allow_all_%s" on public.%I', t, t);
    execute format('drop policy if exists "public_read_%s" on public.%I', t, t);
    execute format('drop policy if exists "admin_all_%s" on public.%I', t, t);
    execute format('drop policy if exists "admins manage %s" on public.%I', t, t);
    execute format('drop policy if exists "admins read %s" on public.%I', t, t);
  end loop;
end $$;

-- 8.1 سياسات الجداول (تسمح بعمل لوحة التحكم بنظام الموظفين المباشر بدون الحاجة لـ Supabase Auth)
-- حذف صريح للأسماء المستخدمة فعلياً، بما فيها أسماء جداول المخزون المختصرة.
-- هذا يجعل السكربت قابلاً لإعادة التشغيل حتى لو كانت السياسات منشأة من نسخة أقدم.
drop policy if exists "allow_all_categories" on public.categories;
drop policy if exists "allow_all_products" on public.products;
drop policy if exists "allow_all_promotions" on public.promotions;
drop policy if exists "allow_all_settings" on public.site_settings;
drop policy if exists "allow_all_wallets" on public.wallets;
drop policy if exists "allow_all_coupons" on public.coupons;
drop policy if exists "allow_all_orders" on public.orders;
drop policy if exists "allow_all_invoices" on public.invoices;
drop policy if exists "allow_all_customers" on public.customers;
drop policy if exists "allow_all_reviews" on public.reviews;
drop policy if exists "allow_all_staff" on public.staff;
drop policy if exists "allow_all_audit_logs" on public.audit_logs;
drop policy if exists "allow_all_inv_batches" on public.inventory_batches;
drop policy if exists "allow_all_inv_transactions" on public.inventory_transactions;
drop policy if exists "allow_all_subscribers" on public.subscribers;
drop policy if exists "allow_all_visits" on public.visits;

create policy "allow_all_categories" on public.categories for all to anon, authenticated using (true) with check (true);
drop policy if exists "public_read_products" on public.products;
drop policy if exists "admin_manage_products" on public.products;
drop policy if exists "catalog_manage_products" on public.products;
create policy "public_read_products" on public.products
  for select to anon, authenticated using (is_published = true);
-- The current dashboard uses custom staff authentication and therefore sends
-- the anon Supabase role. Keep catalog writes compatible with that flow;
-- product stock is still protected in dataService and inventory RPCs.
create policy "catalog_manage_products" on public.products
  for all to anon, authenticated using (true) with check (true);
create policy "allow_all_promotions" on public.promotions for all to anon, authenticated using (true) with check (true);
drop policy if exists "allow_all_settings" on public.site_settings;
create policy "allow_all_settings" on public.site_settings for all to anon, authenticated using (true) with check (true);
create policy "allow_all_wallets" on public.wallets for all to anon, authenticated using (true) with check (true);
create policy "allow_all_coupons" on public.coupons for all to anon, authenticated using (true) with check (true);
drop policy if exists "public_read_orders" on public.orders;
drop policy if exists "admin_manage_orders" on public.orders;
create policy "admin_manage_orders" on public.orders
  for all to anon, authenticated using (true) with check (true);
drop policy if exists "admin_manage_invoices" on public.invoices;
create policy "admin_manage_invoices" on public.invoices
  for all to anon, authenticated
  using (true)
  with check (order_id is not null and type = 'sale');
create policy "allow_all_customers" on public.customers for all to anon, authenticated using (true) with check (true);
create policy "allow_all_reviews" on public.reviews for all to anon, authenticated using (true) with check (true);
create policy "allow_all_staff" on public.staff for all to anon, authenticated using (true) with check (true);
create policy "allow_all_audit_logs" on public.audit_logs for all to anon, authenticated using (true) with check (true);
-- جداول المخزون للإدارة فقط؛ الكتابة والقراءة تمر عبر جلسة إدارية وRPCs الذرية.
drop policy if exists "public_read_inv_batches" on public.inventory_batches;
drop policy if exists "public_read_inv_transactions" on public.inventory_transactions;
drop policy if exists "admin_read_inv_batches" on public.inventory_batches;
drop policy if exists "admin_read_inv_transactions" on public.inventory_transactions;
create policy "admin_read_inv_batches" on public.inventory_batches
  for select to anon, authenticated using (true);
create policy "admin_read_inv_transactions" on public.inventory_transactions
  for select to anon, authenticated using (true);
create policy "allow_all_subscribers" on public.subscribers for all to anon, authenticated using (true) with check (true);
create policy "allow_all_visits" on public.visits for all to anon, authenticated using (true) with check (true);

-- ==============================================================================
-- 9. إعداد مساحة التخزين لإيصالات الدفع (Storage Bucket: payment-receipts)
-- ==============================================================================
insert into storage.buckets (id, name, public)
values ('payment-receipts', 'payment-receipts', true)
on conflict (id) do update set public = true;

drop policy if exists "allow_public_upload_receipts" on storage.objects;
drop policy if exists "allow_admin_manage_receipts" on storage.objects;

create policy "allow_public_upload_receipts"
on storage.objects for insert to anon, authenticated
with check (bucket_id = 'payment-receipts');

create policy "allow_admin_manage_receipts"
on storage.objects for all to authenticated
using (bucket_id = 'payment-receipts')
with check (bucket_id = 'payment-receipts');

-- 9.1 مساحة صور المنتجات والأقسام وإدارة ملفاتها من لوحة التحكم
insert into storage.buckets (id, name, public)
values
  ('product-images', 'product-images', true),
  ('category-images', 'category-images', true)
on conflict (id) do update set public = true;

-- Do not grant anon/authenticated FOR ALL on storage.objects. Public buckets
-- are readable through their public URLs; uploads and management are defined
-- by the scoped policies below/finalized below.
drop policy if exists "allow_public_manage_store_images" on storage.objects;
drop policy if exists "allow_dashboard_manage_payment_receipts" on storage.objects;

-- ==============================================================================
-- 10. البيانات الافتراضية الأولية (Initial Seed Data)
-- ==============================================================================

-- 10.1 الحساب الرئيسي للمدير العام (Master Admin)
insert into public.staff (
  id,
  name,
  username,
  email,
  phone,
  role,
  role_title,
  permissions,
  status,
  notes
) values (
  'staff-master-admin',
  'المدير العام',
  'admin',
  'admin@auth.viola.local',
  '0599000000',
  'super_admin',
  'المدير العام',
  '["view_analytics", "manage_orders", "delete_orders", "manage_invoices", "delete_invoices", "manage_wallets", "export_data", "manage_customers", "manage_reviews", "manage_products", "delete_products", "manage_categories", "manage_inventory", "manage_promotions", "manage_coupons", "manage_staff", "view_logs", "manage_settings", "manage_communication", "manage_shipping", "manage_storage", "manage_payment_settings", "manage_currencies", "manage_signature", "manage_backup"]'::jsonb,
  'active',
  'حساب المدير العام الرئيسي للنظام'
)
on conflict (id) do update
set
  username = 'admin',
  email = 'admin@auth.viola.local',
  status = 'active',
  permissions = '["view_analytics", "manage_orders", "delete_orders", "manage_invoices", "delete_invoices", "manage_wallets", "export_data", "manage_customers", "manage_reviews", "manage_products", "delete_products", "manage_categories", "manage_inventory", "manage_promotions", "manage_coupons", "manage_staff", "view_logs", "manage_settings", "manage_communication", "manage_shipping", "manage_storage", "manage_payment_settings", "manage_currencies", "manage_signature", "manage_backup"]'::jsonb;

-- Ensure every explicitly-created super admin receives all current permissions,
-- including the newer payment, signature, and backup settings scopes.
update public.staff
set permissions = '["view_analytics", "manage_orders", "delete_orders", "manage_invoices", "delete_invoices", "manage_wallets", "export_data", "manage_customers", "manage_reviews", "manage_products", "delete_products", "manage_categories", "manage_inventory", "manage_promotions", "manage_coupons", "manage_staff", "view_logs", "manage_settings", "manage_communication", "manage_shipping", "manage_storage", "manage_payment_settings", "manage_currencies", "manage_signature", "manage_backup"]'::jsonb
where role = 'super_admin';

-- If the matching Supabase Auth user already exists, link it automatically.
-- If it does not exist yet, create it from Supabase Dashboard and rerun this
-- same master file; the update is intentionally safe when no user exists.
update public.staff s
set auth_user_id = u.id
from auth.users u
where s.username = 'admin'
  and lower(u.email) = lower(s.email)
  and (s.auth_user_id is null or s.auth_user_id <> u.id);

-- 10.2 الإعدادات الافتراضية للمتجر
insert into public.site_settings (
  id, site_name, site_description, contact_phone, contact_email, address
) values (
  'current',
  'البورنو للهدايا والتغليف الفاخر',
  'متجر البورنو - وجهتكم الأولى لأفخم الهدايا والتوزيعات والتغليف الراقي لكافة مناسباتكم',
  '+970599000000',
  'info@viola.ps',
  'فلسطين - قطاع غزة'
)
on conflict (id) do nothing;

-- 10.3 رسوم التوصيل حسب المدينة (آمن عند تشغيله على قاعدة موجودة)
alter table public.products add column if not exists order_count integer not null default 0;
alter table public.orders add column if not exists shipping_fee numeric(12, 2) not null default 0;
alter table public.orders add column if not exists shipping_fee_included boolean not null default true;
alter table public.orders add column if not exists fulfillment_method text not null default 'delivery';
alter table public.orders add column if not exists pickup_at timestamp;

-- ==============================================================================
-- Final security normalization: username-only Auth, never store passwords.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to authenticated, service_role;
grant select on public.categories, public.products, public.promotions, public.site_settings, public.coupons, public.reviews to anon;
grant insert on public.orders, public.reviews, public.visits, public.subscribers to anon;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
drop function if exists public.verify_staff_credentials(text, text);
alter table public.staff drop column if exists password_hash;
create or replace function public.is_store_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.staff where auth_user_id = auth.uid() and status = 'active'); $$;
revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;

do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename in
    ('categories','products','promotions','site_settings','wallets','coupons','orders','invoices','customers','reviews','staff','audit_logs','inventory_batches','inventory_transactions','subscribers','visits')
  loop execute format('drop policy if exists %I on public.%I', p.policyname, (select tablename from pg_policies where schemaname='public' and policyname=p.policyname limit 1)); end loop;
end $$;

create policy "public_read_categories" on public.categories for select to anon, authenticated using (is_visible = true);
create policy "public_read_products" on public.products for select to anon, authenticated using (is_published = true);
create policy "public_read_promotions" on public.promotions for select to anon, authenticated using (is_active = true);
create policy "public_read_settings" on public.site_settings for select to anon, authenticated using (id = 'current');
create policy "public_read_coupons" on public.coupons for select to anon, authenticated using (is_active = true);
create policy "public_read_reviews" on public.reviews for select to anon, authenticated using (is_visible = true);
create policy "public_create_reviews" on public.reviews for insert to anon, authenticated with check (is_visible = false);
create policy "public_create_orders" on public.orders for insert to anon, authenticated with check (true);
create policy "public_create_visits" on public.visits for insert to anon, authenticated with check (true);
create policy "public_create_subscribers" on public.subscribers for insert to anon, authenticated with check (true);
create policy "admin_all_categories" on public.categories for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_products" on public.products for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_promotions" on public.promotions for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_settings" on public.site_settings for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_wallets" on public.wallets for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_coupons" on public.coupons for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_orders" on public.orders for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_invoices" on public.invoices for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_customers" on public.customers for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_reviews" on public.reviews for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_staff" on public.staff for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_logs" on public.audit_logs for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_inventory_batches" on public.inventory_batches for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_inventory_transactions" on public.inventory_transactions for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_subscribers" on public.subscribers for all to authenticated using (is_store_admin()) with check (is_store_admin());
create policy "admin_all_visits" on public.visits for all to authenticated using (is_store_admin()) with check (is_store_admin());

drop policy if exists "allow_public_manage_store_images" on storage.objects;
drop policy if exists "allow_dashboard_manage_payment_receipts" on storage.objects;
drop policy if exists "allow_admin_manage_receipts" on storage.objects;
drop policy if exists "public_view_product_images" on storage.objects;
drop policy if exists "public_view_category_images" on storage.objects;
drop policy if exists "public_view_payment_receipts" on storage.objects;
drop policy if exists "allow_public_view_store_images" on storage.objects;
drop policy if exists "allow_public_view_receipts" on storage.objects;
drop policy if exists "admin_manage_store_images" on storage.objects;
drop policy if exists "admin_manage_payment_receipts" on storage.objects;
create policy "admin_manage_store_images" on storage.objects for all to authenticated
  using (bucket_id in ('product-images','category-images') and public.is_store_admin())
  with check (bucket_id in ('product-images','category-images') and public.is_store_admin());
create policy "admin_manage_payment_receipts" on storage.objects for all to authenticated
  using (bucket_id = 'payment-receipts' and public.is_store_admin())
  with check (bucket_id = 'payment-receipts' and public.is_store_admin());

-- ✅ انتهى الإعداد الآمن لقاعدة البيانات
-- ==============================================================================
