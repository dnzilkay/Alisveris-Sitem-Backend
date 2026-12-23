import { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config';
import prisma from '../prisma';

export type AuthUser = { id: number; role: string };

// Demo verisinde rol hem "admin" hem "Admin" olarak kayıtlı.
export const isAdmin = (user?: AuthUser): boolean => user?.role.toLowerCase() === 'admin';

export const currentUser = (res: Response): AuthUser | undefined => res.locals.user;

// Token'daki rol yerine veritabanındaki güncel kayıt kullanılır; böylece silinen
// veya yetkisi alınan bir kullanıcının eski token'ı işe yaramaz.
async function findUser(req: Request): Promise<AuthUser | undefined> {
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme.toLowerCase() !== 'bearer' || !token) return undefined;

    let id: unknown;
    try {
        const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
        id = typeof payload === 'object' ? payload.id : undefined;
    } catch {
        return undefined;
    }
    if (typeof id !== 'number') return undefined;

    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    return user ?? undefined;
}

// Token varsa kullanıcıyı ekler, yoksa isteği misafir olarak sürdürür.
export async function optionalAuth(req: Request, res: Response, next: NextFunction) {
    try {
        res.locals.user = await findUser(req);
        next();
    } catch (error) {
        next(error);
    }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
    try {
        const user = await findUser(req);
        if (!user) {
            res.status(401).json({ error: 'Authentication required' });
            return;
        }
        res.locals.user = user;
        next();
    } catch (error) {
        next(error);
    }
}

function adminOnly(req: Request, res: Response, next: NextFunction) {
    if (!isAdmin(currentUser(res))) {
        res.status(403).json({ error: 'Admin access required' });
        return;
    }
    next();
}

function selfOrAdmin(req: Request, res: Response, next: NextFunction) {
    const user = currentUser(res);
    if (user?.id !== Number(req.params.id) && !isAdmin(user)) {
        res.status(403).json({ error: 'Access denied' });
        return;
    }
    next();
}

export const requireAdmin: RequestHandler[] = [requireAuth, adminOnly];
export const requireSelfOrAdmin: RequestHandler[] = [requireAuth, selfOrAdmin];
