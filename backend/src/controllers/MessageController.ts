import { Request, Response } from 'express';
import MessageModel from '../models/MessageModel';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';

// @desc    Envoyer un message (Public)
// @route   POST /api/messages
export const sendMessage = async (req: Request, res: Response) => {
    try {
        const { name, email, subject, message, userId } = req.body;

        const newMessage = await MessageModel.create({
            name,
            email,
            subject,
            message,
            user: userId || null
        });

        res.status(201).json(newMessage);
    } catch (error) {
        console.error('Erreur lors de l\'envoi du message:', error);
        res.status(500).json({ message: 'Erreur Serveur Interne' });
    }
};

// @desc    Récupérer tous les messages (Admin)
// @route   GET /api/messages
export const getMessages = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const messages = await MessageModel.find({}).sort({ createdAt: -1 });
        res.status(200).json(messages);
    } catch (error) {
        res.status(500).json({ message: 'Erreur Serveur Interne' });
    }
};

// @desc    Mettre à jour le statut du message (Admin)
// @route   PUT /api/messages/:id
export const updateMessageStatus = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const message = await MessageModel.findById(req.params.id);
        if (message) {
            message.status = req.body.status || message.status;
            const updatedMessage = await message.save();
            res.json(updatedMessage);
        } else {
            res.status(404).json({ message: 'Message non trouvé' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Erreur Serveur Interne' });
    }
};

// @desc    Supprimer un message (Admin)
// @route   DELETE /api/messages/:id
export const deleteMessage = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const message = await MessageModel.findById(req.params.id);
        if (message) {
            await message.deleteOne();
            res.json({ message: 'Message supprimé avec succès' });
        } else {
            res.status(404).json({ message: 'Message non trouvé' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Erreur Serveur Interne' });
    }
};
