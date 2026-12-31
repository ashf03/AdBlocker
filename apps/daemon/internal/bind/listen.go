// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package bind

import (
	"fmt"
	"net"
)

type Sockets struct {
	UDP *net.UDPConn
	TCP net.Listener
}

func Listen(addr string) (*Sockets, error) {
	udpAddr, err := net.ResolveUDPAddr("udp", addr)
	if err != nil {
		return nil, fmt.Errorf("resolve udp: %w", err)
	}
	udp, err := net.ListenUDP("udp", udpAddr)
	if err != nil {
		return nil, fmt.Errorf("bind udp %s: %w", addr, err)
	}
	tcp, err := net.Listen("tcp", addr)
	if err != nil {
		_ = udp.Close()
		return nil, fmt.Errorf("bind tcp %s: %w", addr, err)
	}
	return &Sockets{UDP: udp, TCP: tcp}, nil
}

func (s *Sockets) Close() {
	if s.UDP != nil {
		_ = s.UDP.Close()
	}
	if s.TCP != nil {
		_ = s.TCP.Close()
	}
}
