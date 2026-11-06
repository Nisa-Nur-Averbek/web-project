import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { asyncHandler, HttpError } from '../utils/errors.js';
import { validate } from '../utils/validate.js';
import { authenticate, clearAuthCookie, setAuthCookie, signToken } from '../middleware/auth.js';
import { authLimiter } from '../middleware/security.js';

const router = Router();

const password = z
  .string()
  .min(8, 'Parola en az 8 karakter olmalıdır.')
  .max(72)
  .regex(/[A-Za-z]/, 'Parola en az bir harf içermelidir.')
  .regex(/[0-9]/, 'Parola en az bir rakam içermelidir.');

// Rol yalnızca VOLUNTEER veya ASSOCIATION_MANAGER olabilir; SUPERADMIN kayıt formundan asla alınmaz.
const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Geçerli bir e-posta girin.').max(160),
  password,
  firstName: z.string().trim().min(1, 'Ad zorunludur.').max(80),
  lastName: z.string().trim().min(1, 'Soyad zorunludur.').max(80),
  role: z.enum(['VOLUNTEER', 'ASSOCIATION_MANAGER']).default('VOLUNTEER'),
});
const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(1).max(72),
});

const publicUser = (u, profile) => ({
  id: u.id,
  email: u.email,
  role: u.role,
  firstName: profile?.firstName ?? null,
  lastName: profile?.lastName ?? null,
});

// Zamanlama farkıyla kullanıcı varlığını sızdırmamak için sahte hash ile karşılaştırma yapılır.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-1', 10);

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { email, password: pw, firstName, lastName, role } = req.valid.body;
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw new HttpError(409, 'EMAIL_TAKEN', 'Bu e-posta adresi zaten kayıtlı.');
    const passwordHash = await bcrypt.hash(pw, 10);
    const user = await prisma.user.create({
      data: { email, passwordHash, role, profile: { create: { firstName, lastName } } },
      include: { profile: true },
    });
    setAuthCookie(res, signToken(user));
    res.status(201).json({ data: publicUser(user, user.profile) });
  }),
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password: pw } = req.valid.body;
    const user = await prisma.user.findUnique({ where: { email }, include: { profile: true } });
    const ok = await bcrypt.compare(pw, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, 'INVALID_CREDENTIALS', 'E-posta veya parola hatalı.');
    if (!user.isActive) throw new HttpError(403, 'ACCOUNT_DISABLED', 'Hesabınız devre dışı bırakılmış.');
    setAuthCookie(res, signToken(user));
    res.json({ data: publicUser(user, user.profile) });
  }),
);

// Çıkış: tokenVersion artırılır, böylece çalınmış/eski token'lar da geçersiz olur.
router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    await prisma.user.update({ where: { id: req.user.id }, data: { tokenVersion: { increment: 1 } } });
    clearAuthCookie(res);
    res.json({ data: { ok: true } });
  }),
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { profile: true, managerOf: { include: { association: { select: { id: true, name: true, status: true } } } } },
    });
    res.json({
      data: { ...publicUser(user, user.profile), association: user.managerOf[0]?.association ?? null },
    });
  }),
);

export default router;
