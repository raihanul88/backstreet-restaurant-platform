package service

import (
	"context"
	"math"
	"sort"
	"time"

	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/repository"
)

type Bucket struct {
	Key    string  `json:"key"`
	Sales  float64 `json:"sales"`
	Orders int     `json:"orders"`
}

type DishStat struct {
	ItemID string  `json:"item_id,omitempty"`
	NameEN string  `json:"name_en"`
	NameBN string  `json:"name_bn"`
	NameZH string  `json:"name_zh"`
	Qty    int     `json:"qty"`
	Sales  float64 `json:"sales"`
}

type StaffStat struct {
	Name   string  `json:"name"`
	Role   string  `json:"role"`
	IsQR   bool    `json:"is_qr"`
	Orders int     `json:"orders"`
	Sales  float64 `json:"sales"`
}

type Report struct {
	From time.Time `json:"from"`
	To   time.Time `json:"to"`
	KPI  struct {
		Sales           float64 `json:"sales"`
		Orders          int     `json:"orders"`
		Avg             float64 `json:"avg"`
		VAT             float64 `json:"vat"`
		ServiceCharge   float64 `json:"service_charge"`
		Subtotal        float64 `json:"subtotal"`
		DeliveryCharges float64 `json:"delivery_charges"`
		Discounts       float64 `json:"discounts"`
		PromoOrders     int     `json:"promo_orders"`
		Unpaid          float64 `json:"unpaid"`
		Guests          int     `json:"guests"`
	} `json:"kpi"`
	Cancelled struct {
		Count  int     `json:"count"`
		Amount float64 `json:"amount"`
	} `json:"cancelled"`
	ByHour     []Bucket    `json:"by_hour"`
	ByDay      []Bucket    `json:"by_day"`
	ByType     []Bucket    `json:"by_type"`
	ByPayment  []Bucket    `json:"by_payment"`
	BySource   []Bucket    `json:"by_source"`
	ByCategory []DishStat  `json:"by_category"`
	TopDishes  []DishStat  `json:"top_dishes"`
	Staff      []StaffStat `json:"staff"`
	Delivery   struct {
		Count   int      `json:"count"`
		Sales   float64  `json:"sales"`
		Charges float64  `json:"charges"`
		AvgMin  *float64 `json:"avg_min"`
	} `json:"delivery"`
	Kitchen struct {
		AvgCookMin *float64 `json:"avg_cook_min"`
		Late       int      `json:"late"`
		Tables     int      `json:"tables"`
	} `json:"kitchen"`
	Slowest *struct {
		NameEN string  `json:"name_en"`
		NameBN string  `json:"name_bn"`
		NameZH string  `json:"name_zh"`
		Min    float64 `json:"min"`
	} `json:"slowest"`
}

// BuildReport ports report(): computed in Go so it works on any database.
func (s *Service) BuildReport(ctx context.Context, branchID string, from, to time.Time) (*Report, error) {
	all, err := repository.ListOrders(ctx, s.DB, repository.OrderFilter{BranchID: branchID, Since: ptr(from.Add(-time.Nanosecond))})
	if err != nil {
		return nil, err
	}
	menu, err := repository.ListAllMenuItems(ctx, s.DB, branchID)
	if err != nil {
		return nil, err
	}
	cats, err := repository.ListCategories(ctx, s.DB, branchID)
	if err != nil {
		return nil, err
	}
	staff, err := repository.ListStaff(ctx, s.DB, branchID)
	if err != nil {
		return nil, err
	}
	itemCat := map[string]string{}
	for _, m := range menu {
		if m.CategoryID != nil {
			itemCat[m.ID] = *m.CategoryID
		}
	}

	r := &Report{From: from, To: to}
	hour, day, typ, pay, src := newAgg(), newAgg(), newAgg(), newAgg(), newAgg()
	dishes, catAgg := map[string]*DishStat{}, map[string]*DishStat{}
	staffAgg := map[string]*StaffStat{}
	var cookSum, delSum float64
	var cookN, delN int
	slow := map[string]*struct {
		d   DishStat
		sum float64
		n   int
	}{}

	for _, o := range all {
		if o.CreatedAt.Before(from) || !o.CreatedAt.Before(to) {
			continue
		}
		if o.Status == domain.StatusCancelled {
			r.Cancelled.Count++
			for _, it := range o.Items { // subtotal is zeroed on cancel, so value the lines instead
				r.Cancelled.Amount += float64(it.Qty) * it.UnitPrice
			}
			continue
		}
		k := &r.KPI
		k.Sales += o.Total
		k.Orders++
		k.VAT += o.VAT
		k.ServiceCharge += o.ServiceCharge
		k.Subtotal += o.Subtotal
		k.DeliveryCharges += o.DeliveryCharge
		k.Discounts += o.Discount
		if o.PromoCode != nil {
			k.PromoOrders++
		}
		if o.PaymentStatus == "unpaid" {
			k.Unpaid += o.Total
		}
		if o.Guests != nil {
			k.Guests += *o.Guests
		}
		local := o.CreatedAt.In(s.Loc)
		hour.add(local.Format("15"), o.Total)
		day.add(local.Format("2006-01-02"), o.Total)
		typ.add(string(o.Type), o.Total)
		src.add(o.Source, o.Total)
		method := "unpaid"
		if o.PaymentStatus == "paid" {
			method = "cash"
			if o.PaymentMethod != nil {
				method = *o.PaymentMethod
			}
		}
		pay.add(method, o.Total)

		key := ""
		if o.CreatedBy != nil {
			key = *o.CreatedBy
		}
		if staffAgg[key] == nil {
			st := &StaffStat{Name: "QR / Website", IsQR: key == ""}
			for _, m := range staff {
				if m.ID == key {
					st.Name, st.Role = m.FullName, string(m.Role)
				}
			}
			staffAgg[key] = st
		}
		staffAgg[key].Orders++
		staffAgg[key].Sales += o.Total

		if o.Type == domain.TypeDelivery {
			r.Delivery.Count++
			r.Delivery.Sales += o.Total
			r.Delivery.Charges += o.DeliveryCharge
			if o.DeliveredAt != nil {
				delSum += o.DeliveredAt.Sub(o.CreatedAt).Minutes()
				delN++
			}
		}
		if o.Type == domain.TypeDineIn {
			r.Kitchen.Tables++
		}
		if o.ReadyAt != nil {
			start := o.CreatedAt
			if o.StartedAt != nil {
				start = *o.StartedAt
			}
			cookSum += o.ReadyAt.Sub(start).Minutes()
			cookN++
			if o.ReadyAt.Sub(o.CreatedAt) > 20*time.Minute {
				r.Kitchen.Late++
			}
		}
		for _, it := range o.Items {
			if it.Status == domain.ItemCancelled {
				continue
			}
			amt := float64(it.Qty) * it.UnitPrice
			d := dishes[it.MenuItemID]
			if d == nil {
				d = &DishStat{ItemID: it.MenuItemID, NameEN: it.NameEN, NameBN: it.NameBN, NameZH: it.NameZH}
				dishes[it.MenuItemID] = d
			}
			d.Qty += it.Qty
			d.Sales += amt
			cid := itemCat[it.MenuItemID]
			c := catAgg[cid]
			if c == nil {
				c = &DishStat{NameEN: "Uncategorised", NameBN: "অন্যান্য", NameZH: "未分类"}
				for _, cat := range cats {
					if cat.ID == cid {
						c.NameEN, c.NameBN, c.NameZH = cat.NameEN, cat.NameBN, cat.NameZH
					}
				}
				catAgg[cid] = c
			}
			c.Qty += it.Qty
			c.Sales += amt
			if it.ReadyAt != nil {
				start := o.CreatedAt
				if o.StartedAt != nil {
					start = *o.StartedAt
				}
				sl := slow[it.MenuItemID]
				if sl == nil {
					sl = &struct {
						d   DishStat
						sum float64
						n   int
					}{d: *d}
					slow[it.MenuItemID] = sl
				}
				sl.sum += it.ReadyAt.Sub(start).Minutes()
				sl.n++
			}
		}
	}
	if r.KPI.Orders > 0 {
		r.KPI.Avg = math.Round(r.KPI.Sales / float64(r.KPI.Orders))
	}
	if cookN > 0 {
		v := math.Round(cookSum/float64(cookN)*10) / 10
		r.Kitchen.AvgCookMin = &v
	}
	if delN > 0 {
		v := math.Round(delSum / float64(delN))
		r.Delivery.AvgMin = &v
	}
	r.ByHour, r.ByDay = hour.sorted(true), day.sorted(true)
	r.ByType, r.ByPayment, r.BySource = typ.sorted(false), pay.sorted(false), src.sorted(false)
	r.TopDishes = topDishes(dishes, 10)
	r.ByCategory = topDishes(catAgg, 0)
	r.Staff = []StaffStat{}
	for _, st := range staffAgg {
		r.Staff = append(r.Staff, *st)
	}
	sort.Slice(r.Staff, func(i, j int) bool { return r.Staff[i].Sales > r.Staff[j].Sales })
	var worst float64
	for _, sl := range slow {
		if avg := sl.sum / float64(sl.n); avg > worst {
			worst = avg
			r.Slowest = &struct {
				NameEN string  `json:"name_en"`
				NameBN string  `json:"name_bn"`
				NameZH string  `json:"name_zh"`
				Min    float64 `json:"min"`
			}{sl.d.NameEN, sl.d.NameBN, sl.d.NameZH, math.Round(avg*10) / 10}
		}
	}
	return r, nil
}

type agg map[string]*Bucket

func newAgg() agg { return agg{} }

func (a agg) add(k string, sales float64) {
	b := a[k]
	if b == nil {
		b = &Bucket{Key: k}
		a[k] = b
	}
	b.Sales += sales
	b.Orders++
}

func (a agg) sorted(byKey bool) []Bucket {
	out := make([]Bucket, 0, len(a))
	for _, b := range a {
		out = append(out, *b)
	}
	sort.Slice(out, func(i, j int) bool {
		if byKey {
			return out[i].Key < out[j].Key
		}
		return out[i].Sales > out[j].Sales
	})
	return out
}

func topDishes(m map[string]*DishStat, limit int) []DishStat {
	out := make([]DishStat, 0, len(m))
	for _, d := range m {
		out = append(out, *d)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Sales > out[j].Sales })
	if limit > 0 && len(out) > limit {
		out = out[:limit]
	}
	return out
}

func ptr[T any](v T) *T { return &v }
