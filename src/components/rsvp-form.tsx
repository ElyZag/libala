"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, CheckCircle2, Send } from "lucide-react";
import type { Answer, InvitationView } from "@/lib/invitation-types";

function subscribe(callback: () => void) {
  window.addEventListener("libala-demo-rsvp", callback);
  return () => window.removeEventListener("libala-demo-rsvp", callback);
}

export function RsvpForm({ view, token }: { view: InvitationView; token: string }) {
  const storageKey = "libala:rsvp:" + token;
  const raw = useSyncExternalStore(subscribe, () => {
    try { return view.demo ? window.sessionStorage.getItem(storageKey) : null; } catch { return null; }
  }, () => null);
  let demoSaved: Answer[] = [];
  if (raw) {
    try { demoSaved = JSON.parse(raw); } catch { /* An outdated local draft can be replaced. */ }
  }
  const [saved, setSaved] = useState<Answer[] | null>(null);
  const [draft, setDraft] = useState<Record<string, Answer>>({});
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [closed, setClosed] = useState(view.closed);
  const records = saved ?? (view.demo ? demoSaved : view.events.flatMap((event) => event.answer ? [event.answer] : []));
  const findAnswer = (id: string) => draft[id] ?? records.find((answer) => answer.eventId === id);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const changes = Object.values(draft);
    if (!changes.length) {
      setMessage("Choisissez une réponse pour au moins un événement.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/rsvp/" + token, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: changes }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) setClosed(true);
        setMessage(data.error ?? "La réponse n’a pas été enregistrée.");
        return;
      }
      const answers: Answer[] = view.demo
        ? [...records.filter((answer) => !draft[answer.eventId]), ...data.answers]
        : data.answers;
      if (view.demo) {
        try {
          window.sessionStorage.setItem(storageKey, JSON.stringify(answers));
          window.dispatchEvent(new Event("libala-demo-rsvp"));
        } catch { /* The confirmation remains available in memory. */ }
      }
      setSaved(answers);
      setDraft({});
      setEditing(false);
    } catch {
      setMessage("Connexion interrompue. Réessayez lorsque le réseau est disponible.");
    } finally {
      setPending(false);
    }
  }

  if ((records.length > 0 && !editing) || closed) return <div className="rsvp-summary" role="status">
    {records.length > 0 && <><h3><CheckCircle2 size={22} /> Réponses enregistrées</h3><ul>{view.events.map((event) => {
      const answer = records.find((item) => item.eventId === event.id);
      return <li key={event.id}><span>{event.label}</span><strong>{answer?.status === "OUI" ? answer.seats + (answer.seats === 1 ? " personne" : " personnes") : answer?.status === "NON" ? "Déclinée" : "En attente"}</strong></li>;
    })}</ul></>}
    {closed ? <p>La date limite de réponse est dépassée.</p> : <button className="button button-outline" type="button" onClick={() => setEditing(true)}>Modifier mes réponses</button>}
  </div>;

  return <form className="rsvp-form" onSubmit={submit}>
    {view.events.map((event) => {
      const answer = findAnswer(event.id);
      return <fieldset className="rsvp-card" key={event.id} disabled={pending}>
        <legend>{event.label}</legend>
        <p>{event.capacity} {event.capacity === 1 ? "place réservée" : "places réservées"}</p>
        <div className="answer-options">{(["OUI", "NON"] as const).map((status) =>
          <label key={status}><input type="radio" name={event.id} value={status} checked={answer?.status === status}
            onChange={() => setDraft({ ...draft, [event.id]: { eventId: event.id, status, seats: status === "OUI" ? Math.max(1, answer?.seats ?? 1) : 0 } })} />
            <span>{status === "OUI" ? <><Check size={16} /> Avec plaisir</> : "Je décline"}</span></label>)}</div>
        {answer?.status === "OUI" && <label className="seat-picker">Nombre de personnes
          <select value={answer.seats} onChange={(e) => setDraft({ ...draft, [event.id]: { ...answer, seats: Number(e.target.value) } })}>
            {Array.from({ length: event.capacity }, (_, index) => <option key={index} value={index + 1}>{index + 1}</option>)}
          </select></label>}
      </fieldset>;
    })}
    {message && <p className="error" role="alert">{message}</p>}
    <button className="button" disabled={pending} type="submit"><Send size={17} />{pending ? "Enregistrement…" : "Enregistrer mes réponses"}</button>
  </form>;
}
