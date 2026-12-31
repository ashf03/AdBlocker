// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package upstream

import (
	"bytes"
	"crypto/tls"
	"encoding/binary"
	"fmt"
	"io"
	"net"
	"net/http"
	"time"

	"adblock/apps/daemon/internal/dnsmsg"
)

type Config struct {
	Mode       string
	Servers    []string
	DoTServers []string
	DoHURL     string
	Timeout    time.Duration
}

type Client struct {
	cfg    Config
	http   *http.Client
	dialer net.Dialer
}

func New(cfg Config) *Client {
	if cfg.Timeout == 0 {
		cfg.Timeout = 2 * time.Second
	}
	if cfg.Mode == "" {
		cfg.Mode = "plain"
	}
	return &Client{
		cfg:    cfg,
		http:   &http.Client{Timeout: cfg.Timeout},
		dialer: net.Dialer{Timeout: cfg.Timeout},
	}
}

func (c *Client) Exchange(query []byte, tcp bool) ([]byte, error) {
	switch c.cfg.Mode {
	case "doh":
		return c.exchangeDoH(query)
	case "dot":
		return c.exchangeDoT(query)
	default:
		if tcp {
			return c.exchangeTCP(query, c.cfg.Servers)
		}
		response, err := c.exchangeUDP(query, c.cfg.Servers)
		if err != nil {
			return nil, err
		}
		if len(response) >= 3 && response[2]&0x02 != 0 {
			return c.exchangeTCP(query, c.cfg.Servers)
		}
		return response, nil
	}
}

func (c *Client) exchangeUDP(query []byte, servers []string) ([]byte, error) {
	var last error
	for _, server := range servers {
		conn, err := c.dialer.Dial("udp", server)
		if err != nil {
			last = err
			continue
		}
		_ = conn.SetDeadline(time.Now().Add(c.cfg.Timeout))
		if _, err := conn.Write(query); err != nil {
			last = err
			_ = conn.Close()
			continue
		}
		buf := make([]byte, dnsmsg.MaxUDPSize)
		n, err := conn.Read(buf)
		_ = conn.Close()
		if err != nil {
			last = err
			continue
		}
		return buf[:n], nil
	}
	if last == nil {
		last = fmt.Errorf("no upstream servers are configured")
	}
	return nil, last
}

func (c *Client) exchangeTCP(query []byte, servers []string) ([]byte, error) {
	var last error
	for _, server := range servers {
		conn, err := c.dialer.Dial("tcp", server)
		if err != nil {
			last = err
			continue
		}
		response, err := writeTCP(conn, query, c.cfg.Timeout)
		_ = conn.Close()
		if err != nil {
			last = err
			continue
		}
		return response, nil
	}
	if last == nil {
		last = fmt.Errorf("no upstream servers are configured")
	}
	return nil, last
}

func (c *Client) exchangeDoT(query []byte) ([]byte, error) {
	servers := c.cfg.DoTServers
	if len(servers) == 0 {
		servers = c.cfg.Servers
	}
	var last error
	for _, server := range servers {
		host, _, err := net.SplitHostPort(server)
		if err != nil {
			host = server
			server = net.JoinHostPort(server, "853")
		}
		conn, err := tls.DialWithDialer(&c.dialer, "tcp", server, &tls.Config{ServerName: host, MinVersion: tls.VersionTLS12})
		if err != nil {
			last = err
			continue
		}
		response, err := writeTCP(conn, query, c.cfg.Timeout)
		_ = conn.Close()
		if err != nil {
			last = err
			continue
		}
		return response, nil
	}
	if last == nil {
		last = fmt.Errorf("no DNS over TLS servers are configured")
	}
	return nil, last
}

func (c *Client) exchangeDoH(query []byte) ([]byte, error) {
	if c.cfg.DoHURL == "" {
		return nil, fmt.Errorf("no DNS over HTTPS URL is configured")
	}
	req, err := http.NewRequest(http.MethodPost, c.cfg.DoHURL, bytes.NewReader(query))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/dns-message")
	req.Header.Set("Accept", "application/dns-message")
	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("DNS over HTTPS returned status %d", resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, dnsmsg.MaxUDPSize*4))
	if err != nil {
		return nil, err
	}
	if len(body) < 12 {
		return nil, fmt.Errorf("DNS over HTTPS response is truncated")
	}
	return body, nil
}

func writeTCP(conn net.Conn, query []byte, timeout time.Duration) ([]byte, error) {
	_ = conn.SetDeadline(time.Now().Add(timeout))
	header := make([]byte, 2)
	binary.BigEndian.PutUint16(header, uint16(len(query)))
	if _, err := conn.Write(append(header, query...)); err != nil {
		return nil, err
	}
	if _, err := io.ReadFull(conn, header); err != nil {
		return nil, err
	}
	size := int(binary.BigEndian.Uint16(header))
	if size < 12 {
		return nil, fmt.Errorf("upstream TCP response is truncated")
	}
	body := make([]byte, size)
	if _, err := io.ReadFull(conn, body); err != nil {
		return nil, err
	}
	return body, nil
}
