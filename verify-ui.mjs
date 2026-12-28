import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('/workspace/grocery-app/screenshots', { recursive: true });

const preview = spawn('npx', ['vite', 'preview', '--port', '4175', '--strictPort'], {
  cwd: '/workspace/grocery-app',
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForUrl(url, ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('Timeout waiting for ' + url);
}

const chrome = spawn('/usr/bin/google-chrome', [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--remote-debugging-port=9233',
  '--window-size=1440,900',
  'about:blank'
], { stdio: ['ignore', 'pipe', 'pipe'] });

async function cdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message));
      else res(msg.result);
    } else if (msg.method) {
      events.push(msg);
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const mid = ++id;
    pending.set(mid, { res, rej });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  return { ws, send, events };
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

try {
  await waitForUrl('http://localhost:4175/grocery-app/');
  await waitForUrl('http://127.0.0.1:9233/json/version');

  const targets = await (await fetch('http://127.0.0.1:9233/json')).json();
  const pageTarget = targets.find(t => t.type === 'page');
  const { ws, send, events } = await cdpClient(pageTarget.webSocketDebuggerUrl);

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 900, deviceScaleFactor: 2, mobile: false
  });

  await send('Page.navigate', { url: 'http://localhost:4175/grocery-app/' });
  await sleep(2000);

  // Desktop screenshot (fresh starter state)
  const d1 = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('/workspace/grocery-app/screenshots/desktop.png', Buffer.from(d1.data, 'base64'));

  // Interactive test: Quick-Add an item, check it off, check overflow
  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result?.value;
  };

  const overflowDesktop = await evalJs('document.documentElement.scrollWidth > window.innerWidth');
  console.log('Desktop horizontal overflow:', overflowDesktop);

  // Test Quick-Add
  const added = await evalJs(`(() => {
    const input = document.querySelector('input[placeholder*="Add"]') || document.querySelector('input[type="text"]');
    if (!input) return 'NO_INPUT';
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    nativeSetter.call(input, '2 lb honeycrisp apples @ Costco');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const form = input.closest('form');
    if (form) form.requestSubmit();
    else input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    return 'SUBMITTED';
  })()`);
  await sleep(400);
  const hasApples = await evalJs(`document.body.innerText.includes('Honeycrisp') || document.body.innerText.includes('honeycrisp')`);
  console.log('Quick-add:', added, 'Visible:', hasApples);

  // Switch to Shop Mode
  const shopClicked = await evalJs(`(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find(x => /shop mode/i.test(x.textContent || ''));
    if (!b) return false;
    b.click();
    return true;
  })()`);
  await sleep(500);
  console.log('Shop Mode clicked:', shopClicked);
  const s1 = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('/workspace/grocery-app/screenshots/shop-mode.png', Buffer.from(s1.data, 'base64'));

  // Exit Shop Mode
  await evalJs(`(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find(x => /exit|done|leave/i.test(x.textContent || '') || /exit/i.test(x.getAttribute('aria-label') || ''));
    if (b) b.click();
  })()`);
  await sleep(400);

  // Visit Staples
  const staplesClicked = await evalJs(`(() => {
    const btns = Array.from(document.querySelectorAll('button, a'));
    const b = btns.find(x => /staples/i.test(x.textContent || ''));
    if (!b) return false;
    b.click();
    return true;
  })()`);
  await sleep(400);
  console.log('Staples clicked:', staplesClicked);

  // Visit Meals
  const mealsClicked = await evalJs(`(() => {
    const btns = Array.from(document.querySelectorAll('button, a'));
    const b = btns.find(x => /meals/i.test(x.textContent || ''));
    if (!b) return false;
    b.click();
    return true;
  })()`);
  await sleep(500);
  console.log('Meals clicked:', mealsClicked);
  const m1 = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('/workspace/grocery-app/screenshots/meals.png', Buffer.from(m1.data, 'base64'));

  // Mobile viewport (390x844) back on List view
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390, height: 844, deviceScaleFactor: 2, mobile: true
  });
  await send('Page.navigate', { url: 'http://localhost:4175/grocery-app/' });
  await sleep(1500);
  const overflowMobile = await evalJs('document.documentElement.scrollWidth > window.innerWidth');
  console.log('Mobile horizontal overflow:', overflowMobile);
  const mob = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('/workspace/grocery-app/screenshots/mobile.png', Buffer.from(mob.data, 'base64'));

  const consoleErrors = events.filter(e =>
    (e.method === 'Runtime.exceptionThrown') ||
    (e.method === 'Runtime.consoleAPICalled' && e.params?.type === 'error')
  );
  console.log('Console/Page errors:', consoleErrors.length);
  if (consoleErrors.length) console.log(JSON.stringify(consoleErrors, null, 2));

  ws.close();
} finally {
  chrome.kill('SIGTERM');
  preview.kill('SIGTERM');
}
