import test from 'node:test';
import assert from 'node:assert/strict';
import { daySummary, weekSummary, weeklyPlan, caloriesForWeight, searchFoods, addDays, normalizeFood } from '../core.js';

test('daySummary calculates calories, macros, remaining calories, and meal count', () => {
  const result = daySummary([
    { calories: 500, protein: 35, carbs: 40, fat: 18, meal: 'Breakfast' },
    { calories: 300, protein: 10, carbs: 55, fat: 7, meal: 'Lunch' }
  ], 1750);
  assert.deepEqual(result, {
    calories: 800, protein: 45, carbs: 95, fat: 25,
    remaining: 950, percentage: 46, mealCount: 2
  });
});

test('weekSummary uses Sunday through Saturday and derives a finish-the-week allowance', () => {
  const entriesByDate = {
    '2026-08-17': [{ calories: 1950 }],
    '2026-08-18': [{ calories: 1550 }],
    '2026-08-19': [{ calories: 1750 }]
  };
  assert.deepEqual(weekSummary(entriesByDate, '2026-08-19', 1750), {
    calories: 5250, target: 12250, remaining: 7000, average: 1313,
    daysLogged: 4, daysRemaining: 3, recommendedDaily: 2333, onTrack: true
  });
});

test('weeklyPlan shows actual days and evenly allocates the remaining weekly allowance', () => {
  const entriesByDate = { '2026-08-16': [{ calories: 2000 }], '2026-08-17': [{ calories: 1500 }] };
  const plan = weeklyPlan(entriesByDate, '2026-08-17', 1750);
  assert.deepEqual(plan.map(({ date, calories, recommended, status }) => ({ date, calories, recommended, status })), [
    { date: '2026-08-16', calories: 2000, recommended: 1750, status: 'actual' },
    { date: '2026-08-17', calories: 1500, recommended: 1750, status: 'actual' },
    { date: '2026-08-18', calories: 0, recommended: 1750, status: 'future' },
    { date: '2026-08-19', calories: 0, recommended: 1750, status: 'future' },
    { date: '2026-08-20', calories: 0, recommended: 1750, status: 'future' },
    { date: '2026-08-21', calories: 0, recommended: 1750, status: 'future' },
    { date: '2026-08-22', calories: 0, recommended: 1750, status: 'future' }
  ]);
});

test('searchFoods ranks a plain chicken breast above processed matches for human, misspelled queries', () => {
  const foods = [
    { id: 'plain', n: 'Chicken, broilers or fryers, breast, meat only, cooked, roasted', c: 165 },
    { id: 'breaded', n: 'Chicken breast tenders, breaded, cooked, microwaved', c: 252 },
    { id: 'deli', n: 'Chicken breast, deli, rotisserie seasoned, sliced, prepackaged', c: 98 },
    { id: 'thigh', n: 'Chicken, broilers or fryers, thigh, meat only, cooked, roasted', c: 179 }
  ];
  const search = searchFoods(foods, 'normal chiken breasts');
  assert.equal(search.results[0].id, 'plain');
  assert.deepEqual(search.results.map(food => food.id).slice(0, 3), ['plain', 'breaded', 'deli']);
});

test('searchFoods understands weights and cooking-language aliases', () => {
  const foods = [
    { id: 'roasted', n: 'Chicken, broilers or fryers, breast, meat only, cooked, roasted', c: 165 },
    { id: 'raw', n: 'Chicken, broilers or fryers, breast, meat only, raw', c: 120 },
    { id: 'beef', n: 'Beef, ground, cooked', c: 250 }
  ];
  const search = searchFoods(foods, 'about 200g grilled chicken breast');
  assert.equal(search.grams, 200);
  assert.equal(search.results[0].id, 'roasted');
});

test('caloriesForWeight scales a per-100g value to the weighed serving', () => {
  assert.equal(caloriesForWeight(165, 150), 248);
  assert.equal(caloriesForWeight(52, 0), 0);
  assert.equal(caloriesForWeight(0, 250), 0);
});

test('addDays preserves local calendar days across month boundaries', () => {
  assert.equal(addDays('2026-08-31', 1), '2026-09-01');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
});

test('normalizeFood coerces valid numeric inputs and rejects a missing name', () => {
  assert.deepEqual(normalizeFood({ name: 'Greek yogurt', calories: '120', protein: '18', carbs: '', fat: '2' }), {
    name: 'Greek yogurt', calories: 120, protein: 18, carbs: 0, fat: 2
  });
  assert.throws(() => normalizeFood({ name: '   ', calories: 20 }), /name/i);
});
