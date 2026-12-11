/**
 * Contrat minimal du widget d'upload Cloudinary (script tiers chargé dans
 * `index.html`). Utile au back-office pour les images d'articles et le logo.
 */

export interface CloudinaryUploadResult {
  event?: string;
  info?: {
    secure_url?: string;
    public_id?: string;
  };
}

export interface CloudinaryWidget {
  open: () => void;
}

export interface CloudinaryGlobal {
  createUploadWidget: (
    options: Record<string, unknown>,
    callback: (error: unknown, result: CloudinaryUploadResult) => void
  ) => CloudinaryWidget;
}

declare global {
  interface Window {
    cloudinary?: CloudinaryGlobal;
  }
}
