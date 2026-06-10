# Kyler's Merch Store — design concepts

A self-contained, no-build static storefront for selling branded products
(tees, hoodies, mugs, etc.) with About-Me content, embedded YouTube, a working
cart, and a **Stripe-ready** checkout. Built as a set of **themeable design
options** so you can pick a direction (or mix your own) before we commit.

## Run it

```bash
cd kylers-website
python3 -m http.server 4321
# then open http://localhost:4321
```

- **`index.html`** — theme gallery. Browse the four directions side by side.
- **`store.html`** — the full, working store. Add `?theme=rainbow|pink|white|dark`
  to deep-link a look.

## The four themes

| Theme | Vibe | Best for |
|-------|------|----------|
| **White Minimal** | Clean, editorial, lots of whitespace | letting product photos do the talking |
| **Rainbow** 🌈 | Bold gradients, joyful, high-energy | a loud, fun, expressive brand |
| **Pink Unicorn** 🦄 | Soft pinks, sparkles, rounded & cute | playful / kawaii audience |
| **Dark Neon** | Moody dark mode, glowing accents | streetwear / premium feel |

## Make it your own — the Theme Studio

Open the store and click **🎨 Customize** (bottom-right). You can:

- switch between the four presets,
- hand-tune **Primary / Accent / Background / Cards / Text** colors,
- adjust corner roundness,
- toggle **🦄 Unicorns** and **✨ Sparkles**,
- **Copy theme CSS** to hand a finished palette off.

Everything is saved to your browser (`localStorage`), so your tweaks stick
between visits. It's all CSS custom properties under the hood — see
`assets/themes.css`.

## Going live with Stripe

The cart's **Checkout** button already POSTs the cart to
`/api/create-checkout-session` and redirects to the returned URL. It falls back
to a demo confirmation when no backend is present. To go live, add a tiny server
endpoint (Node example):

```js
// server.js — npm i express stripe
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
app.post("/api/create-checkout-session", async (req, res) => {
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: req.body.line_items,            // already in Stripe's shape
    success_url: `${origin}/store.html?paid=1`,
    cancel_url: `${origin}/store.html`,
  });
  res.json({ url: session.url });
});
```

The frontend already sends `line_items` in Stripe's `price_data` format, so this
endpoint is essentially copy-paste. Swap the demo product data for real Stripe
Product/Price IDs when you're ready.

## File map

```
kylers-website/
├── index.html        # theme gallery (start here)
├── store.html        # the full storefront
├── assets/
│   ├── base.css      # layout + components (all CSS-variable driven)
│   ├── themes.css    # the 4 preset palettes
│   └── app.js        # theme studio, customizer, cart, Stripe stub
└── README.md
```

## Notes / next steps

- Product images are emoji placeholders — drop in real photos by replacing the
  `.card__media` contents (and the hero art).
- Real YouTube embeds are wired in the **Watch** section; swap the video IDs.
- No framework, no dependencies — easy to port into React/Vite later if needed.
