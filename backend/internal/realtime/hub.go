// Package realtime fans out domain events to connected staff screens (POS, kitchen, delivery)
// over Server-Sent Events. It replaces the Supabase realtime channels of the old app.
//
// The hub is in-process, which is fine for a single API instance. When running several
// instances behind a load balancer, back it with Postgres LISTEN/NOTIFY or Redis pub/sub.
package realtime

import (
	"encoding/json"
	"sync"

	"github.com/backstreet/backend/internal/domain"
)

type Hub struct {
	mu   sync.RWMutex
	subs map[chan domain.Event]string // channel -> branch id
}

func NewHub() *Hub { return &Hub{subs: map[chan domain.Event]string{}} }

func (h *Hub) Subscribe(branchID string) chan domain.Event {
	ch := make(chan domain.Event, 32)
	h.mu.Lock()
	h.subs[ch] = branchID
	h.mu.Unlock()
	return ch
}

func (h *Hub) Unsubscribe(ch chan domain.Event) {
	h.mu.Lock()
	delete(h.subs, ch)
	h.mu.Unlock()
	close(ch)
}

// Publish sends an event to every subscriber of the branch. Slow clients drop events
// rather than blocking the request; screens refetch on the next event anyway.
func (h *Hub) Publish(branchID, typ string, data any) {
	raw, _ := json.Marshal(data)
	ev := domain.Event{Type: typ, BranchID: branchID, Data: raw}
	h.mu.RLock()
	defer h.mu.RUnlock()
	for ch, b := range h.subs {
		if b != branchID {
			continue
		}
		select {
		case ch <- ev:
		default:
		}
	}
}
