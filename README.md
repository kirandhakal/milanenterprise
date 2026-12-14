# Milan Enterprise

## Run locally

Use Node.js 20.9 or newer and npm. Install with `npm ci`. Run `npm run dev` and open the URL printed by Next.js. The application uses no API keys, CDNs or external services.

## Shop

Choose a trolley, a basket, free walk, guided shopping or Quick Shop. Plan a shopping list before entering or while exploring. The map and product pin buttons guide you to the shelves. Moving manually cancels the current route. The basket holds up to 15 units and 12 kg by default.

- Walk with WASD, hold Shift to move faster, drag to look around, or use the arrow keys. On touchscreens use the joystick and drag.
- Click, right-click or press E to inspect a product. Rotate by dragging or pressing R. Use the wheel or pinch to zoom. F adds the selected quantity. Q returns it.
- Press / to search, C for the cart, M for the map and Escape to pause or close a panel. Try “Where can I find milk?”, “offers” or “cheapest cooking oil”.
- Change your shopping mode from the bottom left. The same menu parks or retrieves a trolley.
- Open the cart to choose a counter, or press Checkout to use the current counter. Watch the scans or skip them. Cash defaults to exact change. Print or download the receipt before exiting, or reopen it from history.
- Sound starts muted. Settings control audio levels, camera sensitivity, simulated clock speed, reduced motion, other customers and graphics quality. Quick Shop works without WebGL.

## Configuration

Next.js reads the following files under `data/store/` on each page request. Refresh after edits. The server validates configuration with Zod in `lib/repository.ts`. Keep IDs stable and edit related files together.

| File | Contents |
| --- | --- |
| products.json | SKU ID, descriptions, label data, selling price in rupees, procedural geometry, physical properties and shelf placement |
| categories.json and departments.json | Search terms, map, department colors and signage |
| shelves.json | Position in meters, dimensions, department and fixture style. Rows 0 through 3 run bottom to top. Columns sort products within the row. Each side repeats the configured display quantity. |
| store-layout.json | Room dimensions, entrance, exit, customer service and counters. X increases rightward and Z increases toward the entrance. |
| offers.json | Original unit price for each discounted product. The catalog price is the current selling price. |
| inventory.json | Per-SKU limits for this simulated order |
| tax-settings.json | Percentage added after discounts. Default zero is a simulation setting. |
| store-settings.json | Currency label, opening hours, timezone, customer count and basket limits |
| payment-methods.json | Simulated tender choices |

To add a product, use a unique lowercase slug, barcode and existing shelf, category and geometry. Add its stock under the same ID. An optional matching WebP in `public/images/products` supplies a thumbnail. For new departments add a category, department, shelves and products, then run the route tests. A currency change only affects formatting. Replace the numeric price data when changing currencies.

## Verification and deployment

- `npm test` exercises catalog integrity, navigation clearance, prices, tax, inventory limits and cash payments.
- With a running server, run `npx playwright install chromium` once, then `npm run test:browser`. Set CHROME_PATH to use an installed browser and STORE_URL if the server is not at http://localhost:3000.
- Run `npm run build`, then `npm start`. Deploy on a Node host with the data directory, public assets and Next.js production output. A static export would omit the server-side catalog reader.

## Scope

This is a local shopping simulation. The cart, list, budget, preferences and last 50 receipt snapshots are browser-local. Prices convert to integer paisa before billing. The payment adapter in `lib/payment.ts` simulates transactions and sends no payment information. No real orders, reservations, shared stock or external AI are connected.

The entrance uses a layered storefront photograph. Inside, the room, fixtures, stock, characters and carriers use procedural geometry. Shelf models switch to lower-detail displays at distance. Rapier simulates up to 36 visible items in carrier space. The complete cart drives billing independently. Walking and routing share obstacle bounds. NPC behavior, sounds and packaging are illustrative. High graphics settings can be expensive on software WebGL.

## Price references

These are sample retail prices from Nepal. The packaging is illustrative. Comparable sizes and multipacks are priced proportionally.

- [Falfruit](https://falfruitnepal.com/) and [Kathmandu Organics](https://www.kathmanduorganics.com/fruits) for fruit
- [Signature Bakery](https://signaturekathmandu.wixsite.com/bakery/menus) for baked goods
- [Nava Durga Dairy](https://navadurgadairy.com.np/pricelist) for dairy and water
- [Madira Cloud](https://madiracloud.com/drinks/cold-drinks) and [Vhandar](https://www.vhandar.com/brand/real) for soda and juice
- [Daraz chips](https://www.daraz.com.np/tag/snack-lays/), [Daraz biscuits](https://www.daraz.com.np/biscuits-cookies/) and [Vhandar cookies](https://www.vhandar.com/brand/nebico) for snacks

Additional reference listings include [tea](https://www.vhandar.com/category/tea-coffee-health-drink/tea), [personal care](https://www.vhandar.com/brand/dove), [home cleaning](https://www.vhandar.com/category/cleaning-essentials), and [instant foods](https://www.vhandar.com/category/packaged-instant-food). Prices marked with * are estimates. All offers, stock, dates, ratings, origins, nutritional values and barcodes are demonstration data. See [asset credits](ASSET_CREDITS.md).
