package migrations

import (
	"fmt"

	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

func init() {
	m.Register(upBudgetPeriodKeys, nil, "20261201000000_budget_period_keys.go")
}

func upBudgetPeriodKeys(app core.App) error {
	for _, collectionName := range []string{"category_monthly_totals", "checkouts"} {
		collection, err := app.FindCollectionByNameOrId(collectionName)
		if err != nil {
			return err
		}

		periodField, ok := collection.Fields.GetByName("period_key").(*core.TextField)
		if !ok {
			return fmt.Errorf("%s.period_key must be a text field", collectionName)
		}
		periodField.Max = 10
		periodField.Pattern = budgetPeriodKeyPattern
		if err := app.Save(collection); err != nil {
			return fmt.Errorf("update %s period key schema: %w", collectionName, err)
		}
	}

	return nil
}
