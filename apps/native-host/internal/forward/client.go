// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package forward

import (
	"encoding/json"
	"fmt"
	"net"
	"time"

	"adblock/packages/control"
)

func Send(socket string, req control.Request) (control.Response, error) {
	conn, err := net.DialTimeout("unix", socket, 2*time.Second)
	if err != nil {
		return control.Response{}, fmt.Errorf("connect to daemon: %w", err)
	}
	defer conn.Close()
	timeout := 3 * time.Second
	if req.Command == control.CommandRefreshList {
		timeout = 30 * time.Second
	}
	if err := conn.SetDeadline(time.Now().Add(timeout)); err != nil {
		return control.Response{}, err
	}
	if err := json.NewEncoder(conn).Encode(req); err != nil {
		return control.Response{}, fmt.Errorf("write daemon request: %w", err)
	}
	var resp control.Response
	if err := json.NewDecoder(conn).Decode(&resp); err != nil {
		return control.Response{}, fmt.Errorf("read daemon response: %w", err)
	}
	return resp, nil
}
