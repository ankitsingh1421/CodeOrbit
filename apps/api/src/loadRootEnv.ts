import { existsSync } from "node:fs";
import { config } from "dotenv";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(new URL("../../../.env", import.meta.url));

if (existsSync(envPath)) {
  const result = config({ path: envPath });
  if (result.error) {
    throw result.error;
  }
}
