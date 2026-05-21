# HTML to PDF Converter Local API 🚀

Una API en Node.js extremadamente rápida y optimizada para convertir archivos HTML locales a formato PDF utilizando **Playwright Chromium**. 

Diseñado específicamente para uso local en tu Mac con un enfoque en **máximo rendimiento** y **mínimo tiempo de respuesta**.

---

## ⚡ Estrategia de Rendimiento (Warmed Browser)
A diferencia de otras soluciones que inician una nueva instancia del navegador en cada petición (lo cual penaliza el rendimiento con ~2-3 segundos de demora), esta aplicación mantiene una **instancia persistente ("caliente") de Playwright Chromium en segundo plano**. 

Las peticiones subsiguientes se resuelven en **milisegundos** (normalmente entre **60ms y 150ms**) al aislar el renderizado en pestañas eficientes del navegador ya abierto.

---

## 🛠️ Requisitos
- **Node.js** (v18 o superior) si se ejecuta nativamente en macOS.
- **Docker & Docker Compose** si se ejecuta en contenedor.

---

## 🚀 Cómo Iniciar la Aplicación

### Opción A: Ejecución Nativa en macOS (Velocidad Máxima)
1. Instala las dependencias del proyecto:
   ```bash
   npm install
   ```
2. Asegura que los binarios de Playwright Chromium estén instalados:
   ```bash
   npx playwright install chromium
   ```
3. Arranca el servidor especificando el puerto de tu elección (por defecto 3000, usaremos 8007):
   ```bash
   PORT=8007 node server.js
   ```

### Opción B: Ejecución con Docker Compose (Puerto 8007)
Esta opción aísla por completo el servicio. Gracias a un volumen transparente que mapea `/Users` de tu Mac dentro del contenedor, puedes usar las mismas rutas de archivos absolutas.

1. Construye e inicia el contenedor en segundo plano:
   ```bash
   docker compose up --build -d
   ```
2. Para ver los logs en tiempo real:
   ```bash
   docker compose logs -f
   ```
3. Para detener el contenedor:
   ```bash
   docker compose down
   ```

---

## 📡 API Reference

La aplicación expone un único endpoint:

### `POST /convert`

Convierte un archivo HTML local a PDF.

#### Parámetros del Cuerpo (JSON):
| Campo | Tipo | Requerido | Descripción |
| :--- | :--- | :--- | :--- |
| `htmlPath` | String | **Sí** | Ruta absoluta al archivo HTML en tu Mac. |
| `cssPath` | String | Opcional | Ruta absoluta a un archivo CSS externo para inyectar estilos adicionales. |
| `pdfName` | String | Opcional | Nombre del archivo PDF (ej: `reporte.pdf`). Se guardará en la carpeta por defecto del proyecto (`pdf_outputs/`). |
| `outputPath` | String | Opcional | Ruta absoluta completa donde se debe escribir el PDF resultante. Sobrescribe la carpeta de salida por defecto. |
| `options` | Object | Opcional | Configuraciones avanzadas para la generación del PDF en Playwright. |

#### Opciones de PDF Avanzadas (`options`):
- `format`: `"A4"`, `"Letter"`, `"Legal"`, etc. (Por defecto: `"A4"`)
- `printBackground`: `true` o `false`. Incluye colores e imágenes de fondo CSS. (Por defecto: `true`)
- `landscape`: `true` o `false`. Orientación horizontal. (Por defecto: `false`)
- `scale`: Escala del renderizado (del `0.1` al `2.0`). (Por defecto: `1.0`)
- `margin`: Objeto con márgenes (ej: `{ "top": "20px", "bottom": "20px", "left": "20px", "right": "20px" }`)

---

## 📝 Ejemplos de Uso (cURL)

### 1. Conversión básica con nombre por defecto
El PDF se generará en la carpeta `pdf_outputs/` dentro del directorio del proyecto con un nombre único autogenerado.
```bash
curl -X POST -H "Content-Type: application/json" -d '{
  "htmlPath": "/Users/chuls/Main/projects/expensive-html-to-pdf/test_assets/sample.html"
}' http://localhost:8007/convert
```

### 2. Conversión inyectando CSS personalizado y nombre de archivo
```bash
curl -X POST -H "Content-Type: application/json" -d '{
  "htmlPath": "/Users/chuls/Main/projects/expensive-html-to-pdf/test_assets/sample.html",
  "cssPath": "/Users/chuls/Main/projects/expensive-html-to-pdf/test_assets/sample.css",
  "pdfName": "documento_estilado.pdf"
}' http://localhost:8007/convert
```

### 3. Conversión guardando en una ruta absoluta personalizada en tu Mac
```bash
curl -X POST -H "Content-Type: application/json" -d '{
  "htmlPath": "/Users/chuls/Main/projects/expensive-html-to-pdf/test_assets/sample.html",
  "outputPath": "/Users/chuls/Desktop/mi_reporte_final.pdf"
}' http://localhost:8007/convert
```

---

## 💡 ¿Cómo funciona el acceso a archivos en Docker?
El archivo `docker-compose.yml` mapea el directorio `/Users` de tu Mac directamente al contenedor:
```yaml
volumes:
  - /Users:/Users
```
Esto significa que si le pasas `/Users/chuls/Documents/report.html` a la API ejecutándose en Docker, el contenedor podrá leerlo directamente en esa misma ruta absoluta y escribir el resultado donde desees, comportándose de manera totalmente transparente.
