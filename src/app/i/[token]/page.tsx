import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvitationExperience } from "@/components/invitation";
import { absolute } from "@/lib/config";
import { readInvitation } from "@/lib/invitations";

type Props = { params: Promise<{ token: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const result = await readInvitation(token);
  const robots = { index: false, follow: false };
  if (!result) return { title: "Invitation indisponible", robots };
  const { view, og } = result;
  const url = absolute("/i/" + token);
  const title = view.firstName + " & " + view.secondName;
  return {
    title, description: og.text, robots, alternates: { canonical: url },
    openGraph: { type: "website", locale: "fr_FR", siteName: "Libala", title, description: og.text, url,
      images: [{ url: og.image, width: 1200, height: 630, type: "image/jpeg", alt: "Invitation au mariage de " + title }],
    },
  };
}

export default async function InvitationPage({ params }: Props) {
  const { token } = await params;
  const result = await readInvitation(token);
  if (!result) notFound();
  return <InvitationExperience view={result.view} token={token} />;
}
