// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package stdio

import (
	"encoding/binary"
	"fmt"
	"io"

	"adblock/packages/control"
)

func ReadMessage(r io.Reader) ([]byte, error) {
	var length uint32
	if err := binary.Read(r, binary.LittleEndian, &length); err != nil {
		return nil, err
	}
	if length == 0 || length > control.MaxNativeMessageSize {
		return nil, fmt.Errorf("native message length %d is outside the allowed range", length)
	}
	buf := make([]byte, length)
	if _, err := io.ReadFull(r, buf); err != nil {
		return nil, err
	}
	return buf, nil
}

func WriteMessage(w io.Writer, payload []byte) error {
	if len(payload) == 0 || len(payload) > control.MaxNativeMessageSize {
		return fmt.Errorf("native message length %d is outside the allowed range", len(payload))
	}
	if err := binary.Write(w, binary.LittleEndian, uint32(len(payload))); err != nil {
		return err
	}
	_, err := w.Write(payload)
	return err
}
