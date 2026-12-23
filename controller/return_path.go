package controller

import (
	"strings"

	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

// paymentReturnPath is a page of the site on the server address the request
// came in on, where the visitor is signed in.
func paymentReturnPath(c *gin.Context, suffix string) string {
	base := strings.TrimRight(system_setting.ServerAddressFor(c.Request.Host), "/")
	return base + suffix
}
