"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, AudioLines, CalendarDays, ChevronRight, Flower2, Headphones, Heart, MailOpen, MapPin, Music2, Navigation, Pause, Play, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { Brand } from "./brand";
import { RsvpForm } from "./rsvp-form";
import { demoLinks } from "@/lib/demo";
import { eventDate, weddingDate } from "@/lib/date";
import type { InvitationView } from "@/lib/invitation-types";

export function InvitationExperience({ view, token, homepage = false }: { view: InvitationView; token: string; homepage?: boolean }) {
  const [open, setOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const contents = useRef<HTMLElement>(null);
  const attempt = useRef(0);
  const initials = view.firstName.slice(0, 1) + " · " + view.secondName.slice(0, 1);
  const date = weddingDate(view.date);

  function play() {
    const player = audio.current;
    if (!player || !view.audio) return;
    const id = ++attempt.current;
    if (!player.getAttribute("src")) player.src = view.audio;
    player.volume = 0.28;
    setBlocked(false);
    try {
      void player.play().catch(() => {
        if (id === attempt.current) {
          setPlaying(false);
          setBlocked(true);
        }
      });
    } catch {
      setPlaying(false);
      setBlocked(true);
    }
  }

  function openInvitation(withMusic: boolean) {
    if (opening || open) return;
    if (withMusic) play();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setOpen(true);
    else {
      setOpening(true);
      window.setTimeout(() => setOpen(true), 460);
    }
  }

  function togglePlayback() {
    if (playing) {
      ++attempt.current;
      audio.current?.pause();
    } else {
      play();
    }
  }

  function toggleMute() {
    const player = audio.current;
    if (!player) return;
    player.muted = !player.muted;
    setMuted(player.muted);
  }

  useEffect(() => {
    if (!open || !contents.current) return;
    contents.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = contents.current.querySelectorAll<HTMLElement>("[data-reveal]");
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.12 });
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [open]);

  return <div className={"invitation theme-" + view.theme.toLowerCase() + " motif-" + view.motif.toLowerCase() + (open ? " is-open" : opening ? " is-opening" : "")}>
    <header className="site-header wrap">
      <Brand />
      {open ? <nav aria-label="Sections de l’invitation">
        <a className="program-nav" href="#programme">Programme</a>
        <a className="nav-action" href="#confirmation">Confirmer ma présence</a>
      </nav> : <nav aria-label="Navigation principale">
        {view.demo && <a className="demo-nav" href="#demonstrations">Démonstration</a>}
        {view.demo && <Link className="nav-action" href="/espace">Espace des mariés <ChevronRight size={15} /></Link>}
      </nav>}
    </header>
    {view.audio && <audio ref={audio} preload="none" loop onPlaying={() => setPlaying(true)}
      onPause={() => setPlaying(false)} onError={() => { setPlaying(false); setBlocked(true); }} />}
    {!open ? <main>
      <section className="sealed wrap" aria-labelledby="sealed-title">
        <div className="sealed-copy">
          <div className="eyebrow"><Flower2 size={15} strokeWidth={1.5} /> Invitation de mariage</div>
          <h1 id="sealed-title"><span>{view.firstName} <i>&amp;</i></span><br />{view.secondName}</h1>
          <p className="sealed-date"><CalendarDays size={16} />{date}<span>·</span>{view.city}</p>
          <p className="guest-line">Pour <strong>{view.guest}</strong></p>
          <div className="opening-actions">
            <button className="button" type="button" onClick={() => openInvitation(true)}><MailOpen size={19} /> Ouvrir l’invitation</button>
            {view.audio && <button className="text-button" type="button" onClick={() => openInvitation(false)}>Ouvrir sans musique</button>}
          </div>
          {view.audio && <p className="sound-note"><Headphones size={14} /> Une musique accompagne l’ouverture.</p>}
        </div>
        <button className="envelope-stage" type="button" aria-label="Ouvrir l’enveloppe" onClick={() => openInvitation(true)}>
          <span className="stage-frame" />
          <Flower2 className="stage-flower" size={32} strokeWidth={0.8} />
          <span className="envelope-object">
            <span className="envelope-card"><span>{initials}</span></span>
            <span className="envelope-paper" />
            <span className="envelope-fold" />
            <span className="envelope-flap" />
            <span className="wax"><span>{initials}</span></span>
          </span>
          <span className="envelope-caption"><span />{initials}<span /></span>
        </button>
      </section>
      {view.demo && <section className="demo-switch" id="demonstrations">
        <div className="wrap demo-grid"><div><p className="eyebrow">Démonstration</p><h2>Deux invitations, deux programmes.</h2></div>
          {demoLinks.map((item) => <Link key={item.token} href={"/i/" + item.token} className="demo-link" prefetch={false}
            aria-current={!homepage && token === item.token ? "page" : undefined}>
            <span><strong>{item.guest}</strong><small>{item.subtitle}</small></span><ChevronRight size={19} />
          </Link>)}
        </div>
      </section>}
    </main> : <main ref={contents} tabIndex={-1} className="opened">
      <section className="portrait" aria-labelledby="couple-title">
        {view.cover && /* eslint-disable-next-line @next/next/no-img-element */
          <img className="portrait-image" src={view.cover.src} alt={"Portrait de " + view.firstName + " et " + view.secondName}
            srcSet={view.cover.responsive ? "/demo/couple-mobile.webp 720w, /demo/couple.webp 1080w" : undefined}
            sizes="(max-width: 720px) 100vw, 1080px" fetchPriority="high" />}
        <div className="portrait-shade" />
        <div className="portrait-copy">
          <div className="eyebrow"><Flower2 size={19} strokeWidth={1.1} /> Nous nous marions</div>
          <h1 id="couple-title">{view.firstName} <i>&amp;</i> {view.secondName}</h1>
          <p>{date} <span>·</span> {view.city}</p>
          <a className="portrait-link" href="#programme">Découvrir le programme <ArrowDown size={16} /></a>
        </div>
      </section>
      <section className="welcome section-narrow" data-reveal>
        <span className="ornament"><Flower2 size={29} strokeWidth={1} /></span>
        <p className="eyebrow">Une invitation pour vous</p>
        <h2>{view.guest},</h2>
        <p className="letter">{view.message}</p>
        <p className="signature">Avec amour, {view.firstName} &amp; {view.secondName}</p>
      </section>
      {view.gallery.length > 0 && <section className="gallery-section wrap" data-reveal aria-labelledby="gallery-title">
        <p className="eyebrow">En images</p><h2 id="gallery-title">Quelques instants à deux</h2>
        <div className="gallery">{view.gallery.map((photo) =>
          // eslint-disable-next-line @next/next/no-img-element
          <img key={photo.src} src={photo.src} alt={photo.alt} width={500} height={600} loading="lazy" decoding="async" />
        )}</div>
      </section>}
      <section className="program" id="programme" aria-labelledby="program-title">
        <div className="section-narrow" data-reveal>
          <p className="eyebrow"><CalendarDays size={15} /> À vos agendas</p>
          <h2 id="program-title">Le programme</h2>
          <p className="timezone">Heures locales · {view.timezone}</p>
          <ol className="timeline">{view.events.map((event) => <li key={event.id}>
            <div className="timeline-dot"><Flower2 size={19} strokeWidth={1.2} /></div>
            <div className="event-card">
              <time dateTime={event.startsAt}>{eventDate(event.startsAt, view.timezone)}</time>
              <h3>{event.label}</h3>
              <p><MapPin size={17} /> <strong>{event.venue}</strong></p><p>{event.address}</p>
              {event.landmark && <p className="landmark">{event.landmark}</p>}
              <a target="_blank" rel="noreferrer" href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(event.venue + ", " + event.address)}>
                <Navigation size={15} /> Itinéraire</a>
            </div>
          </li>)}</ol>
        </div>
      </section>
      <section className="confirmation section-narrow" id="confirmation" aria-labelledby="rsvp-title" data-reveal>
        <span className="ornament"><Heart size={25} strokeWidth={1.2} /></span>
        <p className="eyebrow">Votre réponse</p><h2 id="rsvp-title">Serez-vous des nôtres ?</h2>
        {view.deadline && <p>Merci de répondre avant le {eventDate(view.deadline, view.timezone)} (heure locale).</p>}
        {view.demo && <p>Vos réponses de démonstration restent dans cet onglet.</p>}
        <RsvpForm view={view} token={token} />
      </section>
    </main>}
    {open && view.audio && <aside className="audio-controls" aria-label="Musique de l’invitation">
      <button type="button" onClick={togglePlayback} className={blocked ? "audio-retry" : ""} aria-label={playing ? "Mettre la musique en pause" : blocked ? "Activer la musique" : "Lire la musique"}>
        {playing ? <Pause size={17} /> : blocked ? <Music2 size={17} /> : <Play size={17} />}
        {blocked && !playing && <span>Activer la musique</span>}
      </button>
      <button type="button" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? "Rétablir le son" : "Couper le son"}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
    </aside>}
    <footer className="site-footer wrap"><Brand /><span>{view.demo ? "Invitation de démonstration" : view.firstName + " & " + view.secondName}</span>
      {view.demo && <span className="footer-note"><AudioLines size={15} /> Kinshasa, RDC</span>}
    </footer>
  </div>;
}
