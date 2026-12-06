// src/utils/generateToken.ts

import jwt from 'jsonwebtoken';
import { Response } from 'express';
import { IUser } from '../models/UserModel'; 

/**
 * Génère un JWT et le place dans un cookie HTTP-only.
 * @param res L'objet de réponse Express.
 * @param userId L'ID de l'utilisateur à encoder.
 */
const generateToken = (res: Response, userId: string) => {
    // 1. Création du Token
    const token = jwt.sign(
        { userId }, // Payload: l'ID utilisateur est suffisant pour l'identification
        process.env.JWT_SECRET as string, // La clé secrète du fichier .env
        { expiresIn: '30d' } // Le token expire après 30 jours
    );

    // 2. Configuration et envoi du Cookie sécurisé
    // `secure` ne doit être vrai qu'en HTTPS : sinon le navigateur rejette
    // le cookie et la connexion échoue silencieusement en local (http://localhost).
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('jwt', token, {
        httpOnly: true, // Inaccessible au JavaScript client (anti-XSS)
        secure: isProduction,
        sameSite: 'lax', // 'strict' casserait aussi les liens entrants (emails, réseaux)
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 jours
    });
};

export default generateToken;