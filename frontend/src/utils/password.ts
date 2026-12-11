/**
 * Règle de mot de passe, partagée par l'inscription et le « compte en une
 * étape » du tunnel (P0-3).
 *
 * Elle reproduit exactement `PASSWORD_REGEX` de
 * `backend/src/validations/UserValidation.ts` : 8 caractères minimum, une
 * majuscule, un chiffre et un caractère spécial. Avant, l'inscription annonçait
 * « minimum 6 caractères » puis le serveur refusait : le client corrigeait un
 * mot de passe qui n'était pas le problème.
 */
export const isStrongPassword = (password: string): boolean =>
  /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/.test(password);

export const PASSWORD_HINT =
  '8 caractères minimum, une majuscule, un chiffre et un caractère spécial';
