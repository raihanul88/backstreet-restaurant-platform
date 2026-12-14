// Types mirror the Go API's JSON (backend/internal/domain and service packages).

export type Lang = "en" | "bn" | "zh";
export type Role = "cashier" | "kitchen" | "manager";
export type OrderStatus =
  | "pending" | "new" | "preparing" | "ready" | "out_for_delivery"
  | "delivered" | "served" | "paid" | "cancelled";
export type ItemStatus = "waiting" | "preparing" | "ready" | "served" | "cancelled";
export type OrderType = "dine_in" | "takeaway" | "delivery";
export type PayMethod = "cash" | "bkash" | "nagad" | "card";

export interface Named {
  name_en: string;
  name_bn: string;
  name_zh: string;
}

export interface DayHours { open: string; close: string; closed?: boolean }
export type OpeningHours = Partial<Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", DayHours>>;

export interface Branch {
  id: string;
  name: string;
  vat_percent: number;
  service_charge_percent: number;
  delivery_charge: number;
  payments_test_mode: boolean;
  wifi_name: string | null;
  wifi_password: string | null;
  special_en: string | null;
  special_bn: string | null;
  special_zh: string | null;
  opening_hours: OpeningHours;
  store_status: "auto" | "open" | "closed";
  closed_message: string | null;
  bkash_number: string | null;
  nagad_number: string | null;
  phone: string | null;
  address: string | null;
  facebook_url: string | null;
  popup_on: boolean;
  popup_title: string | null;
  popup_text: string | null;
  popup_code: string | null;
  is_open: boolean;
}

export interface Staff {
  id: string;
  branch_id: string;
  email: string;
  full_name: string;
  role: Role;
  active: boolean;
  created_at: string;
}

export interface Category extends Named { id: string; sort_order: number }

export interface MenuItem extends Named {
  id: string;
  category_id: string | null;
  description_en: string | null;
  description_bn: string | null;
  description_zh: string | null;
  price: number;
  old_price: number | null;
  is_available: boolean;
  featured: boolean;
  image_url: string | null;
  stock_qty: number | null;
  low_stock_at: number;
  sort_order: number;
  created_at: string;
}

export interface DiningTable { id: string; number: number; seats: number; qr_token: string }
export interface Rider { id: string; name: string; phone: string | null; active: boolean }

export interface PromoCode {
  id: string;
  code: string;
  kind: "percent" | "flat";
  value: number;
  min_order: number;
  max_discount: number | null;
  max_uses: number | null;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
  show_on_web: boolean;
  item_ids: string[];
  note: string | null;
  uses: number;
}

export interface OrderItem extends Named {
  id: string;
  order_id: string;
  menu_item_id: string;
  qty: number;
  unit_price: number;
  note: string | null;
  status: ItemStatus;
  ready_at: string | null;
}

export interface Order {
  id: string;
  public_id: string;
  order_no: number;
  type: OrderType;
  source: "pos" | "phone" | "qr" | "web";
  status: OrderStatus;
  table_id: string | null;
  table_number: number | null;
  rider_id: string | null;
  rider_name: string | null;
  rider_phone: string | null;
  guests: number | null;
  lang: Lang | null;
  note: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  address: string | null;
  subtotal: number;
  discount: number;
  vat: number;
  service_charge: number;
  delivery_charge: number;
  total: number;
  promo_code: string | null;
  payment_status: "unpaid" | "paid";
  payment_method: PayMethod | null;
  payment_ref: string | null;
  cancel_reason: string | null;
  created_at: string;
  accepted_at: string | null;
  started_at: string | null;
  ready_at: string | null;
  served_at: string | null;
  out_at: string | null;
  delivered_at: string | null;
  paid_at: string | null;
  items: OrderItem[];
}

export interface ServiceRequest {
  id: string;
  table_id: string;
  table_number: number;
  kind: "waiter" | "bill";
  created_at: string;
}

export interface PromoResult {
  ok: boolean;
  reason?: string;
  min_order?: number;
  code?: string;
  discount?: number;
  kind?: "percent" | "flat";
  value?: number;
  item_ids?: string[];
}

// ---------- public (customer) ----------

export interface PublicItem extends Named {
  id: string;
  category_id: string | null;
  description_en: string | null;
  description_bn: string | null;
  description_zh: string | null;
  price: number;
  old_price: number | null;
  featured: boolean;
  available: boolean;
  image_url: string | null;
  best: boolean;
  deal: boolean;
  new: boolean;
}

export interface PublicOffer {
  code: string;
  kind: "percent" | "flat";
  value: number;
  min_order: number;
  max_discount: number | null;
  ends_at: string | null;
  item_ids: string[];
}

export interface PublicBranch {
  name: string;
  vat_percent: number;
  service_charge_percent: number;
  is_open: boolean;
  store_status: string;
  opening_hours: OpeningHours;
  closed_message: string | null;
  special_en: string | null;
  special_bn: string | null;
  special_zh: string | null;
  bkash_number: string | null;
  nagad_number: string | null;
  phone: string | null;
  address: string | null;
  facebook_url: string | null;
  popup_on: boolean;
  popup_title: string | null;
  popup_text: string | null;
  popup_code: string | null;
  test_mode: boolean;
  wifi_name?: string | null;
  wifi_password?: string | null;
}

export interface PublicMenu {
  branch: PublicBranch;
  table?: { number: number; seats: number };
  categories: Category[];
  items: PublicItem[];
  offers: PublicOffer[];
}

export interface PublicOrder {
  public_id: string;
  order_no: number;
  status: OrderStatus;
  type: OrderType;
  source: string;
  payment_status: "unpaid" | "paid";
  payment_method: PayMethod | null;
  subtotal: number;
  discount: number;
  promo_code: string | null;
  vat: number;
  service_charge: number;
  delivery_charge: number;
  total: number;
  address: string | null;
  cancel_reason: string | null;
  table: number | null;
  created_at: string;
  accepted_at: string | null;
  ready_at: string | null;
  test_mode: boolean;
  items: (Named & { qty: number; unit_price: number; status: ItemStatus })[];
}

export interface WebCustomer { id: string; email: string; name: string; phone: string | null; saved_place: string | null }

export interface CartLine { id: string; qty: number; note?: string }

// ---------- reports ----------

export interface Bucket { key: string; sales: number; orders: number }
export interface DishStat extends Named { qty: number; sales: number }
export interface Report {
  kpi: {
    sales: number; orders: number; avg: number; vat: number; service_charge: number; subtotal: number;
    delivery_charges: number; discounts: number; promo_orders: number; unpaid: number; guests: number;
  };
  cancelled: { count: number; amount: number };
  by_hour: Bucket[];
  by_day: Bucket[];
  by_type: Bucket[];
  by_payment: Bucket[];
  by_source: Bucket[];
  by_category: DishStat[];
  top_dishes: DishStat[];
  staff: { name: string; role: string; is_qr: boolean; orders: number; sales: number }[];
  delivery: { count: number; sales: number; charges: number; avg_min: number | null };
  kitchen: { avg_cook_min: number | null; late: number; tables: number };
  slowest: (Named & { min: number }) | null;
}
