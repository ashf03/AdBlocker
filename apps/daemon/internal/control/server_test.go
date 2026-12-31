// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package controlserver

import (
	"encoding/json"
	"fmt"
	"net"
	"os"
	"path/filepath"
	"testing"
	"time"

	"adblock/apps/daemon/internal/blocklist"
	"adblock/apps/daemon/internal/runtime"
	"adblock/packages/control"
)

func TestControlServerAlignsAllowlistPauseAndRefresh(t *testing.T) {
	dir := t.TempDir()
	socket := filepath.Join(os.TempDir(), fmt.Sprintf("adb-%d.sock", time.Now().UnixNano()))
	_ = os.Remove(socket)
	t.Cleanup(func() { _ = os.Remove(socket) })
	hostPath := filepath.Join(dir, "hostnames.json")
	policyPath := filepath.Join(dir, "policy.json")
	if err := os.WriteFile(hostPath, []byte(`{"version":1,"hostnames":[{"hostname":"ads.example"}]}`+"\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	state := runtime.NewState()
	list := blocklist.New()
	if err := list.Load(hostPath); err != nil {
		t.Fatal(err)
	}
	server := New(Options{Socket: socket, State: state, Blocklist: list, HostPath: hostPath, PolicyPath: policyPath, Token: "test-token"})
	listenErr := make(chan error, 1)
	go func() {
		listenErr <- server.ListenAndServe()
	}()
	deadline := time.Now().Add(2 * time.Second)
	for {
		if _, err := os.Stat(socket); err == nil {
			break
		}
		select {
		case err := <-listenErr:
			t.Fatalf("control server exited before the socket appeared: %v", err)
		default:
		}
		if time.Now().After(deadline) {
			t.Fatal("control socket did not appear")
		}
		time.Sleep(20 * time.Millisecond)
	}

	denied := roundTrip(t, socket, control.Request{Version: 1, ID: "health", Command: control.CommandHealth})
	if denied.OK {
		t.Fatal("expected an unauthenticated health request to be rejected")
	}
	health := roundTrip(t, socket, control.Request{Version: 1, ID: "health", Command: control.CommandHealth, Token: "test-token"})
	if !health.OK {
		t.Fatalf("health failed: %s", health.Error)
	}
	allow := roundTrip(t, socket, control.Request{
		Version: 1,
		ID:      "allowlist",
		Command: control.CommandAllowlist,
		Token:   "test-token",
		Payload: map[string]any{"hosts": []any{"example.com"}},
	})
	if !allow.OK {
		t.Fatalf("allowlist failed: %s", allow.Error)
	}
	pause := roundTrip(t, socket, control.Request{Version: 1, ID: "pause", Command: control.CommandPause, Token: "test-token"})
	if !pause.OK {
		t.Fatalf("pause failed: %s", pause.Error)
	}
	refresh := roundTrip(t, socket, control.Request{Version: 1, ID: "refresh", Command: control.CommandRefreshList, Token: "test-token"})
	if !refresh.OK {
		t.Fatalf("refresh failed: %s", refresh.Error)
	}
	stats := roundTrip(t, socket, control.Request{Version: 1, ID: "stats", Command: control.CommandStats, Token: "test-token"})
	if !stats.OK {
		t.Fatalf("stats failed: %s", stats.Error)
	}
	malformed := roundTrip(t, socket, control.Request{Version: 1, ID: "allowlist", Command: control.CommandAllowlist, Token: "test-token"})
	if malformed.OK {
		t.Fatal("expected an allowlist request without hosts to be rejected")
	}
	reloaded := runtime.NewState()
	if err := reloaded.LoadPolicy(policyPath); err != nil {
		t.Fatal(err)
	}
	paused, _, _, allowlist := reloaded.Snapshot()
	if !paused {
		t.Fatal("expected persisted pause state")
	}
	if len(allowlist) != 1 || allowlist[0] != "example.com" {
		t.Fatalf("unexpected persisted allowlist %#v", allowlist)
	}
}

func roundTrip(t *testing.T, socket string, req control.Request) control.Response {
	t.Helper()
	conn, err := net.DialTimeout("unix", socket, time.Second)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	defer conn.Close()
	if err := json.NewEncoder(conn).Encode(req); err != nil {
		t.Fatalf("write: %v", err)
	}
	var resp control.Response
	if err := json.NewDecoder(conn).Decode(&resp); err != nil {
		t.Fatalf("read: %v", err)
	}
	return resp
}
