#!/usr/bin/env node

const http = require('http');
const path = require('path');
const fs = require('fs');

// Ayuda / Uso del comando
function printHelp() {
  console.log(`
Uso: htmltopdf --html <path> [opciones]

Parámetros obligatorios:
  --html <path>          Ruta al archivo HTML de entrada (puede ser relativa o absoluta).

Opciones:
  --css <path>           Ruta a un archivo CSS adicional para inyectar estilos.
  --out <path>           Ruta absoluta de salida completa para el PDF (sobrescribe la carpeta por defecto).
  --name <filename>      Nombre del PDF generado (se guardará en 'pdf_outputs/' si no se usa --out).
  --format <formato>     Formato del PDF: A4, Letter, Legal, etc. (Por defecto: A4).
  --landscape            Si se define, genera el PDF en modo horizontal.
  --no-background        Si se define, no imprime los colores de fondo ni imágenes CSS.
  --help                 Muestra esta ayuda.

Ejemplos:
  htmltopdf --html ./documento.html --css ./estilos.css --name mi_reporte.pdf
  htmltopdf --html /Users/chuls/test.html --out /Users/chuls/Desktop/resultado.pdf --landscape
`);
  process.exit(0);
}

// Obtener argumentos
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h') || args.length === 0) {
  printHelp();
}

// Helper para buscar argumentos por clave
function getArgValue(flag) {
  const index = args.indexOf(flag);
  if (index !== -1 && index + 1 < args.length) {
    return args[index + 1];
  }
  return null;
}

const htmlInput = getArgValue('--html');
const cssInput = getArgValue('--css');
const outInput = getArgValue('--out');
const nameInput = getArgValue('--name');
const formatInput = getArgValue('--format') || 'A4';
const landscape = args.includes('--landscape');
const printBackground = !args.includes('--no-background');

if (!htmlInput) {
  console.error('❌ Error: El parámetro --html <path> es obligatorio.');
  printHelp();
}

// Resolver rutas de forma absoluta en el host Mac
const resolvedHtmlPath = path.resolve(htmlInput);
if (!fs.existsSync(resolvedHtmlPath)) {
  console.error(`❌ Error: No se encontró el archivo HTML en: ${resolvedHtmlPath}`);
  process.exit(1);
}

let resolvedCssPath = null;
if (cssInput) {
  resolvedCssPath = path.resolve(cssInput);
  if (!fs.existsSync(resolvedCssPath)) {
    console.error(`❌ Error: No se encontró el archivo CSS en: ${resolvedCssPath}`);
    process.exit(1);
  }
}

// Preparar el payload JSON
const payload = {
  htmlPath: resolvedHtmlPath,
  cssPath: resolvedCssPath,
  pdfName: nameInput,
  outputPath: outInput ? path.resolve(outInput) : null,
  options: {
    format: formatInput,
    printBackground: printBackground,
    landscape: landscape
  }
};

const payloadString = JSON.stringify(payload);

// Configurar la petición HTTP local
const reqOptions = {
  hostname: 'localhost',
  port: 8007,
  path: '/convert',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payloadString)
  }
};

const req = http.request(reqOptions, (res) => {
  let body = '';
  res.on('data', (chunk) => body += chunk);
  res.on('end', () => {
    try {
      const response = JSON.parse(body);
      if (response.success) {
        console.log(`\n✅ PDF generado exitosamente en ${response.durationMs}ms`);
        console.log(`📁 Ruta del archivo: ${response.pdfPath}`);
      } else {
        console.error(`\n❌ Error del servidor: ${response.error}`);
        process.exit(1);
      }
    } catch (e) {
      console.error('\n❌ Error al interpretar la respuesta del servidor:', e.message);
      console.error('Respuesta original:', body);
      process.exit(1);
    }
  });
});

req.on('error', (err) => {
  console.error('\n❌ Error de conexión con la API de conversión HTML to PDF.');
  console.error('Asegúrate de que el contenedor de Docker esté encendido con: docker compose up -d');
  console.error(`Detalles del error: ${err.message}`);
  process.exit(1);
});

req.write(payloadString);
req.end();
