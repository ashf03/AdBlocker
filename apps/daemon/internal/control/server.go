// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package controlserver

import (
	"encoding/json"
	"fmt"
	"net"
	"os"
	"path/filepath"
	"time"

	"adblock/apps/daemon/internal/blocklist"
	"adblock/apps/daemon/internal/runtime"
	"adblock/packages/control"
)

type Server struct {
	socket     string
	state      *runtime.State
	blocklist  *blocklist.List
	hostPath   string
	policyPath string
	dnsReady   bool
}

func New(socket string, state *runtime.State, list *blocklist.List, hostPath string, policyPath string, dnsReady bool) *Server {
	return &Server{socket: socket, state: state, blocklist: list, hostPath: hostPath, policyPath: policyPath, dnsReady: dnsReady}
}

func (s *Server) ListenAndServe() error {
	if err := os.MkdirAll(filepath.Dir(s.socket), 0o755); err != nil {
		return fmt.Errorf("create runtime directory: %w", err)
	}
	_ = os.Remove(s.socket)
	listener, err := net.Listen("unix", s.socket)
	if err != nil {
		return fmt.Errorf("listen on control socket: %w", err)
	}
	defer listener.Close()
	if err := os.Chmod(s.socket, 0o660); err != nil {
		return fmt.Errorf("set control socket mode: %w", err)
	}
	for {
		conn, err := listener.Accept()
		if err != nil {
			return fmt.Errorf("accept control connection: %w", err)
		}
		go s.serveConn(conn)
	}
}

func (s *Server) serveConn(conn net.Conn) {
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(10 * time.Second))
	decoder := json.NewDecoder(conn)
	encoder := json.NewEncoder(conn)
	for {
		var raw json.RawMessage
		if err := decoder.Decode(&raw); err != nil {
			return
		}
		req, err := control.DecodeRequest(raw)
		if err != nil {
			_ = encoder.Encode(control.Response{Version: control.APIVersion, OK: false, Error: err.Error()})
			continue
		}
		_ = encoder.Encode(s.handle(req))
		_ = conn.SetDeadline(time.Now().Add(10 * time.Second))
	}
}

func (s *Server) handle(req control.Request) control.Response {
	paused, blocked, allowed, allowlist := s.state.Snapshot()
	switch req.Command {
	case control.CommandHealth:
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"paused": paused, "allowlist": allowlist, "dnsReady": s.dnsReady}}
	case control.CommandStats:
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"blocked": blocked, "allowed": allowed, "paused": paused, "allowlist": allowlist, "dnsReady": s.dnsReady}}
	case control.CommandPause:
		s.state.SetPaused(true)
		if err := s.persistPolicy(); err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"paused": true}}
	case control.CommandResume:
		s.state.SetPaused(false)
		if err := s.persistPolicy(); err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"paused": false}}
	case control.CommandAllowlist:
		hosts := stringSlice(req.Payload["hosts"])
		s.state.SetAllowlist(hosts)
		if err := s.persistPolicy(); err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"hosts": hosts}}
	case control.CommandRefreshList:
		if err := s.blocklist.Load(s.hostPath); err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"reloaded": true}}
	default:
		return control.Response{ID: req.ID, OK: false, Error: "unknown command"}
	}
}

func (s *Server) persistPolicy() error {
	if s.policyPath == "" {
		return nil
	}
	return s.state.SavePolicy(s.policyPath)
}

func stringSlice(value any) []string {
	raw, ok := value.([]any)
	if !ok {
		return []string{}
	}
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		if host, ok := item.(string); ok && host != "" {
			out = append(out, host)
		}
	}
	return out
}
