/** Preguntas frecuentes con desplegables accesibles (details/summary). */

const PREGUNTAS: { pregunta: string; respuesta: string }[] = [
  {
    pregunta: "¿Cómo sé si mi reserva está confirmada?",
    respuesta:
      "Al reservar recibes un código de reserva en pantalla. Debes confirmar la solicitud en un plazo de 15 minutos desde el enlace de WhatsApp que te enviamos; después pasa a pendiente de aprobación del negocio. Si no recibes el enlace, escríbenos al WhatsApp +51 958 357 436 con tu código.",
  },
  {
    pregunta: "¿Qué pasa si llego tarde?",
    respuesta:
      "Si llegas con menos de 10 minutos de retraso, intentamos adaptar tu servicio a la hora que quede. Si llegas más tarde o no avisas, la cita puede tratarse como no presentada y el siguiente turno se oferta a otra persona.",
  },
  {
    pregunta: "¿Puedo cancelar o cambiar mi cita?",
    respuesta:
      "Sí, con al menos 4 horas de antelación y sin coste. Escríbenos por WhatsApp con tu código de reserva. Las cancelaciones con menos antelación se valoran según el hueco liberado.",
  },
  {
    pregunta: "¿Qué medios de pago aceptan?",
    respuesta:
      "Efectivo, tarjeta, Yape y Plin en el local. Los precios de la web son los de nuestra carta; pueden variar según el largo o el estado del cabello.",
  },
  {
    pregunta: "¿Dónde queda la barbería?",
    respuesta:
      "Estamos en Calle Bolívar #235, Ica, frente a la Catedral de la Plaza de Armas. Escríbenos al WhatsApp +51 958 357 436 si necesitas indicaciones.",
  },
  {
    pregunta: "¿Necesito reservar o puedo pasar sin cita?",
    respuesta:
      "Puedes pasar sin cita y te atenderemos en el primer hueco libre, pero los fines de semana y tardes se llena rápido: reservar online te garantiza silla.",
  },
];

export default function Preguntas() {
  return (
    <section id="preguntas" className="mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-36">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-4">
          <p className="etiqueta mb-6 flex items-center gap-3">
            <span className="inline-block h-px w-10 bg-ascua" aria-hidden="true" />
            07 — Preguntas
          </p>
          <h2 data-linea className="overflow-hidden text-[clamp(2.8rem,6vw,4.6rem)] text-hueso">
            <span className="linea-inner block">Antes de</span>
          </h2>
          <h2 data-linea className="overflow-hidden text-[clamp(2.8rem,6vw,4.6rem)] text-hueso">
            <span className="linea-inner block">sentarte.</span>
          </h2>
          <p data-revelar className="mt-6 max-w-xs text-sm leading-relaxed text-cemento">
            ¿No encuentras tu respuesta? Escríbenos por WhatsApp con tu código de reserva.
          </p>
        </div>

        <div className="lg:col-span-7 lg:col-start-6">
          <ul className="border-t borde-fino">
            {PREGUNTAS.map((p) => (
              <li key={p.pregunta} data-revelar className="border-b borde-fino">
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-6">
                    <span className="text-lg font-medium text-hueso md:text-xl">{p.pregunta}</span>
                    <span className="faq-mas mt-1 shrink-0 text-ascua transition-transform duration-300" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className="max-w-2xl pb-6 leading-relaxed text-cemento">{p.respuesta}</p>
                </details>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
