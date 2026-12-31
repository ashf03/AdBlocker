// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package controlserver

import (
	"encoding/json"
	"fmt"
	"net"
	"os"
	"path/filepath"
	"time"

	"adblock/apps/daemon/internal/auth"
	"adblock/apps/daemon/internal/blocklist"
	"adblock/apps/daemon/internal/querylog"
	"adblock/apps/daemon/internal/runtime"
	"adblock/packages/control"
)

type Options struct {
	Socket     string
	State      *runtime.State
	Blocklist  *blocklist.List
	HostPath   string
	PolicyPath string
	DNSReady   bool
	Token      string
	QueryLog   *querylog.Log
}

type Server struct {
	opts Options
}

func New(opts Options) *Server {
	return &Server{opts: opts}
}

func (s *Server) ListenAndServe() error {
	if err := os.MkdirAll(filepath.Dir(s.opts.Socket), 0o755); err != nil {
		return fmt.Errorf("create runtime directory: %w", err)
	}
	_ = os.Remove(s.opts.Socket)
	listener, err := net.Listen("unix", s.opts.Socket)
	if err != nil {
		return fmt.Errorf("listen on control socket: %w", err)
	}
	defer listener.Close()
	if err := os.Chmod(s.opts.Socket, 0o666); err != nil {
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
			_ = encoder.Encode(control.Response{Version: control.APIVersion, ID: "", OK: false, Error: err.Error()})
			continue
		}
		resp := s.handle(req)
		resp.Version = control.APIVersion
		_ = encoder.Encode(resp)
		_ = conn.SetDeadline(time.Now().Add(10 * time.Second))
	}
}

func (s *Server) handle(req control.Request) control.Response {
	if s.opts.Token != "" && !auth.Matches(s.opts.Token, req.Token) {
		return control.Response{ID: req.ID, OK: false, Error: "control request is not authenticated"}
	}
	paused, blocked, allowed, allowlist := s.opts.State.Snapshot()
	switch req.Command {
	case control.CommandHealth:
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"paused": paused, "allowlist": allowlist, "dnsReady": s.opts.DNSReady, "queryLogEnabled": s.queryLogEnabled()}}
	case control.CommandStats:
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"blocked": blocked, "allowed": allowed, "paused": paused, "allowlist": allowlist, "dnsReady": s.opts.DNSReady, "queryLogEnabled": s.queryLogEnabled()}}
	case control.CommandPause:
		s.opts.State.SetPaused(true)
		if err := s.persistPolicy(); err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"paused": true}}
	case control.CommandResume:
		s.opts.State.SetPaused(false)
		if err := s.persistPolicy(); err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"paused": false}}
	case control.CommandAllowlist:
		hosts := stringSlice(req.Payload["hosts"])
		s.opts.State.SetAllowlist(hosts)
		if err := s.persistPolicy(); err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"hosts": hosts}}
	case control.CommandRefreshList:
		if err := s.opts.Blocklist.Load(s.opts.HostPath); err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"reloaded": true}}
	case control.CommandQueryLog:
		entries := []querylog.Entry{}
		if s.opts.QueryLog != nil {
			entries = s.opts.QueryLog.Entries()
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"enabled": s.queryLogEnabled(), "entries": entries}}
	case control.CommandSetQueryLog:
		if s.opts.QueryLog == nil {
			return control.Response{ID: req.ID, OK: false, Error: "query log is unavailable"}
		}
		enabled, _ := req.Payload["enabled"].(bool)
		if err := s.opts.QueryLog.SetEnabled(enabled); err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"enabled": enabled}}
	case control.CommandClearQueryLog:
		if s.opts.QueryLog == nil {
			return control.Response{ID: req.ID, OK: false, Error: "query log is unavailable"}
		}
		if err := s.opts.QueryLog.Clear(); err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		return control.Response{ID: req.ID, OK: true, Payload: map[string]any{"cleared": true}}
	default:
		return control.Response{ID: req.ID, OK: false, Error: "unknown command"}
	}
}

func (s *Server) persistPolicy() error {
	if s.opts.PolicyPath == "" {
		return nil
	}
	return s.opts.State.SavePolicy(s.opts.PolicyPath)
}

func (s *Server) queryLogEnabled() bool {
	return s.opts.QueryLog != nil && s.opts.QueryLog.Enabled()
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
