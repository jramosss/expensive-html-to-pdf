const express = require('express');
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Carpeta de salida por defecto dentro del directorio de la app
const DEFAULT_OUTPUT_DIR = path.join(__dirname, 'pdf_outputs');

// Asegurar que exista la carpeta de salida por defecto
if (!fs.existsSync(DEFAULT_OUTPUT_DIR)) {
  fs.mkdirSync(DEFAULT_OUTPUT_DIR, { recursive: true });
}

// Instancia global del navegador para mantenerlo "caliente" (warmed browser)
let browser = null;

/**
 * Inicializa el navegador de Playwright al arrancar el servidor
 */
async function initBrowser() {
  try {
    console.log('Iniciando instancia persistente de Playwright Chromium...');
    browser = await chromium.launch({
      headless: true,
      args: [
        '--disable-gpu',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
      ],
    });
    console.log('🚀 Playwright Chromium está listo y "caliente".');
  } catch (error) {
    console.error('❌ Error al inicializar el navegador Playwright:', error);
    process.exit(1);
  }
}

// Middleware para parsear JSON
app.use(express.json());

/**
 * Endpoint POST /convert
 * Recibe la ruta del HTML, CSS opcional, ruta de destino opcional y opciones de PDF
 */
app.post('/convert', async (req, res) => {
  const startTime = Date.now();
  const { htmlPath, cssPath, pdfName, outputPath, options } = req.body;

  // 1. Validar que se haya enviado el htmlPath
  if (!htmlPath) {
    return res.status(400).json({
      success: false,
      error: 'El parámetro "htmlPath" es requerido.',
    });
  }

  // 2. Resolver y verificar existencia del HTML en el disco local
  const resolvedHtmlPath = path.resolve(htmlPath);
  if (!fs.existsSync(resolvedHtmlPath)) {
    return res.status(404).json({
      success: false,
      error: `No se encontró el archivo HTML en la ruta especificada: ${resolvedHtmlPath}`,
    });
  }

  // 3. Resolver y verificar CSS opcional si se proporciona
  let resolvedCssPath = null;
  if (cssPath) {
    resolvedCssPath = path.resolve(cssPath);
    if (!fs.existsSync(resolvedCssPath)) {
      return res.status(404).json({
        success: false,
        error: `No se encontró el archivo CSS opcional en la ruta especificada: ${resolvedCssPath}`,
      });
    }
  }

  // 4. Determinar la ruta de salida definitiva para el PDF
  let finalPdfPath;
  if (outputPath) {
    // Si se especifica una ruta completa de salida
    finalPdfPath = path.resolve(outputPath);
  } else {
    // Si no, se usa la por defecto
    const nameOfPdf = pdfName || `pdf_${Date.now()}_${Math.floor(Math.random() * 1000)}.pdf`;
    // Asegurar que termine en .pdf
    const safePdfName = nameOfPdf.endsWith('.pdf') ? nameOfPdf : `${nameOfPdf}.pdf`;
    finalPdfPath = path.join(DEFAULT_OUTPUT_DIR, safePdfName);
  }

  // Asegurar que el directorio contenedor de la ruta de salida exista
  const targetDir = path.dirname(finalPdfPath);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  let context = null;
  let page = null;

  try {
    // Asegurar que el navegador esté encendido por si acaso se cerró
    if (!browser) {
      await initBrowser();
    }

    // 5. Crear un nuevo contexto y página de forma aislada
    context = await browser.newContext();
    page = await context.newPage();

    // Optimización: Deshabilitar animaciones CSS y transiciones para evitar renderizados parciales en el PDF
    await page.addInitScript(() => {
      const style = document.createElement('style');
      style.textContent = `
        *, *::before, *::after {
          transition: none !important;
          animation: none !important;
        }
      `;
      document.head.appendChild(style);
    });

    // 6. Navegar al archivo HTML local usando el protocolo file://
    const fileUrl = `file://${resolvedHtmlPath}`;
    // Usar 'load' es el modo más rápido, pero permitimos personalizar waitUntil si es necesario
    const waitUntil = (options && options.waitUntil) || 'load';
    await page.goto(fileUrl, { waitUntil });

    // 7. Inyectar estilos CSS adicionales si se especificaron
    if (resolvedCssPath) {
      await page.addStyleTag({ path: resolvedCssPath });
    }

    // 8. Opciones de exportación de PDF de Playwright
    // Combinamos las opciones por defecto con las enviadas por el usuario
    const pdfOptions = {
      path: finalPdfPath,
      format: (options && options.format) || 'A4',
      printBackground: options && options.printBackground !== undefined ? options.printBackground : true,
      margin: (options && options.margin) || {
        top: '20px',
        bottom: '20px',
        left: '20px',
        right: '20px'
      },
      landscape: (options && options.landscape) || false,
      scale: (options && options.scale) || 1.0,
      displayHeaderFooter: (options && options.displayHeaderFooter) || false,
      headerTemplate: (options && options.headerTemplate) || '',
      footerTemplate: (options && options.footerTemplate) || '',
    };

    // 9. Generar el PDF
    await page.pdf(pdfOptions);

    const durationMs = Date.now() - startTime;
    console.log(`✅ PDF generado exitosamente en ${durationMs}ms: ${finalPdfPath}`);

    return res.json({
      success: true,
      pdfPath: finalPdfPath,
      durationMs,
    });

  } catch (error) {
    console.error('❌ Error durante la conversión del HTML a PDF:', error);
    return res.status(500).json({
      success: false,
      error: `Error interno al generar el PDF: ${error.message}`,
    });
  } finally {
    // Limpieza de recursos de la petición
    if (page) await page.close().catch(() => {});
    if (context) await context.close().catch(() => {});
  }
});

// Inicializar el navegador y luego encender el servidor Express
initBrowser().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Servidor de conversión HTML a PDF escuchando en http://localhost:${PORT}`);
  });
});

// Manejo de apagado limpio
async function gracefulShutdown() {
  console.log('\nApagando servidor...');
  if (browser) {
    console.log('Cerrando instancia del navegador Playwright...');
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);
