import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const host = '127.0.0.1';
const defaultPort = 4173;
const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));

function getPort(value: string | undefined): number {
  if (value === undefined || value === '') {
    return defaultPort;
  }

  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT harus berupa angka antara 1 dan 65535.');
  }

  return port;
}

function sendText(response: ServerResponse, statusCode: number, body: string): void {
  response.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer'
  });
  response.end(body);
}

function handleRequest(request: IncomingMessage, response: ServerResponse): void {
  const requestUrl = new URL(request.url ?? '/', `http://${host}`);

  if (request.method !== 'GET') {
    sendText(response, 405, 'Method not allowed');
    return;
  }

  if (requestUrl.pathname === '/api/health') {
    response.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    response.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  const relativePath = requestUrl.pathname === '/' ? 'index.html' : requestUrl.pathname.slice(1);
  const filePath = resolve(publicDirectory, relativePath);
  if (!filePath.startsWith(`${resolve(publicDirectory)}\\`) && filePath !== resolve(publicDirectory, 'index.html')) {
    sendText(response, 403, 'Forbidden');
    return;
  }

  let fileSize: number;
  try {
    fileSize = statSync(filePath).size;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      sendText(response, 404, 'Not found');
      return;
    }
    throw error;
  }

  const contentType = extname(filePath) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream';
  response.writeHead(200, {
    'Content-Length': fileSize,
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer'
  });
  const fileStream = createReadStream(filePath);
  fileStream.on('error', (error) => {
    console.error('Failed to serve static file:', error);
    if (!response.headersSent) {
      sendText(response, 500, 'Internal server error');
    } else {
      response.destroy();
    }
  });
  fileStream.pipe(response);
}

const server = createServer((request, response) => {
  try {
    handleRequest(request, response);
  } catch (error) {
    console.error('Request failed:', error);
    if (!response.headersSent) {
      sendText(response, 500, 'Internal server error');
    } else {
      response.destroy();
    }
  }
});

server.on('error', (error) => {
  console.error('Server failed to start:', error);
  process.exitCode = 1;
});

server.listen(getPort(process.env.PORT), host, () => {
  const address = server.address();
  if (address && typeof address !== 'string') {
    console.log(`Aplikasi berjalan di http://${host}:${address.port}`);
  }
});
