import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { adminActual } from "@/server/proteccion-admin";
import BarraPanel from "@/components/admin/BarraPanel";

/** El panel nunca debe indexarse, ni siquiera al activar SEO_INDEX. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Shell del panel: todo /admin/* exige sesión (la página de acceso vive fuera de este layout). */
export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const usuario = await adminActual();
  if (!usuario) redirect("/admin/acceso");

  return (
    <div className="min-h-dvh bg-carbon">
      <BarraPanel usuario={usuario.usuario} />
      <main className="mx-auto max-w-[1500px] px-4 py-8 md:px-8">{children}</main>
    </div>
  );
}
