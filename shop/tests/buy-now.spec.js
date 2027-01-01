// TC-BUYNOW-xx: "Add to cart" and "Buy now" — the links the website uses once the shop is open
// (cart.html#add=<sku>, checkout.html#buy=<sku>, see peppynose/shop-link.js) and the product page's
// Buy now button. Buy now checks out one pack only and leaves the cart as it is.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const VARS = Object.fromEntries(fs.readFileSync(path.join(__dirname, '..', '.dev.vars'), 'utf8').trim().split('\n').map(l => l.split(/=(.*)/s).slice(0, 2)));
const ADMIN = { 'x-pn-admin': '1' };
const CUST = { name: 'Test Amma', phone: '9876543210', email: 'buynow@example.com', address1: '12 Main Street', city: 'Musiri', pincode: '621211' };
const cart = page => page.evaluate(() => JSON.parse(localStorage.getItem('pn_cart') || '[]'));
const noSideScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test.describe.configure({ mode: 'serial' });

test('TC-BUYNOW-01 website "Add to cart" link adds one pack, once per click, and shows the cart', async ({ page }) => {
  await page.goto('/shop/cart.html#add=teether-gift-set-1');
  await expect(page.locator('.sh-line')).toHaveCount(1);
  await expect(page.locator('.sh-line')).toContainText('Gift set of 6');
  await expect(page).toHaveURL(/\/shop\/cart(\.html)?$/);           // the link is used once
  await page.reload();
  expect(await cart(page)).toEqual([{ sku: 'teether-gift-set-1', qty: 1 }]);
  await page.goto('/shop/cart.html#add=teether-gift-set-1');       // clicked again on the website
  await expect(page.locator('.sh-line span[aria-live]')).toHaveText('2');
  await page.goto('/shop/cart.html#add=no-such-pack');
  await expect(page.locator('.sh-line')).toHaveCount(1);            // unknown packs are dropped
  expect(await cart(page)).toEqual([{ sku: 'teether-gift-set-1', qty: 2 }]);
});

test('TC-BUYNOW-02 product page Buy now: checkout for that pack only, paid, and the cart is kept', async ({ page }) => {
  await page.goto('/shop/baby-on-board-sign.html');
  await expect(page.locator('#stock-note')).toContainText('In stock');
  await page.getByRole('button', { name: 'Add to cart' }).click();     // something already in the cart
  await expect(page.locator('#added')).toContainText('Added to your cart');
  await page.goto('/shop/knee-pads-blue-smiley.html');
  await expect(page.locator('#stock-note')).toContainText('In stock');
  await page.getByRole('button', { name: 'One more' }).click();
  await page.getByRole('button', { name: 'Buy now' }).click();
  await expect(page).toHaveURL(/\/shop\/checkout(\.html)?$/);
  const sum = page.locator('#summary');
  await expect(sum.locator('.sh-mini li')).toHaveCount(1);
  await expect(sum.locator('.sh-mini')).toContainText('× 2');
  await expect(sum.locator('.sh-mini')).not.toContainText('Baby on Board');
  await expect(sum.getByRole('link', { name: 'Change quantity' })).toHaveAttribute('href', 'knee-pads-blue-smiley.html');
  expect(await noSideScroll(page)).toBe(true);
  const f = page.locator('#checkout');
  for (const k of Object.keys(CUST)) await f.locator(`[name=${k}]`).fill(CUST[k]);
  await f.locator('[name=state]').selectOption('Tamil Nadu');
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page.locator('#pay-amount')).toContainText('₹407');   // 2 × ₹179 = ₹358, under ₹499, so + ₹49 delivery
  await page.getByRole('button', { name: 'Pay (test: success)' }).click();
  await expect(page.locator('h1')).toHaveText('Thank you! Order confirmed');
  await expect(page.locator('.sh-mini li')).toHaveCount(1);
  // The cart still holds the sign; Buy now is over.
  expect(await cart(page)).toEqual([{ sku: 'baby-on-board-sign-1', qty: 1 }]);
  expect(await page.evaluate(() => sessionStorage.getItem('pn_buynow'))).toBeNull();
});

test('TC-BUYNOW-03 website "Buy now" link: that pack only; going back to the cart checks out the cart', async ({ page }) => {
  await page.goto('/shop/cart.html#add=wooden-kitchen-set-1');
  await expect(page.locator('.sh-line')).toHaveCount(1);
  await page.goto('/shop/checkout.html#buy=foam-mat-1');
  const sum = page.locator('#summary');
  await expect(sum.locator('.sh-mini li')).toHaveCount(1);
  await expect(sum.locator('.sh-mini')).toContainText('36 pieces × 1');
  await expect(page).toHaveURL(/\/shop\/checkout(\.html)?$/);
  // The coupon check prices the Buy now pack, not the cart.
  const quote = page.waitForRequest(r => r.url().endsWith('/api/quote'));
  await sum.locator('#coupon-code').fill('NOPE');
  await sum.locator('#coupon-apply').click();
  expect(JSON.parse((await quote).postData()).items).toEqual([{ sku: 'foam-mat-1', qty: 1 }]);
  await page.goto('/shop/cart.html');
  await expect(page.locator('.sh-line')).toHaveCount(1);
  await page.getByRole('link', { name: 'Checkout' }).click();
  await expect(sum.locator('.sh-mini')).toContainText('Wooden Kitchen');
  await expect(sum.getByRole('link', { name: 'Change cart' })).toBeVisible();
});

test('TC-BUYNOW-05 the catalogue sends each pack\'s Amazon and Flipkart links (the website matches packs by them)', async ({ request }) => {
  const c = await (await request.get('/api/catalogue')).json();
  const src = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'catalogue.json'), 'utf8'));
  const want = src.products.flatMap(p => p.variants.map(v => [v.sku, v.amazon || '', v.flipkart || '']));
  const got = c.products.flatMap(p => p.variants.map(v => [v.sku, v.amazon, v.flipkart]));
  expect(got).toEqual(want);
  expect(got.filter(([, a]) => a).length).toBeGreaterThan(15);
});

test('TC-BUYNOW-04 Buy now in Tamil and Hindi; both buttons off when the pack is out of stock', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/ta/shop/teether-gift-set.html');
  await expect(page.getByRole('button', { name: 'இப்போதே வாங்கு' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'கார்ட்டில் சேர்' })).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
  await page.goto('/hi/shop/teether-gift-set.html');
  await expect(page.getByRole('button', { name: 'अभी खरीदें' })).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);

  const login = await request.post('/api/admin/login', { headers: ADMIN, data: { password: VARS.ADMIN_PASSWORD } });
  expect(login.status()).toBe(200);
  const set = stock => request.post('/api/admin/variant', { headers: ADMIN, data: { sku: 'teether-car-cloud-1', price: 29900, stock } });
  expect((await set(0)).status()).toBe(200);
  try {
    await page.goto('/shop/teether-car-cloud.html');
    await expect(page.locator('#stock-note')).toContainText(/out of stock/i);
    await expect(page.getByRole('button', { name: 'Buy now' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
  } finally { expect((await set(25)).status()).toBe(200); }
});

test('TC-BUYNOW-06 once the shop is open, its product page drops the test banner and "Also on Amazon.in and Flipkart"', async ({ page }) => {
  await page.goto('/shop/teether-gift-set.html');
  await expect(page.locator('.sh-also')).toContainText('Flipkart');    // closed (test shop): still there
  await expect(page.locator('.shop-test')).toHaveCount(1);
  await page.route('**/api/catalogue', async route => {
    const res = await route.fetch(); const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, live: true } });
  });
  await page.reload();
  await expect(page.locator('#stock-note')).toContainText('In stock');
  await expect(page.locator('.sh-also')).toHaveCount(0);
  await expect(page.locator('.shop-test')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Buy now' })).toBeEnabled();
});
