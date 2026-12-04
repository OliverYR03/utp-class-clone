import { useEffect, useState } from "react";
import { api } from "../../api/axios";

const boton = "rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50 disabled:opacity-40";

function errorDeReporte(error) {
    const status = error.response?.status;
    return status
        ? `No se pudo completar la operación (HTTP ${status}).`
        : "No se pudo conectar con el servidor.";
}

function Detalle({ titulo, filas }) {
    return (
        <details className="rounded-lg border border-slate-200 p-3">
            <summary className="cursor-pointer font-medium">{titulo}</summary>
            {filas.length === 0 ? <p className="mt-2">Sin resultados.</p> : (
                <ul className="mt-2 divide-y divide-slate-100">
                    {filas.map((fila) => (
                        <li key={fila.id} className="py-2">
                            {fila.codigo} · {fila.alumno} · {fila.nota ?? "Sin nota"}
                        </li>
                    ))}
                </ul>
            )}
        </details>
    );
}

export default function ReportesSeccion({ idSeccion, revision, onRecuperado }) {
    const [reporte, setReporte] = useState(null);
    const [errorCarga, setErrorCarga] = useState("");
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const ruta = `/admin/secciones/${idSeccion}/matriculas`;

    useEffect(() => {
        const control = new AbortController();
        setReporte(null);
        setErrorCarga("");
        api.get(`${ruta}/reporte`, { signal: control.signal })
            .then(({ data }) => {
                if (!control.signal.aborted) setReporte(data);
            })
            .catch((error) => {
                if (!control.signal.aborted) setErrorCarga(errorDeReporte(error));
            });
        return () => control.abort();
    }, [ruta, revision]);

    async function descargar(recurso, extension) {
        setOcupado(true);
        setAviso("");
        try {
            const { data } = await api.get(`${ruta}/${recurso}`, { responseType: "blob" });
            const url = URL.createObjectURL(data);
            const enlace = document.createElement("a");
            enlace.href = url;
            enlace.download = `matriculas-${idSeccion}.${extension}`;
            document.body.append(enlace);
            enlace.click();
            enlace.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) {
            setAviso(errorDeReporte(error));
        } finally {
            setOcupado(false);
        }
    }

    async function recuperar(evento) {
        const archivo = evento.target.files?.[0];
        evento.target.value = "";
        if (!archivo) return;
        if (archivo.size > 1000000) {
            setAviso("El respaldo supera el tamaño permitido.");
            return;
        }
        setOcupado(true);
        setAviso("");
        try {
            const datos = new FormData();
            datos.append("archivo", archivo);
            const { data } = await api.post(`${ruta}/respaldo`, datos);
            setAviso(`Recuperadas: ${data.recuperadas}. Omitidas por duplicado: ${data.omitidas}.`);
            onRecuperado();
        } catch (error) {
            setAviso(error.response?.status === 400
                ? "El archivo no es válido para esta sección o contiene datos incompatibles."
                : errorDeReporte(error));
        } finally {
            setOcupado(false);
        }
    }

    return (
        <section className="mx-5 my-3 space-y-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-700">
            <h3 className="font-semibold text-slate-800">Reporte de la sección</h3>
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={boton} disabled={ocupado}
                        onClick={() => descargar("reporte.txt", "txt")}>Descargar TXT</button>
                <button type="button" className={boton} disabled={ocupado}
                        onClick={() => descargar("respaldo", "ser")}>Exportar respaldo</button>
                <label className="grid gap-1">
                    Recuperar respaldo
                    <input type="file" accept=".ser" disabled={ocupado} onChange={recuperar} />
                </label>
            </div>
            {aviso && <p role="status">{aviso}</p>}
            {errorCarga ? <p role="alert" className="text-red-600">{errorCarga}</p> : reporte ? (
                <>
                    <p>
                        Matrículas: {reporte.total} · Calificados: {reporte.calificados} ·
                        {" "}Promedio: {reporte.promedio == null ? "Sin notas" : reporte.promedio.toFixed(2)}
                    </p>
                    {reporte.destacada && (
                        <p>Nota más alta: {reporte.destacada.alumno} · {reporte.destacada.nota}</p>
                    )}
                    <Detalle titulo={`Aprobados (${reporte.aprobados.length})`} filas={reporte.aprobados} />
                    <Detalle titulo="Top 5 por nota" filas={reporte.top} />
                </>
            ) : <p>Cargando reporte…</p>}
        </section>
    );
}

