import type { Metadata } from "next";
import Navegacion from "@/components/publico/Navegacion";
import Hero from "@/components/publico/Hero";
import Marquesina from "@/components/publico/Marquesina";
import Filosofia from "@/components/publico/Filosofia";
import Servicios from "@/components/publico/Servicios";
import Local from "@/components/publico/Local";
import LlamadaFinal from "@/components/publico/LlamadaFinal";
import Pie from "@/components/publico/Pie";
import BotonWhatsApp from "@/components/publico/BotonWhatsApp";
import Cursor from "@/components/publico/Cursor";
import MotorAnimaciones from "@/components/publico/MotorAnimaciones";
import { listarServicios } from "@/server/repos/servicios";
import { getBusinessConfig } from "@/server/config";

/** La portada depende de la BD (servicios, barberos y horario), así que se
 * renderiza en cada petición y refleja los cambios del panel al instante. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "LEGENDS BARBERSHOP — Barbería premium en Ica",
  alternates: { canonical: "/" },
};

export default function Inicio() {
  const servicios = listarServicios();
  const config = getBusinessConfig();

  return (
    <>
      <Navegacion config={config} />
      <main id="contenido">
        <Hero config={config} />
        <Marquesina />
        <Filosofia />
        <Servicios servicios={servicios} />
        <Local config={config} />
        <LlamadaFinal />
      </main>
      <Pie config={config} />
      <BotonWhatsApp config={config} />
      <Cursor />
      <MotorAnimaciones />
    </>
  );
}
