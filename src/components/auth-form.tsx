"use client";

import { createAuthClient } from "better-auth/react";
import { useState } from "react";
import { LogIn, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

const auth = createAuthClient();

export function AuthForm({ signupEnabled }: { signupEnabled: boolean }) {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email")).trim();
    const password = String(fields.get("password"));
    setPending(true);
    setMessage("");
    try {
      const result = signup
        ? await auth.signUp.email({ name: String(fields.get("name")).trim(), email, password })
        : await auth.signIn.email({ email, password });
      if (!result.error) { router.replace("/espace"); router.refresh(); return; }
      setMessage(result.error.status === 429 ? "Trop de tentatives. Réessayez dans quelques minutes." :
        signup ? "Impossible de créer ce compte. Vérifiez les informations saisies." : "Adresse e-mail ou mot de passe incorrect.");
    } catch { setMessage("La connexion est momentanément indisponible."); }
    finally { setPending(false); }
  }

  return <>
    <form className="dashboard-form" onSubmit={submit}>
      {signup && <label>Votre nom<input name="name" autoComplete="name" minLength={1} maxLength={85} required /></label>}
      <label>Adresse e-mail<input name="email" type="email" autoComplete="email" required /></label>
      <label>Mot de passe<input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 12 : undefined} required /></label>
      {message && <p className="error" role="alert">{message}</p>}
      <button type="submit" className="button" disabled={pending}><LogIn size={17} />{pending ? "Connexion…" : signup ? "Créer mon compte" : "Se connecter"}</button>
    </form>
    {signupEnabled && <button className="text-button" type="button" onClick={() => { setSignup(!signup); setMessage(""); }}>
      {signup ? "J’ai déjà un compte" : "Créer un compte"}
    </button>}
  </>;
}

export function SignOut() {
  const router = useRouter();
  const [error, setError] = useState(false);
  return <div><button className="button button-outline" type="button" onClick={async () => {
    try {
      const response = await auth.signOut();
      if (!response.error) { router.replace("/connexion"); router.refresh(); return; }
    } catch { /* Keep the current session visible on failure. */ }
    setError(true);
  }}><LogOut size={16} /> Déconnexion</button>{error && <p role="alert" className="error">Réessayez de vous déconnecter.</p>}</div>;
}
