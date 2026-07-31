import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

// Phase 1 smoke-test route: proves requireAuth rejects/accepts correctly (removed once real routes land).
router.get('/', requireAuth, (req: Request, res: Response) => {
  res.json({ user: req.user })
})

export default router
