// Package domain holds the core types shared by repositories, services and HTTP handlers.
package domain

import (
	"encoding/json"
	"time"
)

type Role string

const (
	RoleCashier Role = "cashier"
	RoleKitchen Role = "kitchen"
	RoleManager Role = "manager"
)

type OrderStatus string

const (
	StatusPending        OrderStatus = "pending" // website order waiting for the counter to accept
	StatusNew            OrderStatus = "new"
	StatusPreparing      OrderStatus = "preparing"
	StatusReady          OrderStatus = "ready"
	StatusOutForDelivery OrderStatus = "out_for_delivery"
	StatusDelivered      OrderStatus = "delivered"
	StatusServed         OrderStatus = "served"
	StatusPaid           OrderStatus = "paid"
	StatusCancelled      OrderStatus = "cancelled"
)

func (s OrderStatus) Valid() bool {
	switch s {
	case StatusPending, StatusNew, StatusPreparing, StatusReady, StatusOutForDelivery,
		StatusDelivered, StatusServed, StatusPaid, StatusCancelled:
		return true
	}
	return false
}

type ItemStatus string

const (
	ItemWaiting   ItemStatus = "waiting"
	ItemPreparing ItemStatus = "preparing"
	ItemReady     ItemStatus = "ready"
	ItemServed    ItemStatus = "served"
	ItemCancelled ItemStatus = "cancelled"
)

type OrderType string

const (
	TypeDineIn   OrderType = "dine_in"
	TypeTakeaway OrderType = "takeaway"
	TypeDelivery OrderType = "delivery"
)

var PayMethods = map[string]bool{"cash": true, "bkash": true, "nagad": true, "card": true}

// DayHours is one day of the opening-hours table.
type DayHours struct {
	Open   string `json:"open"`
	Close  string `json:"close"`
	Closed bool   `json:"closed,omitempty"`
}

type OpeningHours map[string]DayHours

type Branch struct {
	ID                   string       `json:"id"`
	Name                 string       `json:"name"`
	VATPercent           float64      `json:"vat_percent"`
	ServiceChargePercent float64      `json:"service_charge_percent"`
	DeliveryCharge       float64      `json:"delivery_charge"`
	PaymentsTestMode     bool         `json:"payments_test_mode"`
	WifiName             *string      `json:"wifi_name"`
	WifiPassword         *string      `json:"wifi_password"`
	SpecialEN            *string      `json:"special_en"`
	SpecialBN            *string      `json:"special_bn"`
	SpecialZH            *string      `json:"special_zh"`
	OpeningHours         OpeningHours `json:"opening_hours"`
	StoreStatus          string       `json:"store_status"`
	ClosedMessage        *string      `json:"closed_message"`
	BkashNumber          *string      `json:"bkash_number"`
	NagadNumber          *string      `json:"nagad_number"`
	Phone                *string      `json:"phone"`
	Address              *string      `json:"address"`
	FacebookURL          *string      `json:"facebook_url"`
	PopupOn              bool         `json:"popup_on"`
	PopupTitle           *string      `json:"popup_title"`
	PopupText            *string      `json:"popup_text"`
	PopupCode            *string      `json:"popup_code"`
	CreatedAt            time.Time    `json:"created_at"`
	IsOpen               bool         `json:"is_open"`
}

type Staff struct {
	ID           string    `json:"id"`
	BranchID     string    `json:"branch_id"`
	Email        string    `json:"email"`
	PasswordHash string    `json:"-"`
	FullName     string    `json:"full_name"`
	Role         Role      `json:"role"`
	Active       bool      `json:"active"`
	CreatedAt    time.Time `json:"created_at"`
}

type Category struct {
	ID        string `json:"id"`
	BranchID  string `json:"branch_id"`
	NameEN    string `json:"name_en"`
	NameBN    string `json:"name_bn"`
	NameZH    string `json:"name_zh"`
	SortOrder int    `json:"sort_order"`
}

type MenuItem struct {
	ID            string    `json:"id"`
	BranchID      string    `json:"branch_id"`
	CategoryID    *string   `json:"category_id"`
	NameEN        string    `json:"name_en"`
	NameBN        string    `json:"name_bn"`
	NameZH        string    `json:"name_zh"`
	DescriptionEN *string   `json:"description_en"`
	DescriptionBN *string   `json:"description_bn"`
	DescriptionZH *string   `json:"description_zh"`
	Price         float64   `json:"price"`
	OldPrice      *float64  `json:"old_price"`
	IsAvailable   bool      `json:"is_available"`
	Featured      bool      `json:"featured"`
	ImageURL      *string   `json:"image_url"`
	StockQty      *int      `json:"stock_qty"`
	LowStockAt    int       `json:"low_stock_at"`
	SortOrder     int       `json:"sort_order"`
	CreatedAt     time.Time `json:"created_at"`
}

type DiningTable struct {
	ID       string `json:"id"`
	BranchID string `json:"branch_id"`
	Number   int    `json:"number"`
	Seats    int    `json:"seats"`
	QRToken  string `json:"qr_token"`
}

type Rider struct {
	ID        string    `json:"id"`
	BranchID  string    `json:"branch_id"`
	Name      string    `json:"name"`
	Phone     *string   `json:"phone"`
	Active    bool      `json:"active"`
	CreatedAt time.Time `json:"created_at"`
}

type PromoCode struct {
	ID          string     `json:"id"`
	BranchID    string     `json:"branch_id"`
	Code        string     `json:"code"`
	Kind        string     `json:"kind"` // percent | flat
	Value       float64    `json:"value"`
	MinOrder    float64    `json:"min_order"`
	MaxDiscount *float64   `json:"max_discount"`
	MaxUses     *int       `json:"max_uses"`
	StartsAt    *time.Time `json:"starts_at"`
	EndsAt      *time.Time `json:"ends_at"`
	Active      bool       `json:"active"`
	ShowOnWeb   bool       `json:"show_on_web"`
	ItemIDs     []string   `json:"item_ids"`
	Note        *string    `json:"note"`
	CreatedAt   time.Time  `json:"created_at"`
	Uses        int        `json:"uses"`
}

// AppliesTo reports whether the promo covers the given menu item (empty list = everything).
func (p *PromoCode) AppliesTo(itemID string) bool {
	if len(p.ItemIDs) == 0 {
		return true
	}
	for _, id := range p.ItemIDs {
		if id == itemID {
			return true
		}
	}
	return false
}

type Order struct {
	ID             string      `json:"id"`
	PublicID       string      `json:"public_id"`
	BranchID       string      `json:"branch_id"`
	OrderNo        int64       `json:"order_no"`
	Type           OrderType   `json:"type"`
	Source         string      `json:"source"`
	Status         OrderStatus `json:"status"`
	TableID        *string     `json:"table_id"`
	TableNumber    *int        `json:"table_number"`
	RiderID        *string     `json:"rider_id"`
	RiderName      *string     `json:"rider_name"`
	RiderPhone     *string     `json:"rider_phone"`
	CreatedBy      *string     `json:"created_by"`
	CustomerID     *string     `json:"customer_id"`
	Guests         *int        `json:"guests"`
	Lang           *string     `json:"lang"`
	Note           *string     `json:"note"`
	CustomerName   *string     `json:"customer_name"`
	CustomerPhone  *string     `json:"customer_phone"`
	Address        *string     `json:"address"`
	Subtotal       float64     `json:"subtotal"`
	Discount       float64     `json:"discount"`
	VAT            float64     `json:"vat"`
	ServiceCharge  float64     `json:"service_charge"`
	DeliveryCharge float64     `json:"delivery_charge"`
	Total          float64     `json:"total"`
	PromoCode      *string     `json:"promo_code"`
	PaymentStatus  string      `json:"payment_status"`
	PaymentMethod  *string     `json:"payment_method"`
	PaymentRef     *string     `json:"payment_ref"`
	CancelReason   *string     `json:"cancel_reason"`
	CreatedAt      time.Time   `json:"created_at"`
	AcceptedAt     *time.Time  `json:"accepted_at"`
	StartedAt      *time.Time  `json:"started_at"`
	ReadyAt        *time.Time  `json:"ready_at"`
	ServedAt       *time.Time  `json:"served_at"`
	OutAt          *time.Time  `json:"out_at"`
	DeliveredAt    *time.Time  `json:"delivered_at"`
	PaidAt         *time.Time  `json:"paid_at"`
	ClosedAt       *time.Time  `json:"closed_at"`
	CancelledAt    *time.Time  `json:"cancelled_at"`
	Items          []OrderItem `json:"items"`
}

type OrderItem struct {
	ID         string     `json:"id"`
	OrderID    string     `json:"order_id"`
	MenuItemID string     `json:"menu_item_id"`
	NameEN     string     `json:"name_en"`
	NameBN     string     `json:"name_bn"`
	NameZH     string     `json:"name_zh"`
	Qty        int        `json:"qty"`
	UnitPrice  float64    `json:"unit_price"`
	Note       *string    `json:"note"`
	Status     ItemStatus `json:"status"`
	ReadyAt    *time.Time `json:"ready_at"`
}

type ServiceRequest struct {
	ID          string     `json:"id"`
	BranchID    string     `json:"branch_id"`
	TableID     string     `json:"table_id"`
	TableNumber int        `json:"table_number"`
	Kind        string     `json:"kind"`
	CreatedAt   time.Time  `json:"created_at"`
	DoneAt      *time.Time `json:"done_at"`
}

type Customer struct {
	ID           string     `json:"id"`
	Email        string     `json:"email"`
	PasswordHash string     `json:"-"`
	Name         string     `json:"name"`
	Phone        *string    `json:"phone"`
	SavedPlace   *string    `json:"saved_place"`
	CreatedAt    time.Time  `json:"created_at"`
	LastOrderAt  *time.Time `json:"last_order_at,omitempty"`
}

// CartLine is what clients send when pricing or placing an order.
type CartLine struct {
	ID   string  `json:"id"`
	Qty  int     `json:"qty"`
	Note *string `json:"note,omitempty"`
}

// PromoResult mirrors the JSON returned by the old promo_eval() SQL function.
type PromoResult struct {
	OK       bool     `json:"ok"`
	Reason   string   `json:"reason,omitempty"`
	MinOrder *float64 `json:"min_order,omitempty"`
	Code     string   `json:"code,omitempty"`
	Discount float64  `json:"discount,omitempty"`
	Kind     string   `json:"kind,omitempty"`
	Value    float64  `json:"value,omitempty"`
	ItemIDs  []string `json:"item_ids,omitempty"`
}

// Event is pushed to connected staff screens over Server-Sent Events.
type Event struct {
	Type     string          `json:"type"` // order.created | order.updated | request.created | request.done | menu.updated
	BranchID string          `json:"-"`
	Data     json.RawMessage `json:"data,omitempty"`
}
