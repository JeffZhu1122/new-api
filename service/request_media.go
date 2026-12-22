package service

import (
	"net/http"
	"path"
	"slices"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/dto"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	kitdto "github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/gin-gonic/gin"
	"github.com/tidwall/gjson"
)

// RequestMedia says whether a chat completions, Responses or Claude Messages
// request carries an image or a video, anywhere in its conversation:
// message content, tool results and function call outputs included.
type RequestMedia struct {
	Image bool
	Video bool
}

func (m RequestMedia) Any() bool {
	return m.Image || m.Video
}

// requestMediaMaxDepth bounds the walk over nested content; real requests
// nest media a few levels deep (message, tool result, content part).
const requestMediaMaxDepth = 32

var (
	requestImageExtensions = []string{".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tif", ".tiff", ".heic", ".heif", ".avif"}
	requestVideoExtensions = []string{".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm", ".mpeg", ".mpg", ".flv", ".wmv", ".3gp"}
)

// DetectRequestMedia reads the request body once per request context. Paths
// other than chat completions, Responses (and its compaction) and Claude
// Messages report no media; so does a body that is not a JSON object.
func DetectRequestMedia(c *gin.Context) RequestMedia {
	if c == nil || c.Request == nil {
		return RequestMedia{}
	}
	if cached, ok := common.GetContextKeyType[RequestMedia](c, constant.ContextKeyRequestMedia); ok {
		return cached
	}
	var media RequestMedia
	requestPath := c.Request.URL.Path
	// A request without a body (the channel test builds one) is left unread,
	// so no empty body is cached for the code that sets one later.
	hasBody := c.Request.Body != nil && c.Request.Body != http.NoBody && c.Request.ContentLength != 0
	if hasBody && (strings.HasSuffix(requestPath, "/chat/completions") || strings.HasSuffix(requestPath, "/v1/messages") ||
		strings.HasSuffix(requestPath, "/v1/responses") || strings.HasSuffix(requestPath, "/v1/responses/compact")) {
		if storage, err := common.GetBodyStorage(c); err == nil {
			if body, err := storage.Bytes(); err == nil {
				media = detectRequestMediaJSON(body)
			}
		}
	}
	common.SetContextKey(c, constant.ContextKeyRequestMedia, media)
	return media
}

func detectRequestMediaJSON(body []byte) RequestMedia {
	var media RequestMedia
	root := gjson.ParseBytes(body)
	if !root.IsObject() {
		return media
	}
	// messages: chat completions and Claude; input: Responses; system: Claude.
	for _, field := range []string{"messages", "input", "system"} {
		scanRequestMedia(root.Get(field), &media, 0)
	}
	return media
}

func scanRequestMedia(value gjson.Result, media *RequestMedia, depth int) {
	if depth > requestMediaMaxDepth || media.Image && media.Video {
		return
	}
	if value.IsObject() {
		switch value.Get("type").String() {
		case "image_url", "input_image", "image", "computer_screenshot":
			media.Image = true
			return
		case "video_url", "input_video":
			media.Video = true
			return
		case "input_file", "file":
			classifyRequestFile(value, media)
			return
		case "tool_use", "server_tool_use", "mcp_tool_use", "function_call", "custom_tool_call":
			// The model wrote these arguments; they are not input media.
			return
		}
	} else if !value.IsArray() {
		return
	}
	value.ForEach(func(_, item gjson.Result) bool {
		scanRequestMedia(item, media, depth+1)
		return !(media.Image && media.Video)
	})
}

// classifyRequestFile sorts a Responses input_file or a chat completions file
// part by its MIME type, data URL or file name; other files (PDF, text) are
// not media.
func classifyRequestFile(part gjson.Result, media *RequestMedia) {
	if nested := part.Get("file"); nested.IsObject() {
		part = nested
	}
	mimeType := strings.ToLower(part.Get("mime_type").String())
	for _, key := range []string{"file_data", "file_url", "url"} {
		raw := part.Get(key).Raw
		// Read only the head of a data URL: the payload can be megabytes.
		if head, ok := strings.CutPrefix(strings.ToLower(raw[:min(len(raw), 48)]), `"data:`); ok {
			mimeType = head
		}
	}
	switch {
	case strings.HasPrefix(mimeType, "image/"):
		media.Image = true
		return
	case strings.HasPrefix(mimeType, "video/"):
		media.Video = true
		return
	}
	for _, key := range []string{"filename", "file_url", "url"} {
		value := part.Get(key)
		if len(value.Raw) > 4096 {
			continue
		}
		name, _, _ := strings.Cut(value.String(), "?")
		name, _, _ = strings.Cut(name, "#")
		extension := strings.ToLower(path.Ext(name))
		if extension == "" {
			continue
		}
		if slices.Contains(requestImageExtensions, extension) {
			media.Image = true
		} else if slices.Contains(requestVideoExtensions, extension) {
			media.Video = true
		}
		return
	}
}

// AddRequestMediaFilter keeps channels that reject the request's images or
// videos out of selection. It reads the body only when some channel turns a
// rejection on, and the filter it attaches serves every retry.
func AddRequestMediaFilter(c *gin.Context) {
	if RequestMediaFilter(c) != nil || !model.HasAnyMediaRejection() {
		return
	}
	media := DetectRequestMedia(c)
	if !media.Any() {
		return
	}
	GetChannelConstraints(c).AddFilter(dto.ChannelFilter{Kind: dto.FilterRequestMedia, RequestImage: media.Image, RequestVideo: media.Video})
}

// RequestMediaFilter returns the request's FilterRequestMedia, or nil when
// none is attached.
func RequestMediaFilter(c *gin.Context) *dto.ChannelFilter {
	filters := GetChannelConstraints(c).Filters
	index := slices.IndexFunc(filters, func(filter dto.ChannelFilter) bool {
		return filter.Kind == dto.FilterRequestMedia
	})
	if index < 0 {
		return nil
	}
	return &filters[index]
}

// RequestMediaLabel names the media a request carries for log lines:
// image, video or image,video.
func RequestMediaLabel(hasImage, hasVideo bool) string {
	switch {
	case hasImage && hasVideo:
		return "image,video"
	case hasImage:
		return "image"
	case hasVideo:
		return "video"
	}
	return ""
}

// LogRequestMedia writes a log line when a request with an image or a video
// goes to a channel whose log_media_input switch is on.
func LogRequestMedia(c *gin.Context, channel *model.Channel, settings kitdto.ChannelExtendSettings, modelName string) {
	if c == nil || channel == nil || !settings.LogMediaInput {
		return
	}
	media := DetectRequestMedia(c)
	if !media.Any() {
		return
	}
	group := common.GetContextKeyString(c, constant.ContextKeyUsingGroup)
	if autoGroup := common.GetContextKeyString(c, constant.ContextKeyAutoGroup); group == "auto" && autoGroup != "" {
		group = "auto(" + autoGroup + ")"
	}
	logger.LogInfo(c, common.LogText(
		"request with media input: media=%s user_id=%d token_id=%d group=%s model=%s channel_id=%d channel_name=%q channel_type=%d path=%s",
		RequestMediaLabel(media.Image, media.Video),
		common.GetContextKeyInt(c, constant.ContextKeyUserId),
		common.GetContextKeyInt(c, constant.ContextKeyTokenId),
		group, modelName, channel.Id, channel.Name, channel.Type, c.Request.URL.Path,
	))
}
