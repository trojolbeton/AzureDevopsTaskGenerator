import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AzureDevOpsClient,
  AzureDevOpsError,
  type AzureTaskDraft
} from './azure-devops.js';
import {
  CopilotError,
  generateTaskSuggestions,
  isGitHubFineGrainedPat,
  testCopilotCliConnection,
  testCopilotConnection
} from './copilot.js';
import { parseGenerationOptions, TaskPlanningError } from './task-planning.js';

const require = createRequire(import.meta.url);
const keytar = require('keytar') as typeof import('keytar');
const host = '127.0.0.1';
const defaultPort = 4173;
const publicDirectory = resolve(fileURLToPath(new URL('../public/', import.meta.url)));
const credentialService = 'AzureDevOpsTaskGenerator';
const copilotCredentialService = 'AzureDevOpsTaskGenerator-Copilot';
const copilotCredentialAccount = 'github-fine-grained-pat';
const maxRequestBytes = 16 * 1024;
let activeOrganization: string | undefined;

class HttpError extends Error {
  constructor(
    message: string,
    readonly statusCode: number
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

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

function sendJson(response: ServerResponse, statusCode: number, body: unknown): void {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer'
  });
  response.end(JSON.stringify(body));
}

async function readJsonBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buffer.length;
    if (totalBytes > maxRequestBytes) {
      throw new HttpError('Ukuran request terlalu besar.', 413);
    }
    chunks.push(buffer);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError('Isi request JSON tidak valid.', 400);
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new HttpError('Format request tidak valid.', 400);
  }
  return parsed as Record<string, unknown>;
}

function requireText(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpError(`${label} wajib diisi.`, 400);
  }
  return value.trim();
}

function requireTaskDraft(value: unknown): AzureTaskDraft {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new HttpError('Detail task tidak valid.', 400);
  }
  const task = value as Record<string, unknown>;
  if (typeof task.title !== 'string'
    || task.title.trim() === ''
    || task.title.length > 200
    || typeof task.description !== 'string'
    || task.description.trim() === ''
    || task.description.length > 10_000
    || (task.estimate !== null
      && (typeof task.estimate !== 'number'
        || !Number.isFinite(task.estimate)
        || task.estimate < 0))) {
    throw new HttpError('Judul, deskripsi, atau estimasi task tidak valid.', 400);
  }
  return {
    title: task.title.trim(),
    description: task.description.trim(),
    estimate: task.estimate
  };
}

function requireLocalOrigin(request: IncomingMessage): void {
  const origin = request.headers.origin;
  const requestHost = request.headers.host;
  if (!origin || !requestHost) {
    throw new HttpError('Request pembuatan task harus berasal dari aplikasi lokal.', 403);
  }
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.protocol !== 'http:'
      || parsedOrigin.hostname !== host
      || parsedOrigin.origin !== `http://${requestHost}`) {
      throw new HttpError('Origin request tidak diizinkan.', 403);
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError('Origin request tidak valid.', 403);
  }
}

function requireOrganization(value: unknown): string {
  const organization = requireText(value, 'Organisasi');
  if (!/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(organization)) {
    throw new HttpError('Nama organisasi Azure DevOps tidak valid.', 400);
  }
  return organization;
}

async function credentialFor(organization: string): Promise<string> {
  try {
    const pat = await keytar.getPassword(credentialService, organization);
    if (!pat) {
      throw new HttpError('PAT belum tersimpan. Masukkan PAT untuk menghubungkan akun.', 401);
    }
    return pat;
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }
    throw new HttpError(
      'Windows Credential Manager tidak dapat diakses. Periksa konfigurasi Windows lalu coba lagi.',
      503
    );
  }
}

async function activeClient(): Promise<AzureDevOpsClient> {
  if (!activeOrganization) {
    throw new HttpError('Hubungkan organisasi Azure DevOps terlebih dahulu.', 401);
  }
  const pat = await credentialFor(activeOrganization);
  return new AzureDevOpsClient(activeOrganization, pat);
}

async function copilotPatForGeneration(): Promise<string | undefined> {
  try {
    return (await keytar.getPassword(copilotCredentialService, copilotCredentialAccount)) ?? undefined;
  } catch {
    throw new HttpError(
      'Windows Credential Manager tidak dapat diakses untuk membaca GitHub PAT.',
      503
    );
  }
}

async function serveStatic(pathname: string, response: ServerResponse): Promise<void> {
  const relativePath = pathname === '/' ? 'index.html' : pathname.slice(1);
  const filePath = resolve(publicDirectory, relativePath);
  if (!filePath.startsWith(`${publicDirectory}${sep}`)) {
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

  const contentType = extname(filePath) === '.html'
    ? 'text/html; charset=utf-8'
    : extname(filePath) === '.js'
      ? 'text/javascript; charset=utf-8'
      : 'application/octet-stream';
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

async function handleApi(
  request: IncomingMessage,
  response: ServerResponse,
  requestUrl: URL
): Promise<boolean> {
  if (!requestUrl.pathname.startsWith('/api/')) {
    return false;
  }

  if (request.method === 'GET' && requestUrl.pathname === '/api/health') {
    sendJson(response, 200, { status: 'ok' });
    return true;
  }

  if (request.method === 'GET' && requestUrl.pathname === '/api/connection') {
    sendJson(response, 200, { organization: activeOrganization ?? null });
    return true;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/connection') {
    const body = await readJsonBody(request);
    const organization = requireOrganization(body.organization);
    const providedPat = typeof body.pat === 'string' ? body.pat.trim() : '';
    const pat = providedPat || await credentialFor(organization);
    const client = new AzureDevOpsClient(organization, pat);
    const projects = await client.listProjects();

    if (providedPat) {
      try {
        await keytar.setPassword(credentialService, organization, providedPat);
      } catch {
        throw new HttpError(
          'PAT valid, tetapi gagal disimpan di Windows Credential Manager. Tidak ada perubahan yang disimpan.',
          503
        );
      }
    }

    activeOrganization = organization;
    sendJson(response, 200, { organization, projectCount: projects.length });
    return true;
  }

  if (request.method === 'DELETE' && requestUrl.pathname === '/api/connection') {
    const organization = activeOrganization;
    if (organization) {
      try {
        await keytar.deletePassword(credentialService, organization);
      } catch {
        throw new HttpError('Gagal menghapus PAT dari Windows Credential Manager.', 503);
      }
    }
    activeOrganization = undefined;
    sendJson(response, 200, { status: 'disconnected' });
    return true;
  }

  if (requestUrl.pathname === '/api/copilot-connection/test') {
    if (request.method !== 'POST') {
      sendJson(response, 405, { error: 'Method tidak diizinkan.' });
      return true;
    }
    const body = await readJsonBody(request);
    const suppliedPat = typeof body.githubPat === 'string' ? body.githubPat.trim() : '';
    if (body.githubPat !== undefined
      && (typeof body.githubPat !== 'string'
        || (suppliedPat !== '' && !isGitHubFineGrainedPat(suppliedPat)))) {
      throw new HttpError(
        'GitHub PAT harus berupa fine-grained PAT yang diawali github_pat_.',
        400
      );
    }

    let githubPat = suppliedPat;
    if (!githubPat) {
      try {
        githubPat = (await keytar.getPassword(
          copilotCredentialService,
          copilotCredentialAccount
        )) ?? '';
      } catch {
        throw new HttpError(
          'Windows Credential Manager tidak dapat diakses untuk memeriksa GitHub PAT.',
          503
        );
      }
    }
    const connection = githubPat
      ? await testCopilotConnection(githubPat)
      : await testCopilotCliConnection();
    sendJson(response, 200, {
      connected: true,
      method: githubPat ? 'github-pat' : 'copilot-cli',
      modelCount: connection.modelCount
    });
    return true;
  }

  if (requestUrl.pathname === '/api/copilot-connection') {
    if (request.method === 'GET') {
      try {
        const githubPat = await keytar.getPassword(
          copilotCredentialService,
          copilotCredentialAccount
        );
        sendJson(response, 200, { configured: Boolean(githubPat) });
      } catch {
        throw new HttpError(
          'Windows Credential Manager tidak dapat diakses untuk memeriksa GitHub PAT.',
          503
        );
      }
      return true;
    }

    if (request.method === 'POST') {
      const body = await readJsonBody(request);
      const githubPat = typeof body.githubPat === 'string' ? body.githubPat.trim() : '';
      if (!isGitHubFineGrainedPat(githubPat)) {
        throw new HttpError(
          'Masukkan GitHub fine-grained PAT yang diawali github_pat_. PAT Azure DevOps dan classic PAT tidak didukung.',
          400
        );
      }
      const connection = await testCopilotConnection(githubPat);
      try {
        await keytar.setPassword(
          copilotCredentialService,
          copilotCredentialAccount,
          githubPat
        );
      } catch {
        throw new HttpError(
          'GitHub PAT gagal disimpan di Windows Credential Manager.',
          503
        );
      }
      sendJson(response, 200, { configured: true, modelCount: connection.modelCount });
      return true;
    }

    if (request.method === 'DELETE') {
      try {
        await keytar.deletePassword(
          copilotCredentialService,
          copilotCredentialAccount
        );
      } catch {
        throw new HttpError(
          'Gagal menghapus GitHub PAT dari Windows Credential Manager.',
          503
        );
      }
      sendJson(response, 200, { configured: false });
      return true;
    }

    sendJson(response, 405, { error: 'Method tidak diizinkan.' });
    return true;
  }

  const dataRoutes: Record<string, string> = {
    '/api/projects': 'GET',
    '/api/teams': 'GET',
    '/api/iterations': 'GET',
    '/api/story-options': 'GET',
    '/api/story': 'GET',
    '/api/stories': 'POST',
    '/api/generate-tasks': 'POST',
    '/api/tasks': 'POST'
  };
  const expectedMethod = dataRoutes[requestUrl.pathname];
  if (!expectedMethod) {
    sendJson(response, 404, { error: 'Endpoint API tidak ditemukan.' });
    return true;
  }
  if (request.method !== expectedMethod) {
    sendJson(response, 405, { error: 'Method tidak diizinkan.' });
    return true;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/tasks') {
    requireLocalOrigin(request);
  }
  const body = request.method === 'POST' ? await readJsonBody(request) : undefined;
  const client = await activeClient();
  if (request.method === 'GET' && requestUrl.pathname === '/api/projects') {
    sendJson(response, 200, await client.listProjects());
    return true;
  }

  if (request.method === 'GET' && requestUrl.pathname === '/api/teams') {
    const project = requireText(requestUrl.searchParams.get('project'), 'Project');
    sendJson(response, 200, await client.listTeams(project));
    return true;
  }

  if (request.method === 'GET' && requestUrl.pathname === '/api/iterations') {
    const project = requireText(requestUrl.searchParams.get('project'), 'Project');
    const team = requireText(requestUrl.searchParams.get('team'), 'Team');
    sendJson(response, 200, await client.listIterations(project, team));
    return true;
  }

  if (request.method === 'GET' && requestUrl.pathname === '/api/story-options') {
    const project = requireText(requestUrl.searchParams.get('project'), 'Project');
    const team = requireText(requestUrl.searchParams.get('team'), 'Team');
    const iterationPath = requireText(requestUrl.searchParams.get('iteration'), 'Sprint');
    sendJson(response, 200, await client.listStories(project, team, iterationPath));
    return true;
  }

  if (request.method === 'GET' && requestUrl.pathname === '/api/story') {
    const project = requireText(requestUrl.searchParams.get('project'), 'Project');
    const idValue = requireText(requestUrl.searchParams.get('id'), 'ID User Story');
    const id = Number(idValue);
    if (!Number.isSafeInteger(id) || id < 1) {
      throw new HttpError('ID User Story harus berupa bilangan bulat positif.', 400);
    }
    sendJson(response, 200, await client.getStory(project, id));
    return true;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/stories') {
    const project = requireText(body?.project, 'Project');
    if (!Array.isArray(body?.ids) || body.ids.length === 0) {
      throw new HttpError('Pilih minimal satu User Story.', 400);
    }
    const ids = body.ids.map((value) => {
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
        throw new HttpError('ID User Story harus berupa bilangan bulat positif.', 400);
      }
      return value;
    });
    sendJson(response, 200, await client.getStories(project, ids));
    return true;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/generate-tasks') {
    const project = requireText(body?.project, 'Project');
    if (!Array.isArray(body?.ids) || body.ids.length === 0) {
      throw new HttpError('Pilih minimal satu User Story.', 400);
    }
    const ids = body.ids.map((value) => {
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
        throw new HttpError('ID User Story harus berupa bilangan bulat positif.', 400);
      }
      return value;
    });
    const options = parseGenerationOptions(body.options);
    const stories = await client.getStories(project, ids);
    const githubPat = await copilotPatForGeneration();
    sendJson(response, 200, await generateTaskSuggestions(stories, options, githubPat));
    return true;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/tasks') {
    const project = requireText(body?.project, 'Project');
    const storyId = body?.storyId;
    if (typeof storyId !== 'number' || !Number.isSafeInteger(storyId) || storyId < 1) {
      throw new HttpError('ID User Story harus berupa bilangan bulat positif.', 400);
    }
    const task = requireTaskDraft(body?.task);
    const created = await client.createTask(project, storyId, task);
    sendJson(response, created.created ? 201 : 200, created);
    return true;
  }

  return false;
}

async function handleRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const requestUrl = new URL(request.url ?? '/', `http://${host}`);
  try {
    const handled = await handleApi(request, response, requestUrl);
    if (handled) {
      return;
    }
    if (request.method !== 'GET') {
      sendText(response, 405, 'Method not allowed');
      return;
    }
    await serveStatic(requestUrl.pathname, response);
  } catch (error) {
    if (error instanceof HttpError || error instanceof AzureDevOpsError) {
      sendJson(response, error.statusCode, { error: error.message });
      return;
    }
    if (error instanceof CopilotError) {
      sendJson(response, 502, { error: error.message });
      return;
    }
    if (error instanceof TaskPlanningError) {
      sendJson(response, 400, { error: error.message });
      return;
    }
    console.error('Request failed:', error);
    sendJson(response, 500, { error: 'Terjadi kesalahan internal. Coba lagi.' });
  }
}

const server = createServer((request, response) => {
  void handleRequest(request, response);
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
