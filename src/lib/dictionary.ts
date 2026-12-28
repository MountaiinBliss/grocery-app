import type { AisleId } from './aisles.ts'

/** Common grocery and household items, singular, grouped by where they live. */
const ENTRIES: Record<Exclude<AisleId, 'other'>, string> = {
  produce: `apple, honeycrisp apple, banana, orange, clementine, mandarin, grapefruit, lemon, lime, avocado, tomato,
    cherry tomato, grape tomato, roma tomato, potato, sweet potato, russet potato, onion, red onion, yellow onion,
    green onion, scallion, shallot, garlic, ginger, carrot, celery, cucumber, bell pepper, red pepper, green pepper,
    jalapeno, serrano, thai chili, broccoli, broccolini, cauliflower, spinach, baby spinach, kale, lacinato kale,
    arugula, romaine, lettuce, butter lettuce, bibb lettuce, iceberg, spring mix, salad mix, cabbage, coleslaw mix,
    bok choy, brussels sprout, asparagus, green bean, snap pea, snow pea, zucchini, squash, butternut squash, eggplant,
    mushroom, corn on the cob, beet, radish, turnip, parsnip, leek, fennel, artichoke, okra, strawberry, blueberry,
    raspberry, blackberry, berry, grape, cherry, peach, plum, nectarine, pear, mango, pineapple, melon, watermelon,
    cantaloupe, kiwi, pomegranate, papaya, fig, basil, thai basil, cilantro, parsley, mint, dill, rosemary, thyme,
    sage, chive, fresh herb, bean sprout, lemongrass, fruit, vegetable, flowers`,
  bakery: `bread, sourdough, sourdough boule, baguette, bagel, english muffin, muffin, croissant, dinner roll, hamburger bun,
    hot dog bun, brioche, brioche bun, pita, naan, tortilla, corn tortilla, flour tortilla, wrap, ciabatta, focaccia,
    cake, cupcake, donut, scone, danish, pie, bun`,
  meat: `chicken, chicken breast, chicken thigh, chicken wing, chicken drumstick, ground chicken,
    whole chicken, turkey, ground turkey, turkey breast, beef, ground beef, steak, flank steak, skirt steak, ribeye,
    sirloin, new york strip, filet mignon, chuck roast, brisket, stew meat, pork, pork chop, pork tenderloin,
    pork shoulder, ground pork, rib, bacon, sausage, italian sausage, bratwurst, hot dog, ham, lamb, salmon,
    salmon fillet, tuna steak, cod, tilapia, halibut, mahi mahi, shrimp, scallop, crab, lobster, mussel, clam, fish`,
  dairy: `milk, whole milk, oat milk, almond milk, soy milk, coconut milk beverage, half and half, heavy cream,
    whipping cream, creamer, coffee creamer, egg, egg white, butter, unsalted butter, margarine, yogurt, greek yogurt,
    skyr, kefir, cheese, cheddar, shredded cheese, mozzarella, fresh mozzarella, parmesan, parmigiano, pecorino, feta,
    goat cheese, blue cheese, brie, gouda, swiss cheese, provolone, pepper jack, monterey jack, cotija, ricotta,
    cottage cheese, cream cheese, sour cream, creme fraiche, string cheese, cookie dough, orange juice, tofu`,
  deli: `deli turkey, deli ham, sliced turkey, sliced ham, salami, prosciutto, pepperoni, roast beef, hummus, guacamole,
    fresh salsa, rotisserie chicken, potato salad, macaroni salad, coleslaw, olive bar, sushi, pimento cheese, tzatziki,
    fresh pasta, prepared meal, soup of the day, tapenade`,
  pantry: `flour, all-purpose flour, bread flour, almond flour, sugar, brown sugar, powdered sugar, baking soda,
    baking powder, yeast, vanilla extract, cocoa powder, chocolate chip, cornstarch, honey, maple syrup, molasses, salt,
    kosher salt, sea salt, pepper, black pepper, peppercorn, cinnamon, cumin, paprika, smoked paprika, oregano,
    dried oregano, chili powder, red pepper flake, garlic powder, onion powder, bay leaf, turmeric, curry powder,
    italian seasoning, taco seasoning, spice, olive oil, extra virgin olive oil, vegetable oil, canola oil, avocado oil,
    coconut oil, sesame oil, cooking spray, vinegar, balsamic vinegar, red wine vinegar, apple cider vinegar,
    rice vinegar, soy sauce, tamari, fish sauce, oyster sauce, hoisin, worcestershire, hot sauce, sriracha, ketchup,
    mustard, dijon mustard, mayonnaise, mayo, relish, bbq sauce, barbecue sauce, salad dressing, ranch, pasta,
    spaghetti, penne, rigatoni, linguine, macaroni, mac and cheese, noodle, ramen, rice noodle, rice, jasmine rice,
    basmati rice, brown rice, arborio rice, quinoa, couscous, farro, lentil, chickpea, bean, black bean, white bean,
    cannellini bean, kidney bean, pinto bean, refried bean, canned tomato, crushed tomato, diced tomato, tomato paste,
    tomato sauce, pasta sauce, marinara, pesto, broth, chicken broth, vegetable broth, beef broth, stock, chicken stock,
    soup, coconut milk, canned tuna, tuna, anchovy, sardine, sun-dried tomato, roasted red pepper, caper, olive,
    kalamata olive, pickle, artichoke heart, green chile, peanut butter, almond butter, jam, jelly, nutella, cereal,
    granola, oatmeal, oat, rolled oat, pancake mix, breadcrumb, panko, crouton, stuffing, raisin, dried cranberry,
    canned corn, evaporated milk, condensed milk, sesame seed, chia seed, flaxseed, salsa, enchilada sauce, taco shell,
    applesauce, baby food, pine nut, sliced almond`,
  frozen: `ice cream, frozen pizza, pizza, frozen vegetable, frozen fruit, frozen berry, frozen pea, pea, edamame, popsicle,
    frozen waffle, waffle, french fry, tater tot, frozen shrimp, frozen dumpling, dumpling, potsticker, gelato, sorbet,
    veggie burger, chicken nugget, frozen burrito, pie crust, puff pastry, ice, frozen corn, frozen spinach`,
  beverages: `water, sparkling water, seltzer, la croix, club soda, tonic water, soda, coke, diet coke, pepsi, sprite,
    ginger ale, ginger beer, juice, apple juice, cranberry juice, lemonade, iced tea, tea, green tea, coffee,
    whole bean coffee, ground coffee, coffee pod, k-cup, cold brew, espresso, beer, wine, red wine, white wine, rose,
    kombucha, gatorade, sports drink, energy drink, coconut water, hot chocolate, protein shake, electrolyte`,
  snacks: `chip, potato chip, tortilla chip, pita chip, cracker, pretzel, popcorn, cookie, granola bar, protein bar,
    trail mix, nut, almond, cashew, pistachio, walnut, pecan, peanut, mixed nut, candy, chocolate, dark chocolate, gum,
    fruit snack, beef jerky, jerky, rice cake, goldfish, animal cracker, marshmallow, dried mango, seaweed snack,
    graham cracker, brownie`,
  household: `paper towel, toilet paper, napkin, tissue, facial tissue, trash bag, garbage bag, recycling bag, dish soap,
    dishwasher pod, dishwasher detergent, rinse aid, laundry detergent, laundry pod, fabric softener, dryer sheet, bleach,
    all-purpose cleaner, glass cleaner, disinfecting wipe, sponge, scrub brush, aluminum foil, foil, plastic wrap,
    parchment paper, wax paper, ziploc bag, sandwich bag, freezer bag, storage bag, paper plate, paper cup, plastic cup,
    light bulb, battery, candle, air freshener, coffee filter, broom, mop, swiffer, vacuum bag, stain remover, matches,
    hand soap refill, rubber glove, charcoal`,
  personal: `shampoo, conditioner, body wash, bar soap, soap, hand soap, hand sanitizer, lotion, body lotion, sunscreen,
    deodorant, toothpaste, toothbrush, floss, mouthwash, razor, shaving cream, cotton ball, cotton swab, q-tip,
    face wash, moisturizer, lip balm, makeup remover, tampon, pad, band-aid, bandage, ibuprofen, advil, tylenol,
    aspirin, vitamin, multivitamin, allergy medicine, cough drop, cold medicine, antacid, contact solution, hair tie,
    hairspray, hair gel, diaper, baby wipe, melatonin`,
}

/** Phrases that belong in "Other" even though they contain a food word. */
const OTHER = 'dog food, cat food, dog treat, cat treat, cat litter, pet food, bird seed, gift card, greeting card, birthday card'

const IRREGULAR: Record<string, string> = {
  leaves: 'leaf', loaves: 'loaf', halves: 'half', potatoes: 'potato', tomatoes: 'tomato', mangoes: 'mango',
  fries: 'fry', matches: 'matches', flowers: 'flowers', hummus: 'hummus', asparagus: 'asparagus', couscous: 'couscous',
  molasses: 'molasses', swiss: 'swiss', brussels: 'brussels', cookies: 'cookie', brownies: 'brownie',
  smoothies: 'smoothie', pies: 'pie', veggies: 'veggie', lemongrass: 'lemongrass', citrus: 'citrus', gas: 'gas',
}

export function singular(word: string): string {
  if (Object.hasOwn(IRREGULAR, word)) return IRREGULAR[word]
  if (word.length <= 3 || /(ss|us|is)$/.test(word)) return word
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y'
  if (/(ch|sh|x|ss|zz)es$/.test(word)) return word.slice(0, -2)
  return word.endsWith('s') ? word.slice(0, -1) : word
}

/** Lowercased, accent-free, singular form used for matching and merging. */
export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ'’.]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9%/-]+/g, ' ')
    .trim()
    .split(' ')
    .map(singular)
    .join(' ')
}

const DICTIONARY = new Map<string, AisleId>()
for (const [aisle, words] of [...Object.entries(ENTRIES), ['other', OTHER]] as [AisleId, string][]) {
  for (const w of words.split(',')) DICTIONARY.set(normalizeName(w), aisle)
}
export const DICTIONARY_SIZE = DICTIONARY.size

/**
 * Longest known phrase wins; on a tie, the later one, because English puts the
 * head noun last ("lemon chicken" is chicken).
 */
export function guessAisle(name: string): AisleId {
  const words = normalizeName(name).split(' ')
  const exact = DICTIONARY.get(words.join(' '))
  if (exact) return exact
  if (words[0] === 'frozen') return 'frozen'
  for (let len = Math.min(4, words.length); len > 0; len--) {
    for (let i = words.length - len; i >= 0; i--) {
      const hit = DICTIONARY.get(words.slice(i, i + len).join(' '))
      if (hit) return hit
    }
  }
  // Berries the list above doesn't name: gooseberry, boysenberry.
  if (/berry$/.test(words[words.length - 1])) return 'produce'
  return 'other'
}
