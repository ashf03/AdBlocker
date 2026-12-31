// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package config

import (
	"encoding/json"
	"fmt"
	"os"

	"adblock/packages/control"
)

type Config struct {
	ListenAddr         string   `json:"listenAddr"`
	ControlSocket      string   `json:"controlSocket"`
	DataDir            string   `json:"dataDir"`
	UpstreamServers    []string `json:"upstreamServers"`
	DropUser           string   `json:"dropUser"`
	DNSReady           bool     `json:"dnsReady"`
}

func Default() Config {
	return Config{
		ListenAddr:      "127.0.0.1:53",
		ControlSocket:   control.DefaultControlSocket,
		DataDir:         "/Library/Application Support/Adblock",
		UpstreamServers: []string{"1.1.1.1:53", "9.9.9.9:53"},
		DropUser:        "_adblock",
		DNSReady:        false,
	}
}

func Load(path string) (Config, error) {
	cfg := Default()
	if path == "" {
		return cfg, nil
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		return Config{}, fmt.Errorf("read config: %w", err)
	}
	if err := json.Unmarshal(raw, &cfg); err != nil {
		return Config{}, fmt.Errorf("parse config: %w", err)
	}
	if cfg.ListenAddr == "" || cfg.ControlSocket == "" || cfg.DataDir == "" || len(cfg.UpstreamServers) == 0 {
		return Config{}, fmt.Errorf("config is missing a required field")
	}
	return cfg, nil
}
