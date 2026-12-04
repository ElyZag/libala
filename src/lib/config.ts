export function appUrl() {
  const url = new URL(process.env.APP_URL ?? "http://localhost:3000");
  if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new Error("APP_URL doit désigner l’origine du site.");
  }
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("APP_URL doit utiliser HTTPS en production.");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Protocole APP_URL invalide.");
  return url.origin;
}

export function absolute(path: string) {
  return new URL(path, appUrl()).href;
}
