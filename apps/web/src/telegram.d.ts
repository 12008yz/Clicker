export {};

declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        ready: () => void;
        expand: () => void;
        initData: string;
        openInvoice: (url: string, callback?: (status: string) => void) => void;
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
}