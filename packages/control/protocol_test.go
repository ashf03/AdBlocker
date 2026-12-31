// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package control

import "testing"

func TestDecodeRequestAcceptsVersionedCommands(t *testing.T) {
	cases := []string{
		`{"version":1,"id":"health","command":"health"}`,
		`{"version":1,"id":"stats","command":"stats"}`,
		`{"version":1,"id":"pause","command":"pause"}`,
		`{"version":1,"id":"resume","command":"resume"}`,
		`{"version":1,"id":"allowlist","command":"allowlist","payload":{"hosts":["example.com"]}}`,
		`{"version":1,"id":"refreshLists","command":"refresh_lists","payload":{"enabledListIds":["easylist"],"updateCadenceHours":12}}`,
	}
	for _, raw := range cases {
		if _, err := DecodeRequest([]byte(raw)); err != nil {
			t.Fatalf("expected %s to be accepted, got %v", raw, err)
		}
	}
}

func TestDecodeRequestRejectsUnknownMalformedAndInvalidPayloads(t *testing.T) {
	cases := []string{
		`{"version":1,"id":"abc","command":"explode"}`,
		`{"version":2,"id":"abc","command":"health"}`,
		`{"version":1,"command":"health"}`,
		`not-json`,
		`{"version":1,"id":"allowlist","command":"allowlist"}`,
		`{"version":1,"id":"allowlist","command":"allowlist","payload":{"hosts":"example.com"}}`,
		`{"version":1,"id":"set","command":"set_query_log","payload":{"enabled":"yes"}}`,
	}
	for _, raw := range cases {
		if _, err := DecodeRequest([]byte(raw)); err == nil {
			t.Fatalf("expected %s to be rejected", raw)
		}
	}
}

func TestDecodeResponseRequiresVersionAndID(t *testing.T) {
	if _, err := DecodeResponse([]byte(`{"version":1,"id":"health","ok":true}`)); err != nil {
		t.Fatalf("expected a valid response, got %v", err)
	}
	if _, err := DecodeResponse([]byte(`{"version":1,"ok":true}`)); err == nil {
		t.Fatal("expected a response without an id to be rejected")
	}
}
