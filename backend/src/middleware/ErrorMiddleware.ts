import { Request, Response, NextFunction } from 'express';

/**
 * @desc    Middleware global pour capturer les erreurs et renvoyer une réponse JSON uniforme
 */
const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
    // Si res.statusCode est 200 par défaut, on le change en 500
    const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    
    // Log de l'erreur pour le serveur (Winston pourra être ajouté ici plus tard)
    console.error(`[Error Handler] ${err.message}`);
    if (process.env.NODE_ENV !== 'production') {
        console.error(err.stack);
    }

    res.status(statusCode).json({
        message: err.message,
        // On n'affiche la stack que si on n'est pas en production
        stack: process.env.NODE_ENV === 'production' ? null : err.stack,
    });
};

/**
 * @desc    Middleware pour capturer les routes inexistantes (404)
 */
const notFound = (req: Request, res: Response, next: NextFunction) => {
    const error = new Error(`Route non trouvée - ${req.originalUrl}`);
    res.status(404);
    next(error);
};

export { errorHandler, notFound };
