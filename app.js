let zipUrl = null;
let canvasFusionado = null;

// Generar vista previa automáticamente al seleccionar imágenes
document.getElementById("imagenes").addEventListener("change", generarVistaPrevia);

// Descargar ZIP
document.getElementById("btnDescargar").addEventListener("click", descargarZip);

async function generarVistaPrevia() {

    const input = document.getElementById("imagenes");
    const archivos = [...input.files];

    const juan = document.getElementById("juan").checked;
    const yolale = document.getElementById("yolale").checked;
    const cargre = document.getElementById("cargre").checked;
    const kar = document.getElementById("kar").checked;

    const hayEstaticas = juan || yolale || cargre || kar;

    if (!archivos.length && !hayEstaticas) {

        document.getElementById("preview").style.display = "none";
        document.getElementById("btnDescargar").disabled = true;

        return;
    }

    try {

        const imagenesSeleccionadas = await Promise.all(
            archivos.map(cargarImagen)
        );

        let rutas = [];

        if (juan) rutas.push("./img/juan.jpg");
        if (yolale) rutas.push("./img/yolale.jpeg");
        if (cargre) rutas.push("./img/cargre.jpeg");
        if (kar) rutas.push("./img/kar.jpeg");

        // Cargamos cada imagen estática por separado.
        // Si una falla (CORS, 404, etc.) no tumba todo el proceso.
        const resultadosEstaticas = await Promise.allSettled(
            rutas.map(cargarImagenEstatica)
        );

        const imagenesEstaticas = [];
        const fallidas = [];

        resultadosEstaticas.forEach((resultado, i) => {
            if (resultado.status === "fulfilled") {
                imagenesEstaticas.push(resultado.value);
            } else {
                fallidas.push(rutas[i]);
                console.error(`No se pudo cargar ${rutas[i]}:`, resultado.reason);
            }
        });

        if (fallidas.length) {
            const esFileProtocol = location.protocol === "file:";
            const mensaje = esFileProtocol
                ? `No se pudieron cargar estas imágenes del repositorio:\n${fallidas.join("\n")}\n\n` +
                  `Esto suele pasar porque abriste el archivo directamente (file://) y el navegador bloquea ` +
                  `las peticiones fetch por política CORS. Solución: sirve la carpeta con un servidor local, ` +
                  `por ejemplo:\n  npx serve .\no\n  python -m http.server\ny abre la URL http://localhost...`
                : `No se pudieron cargar estas imágenes del repositorio:\n${fallidas.join("\n")}\n\n` +
                  `Revisa que las rutas existan y que el servidor las esté sirviendo correctamente.`;
            alert(mensaje);
        }

        const imagenes = [
            ...imagenesSeleccionadas,
            ...imagenesEstaticas
        ];

        if (!imagenes.length) {
            alert("No hay imágenes disponibles para fusionar.");
            return;
        }

        const anchoMaximo = Math.max(
            ...imagenes.map(img => img.width)
        );

        const alturaTotal = imagenes.reduce(
            (total, img) => total + img.height,
            0
        );

        canvasFusionado = document.createElement("canvas");
        const ctx = canvasFusionado.getContext("2d");

        canvasFusionado.width = anchoMaximo;
        canvasFusionado.height = alturaTotal;

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(
            0,
            0,
            canvasFusionado.width,
            canvasFusionado.height
        );

        let posicionY = 0;

        imagenes.forEach(img => {

            const posicionX =
                (anchoMaximo - img.width) / 2;

            ctx.drawImage(
                img,
                posicionX,
                posicionY
            );

            posicionY += img.height;
        });

        const preview =
            document.getElementById("preview");

        // Si el canvas quedó "tainted" (por una imagen cross-origin sin
        // convertir a data URL), toDataURL lanzará SecurityError aquí.
        try {
            preview.src = canvasFusionado.toDataURL(
                "image/jpeg",
                0.75
            );
        } catch (securityError) {
            console.error(securityError);
            alert(
                "El navegador bloqueó la exportación de la imagen combinada " +
                "por restricciones de seguridad (CORS). Verifica que las imágenes " +
                "del repositorio se sirvan desde el mismo servidor (no file://)."
            );
            canvasFusionado = null;
            return;
        }

        preview.style.display = "block";

        document
            .getElementById("btnDescargar")
            .disabled = false;

    } catch (error) {

        console.error(error);

        alert(
            "Ocurrió un error al generar la vista previa: " + error.message
        );
    }
}

async function descargarZip() {

    if (!canvasFusionado) {

        alert("Primero selecciona imágenes.");

        return;
    }

    const nombre = (
        document.getElementById("nombreArchivo")
            .value
            .trim() || "imagen_fusionada"
    ).replace(/[\\/:*?"<>|]/g, "_");

    const cantidad = parseInt(
        document.getElementById("cantidadCopias")
            .value
    ) || 1;

    if (cantidad < 1 || cantidad > 10) {

        alert(
            "La cantidad debe estar entre 1 y 10."
        );

        return;
    }

    canvasFusionado.toBlob(

        async (blob) => {

            if (!blob) {

                alert(
                    "No fue posible generar la imagen (posible bloqueo CORS del canvas)."
                );

                return;
            }

            const zip = new JSZip();

            for (let i = 1; i <= cantidad; i++) {

                zip.file(
                    `${nombre}_${i}.jpg`,
                    blob
                );
            }

            const zipBlob =
                await zip.generateAsync({
                    type: "blob",
                    compression: "DEFLATE",
                    compressionOptions: {
                        level: 9
                    }
                });

            if (zipUrl) {
                URL.revokeObjectURL(zipUrl);
            }

            zipUrl =
                URL.createObjectURL(zipBlob);

            const enlace =
                document.createElement("a");

            enlace.href = zipUrl;
            enlace.download =
                `${nombre}.zip`;

            document.body.appendChild(
                enlace
            );

            enlace.click();

            document.body.removeChild(
                enlace
            );

        },
        "image/jpeg",
        0.75
    );
}

function cargarImagen(archivo) {

    return new Promise(
        (resolve, reject) => {

            const reader =
                new FileReader();

            reader.onload = (e) => {

                const img =
                    new Image();

                img.onload = () =>
                    resolve(img);

                img.onerror =
                    () => reject(new Error(`No se pudo decodificar el archivo "${archivo.name}"`));

                img.src =
                    e.target.result;
            };

            reader.onerror =
                () => reject(new Error(`No se pudo leer el archivo "${archivo.name}"`));

            reader.readAsDataURL(
                archivo
            );
        }
    );
}

function cargarImagenEstatica(ruta) {

    return fetch(ruta)
        .then(respuesta => {

            if (!respuesta.ok) {
                throw new Error(`HTTP ${respuesta.status} al pedir ${ruta}`);
            }

            return respuesta.blob();
        })
        .then(blob => {

            return new Promise((resolve, reject) => {

                const reader = new FileReader();

                reader.onload = (e) => {

                    const img = new Image();

                    // Al venir de un blob local (data URL) no se "tainta" el canvas,
                    // pero dejamos crossOrigin como buena práctica por si algún
                    // navegador lo requiere.
                    img.crossOrigin = "anonymous";

                    img.onload = () => resolve(img);

                    img.onerror = () => reject(new Error(`No se pudo decodificar ${ruta}`));

                    img.src = e.target.result;
                };

                reader.onerror = () => reject(new Error(`No se pudo leer el blob de ${ruta}`));

                reader.readAsDataURL(blob);
            });
        });
}