import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { asyncHandler, forbidden, unauthorized } from '../utils/errors.js';

export function signToken(user) {
  return jwt.sign({ sub: user.id, v: user.tokenVersion }, config.jwtSecret, { expiresIn: config.jwtExpiresInSeconds });
}

const cookieOpts = () => ({ httpOnly: true, secure: config.isProd, sameSite: config.cookieSameSite, path: '/' });

export function setAuthCookie(res, token) {
  res.cookie(config.cookieName, token, { ...cookieOpts(), maxAge: config.jwtExpiresInSeconds * 1000 });
}
export function clearAuthCookie(res) {
  res.clearCookie(config.cookieName, cookieOpts());
}

async function resolveUser(req) {
  const token = req.cookies?.[config.cookieName];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await prisma.user.findUnique({
      where: { id: Number(payload.sub) },
      select: { id: true, email: true, role: true, isActive: true, tokenVersion: true },
    });
    if (!user || !user.isActive || user.tokenVersion !== payload.v) return null;
    return user;
  } catch {
    return null;
  }
}

export const optionalAuth = asyncHandler(async (req, _res, next) => {
  req.user = await resolveUser(req);
  next();
});

export const authenticate = asyncHandler(async (req, _res, next) => {
  const user = await resolveUser(req);
  if (!user) throw unauthorized();
  req.user = user;
  next();
});

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (!roles.includes(req.user.role)) return next(forbidden());
  next();
};

/** Yöneticinin derneği req.association olarak yüklenir. Kaynak sahipliği buradan doğrulanır. */
export const loadManagedAssociation = asyncHandler(async (req, _res, next) => {
  const link = await prisma.associationManager.findFirst({
    where: { userId: req.user.id },
    include: { association: true },
    orderBy: { id: 'asc' },
  });
  if (!link) throw forbidden('Bir derneğe bağlı değilsiniz. Önce dernek kayıt başvurusu yapın.');
  req.association = link.association;
  next();
});

export const requireApprovedAssociation = (req, _res, next) => {
  if (req.association?.status !== 'APPROVED') {
    return next(forbidden('Derneğiniz onaylı ve aktif olmadığı için bu işlem yapılamaz.'));
  }
  next();
};
