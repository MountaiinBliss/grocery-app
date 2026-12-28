import { completeAisleOrder, type AisleId } from '../lib/aisles.ts'
import { addDays, weekDates } from '../lib/format.ts'
import { guessAisle } from '../lib/dictionary.ts'
import type { Data, Ingredient, Item, MemberId, Recipe, Staple, StockStatus, Trip, TripItem } from '../lib/types.ts'

/**
 * Starter records have fixed ids with this prefix, so two devices that both
 * begin with them merge cleanly, and "Clear sample data" knows what is ours.
 */
export const SAMPLE_PREFIX = 's-'
export const isSample = (id: string): boolean => id.startsWith(SAMPLE_PREFIX)

const STORES: [id: string, name: string, order: AisleId[]][] = [
  ['publix', 'Publix', ['deli', 'bakery', 'produce', 'meat', 'pantry', 'snacks', 'beverages', 'household', 'personal', 'frozen', 'dairy', 'other']],
  ['costco', 'Costco', ['household', 'personal', 'snacks', 'pantry', 'beverages', 'bakery', 'meat', 'deli', 'produce', 'dairy', 'frozen', 'other']],
  ['traderjoes', "Trader Joe's", ['produce', 'bakery', 'dairy', 'deli', 'meat', 'frozen', 'pantry', 'snacks', 'beverages', 'household', 'personal', 'other']],
  ['wholefoods', 'Whole Foods', ['produce', 'meat', 'deli', 'bakery', 'dairy', 'pantry', 'snacks', 'frozen', 'beverages', 'personal', 'household', 'other']],
  ['target', 'Target', ['household', 'personal', 'snacks', 'pantry', 'beverages', 'frozen', 'dairy', 'deli', 'meat', 'produce', 'bakery', 'other']],
  ['walmart', 'Walmart', []],
]

type ItemRow = [name: string, qty: number, unit: string, aisle: AisleId, storeId: string, price: number | null, by: MemberId, note?: string, flags?: 'urgent' | 'cart']

const WEEKLY: ItemRow[] = [
  ['Honeycrisp Apples', 2, 'lb', 'produce', 'publix', 2.99, 'laura', 'firm ones for lunches'],
  ['Baby Spinach', 1, 'bag', 'produce', 'traderjoes', 2.99, 'brian'],
  ['Hass Avocados', 4, '', 'produce', 'traderjoes', 1.29, 'laura', 'two ripe, two firm'],
  ['Lemons', 3, '', 'produce', '', 0.69, 'brian'],
  ['Sourdough Boule', 1, 'loaf', 'bakery', 'publix', 5.49, 'laura', 'ask them to slice it'],
  ['Boneless Chicken Thighs', 2, 'lb', 'meat', 'publix', 5.99, 'brian'],
  ['Salmon Fillets', 1.5, 'lb', 'meat', 'wholefoods', 13.99, 'laura', 'skin on', 'urgent'],
  ['Organic Eggs', 1, 'dozen', 'dairy', 'publix', 6.99, 'brian', '', 'urgent'],
  ['Oat Milk', 2, '', 'dairy', 'traderjoes', 3.99, 'laura', 'unsweetened'],
  ['Parmigiano Reggiano', 8, 'oz', 'dairy', 'wholefoods', 11.5, 'brian'],
  ['Rigatoni', 2, 'box', 'pantry', '', 2.49, 'brian', 'bronze cut if they have it'],
  ['Cannellini Beans', 2, 'can', 'pantry', 'publix', 1.79, 'laura'],
  ['Sparkling Water', 1, 'box', 'beverages', 'publix', 5.99, 'brian', 'grapefruit', 'cart'],
  ['Dark Chocolate', 2, '', 'snacks', 'traderjoes', 2.49, 'laura', '72%', 'cart'],
]
const COSTCO: ItemRow[] = [
  ['Extra Virgin Olive Oil', 1, 'bottle', 'pantry', 'costco', 18.99, 'brian', 'the 2 liter'],
  ['Paper Towels', 1, 'pkg', 'household', 'costco', 23.99, 'laura'],
  ['Whole Bean Coffee', 1, 'bag', 'beverages', 'costco', 16.99, 'brian', 'medium roast'],
  ['Ribeye Steaks', 3, 'lb', 'meat', 'costco', 14.99, 'brian'],
  ['Mixed Nuts', 1, 'jar', 'snacks', 'costco', 15.99, 'laura', 'unsalted'],
  ['Frozen Blueberries', 1, 'bag', 'frozen', 'costco', 12.49, 'laura'],
]
const TARGET: ItemRow[] = [
  ['Dishwasher Pods', 1, 'pkg', 'household', 'target', 14.99, 'laura', 'fragrance free'],
  ['Laundry Detergent', 1, 'bottle', 'household', 'target', 12.99, 'brian'],
  ['Hand Soap', 2, 'bottle', 'personal', 'target', 3.99, 'laura', 'for the guest bath'],
  ['Toothpaste', 2, '', 'personal', 'target', 4.49, 'brian'],
  ['AA Batteries', 1, 'pkg', 'household', 'target', 9.99, 'brian'],
]

type StapleRow = [name: string, qty: number, unit: string, aisle: AisleId, storeId: string, price: number | null, status?: StockStatus]

const STAPLES: StapleRow[] = [
  ['Organic Pasture-Raised Eggs', 1, 'dozen', 'dairy', 'publix', 7.49, 'low'],
  ['Greek Yogurt', 1, '', 'dairy', 'traderjoes', 5.49],
  ['Unsalted Butter', 1, 'lb', 'dairy', 'costco', 5.99],
  ['Whole Milk', 1, 'gal', 'dairy', 'publix', 4.79, 'low'],
  ['Shredded Mexican Cheese', 1, 'bag', 'dairy', 'traderjoes', 4.49],
  ['Sourdough Boule', 1, 'loaf', 'bakery', 'publix', 5.49, 'out'],
  ['Corn Tortillas', 1, 'pkg', 'bakery', 'traderjoes', 1.99],
  ['Hass Avocados', 4, '', 'produce', 'traderjoes', 1.29, 'low'],
  ['Organic Baby Spinach', 1, 'bag', 'produce', 'traderjoes', 2.99],
  ['Bananas', 6, '', 'produce', 'publix', 0.25],
  ['Lemons', 3, '', 'produce', '', 0.69],
  ['Garlic', 1, 'head', 'produce', '', 0.79],
  ['Yellow Onions', 3, 'lb', 'produce', 'publix', 1.29],
  ['Boneless Chicken Thighs', 2, 'lb', 'meat', 'publix', 5.99, 'out'],
  ['Thick-Cut Bacon', 1, 'pkg', 'meat', 'publix', 8.99],
  ['Whole Bean Coffee', 1, 'bag', 'beverages', 'costco', 16.99, 'low'],
  ['Sparkling Water', 1, 'box', 'beverages', 'publix', 5.99],
  ['Extra Virgin Olive Oil', 1, 'bottle', 'pantry', 'costco', 18.99],
  ['Kosher Salt', 1, 'box', 'pantry', '', 3.79],
  ['Jasmine Rice', 1, 'bag', 'pantry', 'traderjoes', 4.99],
  ['Dried Oregano', 1, 'jar', 'pantry', '', 3.29],
  ['Creamy Peanut Butter', 1, 'jar', 'pantry', 'publix', 4.29],
  ['Rolled Oats', 1, 'box', 'pantry', 'publix', 4.99],
  ['Frozen Peas', 1, 'bag', 'frozen', 'traderjoes', 2.29],
  ['Tortilla Chips', 1, 'bag', 'snacks', 'traderjoes', 3.49],
  ['Paper Towels', 1, 'pkg', 'household', 'costco', 23.99],
  ['Dishwasher Pods', 1, 'pkg', 'household', 'target', 14.99, 'out'],
  ['Trash Bags', 1, 'box', 'household', 'costco', 17.99],
  ['Toothpaste', 1, '', 'personal', 'target', 4.49],
]

type IngredientRow = [qty: number, unit: string, name: string, note?: string, aisle?: AisleId]
interface RecipeSeed {
  slug: string; title: string; description: string; prep: number; cook: number; tags: string[]
  ingredients: IngredientRow[]; steps: string[]
}

const RECIPES: RecipeSeed[] = [
  {
    slug: 'salmon', title: 'Sheet-Pan Lemon Herb Salmon & Broccolini', prep: 10, cook: 18, tags: ['Fish', 'One pan'],
    description: 'Everything roasts together while you set the table. The lemon goes on twice: under the fish, then over it.',
    ingredients: [
      [1.5, 'lb', 'Salmon Fillets', 'skin on'], [2, 'bunch', 'Broccolini'], [2, '', 'Lemons'], [4, 'clove', 'Garlic', 'thinly sliced'],
      [3, 'tbsp', 'Extra Virgin Olive Oil'], [0.25, 'cup', 'Fresh Dill', 'chopped', 'produce'], [0.25, 'cup', 'Parsley', 'chopped'],
      [1, 'tbsp', 'Dijon Mustard'], [0, '', 'Kosher Salt', 'to taste'],
    ],
    steps: [
      'Heat the oven to 425°F. Slice one lemon into thin rounds and lay them down the middle of a rimmed sheet pan.',
      'Toss the broccolini with half the oil, the garlic and a good pinch of salt. Spread it around the edges of the pan.',
      'Set the salmon on the lemon slices. Stir the mustard into the remaining oil, brush it over the fish and season with salt.',
      'Roast 14 to 18 minutes, until the salmon flakes at its thickest part and the broccolini is charred at the tips.',
      'Scatter with the dill and parsley, and squeeze the second lemon over everything.',
    ],
  },
  {
    slug: 'tacos', title: 'Weeknight Crispy Chicken Tacos', prep: 15, cook: 20, tags: ['Chicken', 'Quick'],
    description: 'Chicken thighs seared hard on one side, chopped, then returned to the pan so every piece gets an edge.',
    ingredients: [
      [1.5, 'lb', 'Boneless Chicken Thighs'], [12, '', 'Corn Tortillas'], [2, '', 'Hass Avocados'], [2, '', 'Limes'],
      [0.5, '', 'Red Onion', 'finely diced'], [1, 'bunch', 'Cilantro'], [2, 'tsp', 'Ground Cumin', '', 'pantry'], [2, 'tsp', 'Chili Powder'],
      [4, 'oz', 'Cotija Cheese'], [2, 'tbsp', 'Avocado Oil'],
    ],
    steps: [
      'Pat the chicken dry and season with the cumin, chili powder and salt.',
      'Heat the oil in a cast-iron pan over medium-high. Sear the chicken 6 minutes without moving it, then flip and cook 5 more, to 165°F.',
      'Rest 5 minutes, chop into small pieces, and return to the hot pan for 2 minutes to crisp.',
      'Char the tortillas over a flame. Mash the avocados with the juice of one lime and a pinch of salt.',
      'Build the tacos with avocado, chicken, onion, cilantro and cotija. Serve with the other lime in wedges.',
    ],
  },
  {
    slug: 'soup', title: 'Creamy Tuscan White Bean & Kale Soup', prep: 15, cook: 30, tags: ['Vegetarian', 'Freezes well'],
    description: 'Half the beans are mashed into the broth, so it turns silky with only a splash of cream.',
    ingredients: [
      [3, 'can', 'Cannellini Beans', 'drained and rinsed'], [1, 'bunch', 'Lacinato Kale', 'stems removed'], [1, '', 'Yellow Onion', 'diced'],
      [2, '', 'Carrots', 'diced'], [2, 'stick', 'Celery', 'diced'], [5, 'clove', 'Garlic', 'minced'], [4, 'cup', 'Vegetable Broth'],
      [0.5, 'cup', 'Heavy Cream'], [2, 'tbsp', 'Extra Virgin Olive Oil'], [2, 'oz', 'Parmigiano Reggiano', 'plus the rind'],
      [2, 'sprig', 'Fresh Rosemary', '', 'produce'],
    ],
    steps: [
      'Warm the oil in a heavy pot over medium. Cook the onion, carrots and celery with a pinch of salt for 8 minutes, until soft.',
      'Add the garlic and rosemary and stir for 1 minute.',
      'Mash one can of beans with a fork. Add all the beans, the broth and the Parmigiano rind. Simmer 15 minutes.',
      'Stir in the kale and cook 5 minutes, until tender. Take the pot off the heat and add the cream.',
      'Fish out the rind and rosemary stems. Serve with grated Parmigiano and black pepper.',
    ],
  },
  {
    slug: 'steak', title: 'Seared Steak Bowls with Chimichurri', prep: 20, cook: 20, tags: ['Beef', 'Make-ahead sauce'],
    description: 'A sharp, garlicky chimichurri does most of the work. It is better after an hour, and better still tomorrow.',
    ingredients: [
      [1.5, 'lb', 'Flank Steak'], [1.5, 'cup', 'Jasmine Rice'], [1, 'bunch', 'Parsley'], [0.5, 'bunch', 'Cilantro'],
      [3, 'clove', 'Garlic'], [0.5, 'cup', 'Extra Virgin Olive Oil'], [3, 'tbsp', 'Red Wine Vinegar'], [0.5, 'tsp', 'Red Pepper Flakes'],
      [1, 'pint', 'Cherry Tomatoes', 'halved'], [1, '', 'Hass Avocados', 'sliced'],
    ],
    steps: [
      'Take the steak out of the fridge 30 minutes ahead and salt it well. Start the rice.',
      'Finely chop the parsley, cilantro and garlic. Stir in the oil, vinegar, pepper flakes and ½ teaspoon salt.',
      'Get a cast-iron pan very hot. Sear the steak 4 to 5 minutes per side for medium-rare, about 130°F.',
      'Rest it for 10 minutes, then slice thinly across the grain.',
      'Divide the rice among bowls. Top with steak, tomatoes and avocado, and spoon the chimichurri over.',
    ],
  },
  {
    slug: 'rigatoni', title: 'Roasted Garlic & Cherry Tomato Rigatoni', prep: 10, cook: 40, tags: ['Vegetarian', 'Pasta'],
    description: 'A whole head of garlic and two pints of tomatoes collapse in the oven and become the sauce.',
    ingredients: [
      [1, 'lb', 'Rigatoni'], [2, 'pint', 'Cherry Tomatoes'], [1, 'head', 'Garlic'], [0.33333, 'cup', 'Extra Virgin Olive Oil'],
      [1, 'bunch', 'Basil'], [3, 'oz', 'Parmigiano Reggiano', 'finely grated'], [8, 'oz', 'Burrata', '', 'dairy'], [0.5, 'tsp', 'Red Pepper Flakes'],
    ],
    steps: [
      'Heat the oven to 400°F. Slice the top off the garlic and nestle it cut-side down in a baking dish with the tomatoes, oil, pepper flakes and salt.',
      'Roast 35 to 40 minutes, until the tomatoes burst and the garlic is soft.',
      'Boil the rigatoni in well-salted water until just short of tender. Save a mug of the water.',
      'Squeeze the garlic from its skin into the tomatoes and mash everything with a fork.',
      'Toss in the pasta, the Parmigiano and enough pasta water to make it glossy. Finish with torn basil and the burrata.',
    ],
  },
  {
    slug: 'wraps', title: 'Thai Basil Turkey Lettuce Wraps', prep: 15, cook: 10, tags: ['Turkey', 'Quick'],
    description: 'Ten minutes at the stove. Have everything chopped before the pan gets hot.',
    ingredients: [
      [1.5, 'lb', 'Ground Turkey'], [2, 'head', 'Butter Lettuce'], [1, 'bunch', 'Thai Basil'], [4, 'clove', 'Garlic', 'minced'],
      [2, '', 'Shallots', 'sliced'], [2, '', 'Thai Chilies', 'sliced'], [3, 'tbsp', 'Soy Sauce'], [1, 'tbsp', 'Fish Sauce'],
      [1, 'tbsp', 'Brown Sugar'], [2, '', 'Limes'], [1, 'cup', 'Jasmine Rice'],
    ],
    steps: [
      'Start the rice. Stir together the soy sauce, fish sauce and brown sugar.',
      'Heat a little oil in a wide pan over high. Fry the shallots, garlic and chilies for 1 minute.',
      'Add the turkey and break it up. Leave it alone until browned underneath, then stir and cook through, about 6 minutes.',
      'Pour in the sauce and let it reduce until it clings. Off the heat, fold in the basil until it wilts.',
      'Spoon rice and turkey into lettuce cups and finish with lime.',
    ],
  },
  {
    slug: 'quinoa', title: 'Mediterranean Quinoa & Feta Salad', prep: 20, cook: 15, tags: ['Vegetarian', 'Good cold'],
    description: 'Dress the quinoa while it is still warm so it drinks up the lemon. Keeps three days, so make the big batch.',
    ingredients: [
      [1.5, 'cup', 'Quinoa'], [1, '', 'English Cucumber', 'diced'], [1, 'pint', 'Cherry Tomatoes', 'halved'], [1, 'can', 'Chickpeas', 'drained'],
      [6, 'oz', 'Feta', 'in brine'], [0.5, 'cup', 'Kalamata Olives', 'halved'], [0.5, '', 'Red Onion', 'thinly sliced'],
      [2, '', 'Lemons'], [0.25, 'cup', 'Extra Virgin Olive Oil'], [1, 'tsp', 'Dried Oregano'], [0.5, 'bunch', 'Mint'],
    ],
    steps: [
      'Rinse the quinoa and simmer it in 2½ cups salted water for 15 minutes. Cover off the heat for 5, then fluff.',
      'Whisk the juice of both lemons with the oil, oregano and a pinch of salt. Pour half over the warm quinoa.',
      'Soak the onion in cold water for 10 minutes to soften its bite, then drain.',
      'Fold in the cucumber, tomatoes, chickpeas, olives and onion with the rest of the dressing.',
      'Crumble the feta over the top and finish with torn mint.',
    ],
  },
]

const byId = <T extends { id: string }>(rows: T[]): Record<string, T> => Object.fromEntries(rows.map((r) => [r.id, r]))
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

export const defaultMembers = (): Data['members'] => ({
  brian: { id: 'brian', name: 'Brian' },
  laura: { id: 'laura', name: 'Laura' },
})

const defaultStores = (): Data['stores'] =>
  byId(STORES.map(([id, name, order], i) => ({ id, name, order: i, aisleOrder: completeAisleOrder(order) })))

const items = (listId: string, rows: ItemRow[]): Item[] =>
  rows.map(([name, qty, unit, aisle, storeId, price, by, note = '', flag], i) => ({
    id: `${listId}-${slug(name)}`, listId, name, qty, unit, aisle, storeId, note, price,
    urgent: flag === 'urgent', source: '', checked: flag === 'cart', checkedBy: flag === 'cart' ? by : null, addedBy: by, createdAt: i,
  }))

const recipe = (r: RecipeSeed, i: number): Recipe => ({
  id: `s-recipe-${r.slug}`, title: r.title, description: r.description, prep: r.prep, cook: r.cook, servings: 4, tags: r.tags,
  steps: r.steps, createdAt: i,
  ingredients: r.ingredients.map(([qty, unit, name, note = '', aisle], n): Ingredient => ({
    id: `${r.slug}-${n}`, qty, unit, name, note, aisle: aisle ?? guessAisle(name),
  })),
})

function trips(now: Date): Trip[] {
  const tripItems = (rows: ItemRow[], names: string[]): TripItem[] =>
    rows.filter((r) => names.includes(r[0])).map(([name, qty, unit, aisle, storeId, price]) => ({ name, qty, unit, aisle, storeId, price, note: '' }))
  const at = (daysAgo: number, hour: number) => {
    const d = addDays(now, -daysAgo)
    d.setHours(hour, 20, 0, 0)
    return d.getTime()
  }
  const make = (n: number, date: number, listName: string, storeName: string, shopper: MemberId, list: TripItem[]): Trip => ({
    id: `s-trip-${n}`, date, listName, storeName, shopper, items: list,
    total: Math.round(list.reduce((sum, i) => sum + (i.unit === 'oz' ? 1 : i.qty) * (i.price ?? 0), 0) * 100) / 100,
  })
  return [
    make(1, at(6, 10), 'Weekly Groceries', 'Publix', 'laura',
      tripItems(WEEKLY, ['Honeycrisp Apples', 'Sourdough Boule', 'Boneless Chicken Thighs', 'Organic Eggs', 'Cannellini Beans', 'Sparkling Water', 'Lemons'])),
    make(2, at(13, 15), 'Costco Run', 'Costco', 'brian',
      tripItems(COSTCO, ['Paper Towels', 'Whole Bean Coffee', 'Mixed Nuts', 'Frozen Blueberries'])),
  ]
}

export const LIST_WEEKLY = 's-list-weekly'

/** Lists without any sample contents: what "Clear sample data" leaves behind. */
export const defaultLists = (): Data['lists'] => byId([
  { id: LIST_WEEKLY, name: 'Weekly Groceries', order: 0 },
  { id: 's-list-costco', name: 'Costco Run', order: 1 },
  { id: 's-list-target', name: 'Target & Household', order: 2 },
])

export function starterData(now = new Date()): Data {
  const week = weekDates(0, now)
  const meal = (day: number, recipeSlug: string, note = '') =>
    ({ id: week[day], recipeId: recipeSlug && `s-recipe-${recipeSlug}`, note, servings: recipeSlug ? 4 : 0, shopped: false })
  return {
    members: defaultMembers(),
    stores: defaultStores(),
    lists: defaultLists(),
    items: byId([...items(LIST_WEEKLY, WEEKLY), ...items('s-list-costco', COSTCO), ...items('s-list-target', TARGET)]),
    staples: byId(STAPLES.map(([name, qty, unit, aisle, storeId, price, status = 'in']): Staple => (
      { id: `s-staple-${slug(name)}`, name, qty, unit, aisle, storeId, note: '', price, status }))),
    recipes: byId(RECIPES.map(recipe)),
    meals: byId([meal(0, 'soup'), meal(1, 'tacos'), meal(3, 'salmon'), meal(4, '', 'Dinner out'), meal(6, 'rigatoni')]),
    trips: byId(trips(now)),
  }
}
