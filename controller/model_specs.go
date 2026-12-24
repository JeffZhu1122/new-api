package controller

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"

	"github.com/gin-gonic/gin"
)

const modelSpecsMaxBytes = 64 << 20

// modelSpecsPublishers are the models.dev providers that publish their own
// models. Resellers list the same names with their own limits, so a
// publisher's entry wins over any other.
var modelSpecsPublishers = []string{
	"openai", "anthropic", "google", "xai", "deepseek", "alibaba", "zhipuai",
	"moonshotai", "minimax", "mistral", "meta", "cohere", "xiaomi", "stepfun",
}

type modelsDevSpecsProvider struct {
	Models map[string]struct {
		ReleaseDate string `json:"release_date"`
		Modalities  struct {
			Input  []string `json:"input"`
			Output []string `json:"output"`
		} `json:"modalities"`
		Limit struct {
			Context int64 `json:"context"`
		} `json:"limit"`
	} `json:"models"`
}

func modelsDevModalities(items []string) string {
	names := slices.Clone(items)
	for i, name := range names {
		if name == "pdf" {
			names[i] = "file"
		}
	}
	return strings.Join(names, ",")
}

// parseModelsDevSpecs reads the models.dev catalog into specs keyed by
// lower-case model name without its provider prefix.
func parseModelsDevSpecs(reader io.Reader) (map[string]model.ModelSpecs, error) {
	var catalog map[string]modelsDevSpecsProvider
	if err := common.DecodeJson(reader, &catalog); err != nil {
		return nil, fmt.Errorf("failed to decode models.dev response: %w", err)
	}
	resellers := make([]string, 0, len(catalog))
	for provider := range catalog {
		if !slices.Contains(modelSpecsPublishers, provider) {
			resellers = append(resellers, provider)
		}
	}
	slices.Sort(resellers)

	specs := make(map[string]model.ModelSpecs)
	for _, provider := range slices.Concat(modelSpecsPublishers, resellers) {
		for id, entry := range catalog[provider].Models {
			name := strings.ToLower(id)
			name = name[strings.LastIndex(name, "/")+1:]
			if _, exists := specs[name]; exists || name == "" {
				continue
			}
			published := model.ModelSpecs{
				ContextLength:    entry.Limit.Context,
				ReleaseDate:      entry.ReleaseDate,
				InputModalities:  modelsDevModalities(entry.Modalities.Input),
				OutputModalities: modelsDevModalities(entry.Modalities.Output),
			}
			// An entry this gateway cannot store is left out, not trimmed.
			if published.Normalize() != nil {
				continue
			}
			specs[name] = published
		}
	}
	if len(specs) == 0 {
		return nil, errors.New("empty models.dev response")
	}
	return specs, nil
}

// FillModelSpecs completes the context length, release date and modalities of
// the model metadata from models.dev, leaving recorded values as they are.
func FillModelSpecs(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), time.Minute)
	defer cancel()
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, modelsDevPresetBaseURL+modelsDevPath, nil)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	response, err := getHTTPClient().Do(request)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		common.ApiError(c, fmt.Errorf("models.dev returned %s", response.Status))
		return
	}
	specs, err := parseModelsDevSpecs(io.LimitReader(response.Body, modelSpecsMaxBytes))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	filled, err := model.FillModelSpecs(specs)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	recordManageAudit(c, "model.metadata.fill_specs", map[string]any{"updated_models": filled})
	common.ApiSuccess(c, gin.H{"filled": filled})
}
