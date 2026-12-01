/** Marquesina tipográfica horizontal (pausa si el usuario reduce movimiento). */
export default function Marquesina() {
  const palabras = [
    "Cortes",
    "Premium",
    "VIP",
    "Golden Legends",
    "Barba",
    "Navaja",
    "Ondulación",
    "Alisado",
    "Toalla caliente",
  ];
  const pista = [...palabras, ...palabras, ...palabras, ...palabras];

  return (
    <div className="grano overflow-hidden border-y borde-fino bg-carbon-2 py-5" aria-hidden="true">
      <div className="marquesina-pista">
        {pista.map((p, i) => (
          <span key={i} className="display flex items-center gap-6 px-6 text-3xl text-hueso/15 md:text-5xl">
            {p}
            <span className="inline-block h-2 w-2 bg-ascua" aria-hidden="true" />
          </span>
        ))}
      </div>
    </div>
  );
}
