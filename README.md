# Milan Enterprise

Use Node 20.9 or newer. Run `npm ci`, then `npm run dev` and open the URL printed by Next.js.
Run `npm test` to validate the catalog and `npm run build` for production.

Click a + to inspect a product. Drag the product to rotate it, then add it to the basket or trolley. Drag the aisle or use A/D to look around. Click the floor arrows or use W/S to step through departments. Escape resets the view and / opens search.

## Store data

Edit `data/store/products.json` and rebuild. A price is in whole Nepalese rupees per listed unit. The x and y coordinates are percentages from the image’s top left. The portrait array gives the same coordinates for taller screens. Keep IDs stable since the browser cart and 3D models use them. The clock uses Asia/Kathmandu. Checkout is a local simulation with no server orders or payments.

These are sample retail prices from Nepal. The packaging is illustrative. Comparable sizes and multipacks are priced proportionally.

- [Falfruit](https://falfruitnepal.com/) and [Kathmandu Organics](https://www.kathmanduorganics.com/fruits) for fruit
- [Signature Bakery](https://signaturekathmandu.wixsite.com/bakery/menus) for baked goods
- [Nava Durga Dairy](https://navadurgadairy.com.np/pricelist) for dairy and water
- [Madira Cloud](https://madiracloud.com/drinks/cold-drinks) and [Vhandar](https://www.vhandar.com/brand/real) for soda and juice
- [Daraz chips](https://www.daraz.com.np/tag/snack-lays/), [Daraz biscuits](https://www.daraz.com.np/biscuits-cookies/) and [Vhandar cookies](https://www.vhandar.com/brand/nebico) for snacks

## Rendering

The Next.js App Router loads the store from `features/Store`. Tailwind CSS styles the controls. Three.js projects each interior onto an aisle mesh and renders the carrier, groceries and product viewer. GSAP animates the camera and drives the gravity and bounce simulation. Movement is constrained to each photographed perspective. For performance, the carrier shows up to 12 representative models with up to two per product. The bill always uses full quantities. The catalog and bill work without WebGL.
