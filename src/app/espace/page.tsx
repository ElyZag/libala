import Link from "next/link";
import { ChevronRight, Flower2, Plus } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { requireUser } from "@/lib/auth";
import { weddingDate } from "@/lib/date";
import { db } from "@/lib/db";
import { createWedding } from "./actions";

export default async function WeddingList() {
  const user = await requireUser();
  const weddings = await db.wedding.findMany({
    where: { ownerId: user.id }, orderBy: { createdAt: "desc" },
    select: { id: true, firstName: true, secondName: true, weddingDate: true, city: true, _count: { select: { invitations: true } } },
  });
  return <main className="wrap admin-main">
    <div className="admin-title"><p className="eyebrow">Espace des mariés</p><h1>Mes mariages</h1></div>
    <div className="admin-list">
      <section aria-label="Mariages existants">
        {weddings.length === 0 && <div className="panel admin-empty"><Flower2 size={37} strokeWidth={1.35} /><h2>Préparez votre première invitation.</h2>
          <p>Ajoutez votre mariage pour choisir le thème, composer le programme et inviter vos proches.</p></div>}
        {weddings.map((wedding) => <Link className="wedding-link panel" key={wedding.id} href={"/espace/" + wedding.id}>
          <Flower2 size={28} strokeWidth={1.1} /><div><h2>{wedding.firstName} &amp; {wedding.secondName}</h2>
            <p>{weddingDate(wedding.weddingDate.toISOString().slice(0, 10))} · {wedding.city} · {wedding._count.invitations} invitation(s)</p></div>
          <ChevronRight size={20} />
        </Link>)}
      </section>
      <section className="panel"><h2><Plus size={20} /> Créer un mariage</h2>
        <ActionForm action={createWedding} submit="Créer le mariage">
          <label>Premier prénom<input name="firstName" required maxLength={45} /></label>
          <label>Second prénom<input name="secondName" required maxLength={45} /></label>
          <label>Ville<input name="city" required maxLength={70} defaultValue="Kinshasa" /></label>
          <label>Date du mariage<input name="weddingDate" type="date" required /></label>
        </ActionForm>
      </section>
    </div>
  </main>;
}
