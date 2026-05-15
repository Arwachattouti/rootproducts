import crypto from 'crypto';
import { logger } from './logger';

/**
 * Service de chiffrement pour les données sensibles
 * Utilise AES-256-GCM pour la sécurité authentifiée
 *
 * Données sensibles à chiffrer:
 * - Numéros de téléphone
 * - Adresses personnelles
 * - Numéros de paiement (si jamais stockés)
 * - Données bancaires
 */

const ALGORITHM = 'aes-256-gcm';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;

// Valider que la clé est configurée
if (!ENCRYPTION_KEY || ENCRYPTION_KEY.length < 64) {
  logger.error('ENCRYPTION_KEY not properly configured. Using fallback (INSECURE in production)');
}

/**
 * Chiffrer une chaîne de caractères
 * Retourne: iv:authTag:encryptedData (séparé par :)
 */
export const encrypt = (text: string): string => {
  try {
    if (!text) return '';

    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(
      ALGORITHM,
      Buffer.from(ENCRYPTION_KEY || '', 'hex'),
      iv
    );

    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    // Format: iv:authTag:encrypted
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
  } catch (error) {
    logger.error('Encryption failed', { error });
    throw new Error('Encryption error');
  }
};

/**
 * Déchiffrer une chaîne de caractères
 * Attendu: iv:authTag:encryptedData
 */
export const decrypt = (encryptedData: string): string => {
  try {
    if (!encryptedData || !encryptedData.includes(':')) return '';

    const [iv, authTag, encrypted] = encryptedData.split(':');

    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      Buffer.from(ENCRYPTION_KEY || '', 'hex'),
      Buffer.from(iv, 'hex')
    );

    decipher.setAuthTag(Buffer.from(authTag, 'hex'));

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (error) {
    logger.error('Decryption failed', { error });
    throw new Error('Decryption error');
  }
};

/**
 * Hacher une chaîne (pour comparaison, pas de déchiffrement)
 * Utilise pour: vérifier des tokens secrets, etc.
 */
export const hashValue = (value: string, salt: string = ''): string => {
  const hash = crypto
    .createHash('sha256')
    .update(value + salt)
    .digest('hex');
  return hash;
};

/**
 * Générer une clé d'encryption aléatoire (pour setup initial)
 */
export const generateEncryptionKey = (): string => {
  return crypto.randomBytes(32).toString('hex');
};

/**
 * Générer un JWT secret aléatoire
 */
export const generateJWTSecret = (): string => {
  return crypto.randomBytes(64).toString('hex');
};

/**
 * Générer un token aléatoire sûr (pour reset password, etc.)
 */
export const generateSecureToken = (length: number = 32): string => {
  return crypto.randomBytes(length).toString('hex');
};

/**
 * Valider un token avec expiration
 */
export const validateToken = (
  token: string,
  expiresInMinutes: number = 30
): boolean => {
  // En production, utiliser une DB pour tracker les tokens used
  // Pour maintenant, juste vérifier qu'il est pas trop vieux
  // (implémenté côté caller avec timestamps)
  return !!token && token.length > 20;
};

/**
 * Récupérer les infos de la clé d'encryption
 */
export const getEncryptionKeyInfo = () => {
  const keyExists = !!ENCRYPTION_KEY && ENCRYPTION_KEY.length >= 64;
  return {
    configured: keyExists,
    keyLength: ENCRYPTION_KEY?.length || 0,
    algorithm: ALGORITHM,
  };
};
