// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package origin

import "testing"

func TestCallerRequiresOriginArgument(t *testing.T) {
	if _, err := Caller([]string{"adblock-nmh"}); err == nil {
		t.Fatal("expected a missing origin to be rejected")
	}
	got, err := Caller([]string{"adblock-nmh", "chrome-extension://abcdefghijklmnopabcdefghijklmnop/"})
	if err != nil {
		t.Fatalf("expected origin, got %v", err)
	}
	if got != "chrome-extension://abcdefghijklmnopabcdefghijklmnop/" {
		t.Fatalf("unexpected origin %s", got)
	}
}

func TestAllowedMatchesNormalizedOrigins(t *testing.T) {
	allowed := []string{"chrome-extension://abcdefghijklmnopabcdefghijklmnop"}
	if !Allowed("chrome-extension://abcdefghijklmnopabcdefghijklmnop/", allowed) {
		t.Fatal("expected the calling extension to be accepted")
	}
	if Allowed("chrome-extension://ponmlkjihgfedcbaponmlkjihgfedcba/", allowed) {
		t.Fatal("expected a different extension to be rejected")
	}
}
