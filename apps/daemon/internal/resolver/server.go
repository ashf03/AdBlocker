// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package resolver

import (
	"encoding/binary"
	"io"
	"net"
	"sync"

	"adblock/apps/daemon/internal/bind"
	"adblock/apps/daemon/internal/blocklist"
	"adblock/apps/daemon/internal/dnsmsg"
	"adblock/apps/daemon/internal/querylog"
	"adblock/apps/daemon/internal/runtime"
	"adblock/apps/daemon/internal/upstream"
)

type Server struct {
	sockets  *bind.Sockets
	list     *blocklist.List
	state    *runtime.State
	upstream *upstream.Client
	log      *querylog.Log
	wg       sync.WaitGroup
}

func New(sockets *bind.Sockets, list *blocklist.List, state *runtime.State, client *upstream.Client, log *querylog.Log) *Server {
	return &Server{sockets: sockets, list: list, state: state, upstream: client, log: log}
}

func (s *Server) Start() {
	s.wg.Add(2)
	go s.serveUDP()
	go s.serveTCP()
}

func (s *Server) serveUDP() {
	defer s.wg.Done()
	buf := make([]byte, dnsmsg.MaxUDPSize)
	for {
		n, addr, err := s.sockets.UDP.ReadFromUDP(buf)
		if err != nil {
			return
		}
		query := append([]byte(nil), buf[:n]...)
		go func() {
			response := s.Handle(query, false)
			if len(response) > 0 {
				_, _ = s.sockets.UDP.WriteToUDP(response, addr)
			}
		}()
	}
}

func (s *Server) serveTCP() {
	defer s.wg.Done()
	for {
		conn, err := s.sockets.TCP.Accept()
		if err != nil {
			return
		}
		go s.handleTCP(conn)
	}
}

func (s *Server) handleTCP(conn net.Conn) {
	defer conn.Close()
	header := make([]byte, 2)
	if _, err := io.ReadFull(conn, header); err != nil {
		return
	}
	size := int(binary.BigEndian.Uint16(header))
	if size < 12 || size > dnsmsg.MaxUDPSize*4 {
		return
	}
	query := make([]byte, size)
	if _, err := io.ReadFull(conn, query); err != nil {
		return
	}
	response := s.Handle(query, true)
	if len(response) == 0 {
		return
	}
	binary.BigEndian.PutUint16(header, uint16(len(response)))
	_, _ = conn.Write(append(header, response...))
}

func (s *Server) Handle(raw []byte, tcp bool) []byte {
	query, err := dnsmsg.Parse(raw)
	if err != nil || len(query.Questions) == 0 {
		if err != nil {
			return nil
		}
		return dnsmsg.Response(query, dnsmsg.RcodeFormErr)
	}
	name := query.Questions[0].Name
	qtype := query.Questions[0].Type
	paused := s.state.Paused()
	allowlist := s.state.Allowset()
	if !paused && s.list.Blocked(name, false, allowlist) {
		s.record(name, qtype, true, "blocked")
		return dnsmsg.Response(query, dnsmsg.RcodeNXDomain)
	}
	response, err := s.upstream.Exchange(raw, tcp)
	if err != nil {
		s.record(name, qtype, false, "upstream-failure")
		return dnsmsg.Response(query, dnsmsg.RcodeServFail)
	}
	parsed, err := dnsmsg.Parse(response)
	if err != nil {
		s.record(name, qtype, false, "upstream-failure")
		return dnsmsg.Response(query, dnsmsg.RcodeServFail)
	}
	if !paused && !allowlistCovers(name, allowlist) {
		for _, target := range dnsmsg.CNAMETargets(parsed) {
			if s.list.Blocked(target, false, allowlist) {
				s.record(name, qtype, true, "cname")
				return dnsmsg.Response(query, dnsmsg.RcodeNXDomain)
			}
		}
	}
	s.record(name, qtype, false, reasonForForward(paused, name, allowlist))
	return response
}

func (s *Server) record(name string, qtype uint16, blocked bool, reason string) {
	s.state.Record(blocked)
	if s.log == nil {
		return
	}
	_ = s.log.Append(querylog.Entry{Name: name, Type: qtype, Blocked: blocked, Reason: reason})
}

func reasonForForward(paused bool, name string, allowlist map[string]struct{}) string {
	if paused {
		return "paused"
	}
	if allowlistCovers(name, allowlist) {
		return "allowlist"
	}
	return "allowed"
}

func allowlistCovers(name string, allowlist map[string]struct{}) bool {
	if _, ok := allowlist[name]; ok {
		return true
	}
	for suffix := range allowlist {
		if suffix != "" && len(name) > len(suffix) && name[len(name)-len(suffix)-1:] == "."+suffix {
			return true
		}
	}
	return false
}
