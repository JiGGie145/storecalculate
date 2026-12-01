import test from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, parseMoneyToMinorUnits } from '../src/domain/money.js';
import {
    calculateBudgetSummary,
    formatPeriodRange,
    getCartSpentMinor,
    getPeriodKey
} from '../src/domain/budget.js';

test('parses decimal prices exactly into minor units', () => {
    assert.equal(parseMoneyToMinorUnits('18'), 1800);
    assert.equal(parseMoneyToMinorUnits('18.4'), 1840);
    assert.equal(parseMoneyToMinorUnits('18.04'), 1804);
});

test('rejects invalid, negative, and over-precision money values', () => {
    for (const value of ['', '-1.00', '1.005', 'one']) {
        assert.throws(() => parseMoneyToMinorUnits(value), TypeError);
    }
});

test('formats LSL money and negative remaining balances', () => {
    assert.equal(formatMoney(123456), 'M 1,234.56');
    assert.equal(formatMoney(-5), '-M 0.05');
});

test('starts budget periods on the 25th and assigns the 24th to the prior period', () => {
    assert.equal(getPeriodKey(new Date('2026-03-24T12:00:00.000Z'), 'UTC'), '2026-02-25');
    assert.equal(getPeriodKey(new Date('2026-03-25T00:00:00.000Z'), 'UTC'), '2026-03-25');
    assert.equal(getPeriodKey(new Date('2026-04-24T23:59:59.000Z'), 'UTC'), '2026-03-25');
    assert.equal(getPeriodKey(new Date('2026-04-25T00:00:00.000Z'), 'UTC'), '2026-04-25');
});

test('resolves period boundaries using the account local date', () => {
    const nearLocalMidnight = new Date('2026-03-25T00:30:00.000Z');

    assert.equal(getPeriodKey(nearLocalMidnight, 'UTC'), '2026-03-25');
    assert.equal(getPeriodKey(nearLocalMidnight, 'Africa/Maseru'), '2026-03-25');
    assert.equal(getPeriodKey(nearLocalMidnight, 'America/Los_Angeles'), '2026-02-25');
});

test('rolls budget periods across month and year boundaries', () => {
    assert.equal(getPeriodKey(new Date('2027-01-24T12:00:00.000Z'), 'UTC'), '2026-12-25');
    assert.equal(getPeriodKey(new Date('2027-01-25T12:00:00.000Z'), 'UTC'), '2027-01-25');
});

test('formats fiscal period date ranges, including year rollover', () => {
    assert.equal(formatPeriodRange('2026-11-25'), '25 Nov - 24 Dec 2026');
    assert.equal(formatPeriodRange('2026-12-25'), '25 Dec 2026 - 24 Jan 2027');
    assert.throws(() => formatPeriodRange('2026-11'), TypeError);
});

test('calculates category remaining from period totals and matching cart items', () => {
    const category = { id: 'groceries', monthlyBudgetMinor: 100000 };
    const items = [
        { categoryId: 'groceries', amountMinor: 2500, timestamp: Date.parse('2026-11-25T00:00:00.000Z') },
        { categoryId: 'baby', amountMinor: 3000, timestamp: Date.parse('2026-12-01T12:00:00.000Z') },
        { categoryId: 'groceries', amountMinor: 1750, timestamp: Date.parse('2026-12-24T23:59:00.000Z') },
        { categoryId: 'groceries', amountMinor: 900, timestamp: Date.parse('2026-12-25T00:00:00.000Z') }
    ];

    assert.equal(getCartSpentMinor('groceries', items, '2026-11-25', 'UTC'), 4250);
    assert.deepEqual(calculateBudgetSummary(category, 20000, items, '2026-11-25', 'UTC'), {
        cartSpentMinor: 4250,
        totalSpentMinor: 24250,
        remainingMinor: 75750,
        usagePercent: 24.25
    });
});

test('caps usage display while preserving an over-budget remaining amount', () => {
    const summary = calculateBudgetSummary(
        { id: 'baby', monthlyBudgetMinor: 1000 },
        1200,
        [{ categoryId: 'baby', amountMinor: 500, timestamp: Date.parse('2026-12-01T12:00:00.000Z') }],
        '2026-11-25',
        'UTC'
    );

    assert.equal(summary.remainingMinor, -700);
    assert.equal(summary.usagePercent, 100);
});