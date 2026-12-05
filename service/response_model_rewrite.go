package service

import (
	"bytes"
	"net/http"
	"strconv"
	"strings"
	"sync"

	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/gin-gonic/gin"
	"github.com/tidwall/gjson"
	"github.com/tidwall/sjson"
)

// ResponseModelRewriter replaces the model a text generation response names
// with the one its channel asks for (ChannelSettings.ResponseModelRewrite)
// before the client receives it. Usage logs keep the upstream's own
// declaration: the handlers observe it before they write.
//
// Stream events are rewritten one by one as they pass. A non-stream body is
// held until DoResponse ends, because its Content-Length is set before it is
// written and a different name changes its length.
type ResponseModelRewriter struct {
	c        *gin.Context
	original gin.ResponseWriter
	model    string
	paths    []string

	mu        sync.Mutex
	decided   bool
	stream    bool
	status    int
	headerNow bool
	// pending is the unfinished event of a stream, or the whole body of a
	// non-stream response.
	pending []byte
}

// RewriteResponseModel starts rewriting the response about to be written by
// DoResponse, or returns nil when the channel keeps the upstream's model or
// the request is not text generation. Callers end it with Finish, which is
// safe on a nil rewriter.
func RewriteResponseModel(c *gin.Context, info *relaycommon.RelayInfo) *ResponseModelRewriter {
	var model string
	switch info.ChannelSetting.ResponseModelRewrite {
	case dto.ResponseModelRewriteRequested:
		model = info.OriginModelName
	case dto.ResponseModelRewriteMapped:
		model = info.UpstreamModelName
	}
	if model == "" || !isTextGenerationResponse(info) {
		return nil
	}
	// Where each client format names the model: Responses repeats it in the
	// response object of its lifecycle events, a Claude stream sends it in
	// message_start, Gemini calls it modelVersion.
	var paths []string
	switch info.RelayFormat {
	case types.RelayFormatOpenAIResponses:
		paths = []string{"model", "response.model"}
	case types.RelayFormatClaude:
		paths = []string{"model", "message.model"}
	case types.RelayFormatGemini:
		paths = []string{"modelVersion"}
	default:
		paths = []string{"model"}
	}
	rewriter := &ResponseModelRewriter{c: c, original: c.Writer, model: model, paths: paths}
	c.Writer = &modelRewriteWriter{ResponseWriter: c.Writer, rewriter: rewriter}
	return rewriter
}

// Finish restores the writer after DoResponse and sends what is still held:
// a non-stream response, or the last event of a stream that did not end
// with a blank line.
func (r *ResponseModelRewriter) Finish() {
	if r == nil {
		return
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	r.c.Writer = r.original
	if r.stream {
		if len(r.pending) > 0 {
			_, _ = r.original.Write(r.rewriteEvent(r.pending))
			r.original.Flush()
		}
		r.pending = nil
		return
	}
	if !r.decided && r.status == 0 && !r.headerNow {
		return
	}
	body, _ := r.rewriteDocument(r.pending)
	r.pending = nil
	if header := r.original.Header(); header.Get("Content-Length") != "" {
		header.Set("Content-Length", strconv.Itoa(len(body)))
	}
	if r.status != 0 {
		r.original.WriteHeader(r.status)
	}
	if len(body) > 0 {
		_, _ = r.original.Write(body)
	}
	r.original.Flush()
}

// detectStream switches to passing events through once the response is an
// event stream, sending first the status held until then.
func (r *ResponseModelRewriter) detectStream() {
	if r.decided || !strings.HasPrefix(r.original.Header().Get("Content-Type"), "text/event-stream") {
		return
	}
	r.decided, r.stream = true, true
	if r.status != 0 {
		r.original.WriteHeader(r.status)
	}
	if r.headerNow {
		r.original.WriteHeaderNow()
	}
}

func (r *ResponseModelRewriter) write(data []byte) (int, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.detectStream()
	r.decided = true
	r.pending = append(r.pending, data...)
	if !r.stream {
		return len(data), nil
	}
	for {
		end := sseEventEnd(r.pending)
		if end < 0 {
			return len(data), nil
		}
		event := r.rewriteEvent(r.pending[:end])
		r.pending = r.pending[end:]
		if _, err := r.original.Write(event); err != nil {
			return 0, err
		}
	}
}

// rewriteEvent rewrites the data of one SSE event. Comments, [DONE] and
// events whose data spans several lines pass unchanged.
func (r *ResponseModelRewriter) rewriteEvent(event []byte) []byte {
	start, end := -1, -1
	for offset := 0; offset < len(event); {
		lineEnd := len(event)
		if i := bytes.IndexByte(event[offset:], '\n'); i >= 0 {
			lineEnd = offset + i
		}
		if bytes.HasPrefix(event[offset:lineEnd], []byte("data:")) {
			if start >= 0 {
				return event
			}
			start, end = offset+len("data:"), lineEnd
			if start < end && event[start] == ' ' {
				start++
			}
			if end > start && event[end-1] == '\r' {
				end--
			}
		}
		offset = lineEnd + 1
	}
	if start < 0 {
		return event
	}
	data, changed := r.rewriteDocument(event[start:end])
	if !changed {
		return event
	}
	rewritten := make([]byte, 0, len(event)-(end-start)+len(data))
	rewritten = append(rewritten, event[:start]...)
	rewritten = append(rewritten, data...)
	return append(rewritten, event[end:]...)
}

// rewriteDocument sets each path that names a model as a string to the
// channel's model and reports whether it changed anything. A JSON array is
// rewritten per element; anything that is not JSON passes unchanged.
func (r *ResponseModelRewriter) rewriteDocument(doc []byte) ([]byte, bool) {
	if !gjson.ValidBytes(doc) {
		return doc, false
	}
	prefixes := []string{""}
	if parsed := gjson.ParseBytes(doc); parsed.IsArray() {
		count := len(parsed.Array())
		prefixes = make([]string, count)
		for i := range count {
			prefixes[i] = strconv.Itoa(i) + "."
		}
	}
	changed := false
	for _, prefix := range prefixes {
		for _, path := range r.paths {
			value := gjson.GetBytes(doc, prefix+path)
			if value.Type != gjson.String || value.Str == r.model {
				continue
			}
			updated, err := sjson.SetBytes(doc, prefix+path, r.model)
			if err != nil {
				continue
			}
			doc, changed = updated, true
		}
	}
	return doc, changed
}

// modelRewriteWriter routes the response writes of DoResponse through the
// rewriter. Headers, hijacking and the underlying connection stay the
// client's.
type modelRewriteWriter struct {
	gin.ResponseWriter
	rewriter *ResponseModelRewriter
}

func (w *modelRewriteWriter) Write(data []byte) (int, error) {
	return w.rewriter.write(data)
}

func (w *modelRewriteWriter) WriteString(s string) (int, error) {
	return w.rewriter.write([]byte(s))
}

func (w *modelRewriteWriter) WriteHeader(code int) {
	r := w.rewriter
	r.mu.Lock()
	defer r.mu.Unlock()
	r.detectStream()
	if r.stream {
		w.ResponseWriter.WriteHeader(code)
		return
	}
	if code > 0 {
		r.status = code
	}
}

func (w *modelRewriteWriter) WriteHeaderNow() {
	r := w.rewriter
	r.mu.Lock()
	defer r.mu.Unlock()
	r.detectStream()
	if r.stream {
		w.ResponseWriter.WriteHeaderNow()
		return
	}
	r.headerNow = true
}

func (w *modelRewriteWriter) Status() int {
	r := w.rewriter
	r.mu.Lock()
	defer r.mu.Unlock()
	if !r.stream && r.status != 0 {
		return r.status
	}
	return w.ResponseWriter.Status()
}

func (w *modelRewriteWriter) Flush() {
	r := w.rewriter
	r.mu.Lock()
	defer r.mu.Unlock()
	r.detectStream()
	if r.stream {
		w.ResponseWriter.Flush()
	}
}

// FlushError keeps helper.FlushWriter from flushing past a held body, which
// would send its status line early. A stream flushes down the chain.
func (w *modelRewriteWriter) FlushError() error {
	r := w.rewriter
	r.mu.Lock()
	defer r.mu.Unlock()
	r.detectStream()
	if !r.stream {
		return nil
	}
	return flushWriterChain(w.ResponseWriter)
}

// Unwrap lets http.ResponseController reach the connection (write deadlines).
func (w *modelRewriteWriter) Unwrap() http.ResponseWriter {
	return w.ResponseWriter
}
