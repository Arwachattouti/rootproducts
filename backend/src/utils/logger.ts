import winston from 'winston';
import path from 'path';
import fs from 'fs';

// Créer dossier logs s'il n'existe pas.
// IMPORTANT (Vercel serverless) : le système de fichiers y est en lecture
// seule (hors /tmp). Un mkdirSync qui échoue LEVAIT une exception au
// chargement du module -> crash de la fonction -> 500 plateforme sur
// toutes les routes API. On dégrade donc proprement en console-only.
const logsDir = path.join(__dirname, '../../logs');
let canWriteLogFiles = process.env.NODE_ENV !== 'production';
if (canWriteLogFiles) {
    try {
        if (!fs.existsSync(logsDir)) {
            fs.mkdirSync(logsDir, { recursive: true });
        }
    } catch {
        canWriteLogFiles = false;
    }
}

export const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
        winston.format.timestamp({
            format: 'YYYY-MM-DD HH:mm:ss'
        }),
        winston.format.errors({ stack: true }),
        winston.format.json()
    ),
    defaultMeta: { service: 'root-products' },
    transports: [
        // Fichiers uniquement en local (jamais sur Vercel serverless)
        ...(canWriteLogFiles ? [
            new winston.transports.File({
                filename: path.join(logsDir, 'error.log'),
                level: 'error',
                maxsize: 10485760, // 10MB
                maxFiles: 5
            }),
            new winston.transports.File({
                filename: path.join(logsDir, 'combined.log'),
                maxsize: 10485760, // 10MB
                maxFiles: 5
            }),
        ] : []),
        // Console partout (Vercel capture stdout ; indispensable en production)
        new winston.transports.Console({
            format: winston.format.combine(
                ...(process.env.NODE_ENV !== 'production' ? [winston.format.colorize()] : []),
                winston.format.simple()
            )
        })
    ]
});

export const setupLogging = () => {
    if (process.env.NODE_ENV === 'production') {
        console.log = (msg: any) => logger.info(msg);
        console.error = (msg: any) => logger.error(msg);
        console.warn = (msg: any) => logger.warn(msg);
    }
};
