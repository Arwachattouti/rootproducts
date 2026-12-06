import express from 'express';
import {
    sendMessage,
    getMessages,
    updateMessageStatus,
    deleteMessage
} from '../controllers/MessageController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { contactMessageLimiter } from '../middleware/ContactRateLimitMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';

const router = express.Router();

router.route('/')
    .post(contactMessageLimiter, asyncHandler(sendMessage))
    .get(protect, admin, asyncHandler(getMessages));

router.route('/:id')
    .put(protect, admin, asyncHandler(updateMessageStatus))
    .delete(protect, admin, asyncHandler(deleteMessage));

export default router;
