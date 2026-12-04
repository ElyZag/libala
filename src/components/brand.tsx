import { Flower2 } from "lucide-react";
import Link from "next/link";

export function Brand() {
  return <Link className="brand" href="/" aria-label="Libala, accueil"><Flower2 size={26} strokeWidth={1.4} />Libala<span>.</span></Link>;
}
