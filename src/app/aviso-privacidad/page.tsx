import type { Metadata } from "next";
import Link from "next/link";
import { negocio } from "@/config/negocio";

export const metadata: Metadata = {
  title: "Aviso de privacidad — LEGENDS BARBERSHOP",
  robots: { index: false, follow: false },
};

export default function AvisoPrivacidad() {
  return (
    <main id="contenido" className="mx-auto max-w-3xl px-5 py-20 md:px-10">
      <Link href="/" className="etiqueta text-cemento hover:text-hueso">
        ← Volver a la web
      </Link>
      <h1 className="display mt-8 text-[clamp(2.4rem,6vw,3.8rem)] text-hueso">Aviso de privacidad</h1>

      <p className="mt-6 border-l-2 border-ascua bg-carbon-2 p-4 text-sm leading-relaxed text-hueso/90">
        <strong>Texto provisional.</strong> El negocio debe revisarlo con asesoría legal y
        sustituirlo por su política real antes de publicar la web.
      </p>

      <div className="mt-10 space-y-6 text-sm leading-relaxed text-cemento">
        <section>
          <h2 className="etiqueta mb-2 text-hueso">Responsable del tratamiento</h2>
          <p>
            {negocio.nombre}. {negocio.ubicacion.direccion || "Calle Bolívar #235"},{" "}
            {negocio.ubicacion.ciudad || "Ica"} ({negocio.ubicacion.pais}). Referencia:{" "}
            {negocio.ubicacion.nota || "Frente a la Catedral de la Plaza de Armas"}. WhatsApp:{" "}
            {negocio.contacto.telefono || "+51 958 357 436"}
            {negocio.contacto.email ? ` · ${negocio.contacto.email}` : ""}.
          </p>
        </section>
        <section>
          <h2 className="etiqueta mb-2 text-hueso">Finalidad</h2>
          <p>
            Los datos facilitados en el formulario de reserva (nombre, teléfono, correo
            opcional y notas) se tratan únicamente para gestionar tu cita: crear la solicitud,
            confirmarla, recordártela y atenderte en el local. No se usan con fines
            publicitarios.
          </p>
        </section>
        <section>
          <h2 className="etiqueta mb-2 text-hueso">Base legal</h2>
          <p>
            Consentimiento del interesado al marcar la casilla obligatoria de la reserva, y
            ejecución del contrato de servicio. Tratamos los datos conforme a la Ley N.º 29733
            de Protección de Datos Personales y su reglamento (Perú).
          </p>
        </section>
        <section>
          <h2 className="etiqueta mb-2 text-hueso">Conservación</h2>
          <p>
            Los datos se conservan mientras la cita se gestione y, tras ella, el tiempo
            razonable para atender incidencias. Puedes pedir su eliminación en cualquier
            momento.
          </p>
        </section>
        <section>
          <h2 className="etiqueta mb-2 text-hueso">Tus derechos</h2>
          <p>
            Puedes ejercer los derechos de acceso, rectificación, supresión, oposición,
            limitación y portabilidad escribiendo al contacto del negocio. Si consideras que el
            tratamiento no se ajusta a la normativa, puedes reclamar ante la Autoridad Nacional
            de Protección de Datos Personales (ANPD).
          </p>
        </section>
        <section>
          <h2 className="etiqueta mb-2 text-hueso">Terceros</h2>
          <p>
            Esta web no instala cookies de publicidad ni comparte datos con redes sociales.
            Si en el futuro se conectan servicios (por ejemplo, WhatsApp Business para
            avisos), este aviso se actualizará.
          </p>
        </section>
      </div>
    </main>
  );
}
