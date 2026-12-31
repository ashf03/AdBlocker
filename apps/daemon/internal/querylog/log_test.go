// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package querylog

import (
	"testing"
	"time"
)

func TestQueryLogStaysOffUntilEnabledAndHonorsRetention(t *testing.T) {
	dir := t.TempDir()
	log, err := Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	if err := log.Append(Entry{Name: "ads.example", Blocked: true, Reason: "blocked"}); err != nil {
		t.Fatal(err)
	}
	if len(log.Entries()) != 0 {
		t.Fatal("expected the disabled query log to record nothing")
	}
	if err := log.SetEnabled(true); err != nil {
		t.Fatal(err)
	}
	if err := log.Append(Entry{Time: time.Now().Add(-8 * 24 * time.Hour).UnixMilli(), Name: "old.example", Reason: "allowed"}); err != nil {
		t.Fatal(err)
	}
	if err := log.Append(Entry{Name: "fresh.example", Reason: "allowed"}); err != nil {
		t.Fatal(err)
	}
	entries := log.Entries()
	if len(entries) != 1 || entries[0].Name != "fresh.example" {
		t.Fatalf("expected retention to drop the stale entry, got %#v", entries)
	}
	if err := log.Clear(); err != nil {
		t.Fatal(err)
	}
	if len(log.Entries()) != 0 {
		t.Fatal("expected clear to erase the query log")
	}
}
