package service

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
	"slices"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/setting/system_setting"

	"github.com/gin-gonic/gin"
)

func CloseResponseBodyGracefully(httpResponse *http.Response) {
	if httpResponse == nil || httpResponse.Body == nil {
		return
	}
	err := httpResponse.Body.Close()
	if err != nil {
		common.SysError(common.LogText("failed to close response body: %s", err.Error()))
	}
}

// upstreamRequestIdHeaders are the response headers that carry an upstream's
// own request id, most specific first: Anthropic, OpenAI and most
// OpenAI-compatible APIs, Azure, AWS. The headers of another new-api (or
// one-api) instance come before them.
var upstreamRequestIdHeaders = []string{
	"Request-Id",
	"X-Request-Id",
	"Apim-Request-Id",
	"X-Amzn-Requestid",
}

// maxUpstreamRequestIdLength is the size of logs.upstream_request_id.
const maxUpstreamRequestIdLength = 128

// UpstreamRequestIdFromHeader returns the request id an upstream response
// carries, cut to the size the logs keep, or "" when it carries none.
func UpstreamRequestIdFromHeader(header http.Header) string {
	// Another instance sends the built-in name, or the one set here when both
	// are configured alike.
	instanceHeaders := []string{common.RequestIdKey, system_setting.RequestIdHeader()}
	for _, name := range slices.Concat(instanceHeaders, upstreamRequestIdHeaders) {
		id := strings.TrimSpace(header.Get(name))
		if id == "" {
			continue
		}
		if len(id) > maxUpstreamRequestIdLength {
			id = strings.ToValidUTF8(id[:maxUpstreamRequestIdLength], "")
		}
		return id
	}
	return ""
}

// ShouldCopyUpstreamHeader checks whether a given upstream response header
// should be copied to the client response. It returns false for Content-Length
// (managed separately), and for X-Oneapi-Request-Id and the configured request
// ID header (to preserve the local instance ID). When the upstream header is
// X-Oneapi-Request-Id, the value is captured into the Gin context for later
// logging. Every other header is subject to the selected channel's response
// header filter (ChannelExtendSettings), which by default copies everything.
func ShouldCopyUpstreamHeader(c *gin.Context, k string, v []string) bool {
	if strings.EqualFold(k, "Content-Length") {
		return false
	}
	if strings.EqualFold(k, common.RequestIdKey) {
		if c != nil && len(v) > 0 {
			c.Set(common.UpstreamRequestIdKey, v[0])
		}
		return false
	}
	if strings.EqualFold(k, system_setting.RequestIdHeader()) {
		return false
	}
	if c == nil {
		return true
	}
	extendSetting, ok := common.GetContextKeyType[dto.ChannelExtendSettings](c, constant.ContextKeyChannelExtendSetting)
	if !ok {
		return true
	}
	return extendSetting.AllowsResponseHeader(k)
}

func IOCopyBytesGracefully(c *gin.Context, src *http.Response, data []byte) {
	if c.Writer == nil {
		return
	}

	body := io.NopCloser(bytes.NewBuffer(data))

	// We shouldn't set the header before we parse the response body, because the parse part may fail.
	// And then we will have to send an error response, but in this case, the header has already been set.
	// So the httpClient will be confused by the response.
	// For example, Postman will report error, and we cannot check the response at all.
	if src != nil {
		for k, v := range src.Header {
			if !ShouldCopyUpstreamHeader(c, k, v) {
				continue
			}
			c.Writer.Header().Set(k, v[0])
		}
	}

	// set Content-Length header manually BEFORE calling WriteHeader
	c.Writer.Header().Set("Content-Length", fmt.Sprintf("%d", len(data)))

	// Write header with status code (this sends the headers)
	if src != nil {
		c.Writer.WriteHeader(src.StatusCode)
	} else {
		c.Writer.WriteHeader(http.StatusOK)
	}

	_, err := io.Copy(c.Writer, body)
	if err != nil {
		logger.LogError(c, common.LogText("failed to copy response body: %s", err.Error()))
	}
	c.Writer.Flush()
}
