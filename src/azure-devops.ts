export class AzureDevOpsError extends Error {
  constructor(
    message: string,
    readonly statusCode: number
  ) {
    super(message);
    this.name = 'AzureDevOpsError';
  }
}

interface Collection<T> {
  value: T[];
}

interface WorkItem {
  id: number;
  fields: Record<string, unknown>;
  relations?: Array<{ rel: string; url: string }>;
}

export interface AzureProject {
  id: string;
  name: string;
}

export interface AzureTeam {
  id: string;
  name: string;
}

export interface AzureIteration {
  id: string;
  name: string;
  path: string;
  attributes?: { timeFrame?: string };
}

export interface StoryDetails {
  id: number;
  title: string;
  description: string;
  acceptanceCriteria: string;
  tags: string;
  iterationPath: string;
  childTasks: Array<{ id: number; title: string; type: string }>;
}

const apiVersion = '7.1';

export class AzureDevOpsClient {
  private readonly baseUrl: string;
  private readonly authorization: string;

  constructor(organization: string, pat: string) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(organization)) {
      throw new Error('Nama organisasi Azure DevOps tidak valid.');
    }

    this.baseUrl = `https://dev.azure.com/${encodeURIComponent(organization)}`;
    this.authorization = `Basic ${Buffer.from(`:${pat}`).toString('base64')}`;
  }

  async listProjects(): Promise<AzureProject[]> {
    const result = await this.get<Collection<AzureProject>>('/_apis/projects?$top=100');
    return result.value;
  }

  async listTeams(project: string): Promise<AzureTeam[]> {
    const result = await this.get<Collection<AzureTeam>>(
      `/_apis/projects/${encodeURIComponent(project)}/teams`
    );
    return result.value;
  }

  async listIterations(project: string, team: string): Promise<AzureIteration[]> {
    const result = await this.get<Collection<AzureIteration>>(
      `/${encodeURIComponent(project)}/${encodeURIComponent(team)}/_apis/work/teamsettings/iterations`
    );
    return result.value;
  }

  async getStory(project: string, id: number): Promise<StoryDetails> {
    const item = await this.get<WorkItem>(
      `/${encodeURIComponent(project)}/_apis/wit/workitems/${id}?$expand=relations`
    );
    const childIds = (item.relations ?? [])
      .filter((relation) => relation.rel === 'System.LinkTypes.Hierarchy-Forward')
      .map((relation) => relation.url.match(/workitems\/(\d+)(?:$|\?)/i)?.[1])
      .filter((childId): childId is string => childId !== undefined)
      .map(Number);

    let childTasks: StoryDetails['childTasks'] = [];
    if (childIds.length > 0) {
      const fields = ['System.Id', 'System.Title', 'System.WorkItemType'];
      const children = await this.get<Collection<WorkItem>>(
        `/_apis/wit/workitems?ids=${childIds.join(',')}&fields=${fields.join(',')}`
      );
      childTasks = children.value
        .filter((child) => String(child.fields['System.WorkItemType'] ?? '').toLowerCase() === 'task')
        .map((child) => ({
          id: child.id,
          title: String(child.fields['System.Title'] ?? ''),
          type: String(child.fields['System.WorkItemType'] ?? '')
        }));
    }

    return {
      id: item.id,
      title: String(item.fields['System.Title'] ?? ''),
      description: String(item.fields['System.Description'] ?? ''),
      acceptanceCriteria: String(item.fields['Microsoft.VSTS.Common.AcceptanceCriteria'] ?? ''),
      tags: String(item.fields['System.Tags'] ?? ''),
      iterationPath: String(item.fields['System.IterationPath'] ?? ''),
      childTasks
    };
  }

  private async get<T>(path: string): Promise<T> {
    const separator = path.includes('?') ? '&' : '?';
    const url = `${this.baseUrl}${path}${separator}api-version=${apiVersion}`;
    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Authorization: this.authorization,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(15_000)
      });
    } catch {
      throw new AzureDevOpsError(
        'Tidak dapat terhubung ke Azure DevOps. Periksa koneksi internet dan coba lagi.',
        503
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new AzureDevOpsError(
        'Akses Azure DevOps ditolak. Periksa PAT dan izin baca project, team, serta work item.',
        response.status
      );
    }
    if (response.status === 404) {
      throw new AzureDevOpsError(
        'Data tidak ditemukan di Azure DevOps. Periksa project, team, atau ID User Story.',
        404
      );
    }
    if (!response.ok) {
      throw new AzureDevOpsError(
        `Azure DevOps mengembalikan kesalahan (HTTP ${response.status}).`,
        response.status >= 500 ? 502 : response.status
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new AzureDevOpsError('Respons Azure DevOps tidak valid.', 502);
    }
  }
}
