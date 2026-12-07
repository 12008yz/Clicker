/** Путь к файлу в `public/` с учётом Vite BASE_URL. */
export function publicUrl(path: string): string {
  const base = import.meta.env.BASE_URL;
  const file = path.startsWith("/") ? path.slice(1) : path;
  return `${base}${file}`;
}