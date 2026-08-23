import { Router } from 'express';
import { authenticateToken, requireRole } from '../middleware/auth';
import {
  getDictionaryEntries,
  createDictionaryEntry,
  getMediaAssets,
  createMediaAsset,
} from '../controllers/contentController';

const router = Router();

// Public endpoints (or logged-in users only depending on business logic)
router.get('/dictionary', getDictionaryEntries);
router.get('/media', getMediaAssets);

// Protected endpoints for CMS editors/admins
router.post('/dictionary', authenticateToken, requireRole(['ADMIN', 'CONTENT_EDITOR', 'SUPER_ADMIN']), createDictionaryEntry);
router.post('/media', authenticateToken, requireRole(['ADMIN', 'CONTENT_EDITOR', 'SUPER_ADMIN']), createMediaAsset);

export default router;
