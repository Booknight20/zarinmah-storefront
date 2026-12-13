import { cp, mkdir, rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });

// Publish only the storefront assets. Never expose source handlers,
// SQL migrations, API source folders, or repository documentation.
await cp("index.html", "dist/index.html");
await cp("logo-zarinmah.webp", "dist/logo-zarinmah.webp");
