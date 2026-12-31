// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package blocklist

import "testing"

func TestBlockedHonorsAllowlistPauseAndExceptions(t *testing.T) {
	list := New()
	list.Replace([]hostnameRule{
		{Hostname: "ads.example"},
		{Hostname: "tracker.example", Wildcard: true},
		{Hostname: "safe.tracker.example", IsException: true},
	})
	if !list.Blocked("ads.example", false, nil) {
		t.Fatal("expected ads.example to be blocked")
	}
	if list.Blocked("ads.example", true, nil) {
		t.Fatal("expected pause to disable DNS enforcement")
	}
	if list.Blocked("ads.example", false, map[string]struct{}{"ads.example": {}}) {
		t.Fatal("expected allowlisted host to resolve")
	}
	if !list.Blocked("cdn.tracker.example", false, nil) {
		t.Fatal("expected wildcard tracker host to be blocked")
	}
	if list.Blocked("safe.tracker.example", false, nil) {
		t.Fatal("expected exception host to resolve")
	}
}
