import Link from "next/link";
import InstallCinnoirButton from "@/components/pwa/InstallCinnoirButton";

const footerLinks = [
  { href: "/about", label: "About" },
  { href: "/about#pillars", label: "Community guidelines" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/contact", label: "Contact" },
];

export default function Footer() {
  return (
    <footer className="w-full border-t border-current/10">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="font-semibold tracking-widest">CINNOIR</Link>
          <InstallCinnoirButton compact />
        </div>
        <nav aria-label="Site information" className="flex flex-wrap gap-x-5 gap-y-1">
          {footerLinks.map(({ href, label }) => (
            <Link key={href} href={href} prefetch={false} className="inline-flex min-h-9 items-center text-sm underline-offset-4 hover:underline">
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-current/10 pt-4 text-xs leading-relaxed opacity-75">
          <p>
            This product uses the <a href="https://www.themoviedb.org" className="underline underline-offset-2">TMDB</a> API but is not endorsed or certified by TMDB.
          </p>
          <p>c {new Date().getFullYear()} CINNOIR � Sahil Rathod</p>
        </div>
      </div>
    </footer>
  );
}
