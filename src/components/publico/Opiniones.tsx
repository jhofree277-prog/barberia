/** Opiniones: espacio preparado para testimonios REALES.
 * No se publica ningún nombre, puntuación ni cita inventada. */
export default function Opiniones() {
  return (
    <section id="opiniones" className="border-y borde-fino bg-carbon-2">
      <div className="grano mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-32">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="etiqueta mb-6 flex items-center gap-3">
              <span className="inline-block h-px w-10 bg-ascua" aria-hidden="true" />
              06 — Opiniones
            </p>
            <h2 data-linea className="overflow-hidden text-[clamp(2.6rem,5vw,4rem)] text-hueso">
              <span className="linea-inner block">Lo dicen ellos,</span>
            </h2>
            <h2 data-linea className="overflow-hidden text-[clamp(2.6rem,5vw,4rem)] text-hueso">
              <span className="linea-inner block">no nosotros.</span>
            </h2>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <div data-revelar className="border border-dashed border-cemento-2/70 p-8 md:p-12">
              <p className="etiqueta mb-3 text-ascua">Espacio reservado</p>
              <p className="max-w-xl leading-relaxed text-cemento">
                Esta sección está preparada para mostrar opiniones verificadas de clientes
                reales en cuanto el negocio las facilite. No publicamos testimonios,
                puntuaciones ni nombres inventados: el hueco queda a la vista hasta que
                existan datos reales.
              </p>
              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-24 border border-cemento-2/30 bg-carbon-3/40" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
