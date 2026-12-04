import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { Brand } from "@/components/brand";
import { currentUser } from "@/lib/auth";
import "@/app/espace/admin.css";

export const metadata: Metadata = { title: "Connexion", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Connection() {
  if (await currentUser()) redirect("/espace");
  return <main className="auth-page">
    <div className="auth-main">
      <Brand />
      <div className="auth-card panel">
        <p className="eyebrow">Espace privé</p><h1>Bienvenue.</h1>
        <p>Connectez-vous pour préparer votre mariage et suivre les réponses des invités.</p>
        <AuthForm signupEnabled={process.env.ALLOW_PUBLIC_SIGNUP === "true"} />
      </div>
    </div>
    <div className="auth-photo" aria-hidden="true" />
  </main>;
}
