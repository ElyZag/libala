import { provisioningAuth } from "../src/lib/auth";
import { db } from "../src/lib/db";

async function main() {
  const { LIBALA_OWNER_EMAIL: email, LIBALA_OWNER_NAME: name, LIBALA_OWNER_PASSWORD: password } = process.env;
  if (!email || !name || !password || password.length < 12) {
    console.error("Renseignez LIBALA_OWNER_EMAIL, LIBALA_OWNER_NAME et LIBALA_OWNER_PASSWORD (au moins 12 caractères).");
    process.exitCode = 1;
    return;
  }
  await provisioningAuth().api.signUpEmail({ body: { email, name, password } });
  console.log("Compte créé pour " + email + ".");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Création du compte impossible.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
