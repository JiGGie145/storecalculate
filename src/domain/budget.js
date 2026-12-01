export const DEFAULT_TIME_ZONE = 'Africa/Maseru';

export function getPeriodKey(value = new Date(), timeZone = DEFAULT_TIME_ZONE) {
    const date = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(date.getTime())) {
        throw new TypeError('A valid date is required to calculate the budget period.');
    }

    const parts = new Intl.DateTimeFormat('en', {
        timeZone,
        calendar: 'gregory',
        numberingSystem: 'latn',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(date);
    let year = Number(parts.find(part => part.type === 'year')?.value);
    let month = Number(parts.find(part => part.type === 'month')?.value);
    const day = Number(parts.find(part => part.type === 'day')?.value);

    if (!year || !month || !day) {
        throw new RangeError(`Invalid time zone: ${timeZone}`);
    }

    if (day < 25) {
        if (month === 1) {
            year -= 1;
            month = 12;
        } else {
            month -= 1;
        }
    }

    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-25`;
}

export function formatPeriodRange(periodKey) {
    const match = /^(\d{4})-(\d{2})-25$/.exec(periodKey);
    if (!match) {
        throw new TypeError('A valid budget period key is required to format its date range.');
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    if (!year || month < 1 || month > 12) {
        throw new TypeError('A valid budget period key is required to format its date range.');
    }

    const start = new Date(Date.UTC(year, month - 1, 25));
    const end = new Date(Date.UTC(year, month, 24));
    const dateFormatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'UTC',
        day: 'numeric',
        month: 'short'
    });
    const yearFormatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'UTC',
        year: 'numeric'
    });
    const startYear = yearFormatter.format(start);
    const endYear = yearFormatter.format(end);
    const startLabel = dateFormatter.format(start);
    const endLabel = dateFormatter.format(end);

    return startYear === endYear
        ? `${startLabel} - ${endLabel} ${endYear}`
        : `${startLabel} ${startYear} - ${endLabel} ${endYear}`;
}

export function getCartSpentMinor(categoryId, items, periodKey, timeZone = DEFAULT_TIME_ZONE) {
    return items.reduce((total, item) => {
        if (item.categoryId !== categoryId) return total;

        return getPeriodKey(new Date(item.timestamp), timeZone) === periodKey
            ? total + item.amountMinor
            : total;
    }, 0);
}

export function calculateBudgetSummary(category, monthlySpentMinor, items, periodKey, timeZone = DEFAULT_TIME_ZONE) {
    const cartSpentMinor = getCartSpentMinor(category.id, items, periodKey, timeZone);
    const totalSpentMinor = monthlySpentMinor + cartSpentMinor;
    const remainingMinor = category.monthlyBudgetMinor - totalSpentMinor;
    const usagePercent = category.monthlyBudgetMinor === 0
        ? (totalSpentMinor > 0 ? 100 : 0)
        : Math.min(100, Math.max(0, (totalSpentMinor / category.monthlyBudgetMinor) * 100));

    return {
        cartSpentMinor,
        totalSpentMinor,
        remainingMinor,
        usagePercent
    };
}