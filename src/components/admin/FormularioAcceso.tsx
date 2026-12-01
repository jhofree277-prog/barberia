"use client";

/** Acceso al panel: sin pista de contraseña en el cliente, todo se valida en servidor. */
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { negocio } from "@/config/negocio";

export default function FormularioAcceso() {
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const r = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ usuario, password }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) {
        setError(j.error || "No se pudo iniciar sesión.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Error de conexión. Reintenta.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main id="contenido" className="flex min-h-dvh flex-col items-center justify-center px-5">
      <Link href="/" className="etiqueta mb-8 text-cemento hover:text-hueso">
        ← Volver a la web
      </Link>
      <div className="grano w-full max-w-sm border borde-fino bg-carbon-2 p-8">
        <img
          src={negocio.logo}
          alt={negocio.nombre}
          width={negocio.logoAncho}
          height={negocio.logoAlto}
          className="h-8 w-auto"
        />
        <p className="etiqueta mt-2">Panel del negocio</p>
        <h1 className="sr-only">Acceso al panel de LEGENDS BARBERSHOP</h1>

        <form onSubmit={enviar} className="mt-8 space-y-5">
          <div>
            <label htmlFor="usuario" className="etiqueta mb-2 block">
              Usuario
            </label>
            <input
              id="usuario"
              type="text"
              autoComplete="username"
              required
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              className="w-full border borde-fino bg-carbon px-4 py-3 text-hueso"
            />
          </div>
          <div>
            <label htmlFor="password" className="etiqueta mb-2 block">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border borde-fino bg-carbon px-4 py-3 text-hueso"
            />
          </div>
          {error && (
            <p role="alert" className="border-l-2 border-ascua bg-carbon px-4 py-3 text-sm text-hueso">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={enviando}
            className="flex w-full items-center justify-center gap-2 bg-ascua px-6 py-3.5 text-sm font-semibold uppercase tracking-[0.2em] text-carbon transition-colors hover:bg-ascua-2 disabled:opacity-60"
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Entrar
          </button>
        </form>
        <p className="mt-6 text-xs leading-relaxed text-cemento-2">
          Acceso restringido. Tras 5 intentos fallidos la IP se bloquea 15 minutos.
        </p>
      </div>
    </main>
  );
}
