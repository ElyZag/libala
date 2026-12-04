import type { Metadata } from "next";
import { InvitationExperience } from "@/components/invitation";
import { demoInvitation } from "@/lib/demo";
import { absolute } from "@/lib/config";

export const dynamic = "force-dynamic";
export function generateMetadata(): Metadata {
  return { alternates: { canonical: absolute("/") } };
}

export default function Home() {
  return <InvitationExperience view={demoInvitation("demo-famille")!} token="demo-famille" homepage />;
}
