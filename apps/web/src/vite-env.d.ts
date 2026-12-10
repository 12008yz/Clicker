/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  Telegram?: {
    WebApp: {
      ready: () => void;
      expand: () => void;
      initData: string;
      platform?: string;
      initDataUnsafe?: {
        user?: {
          id: number;
          first_name?: string;
          username?: string;
          photo_url?: string;
        };
      };
      openInvoice: (url: string, callback?: (status: string) => void) => void;
      openTelegramLink?: (url: string) => void;
      close?: () => void;
      showAlert?: (message: string, callback?: () => void) => void;
      showPopup?: (
        params: {
          title?: string;
          message: string;
          buttons?: { id?: string; type?: string; text?: string }[];
        },
        callback?: (buttonId: string) => void,
      ) => void;
      HapticFeedback?: {
        impactOccurred: (style: "light" | "medium" | "heavy") => void;
      };
      version?: string;
      isVersionAtLeast?: (version: string) => boolean;
      shareMessage?: (
        msgId: string,
        callback?: (success: boolean) => void,
      ) => void;
    };
  };
}