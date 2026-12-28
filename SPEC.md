# Larder — Shared Household Grocery & Shopping App

## 1. Purpose & Audience
**Larder** is a bespoke, deeply usable, editorial-quality shared shopping list and grocery companion built specifically for **Brian Dickerson** and his wife **Laura Dickerson**.

It should feel like an heirloom consumer app crafted by a small, obsessive design studio — think **Things 3** (clarity, tactile calm, keyboard & touch ergonomics), **NYT Cooking** (editorial warmth, optical serif titles, appetizing restraint), **Kinfolk** (generous breathing room, warm paper tones), and **Aesop** (disciplined typography, muted natural accents, zero gimmicks).

---

## 2. Non-Negotiable Anti-AI-Slop Design Rules
1. **NO dark-mode-first neon gradients** (no purple/indigo/cyan/magenta glows, no mesh gradients, no glassmorphism, no glowing borders).
2. **NO emoji-stuffed headings or decorative emoji clutter** — use crisp, thin-stroke `lucide-react` icons (`strokeWidth={1.6}`) and refined typographic hierarchy.
3. **NO "AI-powered" badges, NO generic SaaS KPI metric cards**, NO bubbly pastel icon circles, NO fake sparkles.
4. **Light mode is the default**, with an optional warm-charcoal **Dark Mode** toggle in Settings (never cold blue-black; use warm espresso/charcoal `#181614` and `#221F1C` with warm parchment ink `#F3EFE6`).

### Color System (CSS Custom Properties)
**Light Theme (Default)**
- Canvas background: `#FAF8F4` (warm linen)
- Secondary surface / sidebar / subtle wells: `#F3EFE6` (alabaster)
- Elevated card / sheet surface: `#FFFFFF` (crisp paper)
- Hairline borders: `#E6E0D5` (warm stone hairline), stronger `#D6CEC0`
- Primary ink: `#1E1C19` (deep espresso charcoal)
- Secondary ink: `#6B655C` (warm stone)
- Muted ink: `#9A9388`
- Primary accent: `#2B593F` (deep botanical forest sage), hover `#224732`, soft tint `#EDF3EF`
- Secondary accent (urgent / low stock): `#C45D3B` (warm terracotta), soft tint `#FBF0EC`
- Tertiary accent (favorites / staples): `#C88A24` (muted ochre), soft tint `#FBF5E8`
- Aisle markers: 12 muted, natural editorial dot colors (sage, olive, sienna, terracotta, slate, ochre, plum-taupe, eucalyptus, clay, moss, umber, warm gray) — subtle 7px–8px dots or thin left accents, never loud neon pills.

**Dark Theme (Optional)**
- Canvas: `#171513`, Secondary: `#1F1C19`, Elevated: `#26231F`, Hairline: `#36312B`
- Primary ink: `#F4F0E8`, Secondary: `#ADA599`, Muted: `#7C756B`
- Primary accent: `#5E9C77` (soft botanical sage), hover `#6FB089`, soft tint `#213329`
- Terracotta: `#DF7B5A`, Ochre: `#DFA544`

### Typography
Load Google Fonts in `index.html`:
- **Display / Editorial Serif**: `Newsreader` (optical size, weights 400, 500, 600, regular & italic) — used for the app wordmark (*Larder*), active list titles, view headings, recipe titles, and gentle empty states.
- **UI Sans**: `Plus Jakarta Sans` (weights 400, 500, 600, 700) — used for all controls, item rows, quantities, filters, drawers, and navigation.
- Use `tabular-nums` for all prices, item counts, and progress totals.

### Craft & Tactile Micro-Interactions
- Custom circular/rounded-square tactile checkboxes with smooth animated check stroke, subtle row fade, and crisp strikethrough before moving gently into the collapsible **In Cart** section.
- Every destructive action or check-off batch provides a clean bottom **Undo Toast** (5s duration).
- Minimum **44px touch targets** on mobile, generous padding, clean focus rings (`#2B593F`), and keyboard shortcuts on desktop (`/` focuses Quick-Add, `Escape` closes drawers/modals, `Enter` adds item).

---

## 3. Navigation & Layout Architecture
- **Desktop (`>= 1024px`)**:
  - Left rail (`260px`, `#F3EFE6`): *Larder* editorial wordmark, active household switcher pill (**Brian** / **Laura**), live sync status badge + "Invite" button, **Lists** section (Weekly Groceries, Costco Run, Target & Household, + New List), primary navigation (**Shop Lists**, **Usual Staples**, **Meals & Recipes**, **Trip History**), and bottom **Settings** + **Theme** toggle.
  - Main reading/working column (max-width `860px`, centered with generous breathing room): Active list header (serif title, item count & estimated total, store filter pills, **Shop Mode** button, Copy/Print menu), **Smart Quick-Add Bar**, aisle-grouped item list, and collapsible **In Cart** section.
  - Right-side slide-over **Item Detail Drawer** when clicking any item row (doesn't clutter the list).
- **Mobile (`< 1024px`)**:
  - Clean sticky top bar with list selector dropdown, active shopper initial toggle (B / L), sync dot, and **Shop Mode** pill.
  - Bottom tab bar (4 clean tabs: **List**, **Staples**, **Meals**, **More** [History/Settings/Sync]) with safe-area padding.
  - Bottom sheet for Item Detail editing and Invite modal.

---

## 4. Core Features (Comprehensive & Fully Functional)

### A. Shared Household & Real Cross-Device Sync
- Pre-configured household members: **Brian** (initial `B`, forest sage badge) and **Laura** (initial `L`, warm terracotta badge). Editable names in Settings.
- One-tap active shopper toggle ("Shopping as Brian" / "Shopping as Laura"). Every item subtly records `addedBy` and `checkedBy` (shown as a tiny refined initial tag on hover/detail and subtle indicator on the row).
- **Real Live Sync via `ntfy.sh` (zero account required, CORS `*` verified)**:
  - Each household has a random unguessable room ID (e.g. `larder-<16 random lowercase alphanumeric chars>`) stored in `localStorage`, plus a unique `clientId` per browser.
  - Topic URL: `https://ntfy.sh/larder-sync-<roomId>`.
  - **Delta Operations + Chunked Snapshots**:
    - Every state mutation publishes a small JSON operation (`< 1.5 KB`) with `{ opId, clientId, ts, type, payload }` via `POST https://ntfy.sh/larder-sync-<roomId>`.
    - Because `ntfy.sh` text messages cap around 4 KB, full-state sync (used when a new device joins or requests catch-up) splits the JSON state into chunks of `<= 2500` chars each (`{ type: 'snapshot-chunk', batchId, index, total, data, ts, clientId }`).
    - On mount / room join:
      1. Poll `GET https://ntfy.sh/larder-sync-<roomId>/json?poll=1&since=all` (NDJSON lines) to catch up on any missed ops or snapshot chunks.
      2. Open an `EventSource('https://ntfy.sh/larder-sync-<roomId>/sse')` for instant real-time updates (with automatic exponential backoff reconnect and fallback polling on window focus).
    - When a new device joins via Invite Link, it broadcasts a `sync-request` op; any active peer responds with chunked snapshot so the new device immediately gets the household's exact current state. Also, clicking "Push Full Sync" in the Sync modal (and automatically when opening the Invite modal!) publishes a fresh chunked snapshot immediately so even if Brian closes his browser before Laura opens the link, Laura's browser pulls the chunked snapshot from `since=all`!
    - Offline queue: if `navigator.onLine === false` or a POST fails, ops queue in `localStorage` and flush automatically when back online.
  - **Invite Laura Modal**:
    - Generates a real scannable QR code using the `qrcode` npm package.
    - Displays a one-tap **Copy Invite Link** button: `<origin><base>?join=<roomId>&as=Laura` (or `&as=Brian` depending on who is inviting).
    - Opening a `?join=...` URL automatically joins the room, sets active shopper to the `as` param, cleans the query params from the URL via `history.replaceState`, triggers a sync pull, and shows a welcoming confirmation toast ("Joined shared household as Laura").
    - Also includes a manual "Join Existing Household Code" input, plus JSON Export/Import backup in Settings.
  - **Honest Sync Status Indicator**:
    - `Synced` (green dot) when connected to SSE and synced with a shared room
    - `Syncing…` when pushing/pulling
    - `Offline — saved locally` when offline or queued
    - `Local only — invite to sync` before a room has been shared (or if user toggles sync off)

### B. Smart Shopping Lists, Stores & Aisles
- **Multiple Lists**:
  - Pre-loaded with *Weekly Groceries* (default, inhabited with ~14 realistic starter items across aisles), *Costco Run* (~6 realistic items), and *Target & Household* (~5 realistic items).
  - Create new list, rename, duplicate, archive/delete list.
- **Store Tags & Filtering**:
  - Default stores: *Any Store*, *Publix*, *Costco*, *Trader Joe's*, *Whole Foods*, *Target*, *Walmart*. Users can add/remove custom stores in Settings.
  - One-tap store filter pills at the top of the list (only showing stores relevant to the active list + "All Stores", with item counts).
- **Smart Quick-Add Bar**:
  - Single-line natural language parser:
    - `2 lb honeycrisp apples @ Costco` -> qty: `2`, unit: `lb`, name: `Honeycrisp Apples`, store: `Costco`, aisle: `Produce`
    - `3x oat milk - unsweetened` -> qty: `3`, unit: ``, name: `Oat Milk`, note: `unsweetened`, aisle: `Dairy & Eggs`
    - `1 dozen organic eggs $6.99 !` -> qty: `1`, unit: `dozen`, name: `Organic Eggs`, price: `6.99`, urgent: `true`, aisle: `Dairy & Eggs`
  - Built-in dictionary of 180+ common grocery & household items for instant automatic aisle assignment.
  - Live subtle preview chips beneath the input showing parsed quantity, store, price, and aisle as you type, plus instant autocomplete suggestions from Staples and past items.
- **12 Grocery Aisles + Custom Store Aisle Order**:
  - Produce, Bakery, Meat & Seafood, Dairy & Eggs, Deli & Prepared, Pantry & Dry Goods, Frozen, Beverages, Snacks, Household & Paper, Personal Care, Other.
  - Each store can have its own custom aisle walk-order (editable via crisp Up/Down reorder buttons in Settings -> Store Aisle Order). When filtering by a specific store (or in Shop Mode for that store), aisles sort in that store's exact walk order.
- **Rich Item Detail Drawer**:
  - Click any item to edit: Name, Quantity & Unit stepper (`each`, `lb`, `oz`, `pkg`, `bag`, `box`, `bottle`, `can`, `bunch`, `dozen`, `gal`), Aisle, Store, Brand / Notes, Estimated Price, Priority/Urgent toggle, "Save to Usual Staples" button, and Delete.
  - Live estimated subtotal for remaining items + in-cart items shown unobtrusively in the list header.

### C. In-Store Shop Mode
- One-tap **Shop Mode** toggle in the list header.
- Transforms the view into a calm, distraction-free, high-contrast, large-touch-target shopping view:
  - Sleek progress bar at top: e.g. *"8 of 14 in cart · ~$84.50 est."*
  - Store selector pill right at the top (so you can lock onto *Publix* or *Costco* and walk their custom aisle order).
  - Hides sidebar, quick-add clutter (keeps a compact "+ Quick item" button), and edit icons — tapping anywhere on a row smoothly checks it off with a satisfying transition.
  - Collapsible **In Cart** tray at the bottom with a prominent **"Finish Trip & Clear Cart"** button that saves a snapshot of the purchased items to **Trip History** (date, store, shopper, item count, estimated total) and clears checked items.

### D. Usual Staples & Pantry Restock
- Dedicated **Usual Staples** tab grouped cleanly by aisle, pre-populated with ~28 realistic everyday staples (Organic Pasture-Raised Eggs, Sourdough Boule, Hass Avocados, Whole Bean Coffee, Extra Virgin Olive Oil, Organic Baby Spinach, Greek Yogurt, Paper Towels, Dishwasher Pods, etc.).
- Each staple tracks household stock status: **In Stock**, **Running Low**, or **Out** (segmented subtle pill or cycle tap).
- One-tap **"+ Add to List"** / **"On List ✓"** button that adds/removes the staple from the currently active shopping list.
- **"Restock Low & Out"** one-click batch button that adds every staple marked *Running Low* or *Out* to the active list (skipping any already on the list).
- Ability to add new custom staples, edit default quantity/store/aisle, or delete staples.

### E. Meal Planner & Recipe Box
- Dedicated **Meals** tab with two clean sub-views (or split editorial layout):
  1. **This Week's Dinners (Mon–Sun)**: Clean 7-day editorial schedule. Tap any day to assign a recipe from the Recipe Box or type a quick meal note (e.g., *"Leftovers"*, *"Dinner out"*). One-tap **"Add Week's Ingredients"** button.
  2. **Recipe Box**: Pre-loaded with **7 appetizing, realistic, well-written starter recipes**:
     - *Sheet-Pan Lemon Herb Salmon & Broccolini*
     - *Weeknight Crispy Chicken Tacos*
     - *Creamy Tuscan White Bean & Kale Soup*
     - *Seared Steak Bowls with Chimichurri*
     - *Roasted Garlic & Cherry Tomato Rigatoni*
     - *Thai Basil Turkey Lettuce Wraps*
     - *Mediterranean Quinoa & Feta Salad*
  - Each recipe card opens a clean editorial Recipe Detail modal/drawer with:
    - Prep/cook time, tags, **Serving Size Scaler** (`2`, `4`, `6` servings — dynamically scales ingredient quantities with clean fractions like `1½`, `½`, `¼`).
    - Ingredient checklist showing which items are **already on your list** or **In Stock in Staples**, so you can uncheck anything you already have at home.
    - One-tap **"Add Selected to List"** with **smart deduplication & quantity merging** (e.g., if `1 lb Chicken Thighs` is already on the list and you add `1 lb Chicken Thighs`, it merges to `2 lb`).
  - **Create New Recipe** modal with a **"Paste Ingredient List"** textarea that automatically parses multi-line pasted ingredients (`2 tbsp olive oil`, `1.5 lb salmon fillets`, etc.) into structured ingredients with auto-assigned aisles!

### F. Trip History, Share & Settings
- **Trip History** tab: Clean chronological ledger of completed shopping trips (date, store, shopper, item count, est. total) with expandable item list and one-tap **"Re-add all to list"** or individual item re-add.
- **Share & Print**:
  - One-tap **"Copy as Text"** (formatted cleanly by aisle with checkboxes for texting).
  - Clean **Print View** (`@media print` stylesheet that prints a crisp, ink-friendly paper checklist).
- **Settings**:
  - Household member names (Brian & Laura)
  - Store management & **Per-Store Aisle Order** customizer
  - Sync & Household Room settings (view/copy room code, join another room, push full sync)
  - Appearance (Warm Linen Light / Warm Charcoal Dark)
  - Data management: Export JSON backup, Import JSON backup, **"Clear Sample Data"** (starts fresh with empty lists while keeping stores & aisles), and "Reset to Starter Data".

---

## 5. PWA & Deployment Configuration
- `vite.config.ts` MUST use `base: '/grocery-app/'` so all assets, manifest, and icons load cleanly on GitHub Pages at `https://mountaiinbliss.github.io/grocery-app/`.
- Include `public/manifest.webmanifest`, `public/icon.svg`, `public/apple-touch-icon.svg` (clean botanical/editorial Larder monogram in forest sage `#2B593F` on warm linen `#FAF8F4`), and proper `<meta name="theme-color" content="#FAF8F4">`, `apple-mobile-web-app-capable`, and viewport tags in `index.html`.
- Zero TypeScript errors (`npx tsc --noEmit`) and clean production build (`npm run build`).