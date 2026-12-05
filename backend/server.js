const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const FRONTEND_FILE = path.join(__dirname, '..', 'frontend', 'index.html');
const LOGO_FILE = path.join(__dirname, '..', 'frontend', 'logo.jpg');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function isoDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addDays(s, n) {
  const d = new Date(`${s}T00:00:00`);
  d.setDate(d.getDate() + n);
  return isoDate(d);
}

function defaultBiz() {
  return {
    name: 'Your Business Name',
    gstin: '',
    state: '',
    email: '',
    phone: '',
    address: '',
    bankName: '',
    accountNo: '',
    ifsc: '',
    upi: '',
    prefix: 'INV-',
    nextNo: 1,
    defaultTax: 18,
    defaultDue: 15,
    terms: 'Payment is due within 15 days. Thank you for your business.'
  };
}

function seedDb() {
  const t = isoDate();
  const biz = defaultBiz();
  biz.state = 'Maharashtra';
  const clients = [
    { id: 'c1', name: 'Sharma Electronics', gstin: '27AABCS1429B1Z2', state: 'Maharashtra', phone: '9820011223', email: 'sharma@example.com', address: 'Mumbai, Maharashtra', sample: true },
    { id: 'c2', name: 'Apex Tech Solutions', gstin: '29AAACA9876C1Z9', state: 'Karnataka', phone: '9845033445', email: 'accounts@apex.example', address: 'Bengaluru, Karnataka', sample: true },
    { id: 'c3', name: 'Verma Departmental Store', gstin: '07AAPCV5544D1Z0', state: 'Delhi', phone: '9811166778', email: '', address: 'Delhi', sample: true }
  ];
  const items = [
    { id: 't1', name: 'Wireless Ergonomic Mouse', sku: 'MOU-001', hsn: '8471', rate: 1250, tax: 18, stock: 45, reorder: 10, sample: true },
    { id: 't2', name: 'Mechanical Keyboard RGB', sku: 'KEY-009', hsn: '8471', rate: 3499, tax: 18, stock: 12, reorder: 10, sample: true },
    { id: 't3', name: 'USB-C Charging Cable 2m', sku: 'CAB-012', hsn: '8544', rate: 499, tax: 18, stock: 8, reorder: 10, sample: true },
    { id: 't4', name: '27" 4K IPS Monitor', sku: 'MON-027', hsn: '8528', rate: 24999, tax: 28, stock: 15, reorder: 5, sample: true },
    { id: 't5', name: 'Consulting hour', sku: '', hsn: '9983', rate: 2500, tax: 18, stock: '', reorder: '', sample: true }
  ];
  const byId = (id) => items.find((x) => x.id === id);
  const ln = (id, q) => {
    const i = byId(id);
    return { itemId: id, desc: i.name, hsn: i.hsn, qty: q, rate: i.rate, tax: i.tax };
  };
  const defs = [
    ['c1', 150, 15, 'paid', 'intra', [ln('t1', 10)]],
    ['c2', 110, 15, 'paid', 'inter', [ln('t4', 2)]],
    ['c3', 70, 30, 'paid', 'inter', [ln('t5', 12)]],
    ['c1', 40, 15, 'sent', 'intra', [ln('t2', 3), ln('t3', 10)]],
    ['c2', 20, 15, 'sent', 'inter', [ln('t4', 1), ln('t5', 4)]],
    ['c1', 3, 15, 'sent', 'intra', [ln('t1', 5)]],
    ['c3', 0, 15, 'draft', 'inter', [ln('t2', 2)]]
  ];
  const invoices = defs.map((d, i) => {
    const issue = addDays(t, -d[1]);
    return {
      id: `i${i + 1}`,
      number: `INV-${String(i + 1).padStart(4, '0')}`,
      clientId: d[0],
      issue,
      due: addDays(issue, d[2]),
      status: d[3],
      supply: d[4],
      paidOn: d[3] === 'paid' ? addDays(issue, Math.min(d[2], 10)) : '',
      lines: d[5],
      discount: { type: 'pct', value: 0 },
      notes: '',
      terms: biz.terms,
      stockApplied: false,
      sample: true
    };
  });
  biz.nextNo = defs.length + 1;
  return { biz, clients, items, invoices };
}

function normalizeDb(x) {
  return {
    biz: Object.assign(defaultBiz(), (x && x.biz) || {}),
    clients: Array.isArray(x && x.clients) ? x.clients : [],
    items: Array.isArray(x && x.items) ? x.items : [],
    invoices: Array.isArray(x && x.invoices) ? x.invoices : []
  };
}

function readDb() {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = seedDb();
    writeDb(initial);
    return initial;
  }
  try {
    return normalizeDb(JSON.parse(fs.readFileSync(DB_FILE, 'utf8')));
  } catch {
    const fallback = seedDb();
    writeDb(fallback);
    return fallback;
  }
}

function writeDb(data) {
  ensureDataDir();
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(normalizeDb(data), null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

function readMessages() {
  ensureDataDir();
  if (!fs.existsSync(MESSAGES_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMessages(msgs) {
  ensureDataDir();
  const tmp = `${MESSAGES_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(msgs, null, 2), 'utf8');
  fs.renameSync(tmp, MESSAGES_FILE);
}

function tracked(it) {
  return it && it.stock !== '' && it.stock != null;
}

function applyStock(db, inv, dir) {
  for (const l of inv.lines || []) {
    if (!l.itemId) continue;
    const it = db.items.find((x) => x.id === l.itemId);
    if (tracked(it)) {
      it.stock = (+it.stock || 0) + dir * (+l.qty || 0);
    }
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function uid(prefix = '') {
  return prefix + crypto.randomBytes(4).toString('hex');
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    // Serve frontend at /
    if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      if (!fs.existsSync(FRONTEND_FILE)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Frontend index.html not found');
      }
      const html = fs.readFileSync(FRONTEND_FILE, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    }

    if (req.method === 'GET' && pathname === '/logo.jpg') {
      if (!fs.existsSync(LOGO_FILE)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Logo not found');
      }
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      return res.end(fs.readFileSync(LOGO_FILE));
    }

    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, app: 'SharmaERP', timestamp: new Date().toISOString() });
    }

    // Full DB read / replace
    if (pathname === '/api/data') {
      if (req.method === 'GET') {
        return sendJson(res, 200, readDb());
      }
      if (req.method === 'PUT') {
        const body = await parseBody(req);
        if (!body || typeof body !== 'object' || !Array.isArray(body.clients) || !Array.isArray(body.items) || !Array.isArray(body.invoices) || typeof body.biz !== 'object') {
          return sendJson(res, 400, { error: 'Invalid data structure' });
        }
        const saved = normalizeDb(body);
        writeDb(saved);
        return sendJson(res, 200, saved);
      }
    }

    // Business settings
    if (pathname === '/api/biz' && req.method === 'PUT') {
      const body = await parseBody(req);
      const db = readDb();
      db.biz = Object.assign(db.biz, body);
      writeDb(db);
      return sendJson(res, 200, db.biz);
    }

    // Clients
    if (pathname === '/api/clients' && req.method === 'POST') {
      const body = await parseBody(req);
      if (!body.name || !String(body.name).trim()) {
        return sendJson(res, 400, { error: 'Customer name is required' });
      }
      const db = readDb();
      const rec = {
        id: body.id || uid('c'),
        name: String(body.name).trim(),
        gstin: String(body.gstin || '').toUpperCase().trim(),
        state: String(body.state || '').trim(),
        phone: String(body.phone || '').trim(),
        email: String(body.email || '').trim(),
        address: String(body.address || '').trim(),
        sample: false
      };
      db.clients.push(rec);
      writeDb(db);
      return sendJson(res, 201, rec);
    }

    if (pathname.startsWith('/api/clients/')) {
      const id = decodeURIComponent(pathname.slice('/api/clients/'.length));
      const db = readDb();
      const idx = db.clients.findIndex((c) => c.id === id);
      if (idx === -1) return sendJson(res, 404, { error: 'Customer not found' });

      if (req.method === 'PUT') {
        const body = await parseBody(req);
        const rec = Object.assign({}, db.clients[idx], body, { id, sample: false });
        db.clients[idx] = rec;
        writeDb(db);
        return sendJson(res, 200, rec);
      }
      if (req.method === 'DELETE') {
        const used = db.invoices.filter((i) => i.clientId === id).length;
        if (used > 0) {
          return sendJson(res, 400, { error: `This customer has ${used} invoice(s). Delete those first.` });
        }
        db.clients.splice(idx, 1);
        writeDb(db);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Items (Inventory)
    if (pathname === '/api/items' && req.method === 'POST') {
      const body = await parseBody(req);
      if (!body.name || !String(body.name).trim()) {
        return sendJson(res, 400, { error: 'Item name is required' });
      }
      const db = readDb();
      const rec = {
        id: body.id || uid('t'),
        name: String(body.name).trim(),
        sku: String(body.sku || '').trim(),
        hsn: String(body.hsn || '').trim(),
        rate: Number(body.rate) || 0,
        tax: Number(body.tax) || 0,
        stock: body.stock === '' || body.stock == null ? '' : Number(body.stock),
        reorder: body.reorder === '' || body.reorder == null ? '' : Number(body.reorder),
        sample: false
      };
      db.items.push(rec);
      writeDb(db);
      return sendJson(res, 201, rec);
    }

    if (pathname.startsWith('/api/items/')) {
      const id = decodeURIComponent(pathname.slice('/api/items/'.length));
      const db = readDb();
      const idx = db.items.findIndex((t) => t.id === id);
      if (idx === -1) return sendJson(res, 404, { error: 'Item not found' });

      if (req.method === 'PUT') {
        const body = await parseBody(req);
        const rec = Object.assign({}, db.items[idx], body, { id, sample: false });
        db.items[idx] = rec;
        writeDb(db);
        return sendJson(res, 200, rec);
      }
      if (req.method === 'DELETE') {
        db.items.splice(idx, 1);
        writeDb(db);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Invoices
    if (pathname === '/api/invoices' && req.method === 'POST') {
      const body = await parseBody(req);
      const db = readDb();
      const autoNo = `${db.biz.prefix}${String(db.biz.nextNo).padStart(4, '0')}`;
      const rec = {
        id: body.id || uid('i'),
        number: String(body.number || autoNo).trim(),
        clientId: body.clientId,
        issue: body.issue || isoDate(),
        due: body.due || isoDate(),
        status: body.status || 'draft',
        supply: body.supply || 'intra',
        lines: Array.isArray(body.lines) ? body.lines : [],
        discount: body.discount || { type: 'pct', value: 0 },
        notes: body.notes || '',
        terms: body.terms || db.biz.terms,
        paidOn: body.status === 'paid' ? (body.paidOn || isoDate()) : '',
        stockApplied: false,
        sample: false
      };
      if (rec.status !== 'draft') {
        applyStock(db, rec, -1);
        rec.stockApplied = true;
      }
      db.invoices.push(rec);
      if (rec.number === autoNo) {
        db.biz.nextNo = (+db.biz.nextNo || 1) + 1;
      }
      writeDb(db);
      return sendJson(res, 201, { invoice: rec, db });
    }

    if (pathname.startsWith('/api/invoices/')) {
      const rest = pathname.slice('/api/invoices/'.length);
      const isStatus = rest.endsWith('/status');
      const id = decodeURIComponent(isStatus ? rest.slice(0, -'/status'.length) : rest);
      const db = readDb();
      const idx = db.invoices.findIndex((i) => i.id === id);
      if (idx === -1) return sendJson(res, 404, { error: 'Invoice not found' });

      if (isStatus && req.method === 'PATCH') {
        const body = await parseBody(req);
        const inv = db.invoices[idx];
        const st = body.status;
        if (!['draft', 'sent', 'paid'].includes(st)) {
          return sendJson(res, 400, { error: 'Invalid status' });
        }
        if (st !== 'draft' && !inv.stockApplied) {
          applyStock(db, inv, -1);
          inv.stockApplied = true;
        }
        inv.status = st;
        inv.paidOn = st === 'paid' ? isoDate() : '';
        writeDb(db);
        return sendJson(res, 200, { invoice: inv, db });
      }

      if (req.method === 'PUT') {
        const body = await parseBody(req);
        const old = db.invoices[idx];
        if (old.stockApplied) applyStock(db, old, +1);
        const rec = Object.assign({}, old, body, { id, stockApplied: false, sample: false });
        if (rec.status !== 'draft') {
          applyStock(db, rec, -1);
          rec.stockApplied = true;
        }
        db.invoices[idx] = rec;
        writeDb(db);
        return sendJson(res, 200, { invoice: rec, db });
      }

      if (req.method === 'DELETE') {
        const old = db.invoices[idx];
        if (old.stockApplied) applyStock(db, old, +1);
        db.invoices.splice(idx, 1);
        writeDb(db);
        return sendJson(res, 200, { ok: true, db });
      }
    }

    // Contact messages
    if (pathname === '/api/contact' && req.method === 'POST') {
      const body = await parseBody(req);
      if (!body.name || !body.email || !body.message) {
        return sendJson(res, 400, { error: 'Name, email, and message are required' });
      }
      const msgs = readMessages();
      const msg = {
        id: uid('m'),
        name: String(body.name).trim(),
        email: String(body.email).trim(),
        topic: String(body.topic || 'Question').trim(),
        message: String(body.message).trim(),
        createdAt: new Date().toISOString()
      };
      msgs.push(msg);
      writeMessages(msgs);
      return sendJson(res, 201, { ok: true, message: msg });
    }

    if (pathname === '/api/messages' && req.method === 'GET') {
      return sendJson(res, 200, readMessages());
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`SharmaERP server running at http://localhost:${PORT}`);
});
