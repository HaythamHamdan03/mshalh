import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';

const router = Router();

// Branch employees MUST be linked to an existing, active branch
async function validateBranchForRole(role: string, branchId: string | null | undefined): Promise<string | null> {
  if (role !== 'BRANCH') return null;
  if (!branchId) return 'يجب اختيار الفرع لموظف الفرع';
  const branch = await prisma.branch.findUnique({ where: { id: branchId } });
  if (!branch) return 'الفرع المحدد غير موجود';
  if (!branch.isActive) return 'الفرع المحدد معطل';
  return null;
}

router.use(authenticate);

// GET /api/users  — admin only
router.get('/', requireRole('ADMIN'), async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      include: { branch: { select: { id: true, name: true, code: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(users.map(u => ({ ...u, passwordHash: undefined })));
  } catch (err) {
    res.status(500).json({ error: 'خطأ في جلب المستخدمين' });
  }
});

// POST /api/users — admin only
router.post('/', requireRole('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { name, username, password, role, branchId } = req.body;
    if (!name || !username || !password) {
      res.status(400).json({ error: 'الاسم واسم المستخدم وكلمة المرور مطلوبة' }); return;
    }

    const cleanUsername = String(username).trim();
    const exists = await prisma.user.findUnique({ where: { username: cleanUsername } });
    if (exists) { res.status(400).json({ error: 'اسم المستخدم مستخدم بالفعل' }); return; }

    const finalRole = role || 'BRANCH';
    const branchError = await validateBranchForRole(finalRole, branchId);
    if (branchError) { res.status(400).json({ error: branchError }); return; }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { name, username: cleanUsername, passwordHash, role: finalRole, branchId: branchId || null },
      include: { branch: true },
    });

    res.status(201).json({ ...user, passwordHash: undefined });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في إنشاء المستخدم' });
  }
});

// PUT /api/users/:id — admin only
router.put('/:id', requireRole('ADMIN'), async (req: AuthRequest, res) => {
  try {
    const { name, role, branchId, isActive, password } = req.body;

    const current = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!current) { res.status(404).json({ error: 'المستخدم غير موجود' }); return; }

    // Only touch fields that were actually sent (toggling isActive must NOT wipe the branch)
    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (role !== undefined) updateData.role = role;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (branchId !== undefined) updateData.branchId = branchId || null;

    const finalRole = role ?? current.role;
    const finalBranchId = branchId !== undefined ? (branchId || null) : current.branchId;
    // Only enforce when role/branch is being changed, so old bad rows can still be (de)activated
    if (role !== undefined || branchId !== undefined) {
      const branchError = await validateBranchForRole(finalRole, finalBranchId);
      if (branchError) { res.status(400).json({ error: branchError }); return; }
    }

    if (password) {
      updateData.passwordHash = await bcrypt.hash(password, 12);
    }

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: updateData,
      include: { branch: true },
    });

    res.json({ ...user, passwordHash: undefined });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في تحديث المستخدم' });
  }
});

// PATCH /api/users/me/password — any authenticated user
router.patch('/me/password', async (req: AuthRequest, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) { res.status(404).json({ error: 'المستخدم غير موجود' }); return; }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) { res.status(400).json({ error: 'كلمة المرور الحالية غير صحيحة' }); return; }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في تغيير كلمة المرور' });
  }
});

export { router as usersRoutes };
