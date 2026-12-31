// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package control

import "testing"

func TestDecodeRequestAcceptsHealth(t *testing.T) {
	req, err := DecodeRequest([]byte(`{"version":1,"id":"abc","command":"health"}`))
	if err != nil {
		t.Fatalf("expected a valid health request, got %v", err)
	}
	if req.Command != CommandHealth {
		t.Fatalf("expected health command, got %s", req.Command)
	}
}

func TestDecodeRequestRejectsUnknownCommand(t *testing.T) {
	if _, err := DecodeRequest([]byte(`{"version":1,"id":"abc","command":"explode"}`)); err == nil {
		t.Fatal("expected unknown commands to be rejected")
	}
}

func TestDecodeRequestAcceptsRefreshLists(t *testing.T) {
	req, err := DecodeRequest([]byte(`{"version":1,"id":"refreshLists","command":"refresh_lists","payload":{"enabledListIds":["easylist"]}}`))
	if err != nil {
		t.Fatalf("expected refresh_lists to be accepted, got %v", err)
	}
	if req.Command != CommandRefreshList {
		t.Fatalf("expected refresh_lists, got %s", req.Command)
	}
}
