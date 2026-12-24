package controller

import (
	"os"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestParseModelsDevSpecs(t *testing.T) {
	specs, err := parseModelsDevSpecs(strings.NewReader(`{
		"a-reseller": {"models": {
			"Vendor/Shared": {"release_date": "2020-01", "limit": {"context": 10}, "modalities": {"input": ["text"], "output": ["text"]}},
			"only-here": {"release_date": "2025-02", "limit": {"context": 20}, "modalities": {"input": ["audio", "text"], "output": ["text"]}},
			"unknown-kind": {"modalities": {"input": ["smell"]}}
		}},
		"openai": {"models": {
			"shared": {"release_date": "2026-05-28", "limit": {"context": 400000}, "modalities": {"input": ["pdf", "image", "text"], "output": ["text"]}}
		}}
	}`))
	require.NoError(t, err)

	assert.Equal(t, map[string]model.ModelSpecs{
		// The publisher's entry wins over the reseller's.
		"shared":    {ContextLength: 400000, ReleaseDate: "2026-05-28", InputModalities: "text,image,file", OutputModalities: "text"},
		"only-here": {ContextLength: 20, ReleaseDate: "2025-02", InputModalities: "text,audio", OutputModalities: "text"},
	}, specs)

	_, err = parseModelsDevSpecs(strings.NewReader(`{}`))
	assert.Error(t, err)
}

func TestModelSpecsDatabaseMatrix(t *testing.T) {
	for _, dialect := range []struct{ kind, env string }{{"sqlite", ""}, {"mysql", "TEST_MYSQL_DSN"}, {"postgres", "TEST_POSTGRES_DSN"}} {
		t.Run(dialect.kind, func(t *testing.T) {
			if dialect.env != "" && os.Getenv(dialect.env) == "" {
				t.Skip("set " + dialect.env + " to run this database")
			}
			db := modelManagementDB(t, dialect.kind, os.Getenv(dialect.env))

			// A table from before the columns existed keeps its rows, and
			// running the migration again changes nothing.
			columns := []string{"context_length", "release_date", "input_modalities", "output_modalities"}
			for _, column := range columns {
				require.NoError(t, db.Migrator().DropColumn(&model.Model{}, column))
			}
			require.NoError(t, db.Exec("INSERT INTO models (model_name, status, name_rule, description) VALUES ('vendor/Old-Model', 1, 0, 'kept')").Error)
			for range 2 {
				require.NoError(t, db.AutoMigrate(&model.Model{}))
			}
			var old model.Model
			require.NoError(t, db.First(&old, "model_name = ?", "vendor/Old-Model").Error)
			assert.Equal(t, "kept", old.Description)
			assert.Equal(t, model.ModelSpecs{}, old.ModelSpecs)

			type response struct {
				Success bool
				Data    model.Model
			}
			var created response
			modelManagementRequest(t, CreateModelMeta, "POST", "/api/models/", map[string]any{
				"model_name": "recorded", "status": 1, "context_length": 128000, "output_modalities": "image, text",
			}, &created)
			require.True(t, created.Success)
			for _, invalid := range []map[string]any{
				{"context_length": -1},
				{"context_length": model.MaxModelContextLength + 1},
				{"release_date": "soon"},
				{"input_modalities": "text,smell"},
			} {
				invalid["model_name"], invalid["status"] = "invalid", 1
				var rejected response
				modelManagementRequest(t, CreateModelMeta, "POST", "/api/models/", invalid, &rejected)
				assert.False(t, rejected.Success, invalid)
			}

			published := map[string]model.ModelSpecs{
				"old-model": {ContextLength: 1000000, ReleaseDate: "2026-05-28", InputModalities: "text,image", OutputModalities: "text"},
				"recorded":  {ContextLength: 5, ReleaseDate: "2025-01", InputModalities: "text", OutputModalities: "text"},
			}
			filled, err := model.FillModelSpecs(published)
			require.NoError(t, err)
			assert.Equal(t, 2, filled)
			filled, err = model.FillModelSpecs(published)
			require.NoError(t, err)
			assert.Zero(t, filled)

			for _, name := range []string{"vendor/Old-Model", "recorded"} {
				require.NoError(t, db.Create(&model.Ability{Group: "default", Model: name, ChannelId: 1, Enabled: true}).Error)
			}
			require.NoError(t, db.Create(&model.Channel{Id: 1, Name: "c", Status: common.ChannelStatusEnabled, Models: "vendor/Old-Model,recorded", Group: "default"}).Error)
			model.InvalidatePricingCache()
			t.Cleanup(model.InvalidatePricingCache)
			listed := make(map[string]model.Pricing)
			for _, item := range model.GetPricing() {
				listed[item.ModelName] = item
			}
			assert.EqualValues(t, 1000000, listed["vendor/Old-Model"].ContextLength)
			assert.Equal(t, "2026-05-28", listed["vendor/Old-Model"].ReleaseDate)
			assert.Equal(t, []string{"text", "image"}, listed["vendor/Old-Model"].InputModalities)
			// What an administrator recorded stays; only blanks were filled.
			assert.EqualValues(t, 128000, listed["recorded"].ContextLength)
			assert.Equal(t, []string{"text", "image"}, listed["recorded"].OutputModalities)
			assert.Equal(t, "2025-01", listed["recorded"].ReleaseDate)

			var cleared response
			modelManagementRequest(t, UpdateModelMeta, "PUT", "/api/models/", map[string]any{
				"id": created.Data.Id, "model_name": "recorded", "status": 1,
			}, &cleared)
			require.True(t, cleared.Success)
			var saved model.Model
			require.NoError(t, db.First(&saved, created.Data.Id).Error)
			assert.Equal(t, model.ModelSpecs{}, saved.ModelSpecs)
		})
	}
}
