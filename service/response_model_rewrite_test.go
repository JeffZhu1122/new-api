package service

import (
	"bufio"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	relaycommon "github.com/QuantumNous/new-api/relay/common"
	relayconstant "github.com/QuantumNous/new-api/relay/constant"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// The client asks for client-model, the channel maps it to mapped-model and
// the upstream answers as upstream-real.
func TestResponseModelRewriteReachesTheClient(t *testing.T) {
	gin.SetMode(gin.TestMode)
	cases := []struct {
		name    string
		format  types.RelayFormat
		mode    int
		rewrite string
		guard   bool
		stream  bool
		// writes are what DoResponse writes, each followed by a flush; a body
		// goes through IOCopyBytesGracefully as one write.
		writes     []string
		wantStatus int
		want       string
	}{
		{
			name: "openai stream with the requested model", format: types.RelayFormatOpenAI, mode: relayconstant.RelayModeChatCompletions,
			rewrite: dto.ResponseModelRewriteRequested, stream: true,
			writes: []string{
				`data: {"id":"c1","model":"upstream-real","choices":[{"delta":{"role":"assistant"}}]}` + "\n\n",
				": PING\n\n",
				`data: {"id":"c1","mod`, `el":"upstream-real","choices":[{"delta":{"content":"Hi"}}]}` + "\n\n",
				"data: [DONE]\n\n",
			},
			wantStatus: http.StatusOK,
			want: `data: {"id":"c1","model":"client-model","choices":[{"delta":{"role":"assistant"}}]}` + "\n\n" +
				": PING\n\n" +
				`data: {"id":"c1","model":"client-model","choices":[{"delta":{"content":"Hi"}}]}` + "\n\n" +
				"data: [DONE]\n\n",
		},
		{
			name: "claude stream with the mapped model", format: types.RelayFormatClaude, mode: relayconstant.RelayModeUnknown,
			rewrite: dto.ResponseModelRewriteMapped, stream: true,
			writes: []string{
				"event: message_start\n", `data: {"type":"message_start","message":{"id":"m1","model":"upstream-real","content":[]}}`, "\n\n",
				"event: content_block_delta\n" + `data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"model"}}` + "\n\n",
			},
			wantStatus: http.StatusOK,
			want: "event: message_start\n" + `data: {"type":"message_start","message":{"id":"m1","model":"mapped-model","content":[]}}` + "\n\n" +
				"event: content_block_delta\n" + `data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"model"}}` + "\n\n",
		},
		{
			name: "responses stream with the requested model", format: types.RelayFormatOpenAIResponses, mode: relayconstant.RelayModeResponses,
			rewrite: dto.ResponseModelRewriteRequested, stream: true,
			writes: []string{
				"event: response.created\n" + `data: {"type":"response.created","response":{"id":"r1","model":"upstream-real","output":[]}}` + "\n\n",
				"event: response.output_text.delta\n" + `data: {"type":"response.output_text.delta","delta":"Hi"}` + "\n\n",
			},
			wantStatus: http.StatusOK,
			want: "event: response.created\n" + `data: {"type":"response.created","response":{"id":"r1","model":"client-model","output":[]}}` + "\n\n" +
				"event: response.output_text.delta\n" + `data: {"type":"response.output_text.delta","delta":"Hi"}` + "\n\n",
		},
		{
			name: "gemini stream with the mapped model", format: types.RelayFormatGemini, mode: relayconstant.RelayModeGemini,
			rewrite: dto.ResponseModelRewriteMapped, stream: true,
			writes: []string{
				`data: {"candidates":[{"content":{"parts":[{"text":"Hi"}]}}],"modelVersion":"upstream-real"}` + "\r\n\r\n",
				`data: {"candidates":[{"content":{"parts":[{"text":"!"}]}}],"modelVersion":"upstream-real"}` + "\r\n\r\n",
			},
			wantStatus: http.StatusOK,
			want: `data: {"candidates":[{"content":{"parts":[{"text":"Hi"}]}}],"modelVersion":"mapped-model"}` + "\r\n\r\n" +
				`data: {"candidates":[{"content":{"parts":[{"text":"!"}]}}],"modelVersion":"mapped-model"}` + "\r\n\r\n",
		},
		{
			name: "openai body with the requested model and its new length", format: types.RelayFormatOpenAI, mode: relayconstant.RelayModeChatCompletions,
			rewrite: dto.ResponseModelRewriteRequested,
			writes:  []string{`{"id":"c1","model":"upstream-real","choices":[{"message":{"role":"assistant","content":"Hi"}}]}`},
			want:    `{"id":"c1","model":"client-model","choices":[{"message":{"role":"assistant","content":"Hi"}}]}`, wantStatus: http.StatusOK,
		},
		{
			name: "claude body already naming the mapped model", format: types.RelayFormatClaude, mode: relayconstant.RelayModeUnknown,
			rewrite: dto.ResponseModelRewriteMapped,
			writes:  []string{`{"id":"m1","model":"mapped-model","content":[{"type":"text","text":"Hi"}]}`},
			want:    `{"id":"m1","model":"mapped-model","content":[{"type":"text","text":"Hi"}]}`, wantStatus: http.StatusOK,
		},
		{
			name: "guarded body with output", format: types.RelayFormatOpenAI, mode: relayconstant.RelayModeChatCompletions,
			rewrite: dto.ResponseModelRewriteRequested, guard: true,
			writes: []string{`{"model":"upstream-real","choices":[{"message":{"content":"Hi"}}]}`},
			want:   `{"model":"client-model","choices":[{"message":{"content":"Hi"}}]}`, wantStatus: http.StatusOK,
		},
		{
			name: "guarded empty stream still fails before anything is sent", format: types.RelayFormatOpenAI, mode: relayconstant.RelayModeChatCompletions,
			rewrite: dto.ResponseModelRewriteRequested, guard: true, stream: true,
			writes: []string{
				`data: {"model":"upstream-real","choices":[{"delta":{"role":"assistant"}}]}` + "\n\n",
				"data: [DONE]\n\n",
			},
			wantStatus: http.StatusInternalServerError,
		},
	}

	firstRead := make(map[string]chan struct{}, len(cases))
	for i := range cases {
		firstRead[strconv.Itoa(i)] = make(chan struct{})
	}
	engine := gin.New()
	engine.POST("/:case", func(c *gin.Context) {
		index, err := strconv.Atoi(c.Param("case"))
		require.NoError(t, err)
		tc := cases[index]
		info := &relaycommon.RelayInfo{RelayFormat: tc.format, RelayMode: tc.mode, OriginModelName: "client-model"}
		info.ChannelMeta = &relaycommon.ChannelMeta{
			UpstreamModelName:    "mapped-model",
			ChannelSetting:       dto.ChannelSettings{ResponseModelRewrite: tc.rewrite},
			ChannelExtendSetting: dto.ChannelExtendSettings{EmptyOutputError: tc.guard},
		}
		// The handler order: the guard first, the rewriter over it.
		guard := GuardEmptyOutput(c, info)
		rewriter := RewriteResponseModel(c, info)
		require.NotNil(t, rewriter)
		if !tc.stream {
			c.Writer.Header().Set("Content-Type", "application/json")
			IOCopyBytesGracefully(c, nil, []byte(tc.writes[0]))
		} else {
			c.Writer.Header().Set("Content-Type", "text/event-stream")
			waited := tc.guard
			for _, data := range tc.writes {
				_, err := c.Writer.Write([]byte(data))
				require.NoError(t, err)
				// helper.FlushWriter flushes through the FlushError chain.
				require.NoError(t, http.NewResponseController(c.Writer).Flush())
				if !waited && (strings.HasSuffix(data, "\n\n") || strings.HasSuffix(data, "\r\n\r\n")) {
					waited = true
					select {
					case <-firstRead[c.Param("case")]:
					case <-time.After(5 * time.Second):
						t.Error("the first event did not reach the client before the stream ended")
					}
				}
			}
		}
		rewriter.Finish()
		// What controller.Relay does with the error.
		if err := guard.Finish(nil); err != nil {
			c.Header("Content-Type", "application/json; charset=utf-8")
			c.JSON(err.StatusCode, gin.H{"error": err.ToOpenAIError()})
		}
	})
	server := httptest.NewServer(engine)
	t.Cleanup(server.Close)

	for i, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			key := strconv.Itoa(i)
			resp, err := http.Post(server.URL+"/"+key, "application/json", nil)
			require.NoError(t, err)
			defer resp.Body.Close()
			assert.Equal(t, tc.wantStatus, resp.StatusCode)

			reader := bufio.NewReader(resp.Body)
			var received strings.Builder
			if tc.stream && !tc.guard {
				for {
					line, err := reader.ReadString('\n')
					require.NoError(t, err)
					received.WriteString(line)
					if line == "\n" || line == "\r\n" {
						break
					}
				}
				close(firstRead[key])
			}
			rest, err := io.ReadAll(reader)
			require.NoError(t, err)
			received.Write(rest)

			if tc.wantStatus != http.StatusOK {
				assert.Contains(t, received.String(), `"code":"empty_response"`)
				assert.NotContains(t, received.String(), "data:")
				return
			}
			assert.Equal(t, tc.want, received.String())
			if !tc.stream {
				assert.Equal(t, int64(len(tc.want)), resp.ContentLength)
			}
		})
	}
}

func TestResponseModelRewriteOnlyWhenTheChannelAsks(t *testing.T) {
	newRequest := func(format types.RelayFormat, mode int, rewrite string) (*gin.Context, *relaycommon.RelayInfo) {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		info := &relaycommon.RelayInfo{RelayFormat: format, RelayMode: mode, OriginModelName: "client-model"}
		info.ChannelMeta = &relaycommon.ChannelMeta{UpstreamModelName: "mapped-model", ChannelSetting: dto.ChannelSettings{ResponseModelRewrite: rewrite}}
		return c, info
	}

	c, info := newRequest(types.RelayFormatOpenAI, relayconstant.RelayModeChatCompletions, "")
	original := c.Writer
	rewriter := RewriteResponseModel(c, info)
	assert.Nil(t, rewriter, "a channel without the setting keeps the upstream's model")
	assert.Same(t, original, c.Writer)
	rewriter.Finish()

	c, info = newRequest(types.RelayFormatOpenAI, relayconstant.RelayModeEmbeddings, dto.ResponseModelRewriteRequested)
	assert.Nil(t, RewriteResponseModel(c, info), "only text generation responses are rewritten")
	c, info = newRequest(types.RelayFormatClaude, relayconstant.RelayModeClaudeCountTokens, dto.ResponseModelRewriteRequested)
	assert.Nil(t, RewriteResponseModel(c, info))
}
