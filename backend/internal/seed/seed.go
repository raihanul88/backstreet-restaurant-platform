// Package seed creates the first branch and manager account, plus optional demo data,
// so a fresh database is usable immediately.
package seed

import (
	"context"
	"log/slog"
	"os"
	"strings"

	"github.com/backstreet/backend/internal/auth"
	"github.com/backstreet/backend/internal/database"
	"github.com/backstreet/backend/internal/domain"
	"github.com/backstreet/backend/internal/repository"
	"github.com/backstreet/backend/internal/service"
	"github.com/google/uuid"
)

func Run(ctx context.Context, db *database.DB, demo bool) error {
	n, err := repository.CountStaff(ctx, db)
	if err != nil || n > 0 {
		return err
	}
	email := env("SEED_ADMIN_EMAIL", "manager@backstreet.local")
	pass := env("SEED_ADMIN_PASSWORD", "ChangeMe123!")
	return db.WithTx(ctx, func(tx *database.Tx) error {
		now := repository.Now()
		phone, addr := "01700000000", "Rongdhonu Food Court, Daffodil International University"
		b := &domain.Branch{
			ID: uuid.NewString(), Name: "Backstreet Rest", VATPercent: 5, ServiceChargePercent: 0, DeliveryCharge: 60,
			PaymentsTestMode: true, OpeningHours: service.DefaultHours(), StoreStatus: "auto", Phone: &phone, Address: &addr, CreatedAt: now,
		}
		if err := repository.InsertBranch(ctx, tx, b); err != nil {
			return err
		}
		hash, err := auth.HashPassword(pass)
		if err != nil {
			return err
		}
		if err := repository.InsertStaff(ctx, tx, &domain.Staff{ID: uuid.NewString(), BranchID: b.ID, Email: email, PasswordHash: hash,
			FullName: "Manager", Role: domain.RoleManager, Active: true, CreatedAt: now}); err != nil {
			return err
		}
		slog.Warn("seeded first manager account — change the password after logging in", "email", email)
		if !demo {
			return nil
		}
		return demoData(ctx, tx, b.ID)
	})
}

func demoData(ctx context.Context, tx *database.Tx, branchID string) error {
	now := repository.Now()
	type dish struct {
		en, bn, zh string
		price      float64
		desc       string
	}
	menu := []struct {
		en, bn, zh string
		dishes     []dish
	}{
		{"Burgers", "বার্গার", "汉堡", []dish{
			{"Classic Beef Burger", "ক্লাসিক বিফ বার্গার", "经典牛肉汉堡", 220, "Juicy beef patty, cheddar, house sauce"},
			{"Crispy Chicken Burger", "ক্রিস্পি চিকেন বার্গার", "脆皮鸡肉汉堡", 190, "Fried chicken thigh, slaw, mayo"},
		}},
		{"Rice Bowls", "রাইস বোল", "盖饭", []dish{
			{"Chicken Teriyaki Bowl", "চিকেন তেরিয়াকি বোল", "照烧鸡肉饭", 250, "Glazed chicken, rice, sesame veg"},
			{"Beef Kala Bhuna Bowl", "বিফ কালা ভুনা বোল", "黑炖牛肉饭", 280, "Slow-cooked Chittagong style beef"},
		}},
		{"Drinks", "পানীয়", "饮品", []dish{
			{"Iced Lemon Tea", "আইসড লেমন টি", "冰柠檬茶", 80, ""},
			{"Mango Lassi", "ম্যাঙ্গো লাচ্ছি", "芒果拉西", 120, ""},
		}},
	}
	for i, c := range menu {
		cat := &domain.Category{ID: uuid.NewString(), BranchID: branchID, NameEN: c.en, NameBN: c.bn, NameZH: c.zh, SortOrder: i}
		if err := repository.InsertCategory(ctx, tx, cat); err != nil {
			return err
		}
		for _, d := range c.dishes {
			var desc *string
			if d.desc != "" {
				v := d.desc
				desc = &v
			}
			if err := repository.InsertMenuItem(ctx, tx, &domain.MenuItem{ID: uuid.NewString(), BranchID: branchID, CategoryID: &cat.ID,
				NameEN: d.en, NameBN: d.bn, NameZH: d.zh, DescriptionEN: desc, Price: d.price, IsAvailable: true, LowStockAt: 5, CreatedAt: now}); err != nil {
				return err
			}
		}
	}
	for n := 1; n <= 6; n++ {
		if err := repository.InsertTable(ctx, tx, &domain.DiningTable{ID: uuid.NewString(), BranchID: branchID, Number: n, Seats: 4,
			QRToken: strings.ReplaceAll(uuid.NewString(), "-", "")}); err != nil {
			return err
		}
	}
	return repository.InsertPromo(ctx, tx, &domain.PromoCode{ID: uuid.NewString(), BranchID: branchID, Code: "WELCOME10", Kind: "percent",
		Value: 10, MinOrder: 200, Active: true, ShowOnWeb: true, ItemIDs: []string{}, CreatedAt: now})
}

func env(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}
