// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package main

import (
	"os"
	"path/filepath"
	"strings"

	"adblock/apps/native-host/internal/forward"
	"adblock/apps/native-host/internal/origin"
	"adblock/apps/native-host/internal/refresh"
	"adblock/apps/native-host/internal/stdio"
	"adblock/packages/control"
)

func main() {
	caller, err := origin.Caller(os.Args)
	if err != nil {
		os.Exit(1)
	}
	dataDir := resolveDataDir()
	allowed, err := origin.LoadAllowed(originPaths(dataDir))
	if err != nil || !origin.Allowed(caller, allowed) {
		os.Exit(1)
	}
	socket := control.DefaultControlSocket
	if value := os.Getenv("ADBLOCK_CONTROL_SOCKET"); value != "" {
		socket = value
	}
	updater := resolveUpdater()
	token := loadToken(dataDir)
	for {
		raw, err := stdio.ReadMessage(os.Stdin)
		if err != nil {
			return
		}
		req, err := control.DecodeRequest(raw)
		if err != nil {
			writeResponse(control.Response{OK: false, Error: err.Error()})
			continue
		}
		req.Token = token
		if req.Command == control.CommandRefreshList {
			payload, err := refresh.Apply(req, dataDir, updater)
			if err != nil {
				writeResponse(control.Response{ID: req.ID, OK: false, Error: err.Error()})
				continue
			}
			resp, err := forward.Send(socket, req)
			if err != nil {
				writeResponse(control.Response{ID: req.ID, OK: false, Error: err.Error()})
				continue
			}
			if resp.Payload == nil {
				resp.Payload = map[string]any{}
			}
			for key, value := range payload {
				resp.Payload[key] = value
			}
			writeResponse(resp)
			continue
		}
		resp, err := forward.Send(socket, req)
		if err != nil {
			writeResponse(control.Response{ID: req.ID, OK: false, Error: err.Error()})
			continue
		}
		writeResponse(resp)
	}
}

func resolveDataDir() string {
	if value := os.Getenv("ADBLOCK_DATA_DIR"); value != "" {
		return value
	}
	installed := "/Library/Application Support/Adblock"
	if info, err := os.Stat(installed); err == nil && info.IsDir() {
		return installed
	}
	if root := findRepoRoot(); root != "" {
		return filepath.Join(root, "var", "daemon")
	}
	return installed
}

func originPaths(dataDir string) []string {
	paths := []string{filepath.Join(dataDir, "allowed-origins.txt")}
	if root := findRepoRoot(); root != "" {
		paths = append(paths, filepath.Join(root, "var", "allowed-origins.txt"), filepath.Join(root, "var", "package", "allowed-origins.txt"))
	}
	return paths
}

func resolveUpdater() string {
	if value := os.Getenv("ADBLOCK_UPDATER"); value != "" {
		return value
	}
	installed := "/usr/local/lib/adblock/refresh-lists"
	if _, err := os.Stat(installed); err == nil {
		return installed
	}
	if root := findRepoRoot(); root != "" {
		candidate := filepath.Join(root, "packaging", "chromium", "refresh-lists.sh")
		if _, err := os.Stat(candidate); err == nil {
			return candidate
		}
	}
	return ""
}

func loadToken(dataDir string) string {
	raw, err := os.ReadFile(filepath.Join(dataDir, "control.token"))
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(raw))
}

func findRepoRoot() string {
	cwd, err := os.Getwd()
	if err != nil {
		return ""
	}
	dir := cwd
	for {
		if _, err := os.Stat(filepath.Join(dir, "packages/lists/catalog/default.json")); err == nil {
			return dir
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			break
		}
		dir = parent
	}
	exe, err := os.Executable()
	if err != nil {
		return ""
	}
	dir = filepath.Dir(exe)
	for {
		if _, err := os.Stat(filepath.Join(dir, "packages/lists/catalog/default.json")); err == nil {
			return dir
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return ""
		}
		dir = parent
	}
}

func writeResponse(resp control.Response) {
	payload, err := control.EncodeResponse(resp)
	if err != nil {
		return
	}
	_ = stdio.WriteMessage(os.Stdout, payload)
}
