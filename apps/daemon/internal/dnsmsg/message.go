// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package dnsmsg

import (
	"encoding/binary"
	"fmt"
	"strings"
)

const (
	TypeA         = 1
	TypeCNAME     = 5
	TypeAAAA      = 28
	ClassINET     = 1
	RcodeOK       = 0
	RcodeFormErr  = 1
	RcodeServFail = 2
	RcodeNXDomain = 3
	MaxUDPSize    = 4096
)

type Question struct {
	Name  string
	Type  uint16
	Class uint16
}

type Record struct {
	Name  string
	Type  uint16
	Class uint16
	TTL   uint32
	Data  []byte
}

type Message struct {
	ID        uint16
	Flags     uint16
	Questions []Question
	Answers   []Record
	Raw       []byte
}

func Parse(raw []byte) (Message, error) {
	if len(raw) < 12 {
		return Message{}, fmt.Errorf("dns message is truncated")
	}
	msg := Message{
		ID:    binary.BigEndian.Uint16(raw[0:2]),
		Flags: binary.BigEndian.Uint16(raw[2:4]),
		Raw:   append([]byte(nil), raw...),
	}
	qd := int(binary.BigEndian.Uint16(raw[4:6]))
	an := int(binary.BigEndian.Uint16(raw[6:8]))
	offset := 12
	for i := 0; i < qd; i++ {
		name, next, err := readName(raw, offset)
		if err != nil {
			return Message{}, err
		}
		if next+4 > len(raw) {
			return Message{}, fmt.Errorf("dns question is truncated")
		}
		msg.Questions = append(msg.Questions, Question{
			Name:  name,
			Type:  binary.BigEndian.Uint16(raw[next : next+2]),
			Class: binary.BigEndian.Uint16(raw[next+2 : next+4]),
		})
		offset = next + 4
	}
	for i := 0; i < an; i++ {
		record, next, err := readRecord(raw, offset)
		if err != nil {
			return Message{}, err
		}
		msg.Answers = append(msg.Answers, record)
		offset = next
	}
	return msg, nil
}

func QuestionName(raw []byte) (string, uint16, error) {
	msg, err := Parse(raw)
	if err != nil {
		return "", 0, err
	}
	if len(msg.Questions) == 0 {
		return "", 0, fmt.Errorf("dns message has no question")
	}
	return msg.Questions[0].Name, msg.Questions[0].Type, nil
}

func CNAMETargets(msg Message) []string {
	out := make([]string, 0)
	for _, answer := range msg.Answers {
		if answer.Type != TypeCNAME {
			continue
		}
		name, _, err := readName(answer.Data, 0)
		if err != nil {
			continue
		}
		if name != "" {
			out = append(out, name)
		}
	}
	return out
}

func Response(query Message, rcode uint16) []byte {
	flags := uint16(0x8000) | (query.Flags & 0x0100) | 0x0080 | (rcode & 0x000f)
	out := make([]byte, 12)
	binary.BigEndian.PutUint16(out[0:2], query.ID)
	binary.BigEndian.PutUint16(out[2:4], flags)
	binary.BigEndian.PutUint16(out[4:6], uint16(len(query.Questions)))
	for _, question := range query.Questions {
		out = appendName(out, question.Name)
		buf := make([]byte, 4)
		binary.BigEndian.PutUint16(buf[0:2], question.Type)
		binary.BigEndian.PutUint16(buf[2:4], question.Class)
		out = append(out, buf...)
	}
	return out
}

func Query(id uint16, name string, qtype uint16) []byte {
	out := make([]byte, 12)
	binary.BigEndian.PutUint16(out[0:2], id)
	binary.BigEndian.PutUint16(out[2:4], 0x0100)
	binary.BigEndian.PutUint16(out[4:6], 1)
	out = appendName(out, name)
	buf := make([]byte, 4)
	binary.BigEndian.PutUint16(buf[0:2], qtype)
	binary.BigEndian.PutUint16(buf[2:4], ClassINET)
	return append(out, buf...)
}

func AnswerCNAME(query Message, target string) []byte {
	out := Response(query, RcodeOK)
	binary.BigEndian.PutUint16(out[6:8], 1)
	out = appendName(out, query.Questions[0].Name)
	header := make([]byte, 10)
	binary.BigEndian.PutUint16(header[0:2], TypeCNAME)
	binary.BigEndian.PutUint16(header[2:4], ClassINET)
	binary.BigEndian.PutUint32(header[4:8], 60)
	rdata := appendName(nil, target)
	binary.BigEndian.PutUint16(header[8:10], uint16(len(rdata)))
	out = append(out, header...)
	return append(out, rdata...)
}

func readRecord(raw []byte, offset int) (Record, int, error) {
	name, next, err := readName(raw, offset)
	if err != nil {
		return Record{}, 0, err
	}
	if next+10 > len(raw) {
		return Record{}, 0, fmt.Errorf("dns record is truncated")
	}
	rdlength := int(binary.BigEndian.Uint16(raw[next+8 : next+10]))
	start := next + 10
	end := start + rdlength
	if end > len(raw) {
		return Record{}, 0, fmt.Errorf("dns record data is truncated")
	}
	data := raw[start:end]
	if binary.BigEndian.Uint16(raw[next:next+2]) == TypeCNAME {
		expanded, _, err := readName(raw, start)
		if err == nil {
			data = appendName(nil, expanded)
		}
	}
	return Record{
		Name:  name,
		Type:  binary.BigEndian.Uint16(raw[next : next+2]),
		Class: binary.BigEndian.Uint16(raw[next+2 : next+4]),
		TTL:   binary.BigEndian.Uint32(raw[next+4 : next+8]),
		Data:  append([]byte(nil), data...),
	}, end, nil
}

func readName(raw []byte, offset int) (string, int, error) {
	labels := make([]string, 0, 4)
	seen := make(map[int]struct{})
	next := offset
	jumped := false
	end := offset
	for {
		if next >= len(raw) {
			return "", 0, fmt.Errorf("dns name is truncated")
		}
		if _, ok := seen[next]; ok {
			return "", 0, fmt.Errorf("dns name has a pointer loop")
		}
		seen[next] = struct{}{}
		length := int(raw[next])
		if length == 0 {
			if !jumped {
				end = next + 1
			}
			break
		}
		if length&0xc0 == 0xc0 {
			if next+1 >= len(raw) {
				return "", 0, fmt.Errorf("dns pointer is truncated")
			}
			ptr := int(binary.BigEndian.Uint16(raw[next:next+2]) & 0x3fff)
			if !jumped {
				end = next + 2
			}
			next = ptr
			jumped = true
			continue
		}
		if length&0xc0 != 0 {
			return "", 0, fmt.Errorf("dns name uses an unsupported label type")
		}
		next++
		if next+length > len(raw) {
			return "", 0, fmt.Errorf("dns label is truncated")
		}
		labels = append(labels, strings.ToLower(string(raw[next:next+length])))
		next += length
		if !jumped {
			end = next
		}
	}
	return strings.Join(labels, "."), end, nil
}

func appendName(out []byte, name string) []byte {
	trimmed := strings.TrimSuffix(strings.ToLower(name), ".")
	if trimmed == "" {
		return append(out, 0)
	}
	for _, label := range strings.Split(trimmed, ".") {
		if label == "" || len(label) > 63 {
			continue
		}
		out = append(out, byte(len(label)))
		out = append(out, label...)
	}
	return append(out, 0)
}

func Rcode(raw []byte) uint16 {
	if len(raw) < 4 {
		return RcodeFormErr
	}
	return binary.BigEndian.Uint16(raw[2:4]) & 0x000f
}
