let zipUrl = null;
let canvasFusionado = null;

// Generar vista previa automáticamente al seleccionar imágenes
document.getElementById("imagenes").addEventListener("change", generarVistaPrevia);

// Descargar ZIP
document.getElementById("btnDescargar").addEventListener("click", descargarZip);

async function generarVistaPrevia() {

    const input = document.getElementById("imagenes");
    const archivos = [...input.files];

    if (!archivos.length) {

        document.getElementById("preview").style.display = "none";
        document.getElementById("btnDescargar").disabled = true;

        return;
    }

    try {

        const imagenes = await Promise.all(
            archivos.map(cargarImagen)
        );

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

        preview.src = canvasFusionado.toDataURL(
            "image/jpeg",
            0.75
        );

        preview.style.display = "block";

        document
            .getElementById("btnDescargar")
            .disabled = false;

    } catch (error) {

        console.error(error);

        alert(
            "Ocurrió un error al generar la vista previa."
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
                    "No fue posible generar la imagen."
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
                    reject;

                img.src =
                    e.target.result;
            };

            reader.onerror =
                reject;

            reader.readAsDataURL(
                archivo
            );
        }
    );
}