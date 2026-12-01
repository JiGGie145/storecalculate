package pb

import (
	"fmt"
	"time"
)

type categoryPeriod struct {
	categoryID string
	periodKey  string
}

type expensePeriodEntry struct {
	categoryID  string
	amountMinor int64
	createdAt   time.Time
}

func budgetPeriodKey(value time.Time, location *time.Location) string {
	local := value.In(location)
	year, month, day := local.Date()
	if day < 25 {
		if month == time.January {
			year--
			month = time.December
		} else {
			month--
		}
	}

	return fmt.Sprintf("%04d-%02d-25", year, month)
}

func aggregateCategoryPeriodTotals(entries []expensePeriodEntry, location *time.Location) (map[categoryPeriod]int64, error) {
	if location == nil {
		return nil, fmt.Errorf("a budget period timezone is required")
	}

	totals := make(map[categoryPeriod]int64)
	for _, entry := range entries {
		if entry.categoryID == "" || entry.amountMinor <= 0 || entry.amountMinor > maximumSafeMinor || entry.createdAt.IsZero() {
			return nil, fmt.Errorf("invalid expense period entry")
		}

		key := categoryPeriod{
			categoryID: entry.categoryID,
			periodKey:  budgetPeriodKey(entry.createdAt, location),
		}
		previousSpent := totals[key]
		if entry.amountMinor > maximumSafeMinor-previousSpent {
			return nil, fmt.Errorf("category period total exceeds the supported amount range")
		}
		totals[key] = previousSpent + entry.amountMinor
	}

	return totals, nil
}
