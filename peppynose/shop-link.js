/* Switch-over to the Peppynose shop. While the shop is closed this script changes nothing.
   When the shop Worker says it is open (GET /api/catalogue returns live: true, see
   shop/src/worker.js shopLive), every Amazon.in / Flipkart "Check price" button for a pack the
   shop sells becomes two buttons, "Add to cart" and "Buy now", with the shop's price:
     Add to cart -> <shop>/cart.html#add=<sku>      (adds one pack and shows the cart)
     Buy now     -> <shop>/checkout.html#buy=<sku>  (checkout for that pack only)
   A pack that is out of stock shows "Out of stock". A product the shop does not sell keeps its
   marketplace buttons. The store buttons (hero, band, footer) open the shop, and the lines that
   say "buy on Amazon / Flipkart" are reworded. Packs are matched by their Amazon ASIN or
   Flipkart pid, which the catalogue sends with each pack. The shop opens in this page's
   language. The API address comes from auth-config.js (PN_AUTH_API). */
(() => {
  const lang = (document.documentElement.lang || 'en').slice(0, 2);
  const L = ['en', 'ta', 'hi'].includes(lang) ? lang : 'en';
  // Tamil and Hindi: to be checked by a native speaker before the shop goes live (Planpad PGW-4).
  const T = {
    en: {
      add: 'Add to cart', buy: 'Buy now', out: 'Out of stock', shop: 'Shop now', shop_link: 'Peppynose shop',
      note: 'Order directly from us. Pay by UPI, card or net banking.', eyebrow: 'Buy from Peppynose',
      intro: 'Every Peppynose product, with a button for each pack size. Add to cart, or buy now and pay by UPI, card or net banking.',
      band: 'See our full range and order directly from us.', store_line: 'Our own store is open. Order directly from Peppynose.',
      ship: 'Shipped by Peppynose across India', pay: 'Secure payment by UPI, card or net banking', marquee: 'Delivered across India',
      easy: 'Order here on our website and pay by UPI, card or net banking.', copy: 'Prices include GST. Lifestyle photos: Pexels.'
    },
    ta: {
      add: 'கார்ட்டில் சேர்', buy: 'இப்போதே வாங்கு', out: 'ஸ்டாக் இல்லை', shop: 'ஸ்டோரைப் பாருங்கள்', shop_link: 'Peppynose ஸ்டோர்',
      note: 'எங்களிடம் நேரடியாக ஆர்டர் செய்யுங்கள். UPI, கார்டு அல்லது நெட் பேங்கிங் மூலம் பணம் செலுத்தலாம்.', eyebrow: 'Peppynose-இடம் வாங்குங்கள்',
      intro: 'ஒவ்வொரு Peppynose பொருளும், ஒவ்வொரு பேக் அளவுக்கும் ஒரு பட்டனுடன். கார்ட்டில் சேர்க்கலாம், அல்லது இப்போதே வாங்கி UPI, கார்டு அல்லது நெட் பேங்கிங் மூலம் பணம் செலுத்தலாம்.',
      band: 'எங்கள் முழுப் பொருட்களையும் பார்த்து, எங்களிடம் நேரடியாக ஆர்டர் செய்யுங்கள்.', store_line: 'எங்கள் சொந்த ஸ்டோர் திறந்துவிட்டது. Peppynose-இடம் நேரடியாக ஆர்டர் செய்யுங்கள்.',
      ship: 'இந்தியா முழுவதும் Peppynose டெலிவரி', pay: 'UPI, கார்டு, நெட் பேங்கிங் மூலம் பாதுகாப்பான பணம் செலுத்துதல்', marquee: 'இந்தியா முழுவதும் டெலிவரி',
      easy: 'எங்கள் இணையதளத்திலேயே ஆர்டர் செய்து UPI, கார்டு அல்லது நெட் பேங்கிங் மூலம் பணம் செலுத்துங்கள்.', copy: 'விலைகளில் GST அடங்கும். லைஃப்ஸ்டைல் புகைப்படங்கள்: Pexels.'
    },
    hi: {
      add: 'कार्ट में डालें', buy: 'अभी खरीदें', out: 'स्टॉक में नहीं', shop: 'स्टोर देखें', shop_link: 'Peppynose स्टोर',
      note: 'हमसे सीधे ऑर्डर करें। UPI, कार्ड या नेट बैंकिंग से भुगतान करें।', eyebrow: 'Peppynose से खरीदें',
      intro: 'हर Peppynose प्रोडक्ट, हर पैक साइज़ के लिए एक बटन के साथ। कार्ट में डालें, या अभी खरीदें और UPI, कार्ड या नेट बैंकिंग से भुगतान करें।',
      band: 'हमारी पूरी रेंज देखें और सीधे हमसे ऑर्डर करें।', store_line: 'हमारा अपना स्टोर खुल गया है। सीधे Peppynose से ऑर्डर करें।',
      ship: 'पूरे भारत में Peppynose डिलीवरी', pay: 'UPI, कार्ड या नेट बैंकिंग से सुरक्षित भुगतान', marquee: 'पूरे भारत में डिलीवरी',
      easy: 'हमारी वेबसाइट पर ही ऑर्डर करें और UPI, कार्ड या नेट बैंकिंग से भुगतान करें।', copy: 'कीमतों में GST शामिल है। लाइफ़स्टाइल फ़ोटो: Pexels।'
    }
  }[L];
  const base = () => {
    if (typeof window.PN_AUTH_API === 'string') return window.PN_AUTH_API.replace(/\/$/, '');
    return location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? '' : 'https://api.peppynose.com';
  };
  const shop = page => base() + (L === 'en' ? '' : '/' + L) + '/shop/' + page;
  const rupees = p => '₹' + (p / 100).toLocaleString('en-IN', { minimumFractionDigits: p % 100 ? 2 : 0 });
  const MKT = 'a[href*="amazon.in"], a[href*="flipkart.com"]';
  const BUY_LINK = 'a.btn.amazon[href*="amazon.in"], a.btn.flipkart[href*="flipkart.com"]';
  const STORE_LINK = 'a[href*="amazon.in/stores"], a[href*="flipkart.com/search"]';
  const STORE_BTN = 'a.btn[href*="amazon.in/stores"], a.btn[href*="flipkart.com/search"]';
  const SAYS_MKT = /Amazon|Flipkart/;

  // One pack = one Amazon ASIN or one Flipkart pid.
  function key(href) {
    let u; try { u = new URL(href, location.href); } catch (e) { return ''; }
    if (/(^|\.)amazon\.in$/.test(u.hostname)) { const m = u.pathname.match(/\/dp\/([A-Z0-9]{10})/); return m ? 'a:' + m[1] : ''; }
    if (/(^|\.)flipkart\.com$/.test(u.hostname)) { const pid = u.searchParams.get('pid'); return pid ? 'f:' + pid : ''; }
    return '';
  }

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function link(cls, href, text, data) {
    const a = el('a', cls, text); a.href = href;
    Object.entries(data || {}).forEach(([k, v]) => { a.dataset[k] = v; });
    return a;
  }

  // The two buttons (or "Out of stock") in place of one group of marketplace buttons.
  function swapGroup(group, pack) {
    const { p, v } = pack, size = group.classList.contains('buy-big') ? '' : ' small';
    group.textContent = '';
    group.classList.add('pn-shop');
    const price = el('span', 'pn-price', rupees(v.price));
    if (v.mrp && v.mrp > v.price) { price.append(' '); price.append(el('s', '', rupees(v.mrp))); }
    if (v.stock > 0) {
      const track = action => () => { if (window.pnTrack) window.pnTrack('shop_click', { product_slug: p.slug, sku: v.sku, action }); };
      const data = { shopSku: v.sku, shopSlug: p.slug };
      const add = link('btn pn-cart-btn' + size, shop('cart.html#add=' + encodeURIComponent(v.sku)), T.add, data);
      const buy = link('btn pn-shop-btn' + size, shop('checkout.html#buy=' + encodeURIComponent(v.sku)), T.buy, data);
      add.addEventListener('click', track('add'));
      buy.addEventListener('click', track('buy'));
      group.append(price, add, buy);
    } else {
      const b = el('button', 'btn soon' + size, T.out); b.disabled = true; b.dataset.shopSku = v.sku;
      group.append(price, b);
    }
  }

  function paint(packs) {
    // 1. Pack buttons: products page, home, stage pages (.buy), buy pages (.buy-big).
    let swapped = 0;
    document.querySelectorAll('.buy, .buy-big').forEach(group => {
      if (group.classList.contains('pn-shop')) return;
      const pack = [...group.querySelectorAll(BUY_LINK)].map(a => packs.get(key(a.href))).find(Boolean);
      if (!pack) return;   // not sold in the shop: keep the marketplace buttons
      swapGroup(group, pack); swapped++;
    });
    // 2. Store buttons (hero, "Shop Peppynose online" band): one "Shop now" button instead.
    new Set([...document.querySelectorAll(STORE_BTN)].map(a => a.parentElement)).forEach(row => {
      const olds = [...row.children].filter(a => a.matches(STORE_BTN));
      olds[0].replaceWith(link('btn pn-shop-btn', shop('index.html'), T.shop));
      olds.slice(1).forEach(a => a.remove());
    });
    // 3. Footer: the store links become one link to the shop.
    document.querySelectorAll('footer li').forEach(li => {
      if (!li.querySelector(STORE_LINK)) return;
      if (li.parentElement.querySelector('.pn-shop-foot')) { li.remove(); return; }
      li.textContent = '';
      li.append(link('pn-shop-foot', shop('index.html'), T.shop_link));
    });
    // 4. Lines that tell people to buy on Amazon / Flipkart.
    const say = (sel, text, always) => document.querySelectorAll(sel).forEach(x => { if (always || SAYS_MKT.test(x.textContent)) x.textContent = text; });
    say('.buy-note', T.note);
    say('.store-line', T.store_line);
    say('.marquee span', T.marquee);
    say('.promise2 p', T.easy);
    say('footer .copy span', T.copy);
    if (document.querySelector('a.pn-qr')) say('h1 + p', T.intro);   // the products page only
    const badges = [...document.querySelectorAll('.trust-badges li')].filter(li => SAYS_MKT.test(li.textContent));
    if (badges[0]) badges[0].textContent = T.ship;
    if (badges[1]) badges[1].textContent = T.pay;
    if (document.querySelector('.band2 .store-line')) say('.band2-txt > p:not(.store-line)', T.band, true);
    if (swapped) say('.buy-box .eyebrow', T.eyebrow, true);
    document.documentElement.classList.add('pn-shop-live');
  }

  async function start() {
    if (!document.querySelector(MKT)) return;   // nothing to switch on this page
    let cat;
    try {
      const res = await fetch(base() + '/api/catalogue', { credentials: 'omit' });
      if (!res.ok) return;
      cat = await res.json();
    } catch (e) { return; }
    if (!cat || cat.live !== true || !Array.isArray(cat.products)) return;
    const packs = new Map();
    cat.products.forEach(p => (p.variants || []).forEach(v => {
      [v.amazon, v.flipkart].forEach(h => { const k = h && key(h); if (k && !packs.has(k)) packs.set(k, { p, v }); });
    }));
    paint(packs);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
