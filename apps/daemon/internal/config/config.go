// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package config

import (
	"encoding/json"
	"fmt"
	"os"

	"adblock/packages/control"
)

type Config struct {
	ListenAddr      string   `json:"listenAddr"`
	ControlSocket   string   `json:"controlSocket"`
	DataDir         string   `json:"dataDir"`
	UpstreamServers []string `json:"upstreamServers"`
	UpstreamMode    string   `json:"upstreamMode"`
	DoTServers      []string `json:"dotServers"`
	DoHURL          string   `json:"dohURL"`
	DropUser        string   `json:"dropUser"`
	DNSReady        bool     `json:"dnsReady"`
}

func Default() Config {
	return Config{
		ListenAddr:      "127.0.0.1:53",
		ControlSocket:   control.DefaultControlSocket,
		DataDir:         "/Library/Application Support/Adblock",
		UpstreamServers: []string{"1.1.1.1:53", "9.9.9.9:53"},
		UpstreamMode:    "plain",
		DoTServers:      []string{"1.1.1.1:853", "9.9.9.9:853"},
		DoHURL:          "https://cloudflare-dns.com/dns-query",
		DropUser:        "_adblock",
		DNSReady:        true,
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
	if cfg.UpstreamMode == "" {
		cfg.UpstreamMode = "plain"
	}
	switch cfg.UpstreamMode {
	case "plain", "dot", "doh":
	default:
		return Config{}, fmt.Errorf("upstream mode %q is not supported", cfg.UpstreamMode)
	}
	if cfg.UpstreamMode == "doh" && cfg.DoHURL == "" {
		return Config{}, fmt.Errorf("DNS over HTTPS requires dohURL")
	}
	return cfg, nil
}
