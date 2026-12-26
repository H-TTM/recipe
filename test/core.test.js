import test from 'node:test'; import assert from 'node:assert/strict';
import { extractRecipe, minutes } from '../extract.js';
import * as c from '../public/core.js';
const page = d => `<html><script type="application/ld+json">${JSON.stringify(d)}</script></html>`;
test('extracts from @graph with sections', () => {
  const r = extractRecipe(page({ '@graph': [{ '@type': 'WebPage' }, { '@type': ['Recipe', 'NewsArticle'], name: 'Mac &amp; cheese', recipeYield: ['4', '4 servings'], prepTime: 'PT10M', totalTime: 'PT1H5M', image: [{ url: 'https://x.test/a.jpg' }], recipeIngredient: ['&frac12; tsp salt', '200g pasta'], recipeInstructions: [{ '@type': 'HowToSection', name: 'Sauce', itemListElement: [{ '@type': 'HowToStep', text: '<p>Melt butter.</p>' }] }] }] }), 'https://x.test');
  assert.equal(r.title, 'Mac & cheese'); assert.equal(r.servings, 4); assert.equal(r.yield, '4 servings'); assert.equal(r.total, 65);
  assert.deepEqual(r.steps, [{ text: 'Melt butter.', section: 'Sauce' }]); assert.equal(r.ingredients[0], '½ tsp salt');
});
test('plain string steps, no recipe, broken JSON', () => {
  assert.equal(extractRecipe(page({ '@type': 'Recipe', name: 'x', recipeInstructions: 'One.\nTwo.' })).steps.length, 2);
  assert.equal(extractRecipe('<script type="application/ld+json">{bad</script>'), null);
  assert.equal(minutes('P0DT0H20M'), 20); assert.equal(minutes('soon'), null);
});
test('ingredients parse, scale, convert', () => {
  const s = (l, f, u) => { const x = c.showIngredient(l, f, u); return `${x.amount} ${x.name}`.trim(); };
  assert.equal(s('1 1/2 cups flour', 2), '3 cups flour'); assert.equal(s('1½ tbsp oil', 1), '1½ tbsp oil');
  assert.equal(s('200g/7oz flour', 2), '400g flour'); assert.equal(s('2-3 cloves garlic', 2), '4–6 cloves garlic');
  assert.equal(s('8 oz beef', 1, 'metric'), '227g beef'); assert.equal(s('Salt to taste', 3), 'Salt to taste');
  assert.equal(s('1 large onion', .5), '½ large onion'); assert.equal(s('3 eggs', 1/3), '1 eggs');
});
test('aisles', () => {
  for (const [n, a] of Object.entries({ 'coconut milk': 'Tins, jars & sauces', 'semi-skimmed milk': 'Dairy & eggs', 'eggs': 'Dairy & eggs', 'tomatoes': 'Fruit & veg', 'chopped tomatoes': 'Tins, jars & sauces', 'peanut butter': 'Tins, jars & sauces', 'black pepper': 'Herbs & spices', 'red pepper': 'Fruit & veg', 'bin bags': 'Household', 'frozen peas': 'Frozen', 'chicken stock': 'Tins, jars & sauces', 'potatoes': 'Fruit & veg', 'blueberries': 'Fruit & veg', 'widget': 'Other', 'egg noodles': 'Pasta, rice & grains', 'butternut squash': 'Fruit & veg' })) assert.equal(c.aisleFor(n), a, n);
  assert.equal(c.aisleFor('Widgets', { widget: 'Household' }), 'Household');
});
test('spoken and photographed lists', () => {
  const p = t => c.parseList(t).map(i => [i.qty, i.unit, i.name].join('|'));
  assert.deepEqual(p('Add milk, two onions and a loaf of bread'), ['|| milk'.replace(' ', ''), '2||onions', '1|loaf|bread']);
  assert.deepEqual(p('- 2 tins chopped tomatoes\n[ ] Toilet roll\n1. Bananas\n~'), ['2|tin|chopped tomatoes', '||Toilet roll', '||Bananas']);
  assert.deepEqual(p('a dozen eggs'), ['12||eggs']); assert.deepEqual(p('half a cucumber'), ['0.5||cucumber']);
});
test('merging', () => {
  let l = []; for (const i of [{ name: 'Flour', qty: 800, unit: 'g' }, { name: 'flour', qty: .5, unit: 'kg' }, { name: 'flour', qty: 1, unit: 'cup' }]) l = c.mergeItem(l, i);
  assert.equal(l.length, 2); assert.equal(l[0].qty, 1.3); assert.equal(l[0].unit, 'kg');
  assert.equal(c.shoppingName('large onions, finely chopped'), 'onions');
  assert.equal(c.stepMinutes('Bake for 20-25 minutes')[0].mins, 25);
});
test('speech without commas', () => {
  const p = t => c.parseSpoken(t).map(i => [i.qty ?? '', i.unit, i.name].join('|'));
  assert.deepEqual(p('milk two onions, and a loaf of bread'), ['||milk', '2||onions', '1|loaf|bread']);
  assert.deepEqual(p('add milk two onions a loaf of bread and a dozen eggs'), ['||milk', '2||onions', '1|loaf|bread', '12||eggs']);
  assert.deepEqual(p('milk eggs butter olive oil'), ['||milk', '||eggs', '||butter', '||olive oil']);
  assert.deepEqual(p('chocolate cake, 500 grams of flour'), ['||chocolate cake', '500|g|flour']);
});
