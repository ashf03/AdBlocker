// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package main

import (
	"flag"
	"log"
	"os"
	"path/filepath"

	"adblock/apps/daemon/internal/config"
	controlserver "adblock/apps/daemon/internal/control"
	"adblock/apps/daemon/internal/runtime"
)

func main() {
	configPath := flag.String("config", "", "path to the daemon JSON configuration")
	flag.Parse()

	cfg, err := config.Load(*configPath)
	if err != nil {
		log.Fatalf("load config: %v", err)
	}
	if err := os.MkdirAll(cfg.DataDir, 0o755); err != nil {
		log.Fatalf("create data directory: %v", err)
	}
	if err := os.MkdirAll(filepath.Dir(cfg.ControlSocket), 0o755); err != nil {
		log.Fatalf("create runtime directory: %v", err)
	}

	state := runtime.NewState()
	server := controlserver.New(cfg.ControlSocket, state)
	log.Printf("adblockd control socket listening on %s", cfg.ControlSocket)
	if err := server.ListenAndServe(); err != nil {
		log.Fatalf("control server: %v", err)
	}
}
