package service

import (
	"testing"
	"time"

	"github.com/backstreet/backend/internal/domain"
)

func f(v float64) *float64 { return &v }

func TestPromoDiscount(t *testing.T) {
	cases := []struct {
		name string
		p    domain.PromoCode
		elig float64
		want float64
	}{
		{"percent rounds", domain.PromoCode{Kind: "percent", Value: 10}, 815, 82},
		{"percent capped by max", domain.PromoCode{Kind: "percent", Value: 50, MaxDiscount: f(100)}, 1000, 100},
		{"flat", domain.PromoCode{Kind: "flat", Value: 50}, 300, 50},
		{"flat never exceeds eligible", domain.PromoCode{Kind: "flat", Value: 500}, 120, 120},
	}
	for _, c := range cases {
		if got := promoDiscount(&c.p, c.elig); got != c.want {
			t.Errorf("%s: got %v want %v", c.name, got, c.want)
		}
	}
}

func TestStoreIsOpen(t *testing.T) {
	loc := time.FixedZone("Dhaka", 6*3600)
	// 2026-11-23 is a Monday.
	at := func(h, m int) time.Time { return time.Date(2026, 11, 23, h, m, 0, 0, loc) }
	b := &domain.Branch{StoreStatus: "auto", OpeningHours: domain.OpeningHours{
		"mon": {Open: "10:00", Close: "22:00"},
		"tue": {Closed: true},
	}}
	if StoreIsOpen(b, loc, at(9, 59)) || !StoreIsOpen(b, loc, at(10, 0)) || StoreIsOpen(b, loc, at(22, 0)) {
		t.Fatal("monday 10:00-22:00 window wrong")
	}
	b.OpeningHours["mon"] = domain.DayHours{Open: "18:00", Close: "02:00"} // past midnight
	if !StoreIsOpen(b, loc, at(23, 30)) || !StoreIsOpen(b, loc, at(1, 0)) || StoreIsOpen(b, loc, at(3, 0)) {
		t.Fatal("past-midnight window wrong")
	}
	b.StoreStatus = "closed"
	if StoreIsOpen(b, loc, at(23, 30)) {
		t.Fatal("manual close ignored")
	}
	b.StoreStatus = "open"
	if !StoreIsOpen(b, loc, at(5, 0)) {
		t.Fatal("manual open ignored")
	}
}

func TestNormPhone(t *testing.T) {
	ok := map[string]string{"01712345678": "01712345678", "+8801712345678": "01712345678", "8801712345678": "01712345678", "1712345678": "01712345678"}
	for in, want := range ok {
		if got, valid := NormPhone(in); !valid || got != want {
			t.Errorf("NormPhone(%q) = %q,%v", in, got, valid)
		}
	}
	for _, bad := range []string{"0121234567", "01212345678", "12345", ""} {
		if _, valid := NormPhone(bad); valid {
			t.Errorf("NormPhone(%q) should be invalid", bad)
		}
	}
}

func TestAttemptLimiter(t *testing.T) {
	l := newAttemptLimiter(3, time.Minute)
	for i := 0; i < 3; i++ {
		if l.Blocked("k") {
			t.Fatalf("blocked too early at %d", i)
		}
		l.Fail("k")
	}
	if !l.Blocked("k") {
		t.Fatal("should be blocked after 3 failures")
	}
	l.Reset("k")
	if l.Blocked("k") {
		t.Fatal("reset should unblock")
	}
}
