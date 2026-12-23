import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { AddressInfo } from 'node:net';
import { Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import jwt from 'jsonwebtoken';

// Testler demo veritabanının geçici bir kopyasında çalışır; asıl dosya değişmez.
const dir = mkdtempSync(path.join(tmpdir(), 'nova-api-'));
const dbFile = path.join(dir, 'test.sqlite');
copyFileSync(path.join(__dirname, '../prisma/database.sqlite'), dbFile);
const SECRET = 'yalnizca-testler-icin-kullanilan-anahtar-0123456789';
process.env.JWT_SECRET = SECRET;
process.env.TEST_DATABASE_URL = `file:${dbFile}`;

const app = require('../src/app').default;
const prisma = require('../src/prisma').default;

let server: Server;
let base: string;
let productId: number;
let admin: { id: number; token: string };
let ali: { id: number; token: string };
let veli: { id: number; token: string };

async function call(method: string, url: string, token?: string, body?: unknown) {
    const res = await fetch(base + url, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: JSON.parse(text), text };
}

async function createUser(name: string, role?: string) {
    const email = `${name}@example.com`;
    const { body } = await call('POST', '/users/register', undefined, { username: name, email, password: 'deneme123' });
    if (role) await prisma.user.update({ where: { id: body.id }, data: { role } });
    const login = await call('POST', '/users/login', undefined, { email, password: 'deneme123' });
    assert.equal(login.status, 200);
    return { id: body.id as number, token: login.body.token as string };
}

const stock = async () => (await prisma.product.findUnique({ where: { id: productId } })).stock;
const order = (token: string | undefined, extra: object = {}) =>
    call('POST', '/orders', token, { items: [{ productId, quantity: 2 }], deliveryAddress: 'Test', ...extra });

before(async () => {
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

beforeEach(async () => {
    await prisma.order.deleteMany();
    await prisma.user.deleteMany();
    await prisma.product.deleteMany();
    productId = (await prisma.product.create({ data: { name: 'Test ürünü', price: 10, stock: 5 } })).id;
    admin = await createUser('admin', 'Admin');
    ali = await createUser('ali');
    veli = await createUser('veli');
});

after(async () => {
    server.close();
    await prisma.$disconnect();
    rmSync(dir, { recursive: true, force: true });
});

test('kayıtta gönderilen rol yalnızca admin isteğinde geçerlidir', async () => {
    const data = (n: string) => ({ username: n, email: `${n}@example.com`, password: 'deneme123', role: 'admin' });
    assert.equal((await call('POST', '/users/register', undefined, data('a1'))).body.role, 'user');
    assert.equal((await call('POST', '/users/register', ali.token, data('a2'))).body.role, 'user');
    assert.equal((await call('POST', '/users/register', admin.token, data('a3'))).body.role, 'admin');
});

test('hiçbir yanıt şifre özeti içermez', async () => {
    const created = await order(ali.token);
    const responses = [
        await call('POST', '/users/register', undefined, { username: 'x', email: 'x@example.com', password: 'deneme123' }),
        await call('GET', '/users', admin.token),
        await call('PUT', `/users/${ali.id}`, ali.token, { username: 'ali2' }),
        await call('GET', '/orders', admin.token),
        await call('GET', `/orders/${created.body.id}`, ali.token),
    ];
    for (const res of responses) {
        assert.ok(res.status < 300);
        assert.doesNotMatch(res.text, /password|\$2[aby]\$/);
    }
});

test('ürün ve kategoriler herkese açık, yazma işlemleri yalnızca admine açıktır', async () => {
    assert.equal((await call('GET', '/products')).status, 200);
    assert.equal((await call('GET', `/products/${productId}`)).status, 200);
    assert.equal((await call('GET', '/categories')).status, 200);
    for (const [method, url] of [
        ['POST', '/products'], ['PUT', `/products/${productId}`], ['DELETE', `/products/${productId}`],
        ['POST', '/categories'], ['PUT', '/categories/1'], ['DELETE', '/categories/1'], ['GET', '/users'],
    ]) {
        const body = method === 'GET' ? undefined : {};
        assert.equal((await call(method, url, undefined, body)).status, 401, `${method} ${url}`);
        assert.equal((await call(method, url, ali.token, body)).status, 403, `${method} ${url}`);
    }
    assert.equal((await call('PUT', `/products/${productId}`, admin.token, { price: 15 })).body.price, 15);
    assert.equal((await call('POST', '/categories', admin.token, { name: 'Test kategorisi' })).status, 201);
});

test('kullanıcı yalnızca kendi hesabını yönetir ve rolünü değiştiremez', async () => {
    assert.equal((await call('PUT', `/users/${veli.id}`, ali.token, { username: 'x' })).status, 403);
    assert.equal((await call('DELETE', `/users/${veli.id}`, ali.token)).status, 403);
    assert.equal((await call('DELETE', `/users/${veli.id}`)).status, 401);
    const updated = await call('PUT', `/users/${ali.id}`, ali.token, { username: 'yeni', role: 'admin' });
    assert.equal(updated.body.username, 'yeni');
    assert.equal(updated.body.role, 'user');
    assert.equal((await call('PUT', `/users/${ali.id}`, admin.token, { role: 'admin' })).body.role, 'admin');
    assert.equal((await call('DELETE', `/users/${veli.id}`, veli.token)).status, 200);
});

test('sahte, eski ve geçersiz tokenlar reddedilir', async () => {
    const sign = (secret: string, options: jwt.SignOptions = {}) => jwt.sign({ id: admin.id, role: 'admin' }, secret, options);
    const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from(JSON.stringify({ id: admin.id })).toString('base64url')}.`;
    for (const token of ['x', none, sign('your-secret-key'), sign(SECRET, { expiresIn: -10 }), sign(SECRET, { algorithm: 'HS512' })]) {
        assert.equal((await call('GET', '/users', token)).status, 401);
    }
    // Yetkisi alınan admin ve silinen kullanıcı
    await prisma.user.update({ where: { id: admin.id }, data: { role: 'user' } });
    assert.equal((await call('GET', '/users', admin.token)).status, 403);
    await prisma.user.delete({ where: { id: ali.id } });
    assert.equal((await call('GET', '/orders', ali.token)).status, 401);
});

test('siparişler sahibine ve admine özeldir', async () => {
    assert.equal((await order(undefined)).status, 401);
    const mine = await order(ali.token, { userId: veli.id });
    assert.equal(mine.status, 201);
    assert.equal(mine.body.userId, ali.id);
    assert.equal((await order(admin.token, { userId: veli.id })).body.userId, veli.id);

    assert.equal((await call('GET', `/orders?userId=${veli.id}`, ali.token)).body.length, 1);
    assert.equal((await call('GET', '/orders', admin.token)).body.length, 2);
    assert.equal((await call('GET', `/orders/${mine.body.id}`, veli.token)).status, 404);
    assert.equal((await call('GET', `/orders/${mine.body.id}`, ali.token)).status, 200);
});

test('sipariş sahibi yalnızca açık siparişini iptal edebilir', async () => {
    const url = `/orders/${(await order(ali.token)).body.id}`;
    assert.equal((await call('PUT', url, ali.token, { status: 'Teslim Edildi' })).status, 403);
    assert.equal((await call('PUT', url, veli.token, { status: 'İptal Edildi' })).status, 404);
    assert.equal((await call('PUT', url, ali.token, { status: 'İptal Edildi' })).status, 200);
    assert.equal((await call('PUT', url, ali.token, { status: 'İptal Edildi' })).status, 403);
    assert.equal((await call('PUT', url, admin.token, { status: 'Hazırlanıyor' })).status, 200);
});

test('başarısız sipariş stoğu değiştirmez', async () => {
    const cases: [object, number][] = [
        [{ items: [{ productId, quantity: 2 }, { productId: 999999, quantity: 1 }] }, 400],
        [{ items: [{ productId, quantity: 3 }, { productId, quantity: 3 }] }, 400],
        [{ items: [{ productId, quantity: -5 }] }, 400],
        [{ items: [] }, 400],
        // Stok düştükten sonra kayıt aşamasında oluşan hata
        [{ deliveryAddress: 123 }, 500],
    ];
    for (const [extra, status] of cases) {
        assert.equal((await order(ali.token, extra)).status, status, JSON.stringify(extra));
        assert.equal(await stock(), 5);
    }
    assert.equal((await order(ali.token)).status, 201);
    assert.equal(await stock(), 3);
});

test('toplam ürün fiyatlarından hesaplanır, istemcinin tutarı yok sayılır', async () => {
    const second = await prisma.product.create({ data: { name: 'Kuruşlu ürün', price: 19.99, stock: 5 } });
    const items = [{ productId, quantity: 2 }, { productId: second.id, quantity: 3 }];
    const created = await order(ali.token, { items, price: 1, total: 1 });
    assert.equal(created.status, 201);
    assert.equal(created.body.price, 79.97);

    // Ürün fiyatı sonradan değişse de siparişin toplamı sabit kalır.
    await call('PUT', `/products/${productId}`, admin.token, { price: 500 });
    assert.equal((await call('GET', `/orders/${created.body.id}`, ali.token)).body.price, 79.97);
});

test('eşzamanlı siparişler stoğu eksiye düşürmez', async () => {
    const results = await Promise.all([1, 2, 3, 4].map(() => order(ali.token)));
    const created = results.filter((r) => r.status === 201).length;
    assert.ok(created >= 1 && created <= 2);
    assert.equal(await stock(), 5 - created * 2);
});
