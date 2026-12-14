package service

import (
	"strings"
	"time"

	"github.com/backstreet/backend/internal/domain"
)

var weekdayKey = [...]string{"sun", "mon", "tue", "wed", "thu", "fri", "sat"}

// StoreIsOpen ports store_is_open(): manual override first, then today's opening hours
// in the restaurant's time zone (supports hours that run past midnight).
func StoreIsOpen(b *domain.Branch, loc *time.Location, now time.Time) bool {
	switch b.StoreStatus {
	case "open":
		return true
	case "closed":
		return false
	}
	local := now.In(loc)
	d, ok := b.OpeningHours[weekdayKey[local.Weekday()]]
	if !ok || d.Closed || d.Open == "" || d.Close == "" {
		return false
	}
	o, err1 := clock(d.Open)
	c, err2 := clock(d.Close)
	if err1 != nil || err2 != nil {
		return false
	}
	t := local.Hour()*60 + local.Minute()
	if c > o {
		return t >= o && t < c
	}
	return t >= o || t < c // open past midnight
}

func clock(s string) (int, error) {
	t, err := time.Parse("15:04", strings.TrimSpace(s))
	if err != nil {
		return 0, err
	}
	return t.Hour()*60 + t.Minute(), nil
}

func DefaultHours() domain.OpeningHours {
	h := domain.OpeningHours{}
	for _, d := range weekdayKey {
		h[d] = domain.DayHours{Open: "10:00", Close: "22:00"}
	}
	return h
}
