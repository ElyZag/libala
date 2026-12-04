import Link from "next/link";
import { Brand } from "@/components/brand";

export default function NotFound() {
  return <main className="message-page"><Brand /><div>
    <h1>Invitation indisponible</h1>
    <p>Ce lien a peut-être été remplacé. Demandez aux mariés de vous envoyer le lien en cours.</p>
    <Link className="button" href="/">Voir la démonstration</Link>
  </div></main>;
}
