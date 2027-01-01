// TC-SHOPLINK: switch-over from Amazon.in / Flipkart to the Peppynose shop (peppynose/shop-link.js).
// While the shop is closed nothing changes. When the shop Worker's /api/catalogue says live: true,
// each pack the shop sells gets "Add to cart" and "Buy now" (with the shop's price) instead of its
// marketplace buttons, the store buttons open the shop, and "buy on Amazon / Flipkart" lines are
// reworded, in the page's language. The catalogue is faked here; the real one comes from the Worker.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { open } = require('./helpers');

const CATALOGUE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'shop', 'data', 'catalogue.json'), 'utf8'));
const OUT_OF_STOCK = 'foam-mat';

function catalogue(live) {
  return {
    live,
    products: CATALOGUE.products.map(p => ({
      slug: p.slug,
      variants: p.variants.map(v => ({ sku: v.sku, price: v.price, mrp: v.mrp, stock: p.slug === OUT_OF_STOCK ? 0 : 5, amazon: v.amazon || '', flipkart: v.flipkart || '' }))
    }))
  };
}

async function openWith(page, url, live, { fail = false } = {}) {
  const r = await open(page, 'index.html');   // installs blockExternal first
  expect(r.res.ok()).toBeTruthy();
  await page.route('**/api/catalogue', route => fail
    ? route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"down"}' })
    : route.fulfill({ contentType: 'application/json', body: JSON.stringify(catalogue(live)) }));
  const calls = [];
  page.on('request', req => { if (/\/api\/catalogue$/.test(req.url())) calls.push(req.url()); });
  await page.goto('/' + url, { waitUntil: 'load' });
  await expect.poll(() => calls.length).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  return r.errors;
}
const noSideways = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

test('while the shop is closed (or the shop server is down) nothing changes', async ({ page }) => {
  for (const [url, opts] of [['products.html', {}], ['index.html', {}], ['buy/teether-gift-set.html', {}], ['products.html', { fail: true }]]) {
    await openWith(page, url, false, opts);
    await expect(page.locator('.pn-cart-btn, .pn-shop-btn')).toHaveCount(0);
    await expect(page.locator('a.btn.amazon[href*="amazon.in"]').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.classList.contains('pn-shop-live'))).toBe(false);
  }
});

test('when open, products page: Add to cart and Buy now for every pack, with the price', async ({ page }) => {
  const errors = await openWith(page, 'products.html', true);
  const groups = await page.locator('.buy.pn-shop').count();
  expect(groups).toBeGreaterThan(15);
  const outGroups = await page.locator('.buy.pn-shop:has(button.soon)').count();
  await expect(page.locator('a.pn-cart-btn')).toHaveCount(groups - outGroups);
  await expect(page.locator('a.pn-shop-btn')).toHaveCount(groups - outGroups);
  // The gift set: price, MRP, and the two links into the shop.
  const gift = CATALOGUE.products.find(p => p.slug === 'teether-gift-set').variants[0];
  const group = page.locator('.buy.pn-shop', { has: page.locator(`[data-shop-sku="${gift.sku}"]`) });
  await expect(group.locator('.pn-price')).toHaveText('₹649 ₹1,499');
  await expect(group.locator('a.pn-cart-btn')).toHaveText('Add to cart');
  await expect(group.locator('a.pn-cart-btn')).toHaveAttribute('href', `/shop/cart.html#add=${gift.sku}`);
  await expect(group.locator('a.pn-shop-btn')).toHaveText('Buy now');
  await expect(group.locator('a.pn-shop-btn')).toHaveAttribute('href', `/shop/checkout.html#buy=${gift.sku}`);
  await expect(group.locator('a.pn-shop-btn')).toBeVisible();
  // Out of stock: a disabled button, no links.
  const foam = page.locator('.buy.pn-shop', { has: page.locator(`[data-shop-sku="${OUT_OF_STOCK}-1"]`) });
  await expect(foam.locator('button.soon')).toHaveText('Out of stock');
  await expect(foam.locator('button.soon')).toBeDisabled();
  await expect(foam.locator('a')).toHaveCount(0);
  // No Amazon / Flipkart buy buttons left, except the LCD tablet, which the shop does not sell.
  const left = await page.locator('.buy a.btn.amazon, .buy a.btn.flipkart').evaluateAll(as => as.map(a => a.href));
  expect(left.length).toBeGreaterThan(0);
  expect(left.every(h => h.includes('B0DK17XHX3'))).toBe(true);
  await expect(page.locator('main h1 + p')).toContainText('Add to cart, or buy now');
  await expect(page.locator('footer a[href*="flipkart.com"]')).toHaveCount(0);
  await expect(page.locator('footer a.pn-shop-foot')).toHaveAttribute('href', '/shop/index.html');
  expect(await noSideways(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('when open, in Tamil and Hindi the buttons and shop links are in that language', async ({ page }) => {
  const sku = CATALOGUE.products.find(p => p.slug === 'teether-gift-set').variants[0].sku;
  await openWith(page, 'ta/products.html', true);
  await expect(page.locator(`a.pn-cart-btn[data-shop-sku="${sku}"]`)).toHaveText('கார்ட்டில் சேர்');
  await expect(page.locator(`a.pn-cart-btn[data-shop-sku="${sku}"]`)).toHaveAttribute('href', `/ta/shop/cart.html#add=${sku}`);
  await expect(page.locator(`a.pn-shop-btn[data-shop-sku="${sku}"]`)).toHaveText('இப்போதே வாங்கு');
  expect(await noSideways(page)).toBe(true);
  await openWith(page, 'hi/products.html', true);
  await expect(page.locator(`a.pn-shop-btn[data-shop-sku="${sku}"]`)).toHaveText('अभी खरीदें');
  await expect(page.locator(`a.pn-shop-btn[data-shop-sku="${sku}"]`)).toHaveAttribute('href', `/hi/shop/checkout.html#buy=${sku}`);
  expect(await noSideways(page)).toBe(true);
});

test('when open, buy page: big Add to cart and Buy now, and the note is reworded', async ({ page }) => {
  await openWith(page, 'hi/buy/teether-gift-set.html', true);
  const box = page.locator('.buy-box');
  await expect(box.locator('a.pn-cart-btn')).toHaveText('कार्ट में डालें');
  await expect(box.locator('a.pn-shop-btn')).toHaveText('अभी खरीदें');
  await expect(box.locator('a.pn-shop-btn')).toBeVisible();
  await expect(box.locator('.pn-price')).toContainText('₹649');
  await expect(box.locator('a[href*="amazon.in"], a[href*="flipkart.com"]')).toHaveCount(0);
  await expect(box.locator('.buy-note')).toHaveText('हमसे सीधे ऑर्डर करें। UPI, कार्ड या नेट बैंकिंग से भुगतान करें।');
  await expect(box.locator('.eyebrow')).toHaveText('Peppynose से खरीदें');
  expect(await noSideways(page)).toBe(true);

  await openWith(page, `buy/${OUT_OF_STOCK}.html`, true);
  await expect(page.locator('.buy-box button.soon')).toHaveText('Out of stock');
  await expect(page.locator('.buy-box a.pn-shop-btn')).toHaveCount(0);
  await openWith(page, 'buy/lcd-tablet-blue.html', true);   // not sold in the shop: unchanged
  await expect(page.locator('.buy-box a.btn.amazon')).toHaveCount(1);
  await expect(page.locator('.buy-box .pn-shop-btn')).toHaveCount(0);
});

test('when open, home: one Shop now button, no store buttons, no "buy on Amazon / Flipkart" lines', async ({ page }) => {
  for (const [url, shopNow] of [['index.html', 'Shop now'], ['ta/index.html', 'ஸ்டோரைப் பாருங்கள்'], ['hi/index.html', 'स्टोर देखें']]) {
    const errors = await openWith(page, url, true);
    const prefix = url.startsWith('index') ? '' : '/' + url.slice(0, 2);
    await expect(page.locator('a[href*="amazon.in/stores"], a[href*="flipkart.com/search"]')).toHaveCount(0);
    const shopBtns = page.locator('a.btn.pn-shop-btn[href$="/shop/index.html"]');
    await expect(shopBtns).toHaveCount(2);   // hero and the "Shop Peppynose online" band
    await expect(shopBtns.first()).toHaveText(shopNow);
    await expect(shopBtns.first()).toHaveAttribute('href', prefix + '/shop/index.html');
    await expect(page.locator('.mini a.pn-shop-btn').first()).toBeVisible();
    // Reworded lines: nothing left that says to buy, ship or return through the marketplaces.
    for (const sel of ['.trust-badges', '.store-line', '.promise2', 'footer .copy', '.band2-txt']) {
      await expect(page.locator(sel).first()).not.toContainText(/Flipkart/);
    }
    await expect(page.locator('a[href*="flipkart.com"]')).toHaveCount(0);
    expect(await noSideways(page)).toBe(true);
    expect(errors).toEqual([]);
  }
});

test('when open, buttons that only look like the Amazon button are left alone', async ({ page }) => {
  await openWith(page, '404.html', true);
  await expect(page.locator('a.btn.amazon[href="/"]')).toHaveCount(1);   // "Back to home"
  await openWith(page, 'login.html', true);
  await expect(page.locator('button.btn.amazon[type="submit"]')).toHaveCount(1);
  await openWith(page, 'contact.html', true);   // past marketplace orders: still linked
  await expect(page.locator('a.btn.amazon[href*="order-history"]')).toHaveCount(1);
});
