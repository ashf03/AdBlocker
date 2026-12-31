// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package session

import (
	"bytes"
	"encoding/json"
	"net"
	"os"
	"path/filepath"
	"testing"
	"time"

	"adblock/apps/native-host/internal/stdio"
	"adblock/packages/control"
)

func TestHandleRejectsMalformedMessagesAndMissingTokens(t *testing.T) {
	resp := Handle([]byte(`{"version":1,"id":"abc","command":"explode"}`), Config{Token: "secret"})
	if resp.OK || resp.Error == "" {
		t.Fatal("expected an unknown command to be rejected")
	}
	resp = Handle([]byte(`{"version":1,"id":"health","command":"health"}`), Config{})
	if resp.OK || resp.Error != "control token is missing" {
		t.Fatalf("expected a missing token to be rejected, got %#v", resp)
	}
}

func TestRunAuthenticatesOriginAndForwardsHealth(t *testing.T) {
	socket := filepath.Join(os.TempDir(), "nmh-"+time.Now().Format("150405.000000")+".sock")
	_ = os.Remove(socket)
	t.Cleanup(func() { _ = os.Remove(socket) })
	listener, err := net.Listen("unix", socket)
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()
	go func() {
		conn, err := listener.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		var req control.Request
		if err := json.NewDecoder(conn).Decode(&req); err != nil {
			return
		}
		if req.Token != "secret" || req.Command != control.CommandHealth {
			_ = json.NewEncoder(conn).Encode(control.Response{Version: 1, ID: req.ID, OK: false, Error: "unexpected request"})
			return
		}
		_ = json.NewEncoder(conn).Encode(control.Response{Version: 1, ID: req.ID, OK: true, Payload: map[string]any{"dnsReady": true}})
	}()

	var stdin bytes.Buffer
	if err := stdio.WriteMessage(&stdin, []byte(`{"version":1,"id":"health","command":"health"}`)); err != nil {
		t.Fatal(err)
	}
	var stdout bytes.Buffer
	done := make(chan error, 1)
	go func() {
		done <- Run(&stdin, &stdout, Config{
			Args:    []string{"adblock-nmh", "chrome-extension://abcdefghijklmnopabcdefghijklmnop/"},
			Socket:  socket,
			Token:   "secret",
			Allowed: []string{"chrome-extension://abcdefghijklmnopabcdefghijklmnop/"},
		})
	}()
	deadline := time.Now().Add(2 * time.Second)
	for stdout.Len() == 0 && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	raw, err := stdio.ReadMessage(&stdout)
	if err != nil {
		t.Fatalf("read host response: %v stdout=%q", err, stdout.String())
	}
	resp, err := control.DecodeResponse(raw)
	if err != nil {
		t.Fatal(err)
	}
	if !resp.OK {
		t.Fatalf("expected forwarded health to succeed, got %s", resp.Error)
	}
}

func TestRunRejectsUnknownOrigin(t *testing.T) {
	err := Run(bytes.NewReader(nil), &bytes.Buffer{}, Config{
		Args:    []string{"adblock-nmh", "chrome-extension://ponmlkjihgfedcbaponmlkjihgfedcba/"},
		Allowed: []string{"chrome-extension://abcdefghijklmnopabcdefghijklmnop/"},
		Token:   "secret",
	})
	if err == nil {
		t.Fatal("expected an unknown origin to be rejected")
	}
}
