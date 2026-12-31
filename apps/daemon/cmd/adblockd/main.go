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

	"adblock/apps/daemon/internal/auth"
	"adblock/apps/daemon/internal/bind"
	"adblock/apps/daemon/internal/blocklist"
	"adblock/apps/daemon/internal/config"
	controlserver "adblock/apps/daemon/internal/control"
	"adblock/apps/daemon/internal/privilege"
	"adblock/apps/daemon/internal/querylog"
	"adblock/apps/daemon/internal/resolver"
	"adblock/apps/daemon/internal/runtime"
	"adblock/apps/daemon/internal/upstream"
	"adblock/packages/control"
)

const defaultConfigPath = "/Library/Application Support/Adblock/config.json"

func main() {
	configPath := flag.String("config", defaultConfigPath, "path to the daemon JSON configuration")
	health := flag.Bool("health", false, "query the local control socket and exit")
	queryLog := flag.Bool("query-log", false, "print the local DNS query log and exit")
	clearQueryLog := flag.Bool("clear-query-log", false, "erase the local DNS query log and exit")
	enableQueryLog := flag.Bool("enable-query-log", false, "enable the local DNS query log and exit")
	disableQueryLog := flag.Bool("disable-query-log", false, "disable the local DNS query log and exit")
	flag.Parse()

	cfg, err := loadConfig(*configPath)
	if err != nil {
		log.Fatalf("load config: %v", err)
	}
	if *health || *queryLog || *clearQueryLog || *enableQueryLog || *disableQueryLog {
		if err := runClient(cfg, *health, *queryLog, *clearQueryLog, *enableQueryLog, *disableQueryLog); err != nil {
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

	token, err := auth.LoadOrCreate(cfg.DataDir)
	if err != nil {
		log.Fatalf("control token: %v", err)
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
	logStore, err := querylog.Open(cfg.DataDir)
	if err != nil {
		log.Fatalf("open query log: %v", err)
	}
	if sockets != nil {
		client := upstream.New(upstream.Config{
			Mode:       cfg.UpstreamMode,
			Servers:    cfg.UpstreamServers,
			DoTServers: cfg.DoTServers,
			DoHURL:     cfg.DoHURL,
		})
		resolver.New(sockets, list, state, client, logStore).Start()
		log.Printf("adblockd serving DNS with %s upstream", cfg.UpstreamMode)
	}
	server := controlserver.New(controlserver.Options{
		Socket:     cfg.ControlSocket,
		State:      state,
		Blocklist:  list,
		HostPath:   hostPath,
		PolicyPath: policyPath,
		DNSReady:   cfg.DNSReady,
		Token:      token,
		QueryLog:   logStore,
	})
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

func runClient(cfg config.Config, health, queryLog, clearQueryLog, enableQueryLog, disableQueryLog bool) error {
	token, err := auth.Load(cfg.DataDir)
	if err != nil {
		return err
	}
	switch {
	case health:
		return printResponse(cfg, token, control.Request{Version: control.APIVersion, ID: "health", Command: control.CommandHealth})
	case queryLog:
		return printResponse(cfg, token, control.Request{Version: control.APIVersion, ID: "query-log", Command: control.CommandQueryLog})
	case clearQueryLog:
		return printResponse(cfg, token, control.Request{Version: control.APIVersion, ID: "clear-query-log", Command: control.CommandClearQueryLog})
	case enableQueryLog:
		return printResponse(cfg, token, control.Request{Version: control.APIVersion, ID: "enable-query-log", Command: control.CommandSetQueryLog, Payload: map[string]any{"enabled": true}})
	case disableQueryLog:
		return printResponse(cfg, token, control.Request{Version: control.APIVersion, ID: "disable-query-log", Command: control.CommandSetQueryLog, Payload: map[string]any{"enabled": false}})
	default:
		return nil
	}
}

func printResponse(cfg config.Config, token string, req control.Request) error {
	conn, err := net.DialTimeout("unix", cfg.ControlSocket, 2*time.Second)
	if err != nil {
		return fmt.Errorf("connect to control socket: %w", err)
	}
	defer conn.Close()
	req.Token = token
	if err := json.NewEncoder(conn).Encode(req); err != nil {
		return err
	}
	var resp control.Response
	if err := json.NewDecoder(conn).Decode(&resp); err != nil {
		return err
	}
	if !resp.OK {
		return fmt.Errorf("%s failed: %s", req.Command, resp.Error)
	}
	encoded, err := json.Marshal(resp)
	if err != nil {
		return err
	}
	fmt.Println(string(encoded))
	return nil
}
