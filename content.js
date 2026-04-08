// =============================================
// Yemeksepeti Sipariş Okuyucu - content.js
// =============================================

const LOG_PREFIX = '[SiparişOkuyucu]';
const SEEN_ORDERS = new Set();
let isProcessing = false;
const QUEUE = [];

// --- DRAWER OKUMA ---

function readOrderFromDrawer(drawer, orderId) {
  return new Promise((resolve) => {
    setTimeout(() => {
      try {
        const name    = drawer.querySelector('[data-testid="customer-details-name"] span:last-child')?.textContent?.trim()    || '—';
        const address = drawer.querySelector('[data-testid="customer-details-address"] span:last-child')?.textContent?.trim() || '—';
        const phone   = drawer.querySelector('[data-testid="customer-details-phone"] span:last-child')?.textContent?.trim()   || '—';
        const total   = drawer.querySelector('[data-testid="subtotal"] p')?.textContent?.trim()                               || '—';
        const status  = drawer.querySelector('[data-testid="details-order-status-holder"] div')?.textContent?.trim()          || '—';

        const productEls = drawer.querySelectorAll('[data-testid^="existing-product"]');
        const products = [];
        productEls.forEach(el => {
          const qty   = el.querySelector('.muiltr-6tzstr')?.textContent?.trim()  || '';
          const pname = el.querySelector('.muiltr-arjuzn')?.textContent?.trim()  || '';
          const price = el.querySelector('.muiltr-eov3je')?.textContent?.trim()  || '';
          if (pname) products.push(`${qty} ${pname} ${price}`);
        });

        console.group(`${LOG_PREFIX} 🆕 Yeni Sipariş: ${orderId}`);
        console.log('📋 Sipariş No :', orderId);
        console.log('📊 Durum      :', status);
        console.log('👤 Ad Soyad   :', name);
        console.log('📍 Adres      :', address);
        console.log('📞 Telefon    :', phone);
        console.log('💰 Tutar      :', total);
        if (products.length > 0) {
          console.log('🍽️  Ürünler    :');
          products.forEach(p => console.log('   -', p));
        }
        console.groupEnd();
      } catch (err) {
        console.error(LOG_PREFIX, 'Okuma hatası:', err);
      }
      resolve();
    }, 800);
  });
}

// --- YARDIMCI FONKSİYONLAR ---

function waitForDrawer() {
  return new Promise((resolve) => {
    const interval = setInterval(() => {
      const drawer = document.querySelector('[data-testid="order-details-drawer_content"]');
      if (drawer) { clearInterval(interval); resolve(drawer); }
    }, 200);
    setTimeout(() => { clearInterval(interval); resolve(null); }, 5000);
  });
}

function waitForDrawerToClose() {
  return new Promise((resolve) => {
    const interval = setInterval(() => {
      const drawer = document.querySelector('[data-testid="order-details-drawer_content"]');
      if (!drawer) { clearInterval(interval); resolve(); }
    }, 300);
    setTimeout(() => { clearInterval(interval); resolve(); }, 5000);
  });
}

function closeDrawer() {
  const btn = document.querySelector('[data-testid="close-button"]');
  if (btn) btn.click();
}

// --- KUYRUK İŞLEME ---

async function processQueue() {
  if (isProcessing || QUEUE.length === 0) return;
  isProcessing = true;

  while (QUEUE.length > 0) {
    const { row, orderId } = QUEUE.shift();

    if (!document.body.contains(row)) continue;

    row.click();
    const drawer = await waitForDrawer();

    if (drawer) {
      await readOrderFromDrawer(drawer, orderId);
      closeDrawer();
      await waitForDrawerToClose();
      await new Promise(r => setTimeout(r, 400));
    }
  }

  isProcessing = false;
}

function enqueueRow(row) {
  const rawId = row.getAttribute('data-id');
  if (!rawId) return;

  const orderId = rawId.includes('|') ? rawId.split('|')[1] : rawId;
  if (!orderId || SEEN_ORDERS.has(orderId)) return;

  SEEN_ORDERS.add(orderId);
  QUEUE.push({ row, orderId });
  processQueue();
}

// --- İLK TARAMA ---

function scanExistingRows() {
  const rows = document.querySelectorAll('[data-id]');
  rows.forEach(row => enqueueRow(row));
}

// --- MUTATION OBSERVER: yeni sipariş gelince anında yakala ---

function watchForNewOrders() {
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== 1) continue;

        if (node.hasAttribute && node.hasAttribute('data-id')) {
          enqueueRow(node);
        }

        const innerRows = node.querySelectorAll ? node.querySelectorAll('[data-id]') : [];
        innerRows.forEach(row => enqueueRow(row));
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
  console.log(`${LOG_PREFIX} ✅ Gerçek zamanlı sipariş takibi aktif.`);
}

// --- BAŞLAT ---

function init() {
  scanExistingRows();
  watchForNewOrders();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
