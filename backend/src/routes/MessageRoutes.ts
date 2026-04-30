import express from 'express';
import {
    sendMessage,
    getMessages,
    updateMessageStatus,
    deleteMessage
} from '../controllers/MessageController';
import { protect, admin } from '../middleware/AuthMiddleware';

const router = express.Router();

router.route('/')
    .post(sendMessage)
    .get(protect, admin, getMessages);

router.route('/:id')
    .put(protect, admin, updateMessageStatus)
    .delete(protect, admin, deleteMessage);

export default router;
