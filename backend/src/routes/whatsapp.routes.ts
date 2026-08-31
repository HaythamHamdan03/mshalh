import { Router } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getAllStatuses, getBranchStatus, forceReconnect, initBranchClient } from '../services/whatsapp.manager';
import { prisma } from '../lib/prisma';

const router = Router();
router.use(authenticate);

// GET /api/whatsapp/status — returns all branches (admin view)
router.get('/status', (_req, res) => {
  res.json(getAllStatuses());
});

// GET /api/whatsapp/status/:branchCode
router.get('/status/:branchCode', (req: AuthRequest, res) => {
  const s = getBranchStatus(req.params.branchCode);
  res.json(s ?? { status: 'disconnected', qrDataUrl: null, branchName: req.params.branchCode });
});

// POST /api/whatsapp/reconnect/:branchCode — clears session and forces fresh QR
router.post('/reconnect/:branchCode', (req: AuthRequest, res) => {
  const { branchCode } = req.params;
  const current = getBranchStatus(branchCode);
  forceReconnect(branchCode, current?.branchName ?? branchCode);
  res.json({ ok: true });
});

// POST /api/whatsapp/start-all — manually initialize all active branches (admin only)
router.post('/start-all', async (_req, res) => {
  const branches = await prisma.branch.findMany({
    where: { isActive: true, NOT: { code: 'FCT' } },
  });
  for (let i = 0; i < branches.length; i++) {
    const branch = branches[i];
    setTimeout(() => initBranchClient(branch.code, branch.name), i * 30_000);
  }
  res.json({ ok: true, branches: branches.map(b => b.code) });
});

export { router as whatsappRoutes };
