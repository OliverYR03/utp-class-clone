import ReportesSeccion from "./ReportesSeccion";

import { useEffect, useState } from 'react'

import AdminService from '../../services/AdminService';
import Swal from "sweetalert2";

function PortalAdminCrudMatriculas() {
    const [estado, setEstado] = useState("");
    const [periodo, setPeriodo] = useState("");
    const [revisionListado, setRevisionListado] = useState(0);
    const [matriculas, setMatriculas] = useState([]);
    const [secciones, setSecciones] = useState([]);
    const [idSeccion, setIdSeccion] = useState(null);
    const [pagina,setPagina] = useState(1);
    const [totalPaginas, setTotalPaginas] = useState(0);
    const [totalRegistros, setTotalRegistros] = useState(0);
    const [error, setError] = useState("");
    const [cargando, setCargando] = useState(true);
    const filas = 20;
    const alerta = Swal.mixin({
        buttonsStyling: false,
        customClass: {
            confirmButton: "mx-1 rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700",
            cancelButton: "mx-1 rounded-lg bg-slate-100 px-4 py-2 text-slate-700 hover:bg-slate-200",
        },
    });

    useEffect(() => {
        let activo = true;
        const viendoSecciones = idSeccion == null;

        async function cargarListado() {
            setCargando(true);
            setError("");

            try {
                const { data } = viendoSecciones
                    ? await AdminService.getAllSecciones(pagina, filas, periodo.trim())
                    : await AdminService.getAllMatriculas(
                        pagina, filas, estado.trim(), idSeccion
                    );

                if (!activo) return;

                if (viendoSecciones) {
                    setSecciones(data.secciones);
                } else {
                    setMatriculas(data.matriculas);
                }

                setTotalPaginas(data.totalPaginas);
                setTotalRegistros(data.totalRegistros);
            }  catch (err) {
                    console.error("Error al cargar el listado:", err.response?.data ?? err);

                    if (activo) {
                        const status = err.response?.status;
                        setError(status
                            ? `No se pudieron obtener las secciones (HTTP ${status}).`
                            : err.message);
                    }
                } finally {
                if (activo) setCargando(false);
            }
        }

        cargarListado();

        return () => {
            activo = false;
        };
    }, [pagina, filas, estado, periodo, revisionListado, idSeccion]);

async function confirmarRetiro(matricula) {
    const nombre = [
        matricula.alumno?.nombres,
        matricula.alumno?.apellidos,
    ].filter(Boolean).join(" ");

    const seccion = matricula.seccion?.numero ?? "—";

    const { isConfirmed } = await alerta.fire({
        title: "¿Retirar matrícula?",
        text: `La matrícula de ${nombre || "este alumno"} en la sección ${seccion} pasará a Retirado.`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Sí, retirar",
        cancelButtonText: "Cancelar",
        focusCancel: true,
    });

    if (!isConfirmed) return;

    try {
        await AdminService.retirarMatricula(matricula.id_matricula);

        setPagina(1);
        setRevisionListado((actual) => actual + 1);

        await alerta.fire("Matrícula retirada", "", "success");
    } catch {
        await alerta.fire("No se pudo retirar la matrícula", "", "error");
    }
}

async function editarMatricula(matricula) {
    const estiloCampo =
        "w-full rounded-lg border border-slate-300 bg-white px-3 py-2";

    const { isConfirmed } = await Swal.fire({
        title: "Editar matrícula",
        html: `
            <form class="grid gap-4 text-left sm:grid-cols-2">
                <label class="grid gap-1 text-sm font-medium">
                    Nota
                    <input name="nota" type="number" min="0" max="20"
                           step="0.01" class="${estiloCampo}">

                </label>

                <label class="grid gap-1 text-sm font-medium">
                    Estado
                    <select name="estado" required class="${estiloCampo}">
                        <option value="EN_CURSO">En curso</option>
                        <option value="PENDIENTE">Pendiente</option>
                        <option value="APROBADO">Aprobado</option>
                        <option value="DESAPROBADO">Desaprobado</option>
                        <option value="CONVALIDADO">Convalidado</option>
                        <option value="RETIRADO">Retirado</option>
                    </select>
                </label>
            </form>
        `,
        showCancelButton: true,
        confirmButtonText: "Guardar cambios",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#047857",
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),

        didOpen: (popup) => {
            const form = popup.querySelector("form");
            form.elements.namedItem("nota").value = matricula.nota ?? "";
            form.elements.namedItem("estado").value = matricula.estado ?? "EN_CURSO";

            form.addEventListener("submit", (event) => {
                event.preventDefault();
                if (!Swal.isLoading()) Swal.clickConfirm();
            });
        },

        preConfirm: async () => {
            const form = Swal.getHtmlContainer().querySelector("form");
            if (!form.reportValidity()) return false;

            const nota = form.elements.namedItem("nota");

            try {
                await AdminService.updateMatricula(matricula.id_matricula, {
                    nota: nota.value === "" ? null : nota.valueAsNumber,
                    estado: form.elements.namedItem("estado").value,
                });
                return true;
            } catch (error) {
                const status = error.response?.status;
                Swal.showValidationMessage(
                    status
                        ? `No se pudo editar la matrícula (HTTP ${status}).`
                        : "No se pudo conectar con el servidor."
                );
                return false;
            }
        },
    });

    if (!isConfirmed) return;

    setPagina(1);
    setRevisionListado((actual) => actual + 1);
    await Swal.fire("Matrícula actualizada", "", "success");
}

async function crearSeccion(seccion = null) {
    const editando = seccion != null;
    const estiloCampo =
        "w-full rounded-lg border border-slate-300 bg-white px-3 py-2";

    const { isConfirmed } = await Swal.fire({
        title: editando ? "Editar sección" : "Nueva sección",
        confirmButtonText: editando ? "Guardar cambios" : "Guardar sección",
        width: 640,
        html: `
            <form class="grid gap-4 text-left sm:grid-cols-2">
                <label class="grid gap-1 text-sm font-medium">
                    Número de sección
                    <input name="numero" inputmode="numeric" pattern="[0-9]{5}"
                           maxlength="5" placeholder="01020" required class="${estiloCampo}">
                </label>

                <label class="grid gap-1 text-sm font-medium">
                    ID del curso
                    <input name="idCurso" type="number" min="1" step="1"
                           required class="${estiloCampo}">
                </label>

                <label class="grid gap-1 text-sm font-medium">
                    ID del aula
                    <input name="idAula" type="number" min="1" step="1"
                           required class="${estiloCampo}">
                </label>

                <label class="grid gap-1 text-sm font-medium">
                    ID del profesor (opcional)
                    <input name="idProfesor" type="number" min="1" step="1"
                           class="${estiloCampo}">
                </label>

                <label class="grid gap-1 text-sm font-medium">
                    Periodo
                    <input name="periodo" placeholder="2026-2" required class="${estiloCampo}">
                </label>

                <label class="grid gap-1 text-sm font-medium">
                    Turno
                    <select name="turno" required class="${estiloCampo}">
                        <option value="">Selecciona un turno</option>
                        <option value="MAÑANA">Mañana</option>
                        <option value="TARDE">Tarde</option>
                        <option value="NOCHE">Noche</option>
                    </select>
                </label>
            </form>
        `,
        showCancelButton: true,
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#047857",
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        didOpen: (popup) => {
            const form = popup.querySelector("form");

            if (editando) {
                form.elements.namedItem("numero").value = seccion.numero ?? "";
                form.elements.namedItem("idCurso").value = seccion.curso?.id_curso ?? "";
                form.elements.namedItem("idAula").value = seccion.aula?.id_aula ?? "";
                form.elements.namedItem("idProfesor").value =
                    seccion.profesor?.id_usuario ?? "";
                form.elements.namedItem("periodo").value = seccion.periodo ?? "";
                form.elements.namedItem("turno").value = seccion.turno ?? "";
            }

            form.elements.namedItem("numero").focus();
        },
        preConfirm: async () => {
            const form = Swal.getHtmlContainer().querySelector("form");
            const campoPeriodo = form.elements.namedItem("periodo");
            campoPeriodo.value = campoPeriodo.value.trim();

            if (!form.reportValidity()) return false;

            const campos = new FormData(form);
            const idProfesor = campos.get("idProfesor");

            try {
                const datos = {
                    numero: campos.get("numero"),
                    idCurso: Number(campos.get("idCurso")),
                    idAula: Number(campos.get("idAula")),
                    idProfesor: idProfesor === "" ? null : Number(idProfesor),
                    periodo: campos.get("periodo"),
                    turno: campos.get("turno"),
                };

                if (editando) {
                    await AdminService.updateSeccion(seccion.id_seccion, datos);
                } else {
                    await AdminService.newSeccion(datos);
                }

                return true;
            } catch (error) {
                const status = error.response?.status;

                Swal.showValidationMessage(
                    status === 409 ? "Ya existe una sección con ese número."
                    : status === 404 ? "El curso, aula o profesor indicado no existe."
                    : status ? `No se pudo guardar la sección (HTTP ${status}).`
                    : "No se pudo conectar con el servidor."
                );

                return false;
            }
        },
    });

    if (!isConfirmed) return;

    setPeriodo("");
    setPagina(1);
    setRevisionListado((actual) => actual + 1);
    await Swal.fire("Sección registrada", "", "success");
}

async function crearMatricula() {
    if (idSeccion == null) {
        await Swal.fire(
            "Selecciona una sección",
            "Entra primero a Ver alumnos.",
            "info"
        );
        return;
    }

    const seccionSeleccionada = secciones.find(
        (seccion) => seccion.id_seccion === idSeccion
    );

    if (!seccionSeleccionada) {
        await Swal.fire("No se encontró la sección seleccionada", "", "warning");
        return;
    }

    const estiloCampo =
        "w-full rounded-lg border border-slate-300 px-3 py-2";

    const { isConfirmed } = await Swal.fire({
        title: "Nueva matrícula",
        width: 640,
        html: `
            <form class="grid gap-4 text-left sm:grid-cols-2">
                <label class="grid gap-1 text-sm font-medium">
                    ID del alumno
                    <input
                        name="idAlumno"
                        type="number"
                        min="1"
                        step="1"
                        class="${estiloCampo} bg-white"
                        required
                    >
                </label>

                <label class="grid gap-1 text-sm font-medium">
                    Sección
                    <input name="seccionVista" class="${estiloCampo} bg-slate-50" readonly>
                </label>

                <label class="grid gap-1 text-sm font-medium">
                    Periodo
                    <input name="periodoVista" class="${estiloCampo} bg-slate-50" readonly>
                </label>

                <label class="grid gap-1 text-sm font-medium">
                    Estado
                    <input name="estadoVista" class="${estiloCampo} bg-slate-50" readonly>
                </label>
            </form>
        `,
        showCancelButton: true,
        confirmButtonText: "Registrar matrícula",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#047857",
        focusConfirm: false,
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        allowEscapeKey: () => !Swal.isLoading(),

        didOpen: (popup) => {
            const form = popup.querySelector("form");

            form.elements.namedItem("seccionVista").value =
                seccionSeleccionada.numero ?? seccionSeleccionada.id_seccion;

            form.elements.namedItem("periodoVista").value =
                seccionSeleccionada.periodo ?? "";

            form.elements.namedItem("estadoVista").value = "En curso";
            form.elements.namedItem("idAlumno").focus();

            form.addEventListener("submit", (event) => {
                event.preventDefault();
                if (!Swal.isLoading()) Swal.clickConfirm();
            });
        },

        preConfirm: async () => {
            const form = Swal.getHtmlContainer().querySelector("form");

            if (!form.reportValidity()) return false;

            const datos = {
                idAlumno: form.elements.namedItem("idAlumno").valueAsNumber,
                idSeccion: Number(idSeccion),
                estado: "EN_CURSO",
                nota: null,
            };

            try {
                await AdminService.newMatricula(datos);
                return true;
            } catch (error) {
                const status = error.response?.status;

                if (status === 404) {
                    Swal.showValidationMessage("El alumno o la sección no existe.");
                } else if (status === 409) {
                    Swal.showValidationMessage(
                        "El alumno ya está matriculado en esta sección."
                    );
                } else if (status) {
                    Swal.showValidationMessage(
                        `No se pudo registrar la matrícula (HTTP ${status}).`
                    );
                } else {
                    Swal.showValidationMessage("No se pudo conectar con el servidor.");
                }

                return false;
            }
        },
    });

    if (!isConfirmed) return;

    setPagina(1);
    setRevisionListado((actual) => actual + 1);
    await Swal.fire("Matrícula registrada", "", "success");
}

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
            <div className=''>
            <h2 className="text-lg font-bold text-slate-800">
                Matriculas
            </h2>
            <p className="mt-1 text-sm text-slate-500">
                Listado de matriculas registradas
            </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
                {totalRegistros} registros
            </span>
            </div>
            <nav className='flex items-center justify-between border-b border-slate-100 px-6 py-5'>

            <button
                type="button"
                onClick={idSeccion == null ? crearSeccion : crearMatricula}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
                {idSeccion == null ? "Nueva sección" : "Agregar matrícula"}
            </button>
        </nav>

        <div className="overflow-x-auto">
            {error && (
                <p role="alert" className="px-6 py-4 text-sm text-red-600">
                    {error}
                </p>
            )}
            {idSeccion == null ? (
                <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                        <tr>
                            <th scope="col" className="px-5 py-4">N°</th>
                            <th scope="col" className="px-5 py-4">Sección</th>
                            <th scope="col" className="px-5 py-4">Curso</th>
                            <th scope="col" className="px-5 py-4">Periodo</th>
                            <th scope="col" className="px-5 py-4">Turno</th>
                            <th scope="col" className="px-5 py-4 text-right">Acciones</th>
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                        {secciones.map((seccion, index) => (
                            <tr
                                key={seccion.id_seccion}
                                className="transition-colors hover:bg-emerald-50/40"
                            >
                                <td className="px-5 py-4 tabular-nums text-slate-400">
                                    {(pagina - 1) * filas + index + 1}
                                </td>
                                <td className="px-5 py-4 font-semibold text-slate-800">
                                    {seccion.numero ?? seccion.id_seccion}
                                </td>
                                <td className="px-5 py-4 text-slate-600">
                                    {seccion.curso?.nombre ?? "—"}
                                </td>
                                <td className="px-5 py-4 text-slate-500">
                                    {seccion.periodo ?? "—"}
                                </td>
                                <td className="px-5 py-4 text-slate-600">
                                    {seccion.turno ?? "—"}
                                </td>
                                <td className="px-5 py-4 text-right">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIdSeccion(seccion.id_seccion);
                                            setPagina(1);
                                        }}
                                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                                    >
                                        Ver alumnos
                                    </button>
                                    <button
                                                type="button"
                                                 onClick={() => crearSeccion(seccion)}
                                                aria-label={`Editar sección ${seccion.numero || "numero"}`}
                                                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                                                >
                                                Editar
                                                </button>

                                </td>
                            </tr>
                        ))}

                        {!cargando && !error && secciones.length === 0 && (
                            <tr>
                                <td colSpan={6} className="px-6 py-14 text-center text-slate-400">
                                    No hay secciones para mostrar.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
                ) : (
                    <>
                        <button
                            type="button"
                            onClick={() => {
                                setIdSeccion(null);
                                setPagina(1);
                            }}
                            className="mx-5 my-3 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                            Volver a secciones
                        </button>
                        <ReportesSeccion
                            key={idSeccion}
                            idSeccion={idSeccion}
                            revision={revisionListado}
                            onRecuperado={() => setRevisionListado((actual) => actual + 1)}
                        />

                            <form
                                className="flex flex-wrap items-end gap-3 px-5 py-4"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    const datos = new FormData(event.currentTarget);

                                    setEstado(String(datos.get("estado") ?? ""));
                                    setPagina(1);
                                }}
                            >
                                <label className="grid gap-1 text-sm font-medium text-slate-700">
                                    Estado
                                    <select
                                        name="estado"
                                        defaultValue={estado}
                                        className="rounded-lg border border-slate-300 bg-white px-3 py-2"
                                    >
                                        <option value="">Todos los estados</option>
                                        <option value="EN_CURSO">En curso</option>
                                        <option value="PENDIENTE">Pendiente</option>
                                        <option value="APROBADO">Aprobado</option>
                                        <option value="DESAPROBADO">Desaprobado</option>
                                        <option value="CONVALIDADO">Convalidado</option>
                                        <option value="RETIRADO">Retirado</option>
                                    </select>
                                </label>

                                <button
                                    type="submit"
                                    disabled={cargando}
                                    className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                                >
                                    Filtrar
                                </button>
                            </form>
                        <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
                                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                    <th scope="col" className="px-5 py-4">N°</th>
                    <th scope="col" className="px-5 py-4">Alumno</th>
                    <th scope="col" className="px-5 py-4">Código</th>
                    <th scope="col" className="px-5 py-4">Sección</th>
                    <th scope="col" className="px-5 py-4">Periodo</th>
                    <th scope="col" className="px-5 py-4">Estado</th>
                    <th scope="col" className="px-5 py-4">Nota</th>
                    <th scope="col" className="px-5 py-4 text-right">Acciones</th>
                </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-100">
                                    {matriculas.map((matricula, index) => {
                                        const { alumno, seccion } = matricula;
                                        const nombre = [alumno?.nombres, alumno?.apellidos]
                                        .filter(Boolean)
                                        .join(" ");

                                        return (
                                        <tr
                                            key={matricula.id_matricula}
                                            className="transition-colors hover:bg-emerald-50/40"
                                        >
                                            <td className="px-5 py-4 tabular-nums text-slate-400">
                                            {(pagina - 1) * filas + index + 1}
                                            </td>

                                            <td className="px-5 py-4">
                                            <div className="flex items-center gap-3">
                                                <span
                                                aria-hidden="true"
                                                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold uppercase text-emerald-700"
                                                >
                                                {alumno?.nombres?.charAt(0)}
                                                {alumno?.apellidos?.charAt(0)}
                                                </span>
                                                <span className="font-semibold text-slate-800">
                                                {nombre || "—"}
                                                </span>
                                            </div>
                                            </td>

                                            <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-600">
                                            {alumno?.codigo ?? "—"}
                                            </td>

                                            <td className="whitespace-nowrap px-5 py-4 tabular-nums text-slate-500">
                                            {seccion?.numero ?? seccion?.id_seccion ?? "—"}
                                            </td>

                                            <td className="px-5 py-4 text-slate-500">
                                            {matricula.periodo ?? "—"}
                                            </td>

                                            <td className="px-5 py-4">
                                            <span
                                                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
                                                matricula.estado === "EN_CURSO"
                                                    ? "bg-emerald-50 text-emerald-700"
                                                    : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                                                {matricula.estado?.replaceAll("_", " ") ?? "—"}
                                            </span>
                                            </td>

                                            <td className="px-5 py-4 text-slate-600">
                                            {matricula.nota ?? "—"}
                                            </td>

                                            <td className="px-5 py-4">
                                            <div className="flex items-center justify-end gap-2">
                                                
                                                <button
                                                type="button"
                                                onClick={() => editarMatricula(matricula)}
                                                aria-label={`Editar matrícula de ${nombre || "alumno"}`}
                                                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                                                >
                                                Editar
                                                </button>

                                                <button
                                                type="button"
                                                onClick={() => confirmarRetiro(matricula)}
                                                disabled={matricula.estado === "RETIRADO"}
                                                aria-label={`Borrar matrícula de ${nombre || "alumno"}`}
                                                className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                                                >
                                                Borrar
                                                </button>
                                            </div>
                                            </td>
                                        </tr>
                                        );
                                    })}

                                {!cargando && matriculas.length === 0 && (
                                    <tr>
                                    <td colSpan={8} className="px-6 py-14 text-center text-slate-400">
                                        No hay matrículas registradas.
                                    </td>
                                    </tr>
                                )}
                                </tbody>
                            </table>
                    </>
                )}
            
            <div className="mt-4 flex items-center justify-end gap-3">
                    <button
                        type="button"
                        disabled={cargando || pagina <= 1}
                        onClick={() => setPagina(pagina - 1)}
                        className="rounded-lg border px-4 py-2 disabled:opacity-40"
                    >
                        Anterior
                    </button>

                    <span className="text-sm" aria-live="polite">
                        {totalPaginas > 0 ? `Página ${pagina} de ${totalPaginas}` : "Sin resultados"}
                    </span>

                    <button
                        type="button"
                        disabled={cargando || pagina >= totalPaginas}
                        onClick={() => setPagina(pagina + 1)}
                        className="rounded-lg border px-4 py-2 disabled:opacity-40"
                    >
                        Siguiente
                    </button>
            </div>
        </div>
        </div>
  )
}

export default PortalAdminCrudMatriculas