export function addDays(dateString, days) {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function weekStart(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return addDays(dateString, -date.getDay());
}

export function weekSummary(entriesByDate = {}, dateString, target = 1750) {
  const start = weekStart(dateString);
  const daysLogged = Math.floor((new Date(`${dateString}T12:00:00`) - new Date(`${start}T12:00:00`)) / 86400000) + 1;
  let calories = 0;
  for (let offset = 0; offset < daysLogged; offset++) calories += daySummary(entriesByDate[addDays(start, offset)] || []).calories;
  const daysRemaining = 7 - daysLogged;
  const weeklyTarget = target * 7;
  const remaining = Math.round(weeklyTarget - calories);
  return {
    calories: Math.round(calories), target: weeklyTarget, remaining,
    average: Math.round(calories / daysLogged), daysLogged, daysRemaining,
    recommendedDaily: daysRemaining ? Math.max(0, Math.round(remaining / daysRemaining)) : 0,
    onTrack: remaining >= 0
  };
}

export function weeklyPlan(entriesByDate = {}, dateString, target = 1750) {
  const start = weekStart(dateString);
  const summary = weekSummary(entriesByDate, dateString, target);
  return Array.from({ length: 7 }, (_, offset) => {
    const date = addDays(start, offset);
    const status = offset < summary.daysLogged ? 'actual' : 'future';
    return {
      date, status,
      calories: status === 'actual' ? daySummary(entriesByDate[date] || []).calories : 0,
      recommended: status === 'actual' ? target : summary.recommendedDaily
    };
  });
}

const SEARCH_FILLER = new Set(['a', 'an', 'the', 'some', 'about', 'around', 'roughly', 'of', 'for', 'with', 'please']);
const GENERIC_WORDS = new Set(['normal', 'regular', 'plain', 'simple', 'basic', 'standard']);
const SEARCH_ALIASES = {
  grilled: ['grilled', 'broiled', 'roasted', 'cooked'], grill: ['grilled', 'broiled', 'roasted', 'cooked'],
  minced: ['minced', 'ground'], mince: ['minced', 'ground'],
  aubergine: ['aubergine', 'eggplant'], courgette: ['courgette', 'zucchini'],
  capsicum: ['capsicum', 'pepper'], coriander: ['coriander', 'cilantro'], rocket: ['rocket', 'arugula']
};
const PROCESSED_TERMS = new Set(['breaded', 'deli', 'prepackaged', 'roll', 'nugget', 'tender', 'canned', 'fried', 'smoked', 'sausage', 'oscar', 'mayer', 'honey', 'glazed', 'flavor', 'sliced', 'rotisserie', 'bbq', 'free']);

function searchToken(token) {
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.length > 3 && token.endsWith('s')) return token.slice(0, -1);
  return token;
}
function searchTokens(text) {
  return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean).map(searchToken);
}
function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = current;
  }
  return previous[b.length];
}
function tokenScore(queryToken, foodTokens) {
  const alternatives = SEARCH_ALIASES[queryToken] || [queryToken];
  let best = 0;
  for (const alternative of alternatives) for (const token of foodTokens) {
    const aliasPenalty = alternative === queryToken ? 0 : 30;
    if (token === alternative) best = Math.max(best, 140 - aliasPenalty);
    else if (token.startsWith(alternative) || alternative.startsWith(token)) best = Math.max(best, 95 - aliasPenalty);
    else { const distance = editDistance(alternative, token); if (distance === 1) best = Math.max(best, 80 - aliasPenalty); else if (distance === 2 && alternative.length >= 6) best = Math.max(best, 48 - aliasPenalty); }
  }
  return best;
}

export function searchFoods(foods = [], rawQuery = '', limit = 12) {
  const weight = String(rawQuery).match(/\b(\d+(?:[.,]\d+)?)\s*(kg|kilograms?|g|grams?)\b/i);
  const grams = weight ? Number(weight[1].replace(',', '.')) * (/^k/i.test(weight[2]) ? 1000 : 1) : null;
  const rawTokens = searchTokens(String(rawQuery).replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|kilograms?|g|grams?)\b/gi, ' '));
  const genericIntent = rawTokens.some(token => GENERIC_WORDS.has(token));
  const queryTokens = rawTokens.filter(token => !SEARCH_FILLER.has(token) && !GENERIC_WORDS.has(token));
  if (!queryTokens.length) return { grams, results: [] };
  const ranked = [];
  for (const food of foods) {
    const foodTokens = food._tokens || (food._tokens = searchTokens(food.n));
    const scores = queryTokens.map(token => tokenScore(token, foodTokens));
    if (scores.some(score => score === 0)) continue;
    let score = scores.reduce((sum, value) => sum + value, 0) + 240;
    const normalizedName = foodTokens.join(' '), normalizedQuery = queryTokens.join(' ');
    if (normalizedName.includes(normalizedQuery)) score += 120;
    if (foodTokens.includes('meat') && foodTokens.includes('only')) score += 75;
    if (foodTokens.includes('skinless') && foodTokens.includes('boneless')) score += 35;
    if (!queryTokens.some(token => ['raw', 'fried', 'grilled', 'roasted', 'stewed', 'braised'].includes(token))) {
      if (foodTokens.includes('roasted') || foodTokens.includes('grilled')) score += 35;
      else if (foodTokens.includes('raw')) score += 20;
    }
    const processedCount = foodTokens.filter(token => PROCESSED_TERMS.has(token)).length;
    score -= processedCount * (genericIntent ? 180 : 45);
    score -= foodTokens.length * 0.8;
    ranked.push({ food, score });
  }
  ranked.sort((a, b) => b.score - a.score || a.food.n.length - b.food.n.length || a.food.n.localeCompare(b.food.n));
  return { grams, results: ranked.slice(0, limit).map(item => item.food) };
}

export function normalizeFood(food) {
  const name = String(food.name || '').trim();
  if (!name) throw new Error('Food name is required');
  const number = (value) => Math.max(0, Number(value) || 0);
  return { name, calories: number(food.calories), protein: number(food.protein), carbs: number(food.carbs), fat: number(food.fat) };
}

export function caloriesForWeight(caloriesPer100g, grams) {
  return Math.round((Math.max(0, Number(caloriesPer100g) || 0) * Math.max(0, Number(grams) || 0)) / 100);
}

export function daySummary(entries = [], target = 1750) {
  const totals = entries.reduce((acc, entry) => {
    for (const key of ['calories', 'protein', 'carbs', 'fat']) acc[key] += Number(entry[key]) || 0;
    acc.meals.add(entry.meal || 'Unsorted');
    return acc;
  }, { calories: 0, protein: 0, carbs: 0, fat: 0, meals: new Set() });
  const calories = Math.round(totals.calories);
  return {
    calories, protein: Math.round(totals.protein), carbs: Math.round(totals.carbs), fat: Math.round(totals.fat),
    remaining: Math.round(target - calories), percentage: Math.round((calories / target) * 100), mealCount: totals.meals.size
  };
}
