// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package session

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"

	"adblock/apps/native-host/internal/forward"
	"adblock/apps/native-host/internal/origin"
	"adblock/apps/native-host/internal/refresh"
	"adblock/apps/native-host/internal/stdio"
	"adblock/packages/control"
)

type Config struct {
	Args    []string
	DataDir string
	Socket  string
	Updater string
	Token   string
	Allowed []string
}

func Run(stdin io.Reader, stdout io.Writer, cfg Config) error {
	caller, err := origin.Caller(cfg.Args)
	if err != nil {
		return err
	}
	if !origin.Allowed(caller, cfg.Allowed) {
		return fmt.Errorf("calling extension origin is not allowed")
	}
	for {
		raw, err := stdio.ReadMessage(stdin)
		if err != nil {
			if err == io.EOF {
				return nil
			}
			return err
		}
		writeResponse(stdout, Handle(raw, cfg))
	}
}

func Handle(raw []byte, cfg Config) control.Response {
	req, err := control.DecodeRequest(raw)
	if err != nil {
		return control.Response{OK: false, Error: err.Error()}
	}
	if cfg.Token == "" {
		return control.Response{ID: req.ID, OK: false, Error: "control token is missing"}
	}
	req.Token = cfg.Token
	if req.Command == control.CommandRefreshList {
		payload, err := refresh.Apply(req, cfg.DataDir, cfg.Updater)
		if err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		resp, err := forward.Send(cfg.Socket, req)
		if err != nil {
			return control.Response{ID: req.ID, OK: false, Error: err.Error()}
		}
		resp = normalize(req, resp)
		if resp.Payload == nil {
			resp.Payload = map[string]any{}
		}
		for key, value := range payload {
			resp.Payload[key] = value
		}
		return resp
	}
	resp, err := forward.Send(cfg.Socket, req)
	if err != nil {
		return control.Response{ID: req.ID, OK: false, Error: err.Error()}
	}
	return normalize(req, resp)
}

func normalize(req control.Request, resp control.Response) control.Response {
	if resp.ID == "" {
		resp.ID = req.ID
	}
	if resp.Version != 0 && resp.Version != control.APIVersion {
		return control.Response{ID: req.ID, OK: false, Error: fmt.Sprintf("unsupported API version %d", resp.Version)}
	}
	resp.Version = control.APIVersion
	return resp
}

func LoadToken(dataDir string) string {
	raw, err := os.ReadFile(filepath.Join(dataDir, "control.token"))
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(raw))
}

func writeResponse(stdout io.Writer, resp control.Response) {
	payload, err := control.EncodeResponse(resp)
	if err != nil {
		return
	}
	_ = stdio.WriteMessage(stdout, payload)
}
