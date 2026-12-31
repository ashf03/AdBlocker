// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package config

import "testing"

func TestDefaultConfigUsesLockedPaths(t *testing.T) {
	cfg := Default()
	if cfg.ListenAddr != "127.0.0.1:53" {
		t.Fatalf("unexpected listen address %s", cfg.ListenAddr)
	}
	if cfg.ControlSocket != "/var/run/adblock/adblockd.sock" {
		t.Fatalf("unexpected control socket %s", cfg.ControlSocket)
	}
	if cfg.DataDir != "/Library/Application Support/Adblock" {
		t.Fatalf("unexpected data directory %s", cfg.DataDir)
	}
	if cfg.DropUser != "_adblock" {
		t.Fatalf("unexpected drop user %s", cfg.DropUser)
	}
	if !cfg.DNSReady {
		t.Fatal("expected DNS serving to be ready once the resolver is implemented")
	}
	if cfg.UpstreamMode != "plain" {
		t.Fatalf("unexpected upstream mode %s", cfg.UpstreamMode)
	}
}
