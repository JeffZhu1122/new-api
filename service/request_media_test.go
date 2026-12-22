package service

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/model"
	kitdto "github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestDetectRequestMediaJSON(t *testing.T) {
	tests := []struct {
		name string
		body string
		want RequestMedia
	}{
		{"chat text", `{"messages":[{"role":"user","content":"hi"}]}`, RequestMedia{}},
		{"chat image", `{"messages":[{"role":"user","content":[{"type":"text","text":"hi"},{"type":"image_url","image_url":{"url":"data:image/png;base64,AAAA"}}]}]}`, RequestMedia{Image: true}},
		{"chat video", `{"messages":[{"role":"user","content":[{"type":"video_url","video_url":{"url":"https://example.com/a.mp4"}}]}]}`, RequestMedia{Video: true}},
		{"chat image and video", `{"messages":[{"role":"user","content":[{"type":"video_url","video_url":{"url":"https://example.com/a.mp4"}}]},{"role":"user","content":[{"type":"image_url","image_url":{"url":"https://example.com/a.png"}}]}]}`, RequestMedia{Image: true, Video: true}},
		{"chat image file", `{"messages":[{"role":"user","content":[{"type":"file","file":{"filename":"a.png","file_data":"data:image/png;base64,AAAA"}}]}]}`, RequestMedia{Image: true}},
		{"chat pdf file", `{"messages":[{"role":"user","content":[{"type":"file","file":{"filename":"a.pdf","file_data":"data:application/pdf;base64,AAAA"}}]}]}`, RequestMedia{}},
		{"responses string input", `{"input":"describe a cat"}`, RequestMedia{}},
		{"responses image", `{"input":[{"role":"user","content":[{"type":"input_text","text":"hi"},{"type":"input_image","image_url":"https://example.com/a.jpg"}]}]}`, RequestMedia{Image: true}},
		{"responses video", `{"input":[{"role":"user","content":[{"type":"input_video","video_url":"https://example.com/a.mov"}]}]}`, RequestMedia{Video: true}},
		{"responses video file by name", `{"input":[{"role":"user","content":[{"type":"input_file","filename":"clip.MP4","file_id":"file-1"}]}]}`, RequestMedia{Video: true}},
		{"responses image file by url", `{"input":[{"role":"user","content":[{"type":"input_file","file_url":"https://example.com/shot.webp?sig=1"}]}]}`, RequestMedia{Image: true}},
		{"responses pdf file", `{"input":[{"role":"user","content":[{"type":"input_file","filename":"report.pdf","file_data":"data:application/pdf;base64,AAAA"}]}]}`, RequestMedia{}},
		{"responses function call output image", `{"input":[{"type":"function_call_output","call_id":"c1","output":[{"type":"input_image","image_url":"data:image/png;base64,AAAA"}]}]}`, RequestMedia{Image: true}},
		{"responses computer screenshot", `{"input":[{"type":"computer_call_output","call_id":"c1","output":{"type":"computer_screenshot","image_url":"data:image/png;base64,AAAA"}}]}`, RequestMedia{Image: true}},
		{"responses function call arguments", `{"input":[{"type":"function_call","call_id":"c1","name":"f","arguments":"{\"type\":\"input_image\"}"}]}`, RequestMedia{}},
		{"claude image in tool result", `{"messages":[{"role":"user","content":[{"type":"tool_result","tool_use_id":"t1","content":[{"type":"image","source":{"type":"base64","media_type":"image/png","data":"AAAA"}}]}]}]}`, RequestMedia{Image: true}},
		{"claude pdf document", `{"messages":[{"role":"user","content":[{"type":"document","source":{"type":"base64","media_type":"application/pdf","data":"AAAA"}}]}]}`, RequestMedia{}},
		{"claude tool use input", `{"messages":[{"role":"assistant","content":[{"type":"tool_use","id":"t1","name":"draw","input":{"type":"image"}}]}]}`, RequestMedia{}},
		{"image outside the conversation", `{"messages":[{"role":"user","content":"hi"}],"metadata":{"type":"image"}}`, RequestMedia{}},
		{"not an object", `[{"type":"image_url"}]`, RequestMedia{}},
	}
	for _, tt := range tests {
		assert.Equal(t, tt.want, detectRequestMediaJSON([]byte(tt.body)), tt.name)
	}
}

// Detection reads the body of the three text formats only, leaves a request
// without a body unread, and reads a body once per request.
func TestDetectRequestMedia(t *testing.T) {
	gin.SetMode(gin.TestMode)
	const imageBody = `{"messages":[{"role":"user","content":[{"type":"image_url","image_url":{"url":"https://example.com/a.png"}}]}],"input":[{"role":"user","content":[{"type":"input_image","image_url":"https://example.com/a.png"}]}]}`
	newContext := func(path, body string) *gin.Context {
		ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
		if body == "" {
			ctx.Request = httptest.NewRequest(http.MethodPost, path, nil)
		} else {
			ctx.Request = httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
		}
		return ctx
	}

	for _, path := range []string{"/v1/chat/completions", "/pg/chat/completions", "/v1/messages", "/v1/responses", "/v1/responses/compact"} {
		assert.Equal(t, RequestMedia{Image: true}, DetectRequestMedia(newContext(path, imageBody)), path)
	}
	for _, path := range []string{"/v1/embeddings", "/v1/messages/count_tokens", "/v1/images/edits"} {
		assert.Equal(t, RequestMedia{}, DetectRequestMedia(newContext(path, imageBody)), path)
	}

	ctx := newContext("/v1/chat/completions", "")
	assert.Equal(t, RequestMedia{}, DetectRequestMedia(ctx))
	_, cached := ctx.Get(common.KeyBodyStorage)
	assert.False(t, cached)

	ctx = newContext("/v1/chat/completions", imageBody)
	require.True(t, DetectRequestMedia(ctx).Image)
	ctx.Request.URL.Path = "/v1/embeddings"
	assert.True(t, DetectRequestMedia(ctx).Image)
}

// A channel's log_media_input switch writes one line per request with an
// image or a video sent to it, naming the request, user, token, group, model
// and channel; text requests and channels with the switch off write none.
func TestLogRequestMedia(t *testing.T) {
	gin.SetMode(gin.TestMode)
	var output strings.Builder
	common.LogWriterMu.Lock()
	previous := gin.DefaultWriter
	gin.DefaultWriter = &output
	common.LogWriterMu.Unlock()
	t.Cleanup(func() {
		common.LogWriterMu.Lock()
		gin.DefaultWriter = previous
		common.LogWriterMu.Unlock()
	})
	channel := &model.Channel{Id: 12, Name: "kimi", Type: constant.ChannelTypeMoonshot}
	logFor := func(body string, settings kitdto.ChannelExtendSettings) string {
		output.Reset()
		ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
		ctx.Request = httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(body))
		ctx.Set(common.RequestIdKey, "req-1")
		common.SetContextKey(ctx, constant.ContextKeyUserId, 7)
		common.SetContextKey(ctx, constant.ContextKeyTokenId, 9)
		common.SetContextKey(ctx, constant.ContextKeyUsingGroup, "default")
		LogRequestMedia(ctx, channel, settings, "kimi-k2.5")
		return output.String()
	}
	const videoBody = `{"messages":[{"role":"user","content":[{"type":"video_url","video_url":{"url":"https://example.com/a.mp4"}}]}]}`

	line := logFor(videoBody, kitdto.ChannelExtendSettings{LogMediaInput: true})
	for _, field := range []string{"req-1", "media=video", "user_id=7", "token_id=9", "group=default", "model=kimi-k2.5", "channel_id=12", `channel_name="kimi"`, "path=/v1/chat/completions"} {
		assert.Contains(t, line, field)
	}
	assert.Empty(t, logFor(videoBody, kitdto.ChannelExtendSettings{}))
	assert.Empty(t, logFor(`{"messages":[{"role":"user","content":"hi"}]}`, kitdto.ChannelExtendSettings{LogMediaInput: true}))
}
