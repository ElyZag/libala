import type { Event, Prisma } from "@prisma/client";
import { CalendarDays, ChevronLeft, ClipboardCheck, Mail, MessageCircle, Plus, Users } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { MediaUpload, PreviewEditor, type MediaOption } from "@/components/dashboard-media";
import { ShareInvite } from "@/components/share-invite";
import { absolute } from "@/lib/config";
import { eventDate, localInput, weddingDate } from "@/lib/date";
import { db } from "@/lib/db";
import { eventKinds, themes, tracks } from "@/lib/invitation-types";
import { ownedWedding } from "@/lib/weddings";
import { createInvitation, deleteEvent, manageLink, manageMedia, saveEvent, savePreview, saveSettings } from "../actions";

const viewMenu = [
  { id: "invites", label: "Invitations", icon: Users },
  { id: "evenements", label: "Événements", icon: CalendarDays },
  { id: "reponses", label: "Réponses", icon: ClipboardCheck },
  { id: "whatsapp", label: "Aperçu WhatsApp", icon: MessageCircle },
] as const;

const dashboardInclude = {
  events: { orderBy: { startsAt: "asc" }, include: { _count: { select: { guests: true } } } },
  media: { orderBy: { createdAt: "desc" }, select: { id: true, kind: true, name: true, gallery: true } },
  invitations: { orderBy: { createdAt: "desc" }, include: { events: { include: { event: { select: { label: true } } } } } },
} satisfies Prisma.WeddingInclude;

type WeddingDetails = Prisma.WeddingGetPayload<{ include: typeof dashboardInclude }>;
type Assignment = WeddingDetails["invitations"][number]["events"][number];

export default async function WeddingDashboard({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ vue?: string; statut?: string; evenement?: string }>;
}) {
  const { id } = await params;
  const owned = await ownedWedding(id);
  const wedding = await db.wedding.findUnique({ where: { id, ownerId: owned.ownerId }, include: dashboardInclude });
  if (!wedding) notFound();
  const query = await searchParams;
  const activeMenu = viewMenu.find((item) => item.id === query.vue) ?? viewMenu[0];
  const active = activeMenu.id;
  const title = wedding.firstName + " & " + wedding.secondName;
  const photos = wedding.media.filter((media) => media.kind === "PHOTO");
  return <main className="admin-main wrap">
    <Link className="back-link" href="/espace"><ChevronLeft size={17} /> Mes mariages</Link>
    <div className="admin-title"><h1>{title}</h1><p>{weddingDate(wedding.weddingDate.toISOString().slice(0, 10))} · {wedding.city}</p></div>
    <div className="admin-workspace">
      <nav className="workspace-nav" aria-label="Gérer le mariage">{viewMenu.map(({ id: view, label, icon: Icon }) =>
        <Link key={view} href={"/espace/" + id + "?vue=" + view} aria-current={active === view ? "page" : undefined}><Icon size={19} />{label}</Link>)}</nav>
      <div className="workspace-content">
        <h2 className="workspace-heading">{activeMenu.label}</h2>
        {active === "invites" && <>
          <details className="invitation-settings">
            <summary>Personnaliser l’invitation</summary>
            <Settings wedding={wedding} photos={photos} />
          </details>
          <Invitations wedding={wedding} />
        </>}
        {active === "evenements" && <Events wedding={wedding} />}
        {active === "reponses" && <Responses wedding={wedding} filter={query.statut} eventId={query.evenement} />}
        {active === "whatsapp" && <PreviewEditor id={id} title={title} photos={photos} action={savePreview.bind(null, id)}
          initial={{ photo: wedding.ogPhotoId ?? "", text: wedding.ogText, x: wedding.cropX, y: wedding.cropY }} />}
      </div>
    </div>
  </main>;
}

function Settings({ wedding, photos }: { wedding: WeddingDetails; photos: MediaOption[] }) {
  const songs = wedding.media.filter((media) => media.kind === "AUDIO");
  return <div className="settings-grid">
    <section className="panel"><h3>Contenu de l’invitation</h3>
      <ActionForm action={saveSettings.bind(null, wedding.id)} submit="Enregistrer l’invitation">
        <div className="form-row">
          <label>Premier prénom<input name="firstName" defaultValue={wedding.firstName} required maxLength={45} /></label>
          <label>Second prénom<input name="secondName" defaultValue={wedding.secondName} required maxLength={45} /></label>
        </div>
        <div className="form-row">
          <label>Ville<input name="city" defaultValue={wedding.city} required maxLength={70} /></label>
          <label>Date du mariage<input name="weddingDate" type="date" defaultValue={wedding.weddingDate.toISOString().slice(0, 10)} required /></label>
        </div>
        <div className="form-row">
          <label>Fuseau horaire<input name="timezone" required list="timezone-options" defaultValue={wedding.timezone} maxLength={80} /></label>
          <label>Date limite de réponse<input name="deadline" type="datetime-local" defaultValue={localInput(wedding.deadline, wedding.timezone)} required /></label>
        </div>
        <datalist id="timezone-options">{["Africa/Kinshasa", "Africa/Lubumbashi", "Africa/Brazzaville", "Europe/Paris", "America/Montreal", "UTC"].map((time) => <option key={time} value={time} />)}</datalist>
        <label>Mot d’accueil<textarea name="message" rows={4} defaultValue={wedding.message} maxLength={1300} required /></label>
        <div className="form-row">
          <label>Thème<select name="theme" defaultValue={wedding.theme}>{Object.entries(themes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Motif<select name="motif" defaultValue={wedding.motif}><option value="MONOGRAMME">Monogramme</option><option value="TEXTILE">Motif textile</option></select></label>
        </div>
        <label>Portrait du couple<select name="coverId" defaultValue={wedding.coverId ?? ""}><option value="">Sans portrait</option>
          {photos.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {photos.length > 0 && <label className="check-label">
          <input type="checkbox" name="publishPortraitOnWhatsApp" /> Utiliser aussi le portrait sélectionné dans l’aperçu WhatsApp public
        </label>}
        <p className="field-hint">Sans cette autorisation, enregistrer le portrait ne change pas la photo WhatsApp. <Link href={"/espace/" + wedding.id + "?vue=whatsapp"}>Vérifier l’aperçu WhatsApp</Link>.</p>
        <div className="form-row">
          <label>Musique<select name="music" defaultValue={wedding.music}>{Object.entries(tracks).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Fichier MP3<select name="audioId" defaultValue={wedding.audioId ?? ""}><option value="">Sélectionner un MP3</option>
            {songs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        </div>
      </ActionForm>
    </section>
    <section className="panel"><h3>Photos et musique</h3><MediaUpload id={wedding.id} />
      {wedding.media.map((item) => <details key={item.id} className="admin-details">
        <summary><strong>{item.name}</strong><small>{item.kind === "AUDIO" ? "MP3" : item.gallery ? "Galerie" : "Photo"}</small></summary>
        <a href={"/espace/" + wedding.id + "/media/" + item.id} target="_blank" rel="noreferrer">Ouvrir le média</a>
        <div className="management-actions">
          {item.kind === "PHOTO" && <ActionForm action={manageMedia.bind(null, wedding.id)} submit={item.gallery ? "Retirer de la galerie" : "Afficher dans la galerie"} className="mini-form">
            <input type="hidden" name="asset" value={item.id} /><input type="hidden" name="operation" value={item.gallery ? "hide" : "show"} />
          </ActionForm>}
          <ActionForm action={manageMedia.bind(null, wedding.id)} submit="Supprimer le média" className="mini-form danger">
            <input type="hidden" name="asset" value={item.id} /><input type="hidden" name="operation" value="delete" />
          </ActionForm>
        </div>
      </details>)}
    </section>
  </div>;
}

function EventFields({ event, wedding }: { event?: Event; wedding: WeddingDetails }) {
  const customTitle = event && event.label !== eventKinds[event.kind] ? event.label : "";
  return <>
    <input type="hidden" name="eventId" value={event?.id ?? ""} />
    <div className="form-row">
      <label>Type<select name="kind" defaultValue={event?.kind ?? ""} required>
        <option value="" disabled>Choisir un type</option>
        {Object.entries(eventKinds).map(([kind, name]) => <option key={kind} value={kind}>{name}</option>)}</select></label>
      <label>Titre personnalisé<input name="label" maxLength={100} defaultValue={customTitle} /></label>
    </div>
    <label>Date et heure locale<input name="startsAt" type="datetime-local" required
      defaultValue={event ? localInput(event.startsAt, wedding.timezone) : wedding.weddingDate.toISOString().slice(0, 10) + "T18:00"} /></label>
    <label>Lieu<input name="venue" required maxLength={130} defaultValue={event?.venue} /></label>
    <label>Adresse<input name="address" required maxLength={220} defaultValue={event?.address} /></label>
    <label>Repère<textarea name="landmark" required rows={2} maxLength={260} defaultValue={event?.landmark} /></label>
  </>;
}

function Events({ wedding }: { wedding: WeddingDetails }) {
  return <div className="settings-grid">
    <section className="panel"><h3>Programme du mariage</h3><p className="field-hint">Fuseau horaire · {wedding.timezone}</p>
      {!wedding.events.length && <p className="empty-text">Aucun événement pour le moment.</p>}
      {wedding.events.map((event) => <details key={event.id} className="admin-details">
        <summary><strong>{event.label}</strong><small>{eventDate(event.startsAt.toISOString(), wedding.timezone)}</small></summary>
        <ActionForm action={saveEvent.bind(null, wedding.id)} submit="Enregistrer l’événement"><EventFields event={event} wedding={wedding} /></ActionForm>
        {!event._count.guests && <ActionForm action={deleteEvent.bind(null, wedding.id)} submit="Supprimer cet événement" className="mini-form danger">
          <input type="hidden" name="eventId" value={event.id} /></ActionForm>}
      </details>)}
    </section>
    <section className="panel"><h3><Plus size={18} /> Ajouter un événement</h3>
      <p className="field-hint">Ajoutez uniquement les événements prévus pour ce mariage.</p>
      <ActionForm action={saveEvent.bind(null, wedding.id)} submit="Ajouter au programme" reset><EventFields wedding={wedding} /></ActionForm>
    </section>
  </div>;
}

function sharing(wedding: WeddingDetails, token: string) {
  const url = absolute("/i/" + token);
  return { url, freshUrl: url + "?v=" + wedding.ogVersion };
}

function Invitations({ wedding }: { wedding: WeddingDetails }) {
  return <div className="settings-grid">
    <section className="panel"><h3>Liens personnalisés</h3>
      <p className="field-hint">Photo WhatsApp : {wedding.ogPhotoId ? "photo personnalisée sélectionnée" : "carte Libala par défaut"}. <Link href={"/espace/" + wedding.id + "?vue=whatsapp"}>Vérifier ou modifier l’aperçu</Link>.</p>
      {!wedding.invitations.length && <p className="empty-text">Les liens apparaîtront ici dès la création d’une invitation.</p>}
      {wedding.invitations.map((invite) => <details className="admin-details" key={invite.id}>
        <summary><strong>{invite.guest}</strong><small>{invite.revokedAt ? "Lien révoqué" : invite.kind === "FAMILIALE" ? "Famille" : "Individuelle"} · {invite.events.length} événement(s)</small></summary>
        <ul className="assignment-list">{invite.events.map((item) => <li key={item.eventId}>{item.event.label} · {item.capacity} place(s)</li>)}</ul>
        {!invite.revokedAt && <ShareInvite key={invite.token} {...sharing(wedding, invite.token)} phone={invite.phone}
          message={"Bonjour " + invite.guest + " ! Voici votre invitation au mariage de " + wedding.firstName + " et " + wedding.secondName + "."} />}
        <div className="management-actions">
          {!invite.revokedAt && <ActionForm action={manageLink.bind(null, wedding.id)} submit="Révoquer le lien" className="mini-form danger">
            <input type="hidden" name="invitationId" value={invite.id} /><input type="hidden" name="operation" value="revoke" />
          </ActionForm>}
          <ActionForm action={manageLink.bind(null, wedding.id)} submit="Régénérer le lien" className="mini-form">
            <input type="hidden" name="invitationId" value={invite.id} /><input type="hidden" name="operation" value="renew" />
          </ActionForm>
        </div>
      </details>)}
    </section>
    <section className="panel"><h3><Mail size={19} /> Créer une invitation</h3>
      {wedding.events.length === 0 ? <p className="empty-text">Ajoutez d’abord un événement au <Link href={"/espace/" + wedding.id + "?vue=evenements"}>programme</Link>.</p> :
        <ActionForm action={createInvitation.bind(null, wedding.id)} submit="Créer le lien" reset>
          <label>Nom de l’invité ou de la famille<input name="guest" required maxLength={100} /></label>
          <label>Type d’invitation<select name="kind"><option value="INDIVIDUELLE">Individuelle</option><option value="FAMILIALE">Familiale</option></select></label>
          <label>Numéro WhatsApp (facultatif)<input name="phone" type="tel" maxLength={32} placeholder="+243…" /></label>
          <fieldset className="invite-assignments"><legend>Événements et places</legend>
            {wedding.events.map((item) => <div key={item.id}>
              <label className="check-label"><input type="checkbox" name="event" value={item.id} />{item.label}</label>
              <label className="compact-label">Places<input name={"capacity-" + item.id} type="number" min={1} max={100} defaultValue={1} aria-label={"Places pour " + item.label} /></label>
            </div>)}
          </fieldset>
        </ActionForm>}
    </section>
  </div>;
}

const statuses = { OUI: "Confirmées", NON: "Refusées", ATTENTE: "Sans réponse" } as const;
function statusOf(item: Assignment) { return item.status ?? "ATTENTE"; }

function Responses({ wedding, filter, eventId }: { wedding: WeddingDetails; filter?: string; eventId?: string }) {
  const counts = new Map<string, { attending: number; confirmed: number; declined: number; pending: number }>();
  for (const item of wedding.events) counts.set(item.id, { attending: 0, confirmed: 0, declined: 0, pending: 0 });
  for (const invite of wedding.invitations) {
    for (const assignment of invite.events) {
      const totals = counts.get(assignment.eventId);
      if (!totals) continue;
      if (assignment.status === "OUI") { totals.attending += assignment.seats ?? 0; totals.confirmed++; }
      else if (assignment.status === "NON") totals.declined++;
      else if (!invite.revokedAt) totals.pending++;
    }
  }
  const rows = wedding.invitations.map((invite) => ({
    invite, assignments: invite.events.filter((assignment) =>
      (!eventId || assignment.eventId === eventId) && (!filter || (statusOf(assignment) === filter && (filter !== "ATTENTE" || !invite.revokedAt)))),
  })).filter((row) => row.assignments.length);
  return <>
    <div className="stats">{wedding.events.map((event) => {
      const totals = counts.get(event.id)!;
      return <div className="panel" key={event.id}>
        <p>{event.label}</p><strong>{totals.attending} <small>{totals.attending === 1 ? "personne attendue" : "personnes attendues"}</small></strong>
        <small>{totals.confirmed} confirmée(s) · {totals.declined} refusée(s) · {totals.pending} sans réponse</small>
      </div>;
    })}</div>
    <section className="panel"><h3>Réponses des invités</h3>
      <form className="filter-form" action={"/espace/" + wedding.id}>
        <input type="hidden" name="vue" value="reponses" />
        <label>Statut<select name="statut" defaultValue={filter ?? ""}><option value="">Tous les statuts</option>
          {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Événement<select name="evenement" defaultValue={eventId ?? ""}><option value="">Tous les événements</option>
          {wedding.events.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
        <button className="button" type="submit">Filtrer</button>
      </form>
      {!rows.length && <p className="empty-text">Aucune réponse pour cette sélection.</p>}
      {rows.map(({ invite, assignments }) => <details className="admin-details" key={invite.id}>
        <summary><strong>{invite.guest}</strong><small>{invite.revokedAt ? "Lien révoqué" : assignments.length + " événement(s)"}</small></summary>
        <ul className="response-list">{assignments.map((item) => <li key={item.eventId}><span>{item.event.label}</span>
          <strong data-status={statusOf(item)}>{item.status === "OUI" ? "Confirmée · " + item.seats + " place(s)" : item.status === "NON" ? "Refusée" : "Sans réponse"}</strong></li>)}</ul>
        {!invite.revokedAt && invite.events.some((item) => !item.status) && <ShareInvite {...sharing(wedding, invite.token)} phone={invite.phone} reminder
          message={"Bonjour " + invite.guest + ", pourriez-vous nous confirmer votre présence pour notre mariage ? Merci, " + wedding.firstName + " et " + wedding.secondName + "."} />}
      </details>)}
    </section>
  </>;
}
