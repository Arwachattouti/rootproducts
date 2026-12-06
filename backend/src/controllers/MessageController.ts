import { Request, Response } from 'express';
import { deleteRows, insertRow, selectRows, updateRows } from '../db/supabaseRest';
import { contactMessageSchema } from '../validations/MessageValidation';
import { sendContactMessageEmail } from '../utils/emailService';
import { getRouteParam } from '../utils/RouteParams';

export const sendMessage = async (req: Request, res: Response) => {
    const validation = contactMessageSchema.safeParse(req.body);
    if (!validation.success) {
        return res.status(400).json({ success: false, message: 'Vérifiez les champs du formulaire.' });
    }

    const { name, email, subject, message, website } = validation.data;
    if (website) return res.status(202).json({ success: true, message: 'Votre message a bien été reçu.' });

    try {
        const savedMessage = await insertRow('contact_messages', { name, email, subject, message });
        let notificationStatus: 'sent' | 'pending' = 'pending';
        try {
            notificationStatus = await sendContactMessageEmail({ name, email, subject, message }) ? 'sent' : 'pending';
        } catch {
            notificationStatus = 'pending';
        }
        return res.status(201).json({
            success: true,
            message: 'Votre message a bien été enregistré. Nous vous répondrons dès que possible.',
            notificationStatus,
            id: savedMessage._id,
        });
    } catch {
        return res.status(500).json({ success: false, message: 'Impossible d’enregistrer votre message. Réessayez plus tard.' });
    }
};

export const getMessages = async (req: Request, res: Response) => {
    try {
        const messages = await selectRows('contact_messages', { order: 'created_at.desc', limit: 1000 });
        return res.status(200).json(messages);
    } catch {
        return res.status(500).json({ message: 'Erreur interne du serveur.' });
    }
};

export const updateMessageStatus = async (req: Request, res: Response) => {
    const id = getRouteParam(req, 'id');
    try {
        const message = (await selectRows('contact_messages', { filters: { id }, limit: 1 }))[0];
        if (!message) return res.status(404).json({ message: 'Message introuvable.' });
        return res.json((await updateRows('contact_messages', { id }, { status: req.body.status || message.status }))[0]);
    } catch {
        return res.status(500).json({ message: 'Erreur interne du serveur.' });
    }
};

export const deleteMessage = async (req: Request, res: Response) => {
    const id = getRouteParam(req, 'id');
    try {
        if (!(await deleteRows('contact_messages', { id }))) return res.status(404).json({ message: 'Message introuvable.' });
        return res.json({ message: 'Message supprimé.' });
    } catch {
        return res.status(500).json({ message: 'Erreur interne du serveur.' });
    }
};
