# Usar la imagen oficial de Playwright que incluye Node.js y dependencias de sistema listas
FROM mcr.microsoft.com/playwright:v1.49.1-jammy

# Crear directorio de trabajo
WORKDIR /app

# Copiar archivos de dependencias
COPY package*.json ./

# Instalar dependencias del proyecto
RUN npm install

# Asegurar que se descargue la versión exacta de Chromium que corresponde a la biblioteca de npm instalada
RUN npx playwright install chromium

# Copiar el resto del código de la aplicación
COPY . .

# Crear la carpeta de salida de PDFs si no existe
RUN mkdir -p pdf_outputs

# Configurar variables de entorno
ENV NODE_ENV=production
ENV PORT=8007

# Exponer el puerto
EXPOSE 8007

# Comando para arrancar el servidor
CMD ["node", "server.js"]
