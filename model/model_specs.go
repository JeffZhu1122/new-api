package model

import (
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"

	"gorm.io/gorm"
)

// ModelModalities are the input and output kinds a model can declare, in the
// order they are stored and shown.
var ModelModalities = []string{"text", "image", "audio", "video", "file"}

// MaxModelContextLength bounds the declared context window; the largest
// published one is far below it.
const MaxModelContextLength = 1_000_000_000

// ModelSpecs are published facts about a model that the model square shows.
// They are display data: no limit or price is derived from them.
type ModelSpecs struct {
	ContextLength int64 `json:"context_length" gorm:"bigint"`
	// ReleaseDate is YYYY-MM-DD, or YYYY-MM when only the month is known.
	ReleaseDate string `json:"release_date" gorm:"type:varchar(10)"`
	// Modalities are comma-separated names from ModelModalities.
	InputModalities  string `json:"input_modalities" gorm:"type:varchar(64)"`
	OutputModalities string `json:"output_modalities" gorm:"type:varchar(64)"`
}

func normalizeModalities(raw string) (string, error) {
	declared := make(map[string]bool)
	for item := range strings.SplitSeq(raw, ",") {
		item = strings.ToLower(strings.TrimSpace(item))
		if item == "" {
			continue
		}
		if !slices.Contains(ModelModalities, item) {
			return "", errors.New("invalid model modality")
		}
		declared[item] = true
	}
	kept := make([]string, 0, len(declared))
	for _, item := range ModelModalities {
		if declared[item] {
			kept = append(kept, item)
		}
	}
	return strings.Join(kept, ","), nil
}

// Normalize validates the specs and stores modalities in one fixed order.
func (specs *ModelSpecs) Normalize() error {
	if specs.ContextLength < 0 || specs.ContextLength > MaxModelContextLength {
		return errors.New("invalid model context length")
	}
	specs.ReleaseDate = strings.TrimSpace(specs.ReleaseDate)
	if specs.ReleaseDate != "" {
		if _, err := time.Parse(time.DateOnly, specs.ReleaseDate); err != nil {
			if _, err := time.Parse("2006-01", specs.ReleaseDate); err != nil {
				return errors.New("invalid model release date")
			}
		}
	}
	var err error
	if specs.InputModalities, err = normalizeModalities(specs.InputModalities); err != nil {
		return err
	}
	specs.OutputModalities, err = normalizeModalities(specs.OutputModalities)
	return err
}

func splitModalities(raw string) []string {
	if raw == "" {
		return nil
	}
	return strings.Split(raw, ",")
}

// FillModelSpecs writes the given specs, keyed by lower-case model name, into
// the exact-name metadata records whose own field is still empty. Recorded
// values are never replaced. It returns how many records changed.
func FillModelSpecs(specs map[string]ModelSpecs) (int, error) {
	filled := 0
	err := metadataTransaction(func(tx *gorm.DB) error {
		var records []Model
		if err := lockForUpdate(tx).Where("name_rule = ?", NameRuleExact).Order("id").Find(&records).Error; err != nil {
			return err
		}
		now := common.GetTimestamp()
		for _, record := range records {
			name := strings.ToLower(record.ModelName)
			published, ok := specs[name]
			if !ok {
				published, ok = specs[name[strings.LastIndex(name, "/")+1:]]
			}
			if !ok {
				continue
			}
			updates := make(map[string]any)
			if record.ContextLength == 0 && published.ContextLength > 0 {
				updates["context_length"] = published.ContextLength
			}
			if record.ReleaseDate == "" && published.ReleaseDate != "" {
				updates["release_date"] = published.ReleaseDate
			}
			if record.InputModalities == "" && published.InputModalities != "" {
				updates["input_modalities"] = published.InputModalities
			}
			if record.OutputModalities == "" && published.OutputModalities != "" {
				updates["output_modalities"] = published.OutputModalities
			}
			if len(updates) == 0 {
				continue
			}
			updates["updated_time"] = now
			if err := tx.Model(&Model{}).Where("id = ?", record.Id).Updates(updates).Error; err != nil {
				return err
			}
			filled++
		}
		return nil
	})
	if err != nil {
		return 0, err
	}
	if filled > 0 {
		RefreshPricing()
	}
	return filled, nil
}
