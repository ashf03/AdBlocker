// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net"
	"os"
	"path/filepath"
	"time"

	"adblock/apps/daemon/internal/bind"
	"adblock/apps/daemon/internal/blocklist"
	"adblock/apps/daemon/internal/config"
	controlserver "adblock/apps/daemon/internal/control"
	"adblock/apps/daemon/internal/privilege"
	"adblock/apps/daemon/internal/runtime"
	"adblock/packages/control"
)

const defaultConfigPath = "/Library/Application Support/Adblock/config.json"

func main() {
	configPath := flag.String("config", defaultConfigPath, "path to the daemon JSON configuration")
	health := flag.Bool("health", false, "query the local control socket and exit")
	flag.Parse()

	cfg, err := loadConfig(*configPath)
	if err != nil {
		log.Fatalf("load config: %v", err)
	}
	if *health {
		if err := printHealth(cfg.ControlSocket); err != nil {
			fmt.Fprintf(os.Stderr, "%v\n", err)
			os.Exit(1)
		}
		return
	}

	if err := os.MkdirAll(cfg.DataDir, 0o755); err != nil {
		log.Fatalf("create data directory: %v", err)
	}
	if err := os.MkdirAll(filepath.Dir(cfg.ControlSocket), 0o755); err != nil {
		log.Fatalf("create runtime directory: %v", err)
	}

	var sockets *bind.Sockets
	if cfg.DNSReady {
		sockets, err = bind.Listen(cfg.ListenAddr)
		if err != nil {
			log.Fatalf("bind dns: %v", err)
		}
		defer sockets.Close()
		log.Printf("adblockd bound DNS on %s", cfg.ListenAddr)
	}

	if err := privilege.Drop(cfg.DropUser); err != nil {
		log.Fatalf("drop privileges: %v", err)
	}

	hostPath := filepath.Join(cfg.DataDir, "hostnames.json")
	list := blocklist.New()
	if err := list.Load(hostPath); err != nil {
		log.Fatalf("load hostname artifact: %v", err)
	}

	state := runtime.NewState()
	policyPath := filepath.Join(cfg.DataDir, "policy.json")
	if err := state.LoadPolicy(policyPath); err != nil {
		log.Fatalf("load policy: %v", err)
	}
	server := controlserver.New(cfg.ControlSocket, state, list, hostPath, policyPath, cfg.DNSReady)
	log.Printf("adblockd control socket listening on %s", cfg.ControlSocket)
	if err := server.ListenAndServe(); err != nil {
		log.Fatalf("control server: %v", err)
	}
}

func loadConfig(path string) (config.Config, error) {
	cfg, err := config.Load(path)
	if err == nil {
		return cfg, nil
	}
	if os.IsNotExist(err) && path == defaultConfigPath {
		return config.Default(), nil
	}
	return config.Config{}, err
}

func printHealth(socket string) error {
	conn, err := net.DialTimeout("unix", socket, 2*time.Second)
	if err != nil {
		return fmt.Errorf("connect to control socket: %w", err)
	}
	defer conn.Close()
	req := control.Request{Version: control.APIVersion, ID: "health", Command: control.CommandHealth}
	if err := json.NewEncoder(conn).Encode(req); err != nil {
		return err
	}
	var resp control.Response
	if err := json.NewDecoder(conn).Decode(&resp); err != nil {
		return err
	}
	if !resp.OK {
		return fmt.Errorf("health failed: %s", resp.Error)
	}
	encoded, err := json.Marshal(resp)
	if err != nil {
		return err
	}
	fmt.Println(string(encoded))
	return nil
}
