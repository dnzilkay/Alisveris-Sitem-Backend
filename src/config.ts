import 'dotenv/config';

const MIN_SECRET_LENGTH = 32;

function readJwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
        throw new Error(
            `JWT_SECRET tanımlı olmalı ve en az ${MIN_SECRET_LENGTH} karakter içermeli. Örnek için .env.example dosyasına bakın.`
        );
    }
    return secret;
}

export const JWT_SECRET = readJwtSecret();
