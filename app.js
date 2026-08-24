import { daySummary, weekSummary, weeklyPlan, caloriesForWeight, searchFoods, addDays, normalizeFood } from './core.js';

const $ = (s) => document.querySelector(s);
const KEY = 'calorie-ledger-v1';
const defaults = [
  { name: 'Chicken breast, cooked', calories: 165, protein: 31, carbs: 0, fat: 4 },
  { name: 'White rice, cooked (100g)', calories: 130, protein: 3, carbs: 28, fat: 0 },
  { name: 'Egg, large', calories: 72, protein: 6, carbs: 0, fat: 5 },
  { name: 'Banana, medium', calories: 105, protein: 1, carbs: 27, fat: 0 }
];
const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
};
const sanitizeFood = (raw) => {
  try { return normalizeFood({ ...raw, name: String(raw?.name || '').slice(0, 200) }); }
  catch { return null; }
};
function sanitizeState(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const clean = { target: Math.min(10000, Math.max(1, Number(input.target) || 1750)), entries: {}, foods: [] };
  if (input.entries && typeof input.entries === 'object') {
    Object.entries(input.entries).forEach(([date, list]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(list)) return;
      clean.entries[date] = list.slice(0, 1000).map(raw => {
        const food = sanitizeFood(raw); if (!food) return null;
        const rawId = String(raw?.id || '');
        const id = /^[A-Za-z0-9_-]{1,100}$/.test(rawId) ? rawId : crypto.randomUUID();
        const meal = ['Breakfast', 'Lunch', 'Dinner', 'Snack'].includes(raw?.meal) ? raw.meal : 'Snack';
        const grams = Number.isFinite(Number(raw?.grams)) ? Math.max(0, Number(raw.grams)) : null;
        const foodId = /^\d{1,30}$/.test(String(raw?.foodId || '')) ? String(raw.foodId) : undefined;
        const caloriesPer100g = Number.isFinite(Number(raw?.caloriesPer100g)) ? Math.max(0, Number(raw.caloriesPer100g)) : undefined;
        return { ...food, id, meal, grams, foodId, caloriesPer100g };
      }).filter(Boolean);
    });
  }
  clean.foods = (Array.isArray(input.foods) ? input.foods : defaults).slice(0, 1000).map(sanitizeFood).filter(Boolean);
  return clean;
}
const load = () => { try { return sanitizeState(JSON.parse(localStorage.getItem(KEY))); } catch { return sanitizeState(null); } };
let state = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
let selectedDate = today();
let usdaFoods = [];
let selectedDatabaseFood = null;
let pendingSearchGrams = null;
const entries = () => state.entries[selectedDate] || [];
const format = (n) => new Intl.NumberFormat().format(Math.round(n));

function render() {
  $('#date').value = selectedDate;
  const summary = daySummary(entries(), state.target);
  const week = weekSummary(state.entries, selectedDate, state.target);
  $('#calories').textContent = `${format(summary.calories)} kcal`;
  $('#weekCalories').textContent = format(week.calories);
  $('#weekTarget').textContent = format(week.target);
  $('#weekAverage').textContent = `${format(week.average)} kcal`;
  $('#remaining').textContent = `${week.remaining >= 0 ? format(week.remaining) : format(Math.abs(week.remaining))} kcal${week.remaining < 0 ? ' over' : ''}`;
  const percentage = Math.round((week.calories / week.target) * 100);
  $('#percentage').textContent = `${percentage}%`;
  $('#ring').style.setProperty('--pct', `${Math.min(percentage, 100)}%`);
  $('#budgetMessage').textContent = week.calories === 0 ? 'Daily variation is fine. The weekly average is the boss.' : week.onTrack ? `Average so far: ${format(week.average)} kcal/day — safely within your ${format(state.target)} kcal target.` : `Average so far: ${format(week.average)} kcal/day — ${format(Math.abs(week.remaining))} kcal over the weekly budget.`;
  $('#recommendation').textContent = week.daysRemaining ? `Recommended next ${week.daysRemaining} day${week.daysRemaining === 1 ? '' : 's'}: up to ${format(week.recommendedDaily)} kcal/day.` : 'Week complete. ChDCT may rest.';
  renderMeals(); renderHistory(); renderFoods(); save();
}
function renderMeals() {
  const container = $('#mealList'); container.innerHTML = '';
  const groups = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
  groups.forEach(meal => {
    const list = entries().filter(e => e.meal === meal); if (!list.length) return;
    const block = document.createElement('section'); block.className = 'meal-block';
    block.innerHTML = `<h3>${meal.toUpperCase()}</h3>`;
    list.forEach(e => { const row = document.createElement('div'); row.className = 'entry'; row.innerHTML = `<div><div class="entry-name">${escapeHtml(e.name)}</div><div class="entry-meta">${e.protein}g protein · ${e.carbs}g carbs · ${e.fat}g fat</div></div><div class="entry-cal">${format(e.calories)} kcal</div><div class="entry-actions"><button data-edit="${e.id}">Edit</button><button data-delete="${e.id}">Remove</button></div>`; block.append(row); });
    container.append(block);
  });
  $('#emptyState').classList.toggle('hidden', entries().length > 0);
  container.querySelectorAll('[data-delete]').forEach(b => b.onclick = () => { state.entries[selectedDate] = entries().filter(e => e.id !== b.dataset.delete); render(); });
  container.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openEntry(entries().find(e => e.id === b.dataset.edit)));
}
function renderHistory() {
  const actualDays = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today(), index - 6);
    return { date, calories: daySummary(state.entries[date] || [], state.target).calories };
  });
  const actualScale = Math.max(state.target, ...actualDays.map(day => day.calories)) * 1.14;
  const chart = $('#chart'); chart.innerHTML = '';
  actualDays.forEach(day => {
    const d = new Date(`${day.date}T12:00:00`);
    const height = day.calories ? (day.calories / actualScale) * 100 : 0;
    const node = document.createElement('div'); node.className = 'bar-wrap';
    node.innerHTML = `<div class="bar-space"><div class="bar ${day.calories > state.target ? 'over' : ''}" style="height:${height}%"><b>${day.calories ? format(day.calories) : ''}</b></div></div><span>${d.toLocaleDateString(undefined,{weekday:'short'})}</span><span>${d.getDate()}</span>`;
    chart.append(node);
  });
  const plan = weeklyPlan(state.entries, selectedDate, state.target);
  const scale = Math.max(state.target, ...plan.map(day => Math.max(day.calories, day.recommended))) * 1.14;
  const planChart = $('#weekPlanChart'); planChart.innerHTML = '';
  plan.forEach(day => {
    const d = new Date(`${day.date}T12:00:00`);
    const value = day.status === 'actual' ? day.calories : day.recommended;
    const height = value ? (value / scale) * 100 : 0;
    const node = document.createElement('div'); node.className = `plan-day ${day.status}`;
    node.innerHTML = `<div class="plan-bar-space"><div class="plan-bar ${day.status === 'actual' && day.calories > state.target ? 'over' : ''}" style="height:${height}%"><b>${format(value)}</b></div></div><span>${d.toLocaleDateString(undefined,{weekday:'short'})}</span><small>${day.status === 'actual' ? 'logged' : 'plan'}</small>`;
    planChart.append(node);
  });
}
function renderFoods() {
  const library = $('#foodLibrary'); library.innerHTML = '';
  if (!state.foods.length) { library.innerHTML = '<div class="empty">Your library is empty. Save a food as you log it.</div>'; return; }
  state.foods.forEach((food, i) => { const card = document.createElement('article'); card.className = 'food'; card.innerHTML = `<h3>${escapeHtml(food.name)}</h3><p>${food.calories} kcal · ${food.protein}P · ${food.carbs}C · ${food.fat}F</p><button data-food="${i}">Add to today</button>`; library.append(card); });
  library.querySelectorAll('[data-food]').forEach(b => b.onclick = () => openEntry({ ...state.foods[Number(b.dataset.food)], meal: 'Snack' }));
}
function renderFoodResults(query) {
  const results = $('#foodResults');
  results.innerHTML = '';
  if (query.trim().length < 2) { $('#searchStatus').textContent = 'Type naturally — spelling does not need to be perfect.'; return; }
  const search = searchFoods(usdaFoods, query);
  pendingSearchGrams = search.grams;
  if (!search.results.length) {
    $('#searchStatus').textContent = 'No confident match. Try fewer words, or enter it manually.';
    results.innerHTML = '<p class="no-results">No close USDA match found.</p>';
    return;
  }
  $('#searchStatus').textContent = `${search.results.length} ranked matches${search.grams ? ` · ${format(search.grams)} g detected` : ''}`;
  search.results.forEach((food, index) => {
    const option = document.createElement('button'); option.type = 'button'; option.className = `food-result${index === 0 ? ' best-match' : ''}`;
    option.innerHTML = `<span><small>${index === 0 ? 'BEST MATCH' : food.s?.includes('Foundation') ? 'FOUNDATION' : 'USDA'}</small>${escapeHtml(food.n)}</span><b>${format(food.c)}<small>kcal / 100 g</small></b>`;
    option.onclick = () => selectDatabaseFood(food); results.append(option);
  });
}
function updateNutritionFromWeight() {
  if (!selectedDatabaseFood) return;
  const grams = Number($('#weight').value) || 0;
  $('#entryCalories').value = caloriesForWeight(selectedDatabaseFood.c, grams) || '';
  const scale = value => value ? Number((value * grams / 100).toFixed(2)) : '';
  $('#protein').value = scale(selectedDatabaseFood.p);
  $('#carbs').value = scale(selectedDatabaseFood.carb);
  $('#fat').value = scale(selectedDatabaseFood.f);
}
function selectDatabaseFood(food) {
  selectedDatabaseFood = food; $('#foodId').value = food.id; $('#name').value = food.n; $('#weight').value = pendingSearchGrams || 100;
  $('#foodSearch').value = food.n; $('#foodResults').innerHTML = '';
  $('#searchStatus').textContent = pendingSearchGrams ? `${format(pendingSearchGrams)} g applied from your search.` : 'Selected from USDA FoodData Central.';
  $('#selectedFood').textContent = `${format(food.c)} kcal per 100 g · ${food.s}`; $('#selectedFood').classList.remove('hidden');
  updateNutritionFromWeight();
}
async function loadUsdaFoods() {
  try {
    const response = await fetch('./data/usda-foods-2026-04.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json(); usdaFoods = data.foods || [];
    $('#foodSearch').placeholder = `Search ${format(usdaFoods.length)} USDA foods…`;
  } catch {
    $('#foodSearch').placeholder = 'Database unavailable — enter food manually';
  }
}
function escapeHtml(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
function openEntry(entry = null, libraryOnly = false) {
  $('#entryForm').reset(); selectedDatabaseFood = null; pendingSearchGrams = null; $('#foodId').value = entry?.foodId || ''; $('#foodResults').innerHTML = ''; $('#selectedFood').classList.add('hidden'); $('#searchStatus').textContent = 'Type naturally — spelling does not need to be perfect.';
  $('#entryId').value = entry?.id || ''; $('#formMode').value = libraryOnly ? 'food' : 'entry';
  $('#formTitle').textContent = entry?.id ? 'Edit entry' : libraryOnly ? 'Save food' : 'Add food'; $('#formKicker').textContent = libraryOnly ? 'FOOD LIBRARY' : 'DAILY LOG'; $('#submitEntry').textContent = entry?.id ? 'Save changes' : libraryOnly ? 'Save food' : 'Add to day';
  ['name','protein','carbs','fat'].forEach(k => $(`#${k}`).value = entry?.[k] ?? ''); $('#entryCalories').value = entry?.calories ?? ''; $('#weight').value = entry?.grams ?? ''; $('#meal').value = entry?.meal || 'Snack';
  $('.save-food').classList.toggle('hidden', libraryOnly); $('#entryModal').showModal(); $('#foodSearch').focus();
}
function switchView(view) { document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === view)); ['log','history','foods'].forEach(v => $(`#${v}View`).classList.toggle('hidden', v !== view)); }
$('#openAdd').onclick = () => openEntry(); $('#emptyAdd').onclick = () => openEntry(); $('#newFood').onclick = () => openEntry(null, true);
$('#todayBtn').onclick = () => { selectedDate = today(); render(); };
$('#date').onchange = e => { selectedDate = e.target.value; render(); };
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => switchView(b.dataset.view));
document.querySelector('[data-modal="target"]').onclick = () => { $('#targetInput').value = state.target; $('#targetModal').showModal(); };
$('#targetForm').addEventListener('submit', () => { state.target = Math.max(1, Number($('#targetInput').value) || 1750); render(); });
$('#foodSearch').addEventListener('input', e => renderFoodResults(e.target.value));
$('#weight').addEventListener('input', updateNutritionFromWeight);
$('#name').addEventListener('input', () => { if (selectedDatabaseFood && $('#name').value !== selectedDatabaseFood.n) { selectedDatabaseFood = null; $('#foodId').value = ''; $('#selectedFood').classList.add('hidden'); } });
$('#entryForm').addEventListener('submit', () => {
  const food = normalizeFood({ name: $('#name').value, calories: $('#entryCalories').value, protein: $('#protein').value, carbs: $('#carbs').value, fat: $('#fat').value });
  if ($('#formMode').value === 'food') { state.foods.push(food); render(); return; }
  const id = $('#entryId').value; const grams = Number($('#weight').value) || null;
  const entry = { ...food, id: id || crypto.randomUUID(), meal: $('#meal').value, grams, foodId: $('#foodId').value || undefined, caloriesPer100g: selectedDatabaseFood?.c };
  const day = entries(); state.entries[selectedDate] = id ? day.map(e => e.id === id ? entry : e) : [...day, entry];
  if ($('#saveFood').checked && !state.foods.some(f => f.name.toLowerCase() === food.name.toLowerCase())) state.foods.push(food); render();
});
$('#clearDay').onclick = () => { if (entries().length && confirm(`Remove all entries for ${selectedDate}?`)) { delete state.entries[selectedDate]; render(); } };
$('#exportBtn').onclick = () => { const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }); const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `chdct-backup-${today()}.json` }); a.click(); URL.revokeObjectURL(a.href); };
$('#importInput').onchange = async (e) => { const file = e.target.files[0]; if (!file) return; try { const incoming = JSON.parse(await file.text()); if (!incoming || typeof incoming !== 'object' || !incoming.entries) throw new Error(); if (confirm('Replace your current ChDCT data with this backup?')) { state = sanitizeState(incoming); render(); } } catch { alert('That file is not a ChDCT backup.'); } finally { e.target.value = ''; } };
loadUsdaFoods();
render();
