package database

import "testing"

func TestRebind(t *testing.T) {
	q := "SELECT * FROM t WHERE a = ? AND b = '?' AND c IN (?, ?)"
	if got := rebind(SQLite, q); got != q {
		t.Fatalf("sqlite should be unchanged, got %q", got)
	}
	want := "SELECT * FROM t WHERE a = $1 AND b = '?' AND c IN ($2, $3)"
	if got := rebind(Postgres, q); got != want {
		t.Fatalf("got %q want %q", got, want)
	}
}

func TestIn(t *testing.T) {
	s, args := In([]string{"a", "b", "c"})
	if s != "?, ?, ?" || len(args) != 3 {
		t.Fatalf("got %q %v", s, args)
	}
	if s, _ := In([]string{}); s != "NULL" {
		t.Fatalf("empty slice should give NULL, got %q", s)
	}
}
