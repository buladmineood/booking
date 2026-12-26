import { bindings, defineConfig, exports, triggers } from "cf/config";

// PRIMER пуска примерен вход и важи само локално. Празно OTVOREN затваря публикуваната версия.
export default defineConfig(({ mode }) => ({
  accountId: "936eef401ba0c57af7ed70b06505bf6e", // профилът в Cloudflare, в който е buladmin.eu
  worker: {
    name: "buladmin-booking",
    compatibilityDate: "2026-12-17",
    entrypoint: "./src/index.js",
    observability: { enabled: true, logs: { enabled: true } },
    assets: { runWorkerFirst: true, notFoundHandling: "404-page" },
    env: {
      STRANITSI: bindings.assets(),
      PRIMER: bindings.text(mode === "production" ? "" : "1"),
      OTVOREN: bindings.text("1"),
      OSNOVA: bindings.text(mode === "production" ? "https://booking.buladmin.eu" : "http://localhost:8791"), // за връзките в писмата
      PODATEL: bindings.text("booking@buladmin.eu"),
      // Общият вход. Тайната е същата като USLUGA_BOOKING_TAYNA в id.
      ID_ADRES: bindings.text(mode === "production" ? "https://id.buladmin.eu" : "http://localhost:8790"),
      ID_TAYNA: mode === "production" ? bindings.secret() : bindings.text("samo-za-lokalna-proba"),
      // Постоянните управители: служебни имейли, със запетая.
      ADMINI: mode === "production" ? bindings.secret() : bindings.text("maria@firma.example.com"),
      ...(mode === "production" && {
        BULADMIN_ID: bindings.worker({ worker: "buladmin-id" }), // през обикновен адрес Worker не стига до друг в същия домейн
        SP_TENANT: bindings.secret(), SP_KLIENT: bindings.secret(), SP_KLYUCH: bindings.secret(), SP_SERTIFIKAT: bindings.secret(), // от nastroyka/poshta.ps1
        GOOGLE_KLIENT: bindings.secret(), GOOGLE_TAYNA: bindings.secret(), // за срещите в Google Meet
      }),
    },
    // DNS записът на booking.buladmin.eu остава, а Worker-ът отговаря вместо него.
    ...(mode === "production" && { triggers: [triggers.fetch({ pattern: "booking.buladmin.eu/*", zone: "buladmin.eu" })] }),
    workersDev: false,
    previewUrls: false,
    exports: { Rezervatsii: exports.durableObject({ storage: "sqlite" }) },
  },
}));
