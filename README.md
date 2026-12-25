<<<<<<< HEAD
# Clothing Store

A Next.js App Router storefront with an animated FIELD DAY collection, try-on
story, lookbook, drop gallery, product catalogue, reviews, and responsive
shopping bag.

## Requirements

- Node.js 20.9 or later
- npm

## Install and run

```bash
npm install
npm run dev
```

Open the local URL printed by Next.js (usually [http://localhost:3000](http://localhost:3000)).
If that port is already in use, Next.js selects another available port.

Product photography is requested from `smartduke.studio`, so the images need
an internet connection. The checkout button is a placeholder and does not
process payments.

## Product details and policies

Product details and the product image gallery load from the OneVibe Django API.
Apply its migrations before starting the backend so the product detail fields
and default shipping/return policies are available:

```bash
cd ../OneVibe
./one_vibe_venv/bin/python manage.py migrate
```

Edit product specifications and store policies in Django admin. The public
policy endpoint is `GET /api/store-policy/`.

## Useful commands

```bash
npm run lint    # Check source files
npm run build   # Create a production build
npm start       # Serve the production build
```

## Project layout

```text
src/
  app/
    globals.css       # Storefront styles and responsive layouts
    layout.tsx        # Root layout, fonts, and metadata
    page.tsx          # Storefront composition
  components/
    Bag.tsx           # Shopping bag drawer
    Header.tsx        # Navigation and mobile menu
    Show.tsx          # Animated collection and product interactions
    CollectionSections.tsx # Try-on, lookbook, shop, reviews, and drop sections
    Store.tsx         # Shared cart, product, and scroll state
  data/
    products.ts       # Product catalogue and storefront content
  lib/
    asset.ts          # Remote asset URL helper
```

The remote image host is allow-listed in `next.config.ts` for Next.js image
optimization. `gsap` and `lenis` power the animation and smooth scrolling.
# backend_pacific
# pacific_web
=======
# backend_pacific
# backend_pacific
>>>>>>> a75b9b348bbb019e2065a487ae23edef7adfe477
