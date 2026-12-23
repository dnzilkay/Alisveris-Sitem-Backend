import { PrismaClient } from '@prisma/client';

const testUrl = process.env.TEST_DATABASE_URL;

// Şifre özeti hiçbir sorguda varsayılan olarak dönmez.
// Yalnızca giriş akışı `omit: { password: false }` ile açıkça ister.
const prisma = new PrismaClient({
    omit: { user: { password: true } },
    ...(testUrl ? { datasourceUrl: testUrl } : {}),
});

export default prisma;
