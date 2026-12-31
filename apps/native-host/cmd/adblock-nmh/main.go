// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package main

import (
	"os"
	"path/filepath"

	"adblock/apps/native-host/internal/origin"
	"adblock/apps/native-host/internal/session"
	"adblock/packages/control"
)

func main() {
	dataDir := resolveDataDir()
	allowed, err := origin.LoadAllowed(originPaths(dataDir))
	if err != nil {
		os.Exit(1)
	}
	socket := control.DefaultControlSocket
	if value := os.Getenv("ADBLOCK_CONTROL_SOCKET"); value != "" {
		socket = value
	}
	if err := session.Run(os.Stdin, os.Stdout, session.Config{
		Args:    os.Args,
		DataDir: dataDir,
		Socket:  socket,
		Updater: resolveUpdater(),
		Token:   session.LoadToken(dataDir),
		Allowed: allowed,
	}); err != nil {
		os.Exit(1)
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
