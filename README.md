<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="img/logo-dark.png" />
    <img src="img/logo-light.png" alt="KREEZZ" width="320" />
  </picture>
</p>

<h3 align="center">Heavyweight streetwear from Egypt — Drop 01</h3>

<p align="center">
  <a href="https://adhammano17hossam-alt.github.io/"><img src="https://img.shields.io/badge/Live%20Store-adhammano17hossam--alt.github.io-e1062c?style=for-the-badge&logo=githubpages&logoColor=white" alt="Live store" /></a>
  <a href="https://adhammano17hossam-alt.github.io/track.html"><img src="https://img.shields.io/badge/Track-Order-16a34a?style=for-the-badge" alt="Track order" /></a>
  <a href="https://adhammano17hossam-alt.github.io/policies.html"><img src="https://img.shields.io/badge/Shipping%20%26%20Returns-Policy-181717?style=for-the-badge" alt="Shipping and returns" /></a>
</p>

![KREEZZ — Heavyweight Streetwear, Drop 01](img/og-cover.jpg)

## About

**KREEZZ** is a limited-drop heavyweight streetwear brand from Egypt. This repository hosts the public site for **Drop 01**: the customer storefront, order tracking, store policies, and the staff dashboards behind the brand.

Everything runs as a fast static site — HTML, CSS and vanilla JavaScript — with Supabase as the backend for auth, data and order processing. No frameworks, no build step.

## Live pages

| Page | Link | Access |
| --- | --- | --- |
| Storefront | [adhammano17hossam-alt.github.io](https://adhammano17hossam-alt.github.io/) | Public |
| Track order | [track.html](https://adhammano17hossam-alt.github.io/track.html) | Public |
| Shipping & returns | [policies.html](https://adhammano17hossam-alt.github.io/policies.html) | Public |
| Admin dashboard | [admin.html](https://adhammano17hossam-alt.github.io/admin.html) | Staff — `admin` role |
| Courier dashboard | [courier.html](https://adhammano17hossam-alt.github.io/courier.html) | Couriers — `courier` role |

## What's inside

### Storefront (`index.html`)

- **Drop 01 catalog** — products, prices, sizes and stock synced from Supabase, with a built-in fallback catalog if the network is unavailable.
- **Cart & checkout** — size selection, quick add, a cart saved on the customer's device, and order confirmation through a Supabase Edge Function protected by Cloudflare Turnstile.
- **Simple payments** — fixed 60 EGP shipping paid upfront via e-wallet transfer; the product total is cash on delivery. InstaPay is coming soon.
- **Order tracking** — customers track an order with the order ID and phone number.
- **Kreezza** — a fully local Egyptian Arabic styling chat that recommends real pieces, builds complete looks and can add them to the cart.
- **Policies** — shipping, returns and exchange terms on a dedicated page.
- **Design** — dark and light themes, responsive layout, RTL Arabic content, reduced-motion support and lightweight 3D touches, all in pure CSS and JS.

### Admin dashboard (`admin.html`)

- Supabase Auth sign-in with role-based access (`admin`).
- Order pipeline, transfer status, and a delivery and collection overview.
- Product, price, visibility and stock management.
- CSV export and activity log.

### Courier dashboard (`courier.html`)

- Separate role-based access for couriers (`courier`).
- Pick up new orders, mark them out for delivery, record collected cash or e-wallet amounts, and mark deliveries or failed attempts.

### Order security

- Public orders go through the `create-order` Edge Function: Turnstile verification, server-side re-validation of products, prices and stock, and atomic stock decrement.
- Row Level Security and database triggers restrict what each role can read or change.
- Rate limiting per IP and phone number.

## Tech stack

<p>
  <img alt="HTML5" src="https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white" />
  <img alt="CSS" src="https://img.shields.io/badge/CSS-1572B6?style=flat-square&logo=css&logoColor=white" />
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
  <img alt="Cloudflare Turnstile" src="https://img.shields.io/badge/Cloudflare%20Turnstile-F38020?style=flat-square&logo=cloudflare&logoColor=white" />
  <img alt="GitHub Pages" src="https://img.shields.io/badge/GitHub%20Pages-181717?style=flat-square&logo=github&logoColor=white" />
</p>

## Project structure

| File | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Storefront: catalog, cart, checkout, 3D touches, theme and motion preferences |
| `kreezz-bot.js`, `kreezz-bot.css` | Kreezza — local Egyptian Arabic styling chat (shared across storefront, policies and tracking) |
| `track.html`, `track.js` | Order tracking page |
| `policies.html`, `info.css` | Shipping, returns and privacy policies |
| `admin.html`, `admin.css`, `admin.js` | Admin dashboard |
| `courier.html`, `courier.js` | Courier dashboard |
| `supabase-client.js` | Supabase client and data helpers (uses the local vendored bundle) |
| `vendor/supabase-js-2.121.0.min.js` | `@supabase/supabase-js` v2.121.0 bundle served from the site itself — no third-party script CDN |
| `theme-init.js` | Early theme and intro initialization |
| `img/` | Logos, product photos and social preview |

## Run locally

The site is static, but it needs a local web server — ES modules and Supabase calls don't work from `file://`.

```bash
npx serve .
# or
python -m http.server 5500
```

Then open [http://localhost:3000/](http://localhost:3000/) (or port `5500`). The admin and courier dashboards require authorized Supabase Auth accounts.

## Notes

- The Supabase key in `supabase-client.js` is a publishable client key. Access control is enforced in the database with Row Level Security and in the Edge Function — no secrets live in the browser.
- All JavaScript is served from the site itself — `@supabase/supabase-js` v2.121.0 is vendored in `vendor/`, so the storefront has no third-party script CDN dependency.
- This repository is the deployment target for the live site on GitHub Pages; the development source is kept in a private repository.
- Store policies: shipping is 60 EGP paid upfront via e-wallet, the product total is cash on delivery, and returns or exchanges are accepted within 14 days under the terms on the [policies page](https://adhammano17hossam-alt.github.io/policies.html).

---

<p align="center">
  <a href="https://adhammano17hossam-alt.github.io/">Store</a> ·
  <a href="https://www.instagram.com/kreezz777">Instagram</a> ·
  <a href="https://www.tiktok.com/@kreezz77">TikTok</a> ·
  <a href="https://wa.me/201276163965">WhatsApp</a>
</p>

<p align="center"><sub>© 2026 KREEZZ — Made in Egypt · Clean cuts, heavy fabric, zero noise.</sub></p>
