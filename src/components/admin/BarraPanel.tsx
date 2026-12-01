"use client";

/** Barra superior del panel. */
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { LogOut, ExternalLink } from "lucide-react";
import { negocio } from "@/config/negocio";

const ENLACES = [
  { href: "/admin", texto: "Resumen" },
  { href: "/admin/citas", texto: "Agenda" },
  { href: "/admin/clientes", texto: "Clientes" },
  { href: "/admin/servicios", texto: "Servicios" },
  { href: "/admin/barberos", texto: "Barberos" },
  { href: "/admin/pagos", texto: "Pagos" },
  { href: "/admin/ajustes", texto: "Ajustes" },
];

export default function BarraPanel({ usuario }: { usuario: string }) {
  const pathname = usePathname();
  const router = useRouter();

  const salir = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/acceso");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b borde-fino bg-carbon-2/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 md:px-8">
        <Link href="/admin" className="flex items-center" aria-label="LEGENDS BARBERSHOP, panel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={negocio.logo} alt={negocio.nombre} width={negocio.logoAncho} height={negocio.logoAlto} className="h-6 w-auto" />
        </Link>
        <nav aria-label="Panel" className="order-3 flex flex-wrap gap-x-5 gap-y-1 md:order-none">
          {ENLACES.map((e) => {
            const activo = e.href === "/admin" ? pathname === "/admin" : pathname.startsWith(e.href);
            return (
              <Link
                key={e.href}
                href={e.href}
                className={`text-[0.72rem] font-semibold uppercase tracking-[0.16em] transition-colors ${
                  activo ? "text-ascua" : "text-cemento hover:text-hueso"
                }`}
              >
                {e.texto}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-4">
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-1.5 text-[0.72rem] uppercase tracking-[0.16em] text-cemento hover:text-hueso"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Ver web
          </Link>
          <span className="etiqueta hidden text-cemento-2 sm:inline">{usuario}</span>
          <button
            type="button"
            onClick={salir}
            className="flex items-center gap-1.5 border border-hueso/20 px-3 py-1.5 text-[0.72rem] uppercase tracking-[0.16em] text-hueso transition-colors hover:border-ascua"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Salir
          </button>
        </div>
      </div>
    </header>
  );
}
