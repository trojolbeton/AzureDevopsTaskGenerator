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

interface WorkItemQueryResult {
  workItems: Array<{ id: number }>;
}

interface TeamFieldValues {
  defaultValue?: string;
  values: Array<{ value: string; includeChildren: boolean }>;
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
  areaPath: string;
  iterationPath: string;
  storyPoints: number | null;
  childTasks: Array<{ id: number; title: string; type: string }>;
}

export interface StoryOption {
  id: number;
  title: string;
}

export interface AzureTaskDraft {
  title: string;
  description: string;
  estimate: number | null;
}

export interface CreatedAzureTask {
  id: number;
  url: string;
  created: boolean;
}

interface WorkItemCreateResponse {
  id: number;
  url?: string;
}

interface ConnectionData {
  authenticatedUser?: {
    id?: string;
    providerDisplayName?: string;
    customDisplayName?: string;
  };
}

const apiVersion = '7.1';
const connectionDataApiVersion = '7.1-preview.1';
const storyFields = [
  'System.Id',
  'System.Title',
  'System.WorkItemType',
  'System.Description',
  'Microsoft.VSTS.Common.AcceptanceCriteria',
  'System.Tags',
  'System.AreaPath',
  'System.IterationPath',
  'Microsoft.VSTS.Scheduling.StoryPoints'
];
const childTaskFields = ['System.Id', 'System.Title', 'System.WorkItemType'];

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

  async listStories(project: string, team: string, iterationPath: string): Promise<StoryOption[]> {
    const teamFieldValues = await this.get<TeamFieldValues>(
      `/${encodeURIComponent(project)}/${encodeURIComponent(team)}/_apis/work/teamsettings/teamfieldvalues`
    );
    const teamAreas = teamFieldValues.values ?? [];
    if (
      teamFieldValues.defaultValue
      && !teamAreas.some((area) => area.value === teamFieldValues.defaultValue)
    ) {
      teamAreas.push({ value: teamFieldValues.defaultValue, includeChildren: false });
    }
    if (teamAreas.length === 0) {
      throw new AzureDevOpsError(
        'Team ini belum memiliki Area Path yang dikonfigurasi di Azure DevOps.',
        400
      );
    }

    const areaFilters = teamAreas.map((area) => {
      const operator = area.includeChildren ? 'UNDER' : '=';
      return `[System.AreaPath] ${operator} '${this.escapeWiqlLiteral(area.value)}'`;
    });
    const areaFilter = areaFilters.length === 1
      ? areaFilters[0]
      : `(${areaFilters.join(' OR ')})`;
    const query = [
      'SELECT [System.Id] FROM WorkItems',
      'WHERE [System.TeamProject] = @project',
      "AND [System.WorkItemType] = 'User Story'",
      `AND ${areaFilter}`,
      `AND [System.IterationPath] = '${this.escapeWiqlLiteral(iterationPath)}'`,
      'ORDER BY [System.Id] DESC'
    ].join(' ');
    const result = await this.post<WorkItemQueryResult>(
      `/${encodeURIComponent(project)}/${encodeURIComponent(team)}/_apis/wit/wiql?$top=2000`,
      { query }
    );
    const ids = result.workItems.map((item) => item.id);
    if (ids.length === 0) {
      return [];
    }

    const stories = await this.fetchWorkItems(ids, ['System.Id', 'System.Title', 'System.WorkItemType']);
    return stories
      .filter((story) => String(story.fields['System.WorkItemType'] ?? '').toLowerCase() === 'user story')
      .map((story) => ({
        id: story.id,
        title: String(story.fields['System.Title'] ?? '')
      }));
  }

  async getStory(project: string, id: number): Promise<StoryDetails> {
    const stories = await this.getStories(project, [id]);
    const story = stories[0];
    if (!story) {
      throw new AzureDevOpsError('User Story tidak ditemukan.', 404);
    }
    return story;
  }

  async getStories(project: string, ids: number[]): Promise<StoryDetails[]> {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) {
      return [];
    }

    const items = await this.fetchWorkItems(uniqueIds, storyFields, true);
    const foundIds = new Set(items.map((item) => item.id));
    if (uniqueIds.some((id) => !foundIds.has(id))) {
      throw new AzureDevOpsError('Satu atau lebih User Story tidak ditemukan.', 404);
    }
    if (items.some((item) => String(item.fields['System.WorkItemType'] ?? '').toLowerCase() !== 'user story')) {
      throw new AzureDevOpsError('ID yang dipilih harus bertipe User Story.', 400);
    }

    const childIds = [...new Set(items.flatMap((item) => this.getChildIds(item)))];
    const childItems = childIds.length > 0
      ? await this.fetchWorkItems(childIds, childTaskFields)
      : [];
    const childrenById = new Map(childItems.map((item) => [item.id, item]));

    return items.map((item) => ({
      id: item.id,
      title: String(item.fields['System.Title'] ?? ''),
      description: String(item.fields['System.Description'] ?? ''),
      acceptanceCriteria: String(item.fields['Microsoft.VSTS.Common.AcceptanceCriteria'] ?? ''),
      tags: String(item.fields['System.Tags'] ?? ''),
      areaPath: String(item.fields['System.AreaPath'] ?? ''),
      iterationPath: String(item.fields['System.IterationPath'] ?? ''),
      storyPoints: this.getStoryPoints(item),
      childTasks: this.getChildIds(item)
        .map((childId) => childrenById.get(childId))
        .filter((child): child is WorkItem =>
          child !== undefined
          && String(child.fields['System.WorkItemType'] ?? '').toLowerCase() === 'task'
        )
        .map((child) => ({
          id: child.id,
          title: String(child.fields['System.Title'] ?? ''),
          type: String(child.fields['System.WorkItemType'] ?? '')
        }))
    }));
  }

  async createTask(
    project: string,
    storyId: number,
    task: AzureTaskDraft
  ): Promise<CreatedAzureTask> {
    const story = await this.getStory(project, storyId);
    const existing = story.childTasks.find((child) =>
      child.type.toLowerCase() === 'task'
      && child.title.trim().toLowerCase() === task.title.trim().toLowerCase()
    );
    if (existing) {
      return {
        id: existing.id,
        url: `${this.baseUrl}/_apis/wit/workItems/${existing.id}`,
        created: false
      };
    }
    if (!story.areaPath) {
      throw new AzureDevOpsError('User Story tidak memiliki Area Path untuk task.', 400);
    }
    if (!story.iterationPath) {
      throw new AzureDevOpsError('User Story tidak memiliki Iteration Path untuk task.', 400);
    }

    const assignedTo = await this.getAuthenticatedUser();

    const description = `<p>${this.escapeHtml(task.description).replace(/\r?\n/g, '<br>')}</p>`;
    const operations: Array<{ op: 'add'; path: string; value: unknown }> = [
      { op: 'add', path: '/fields/System.Title', value: task.title.trim() },
      { op: 'add', path: '/fields/System.Description', value: description },
      { op: 'add', path: '/fields/System.AreaPath', value: story.areaPath },
      { op: 'add', path: '/fields/System.IterationPath', value: story.iterationPath },
      { op: 'add', path: '/fields/System.AssignedTo', value: assignedTo },
      {
        op: 'add',
        path: '/relations/-',
        value: {
          rel: 'System.LinkTypes.Hierarchy-Reverse',
          url: `${this.baseUrl}/_apis/wit/workItems/${story.id}`
        }
      }
    ];
    if (task.estimate !== null) {
      operations.push({
        op: 'add',
        path: '/fields/Microsoft.VSTS.Scheduling.OriginalEstimate',
        value: task.estimate
      });
    }

    const created = await this.postJsonPatch<WorkItemCreateResponse>(
      `/${encodeURIComponent(project)}/_apis/wit/workitems/$Task`,
      operations
    );
    if (!Number.isSafeInteger(created.id) || created.id < 1) {
      throw new AzureDevOpsError('Azure DevOps tidak mengembalikan ID task yang valid.', 502);
    }
    return {
      id: created.id,
      url: typeof created.url === 'string'
        ? created.url
        : `${this.baseUrl}/_apis/wit/workItems/${created.id}`,
      created: true
    };
  }

  private async getAuthenticatedUser(): Promise<{ displayName: string; url: string }> {
    const result = await this.get<ConnectionData>(
      '/_apis/connectionData?connectOptions=1&lastChangeId=-1&lastChangeId64=-1',
      connectionDataApiVersion
    );
    const user = result.authenticatedUser;
    const displayName = user?.customDisplayName?.trim() || user?.providerDisplayName?.trim();
    if (!user?.id
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id)
      || !displayName) {
      throw new AzureDevOpsError(
        'Identitas akun Azure DevOps pemilik PAT tidak dapat dipastikan. Task tidak dibuat.',
        502
      );
    }
    const identityBaseUrl = this.baseUrl.replace(
      'https://dev.azure.com/',
      'https://vssps.dev.azure.com/'
    );
    return {
      displayName,
      url: `${identityBaseUrl}/_apis/Identities/${user.id}`
    };
  }

  private getStoryPoints(item: WorkItem): number | null {
    const points = item.fields['Microsoft.VSTS.Scheduling.StoryPoints'];
    if (points === undefined || points === null) return null;
    if (typeof points !== 'number' || !Number.isFinite(points) || points < 0) {
      throw new AzureDevOpsError('Story Points pada User Story tidak valid.', 502);
    }
    return points;
  }

  private async get<T>(path: string, version = apiVersion): Promise<T> {
    return this.request<T>(path, 'GET', undefined, 'application/json', version);
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, 'POST', body);
  }

  private async postJsonPatch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, 'POST', body, 'application/json-patch+json');
  }

  private async request<T>(
    path: string,
    method: 'GET' | 'POST',
    body?: unknown,
    contentType = 'application/json',
    version = apiVersion
  ): Promise<T> {
    const separator = path.includes('?') ? '&' : '?';
    const url = `${this.baseUrl}${path}${separator}api-version=${version}`;
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          Authorization: this.authorization,
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': contentType })
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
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
        'Akses Azure DevOps ditolak. Periksa PAT dan izin yang diperlukan untuk membaca atau membuat work item.',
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
      const detail = response.status === 400
        ? await this.getErrorDetail(response)
        : undefined;
      throw new AzureDevOpsError(
        detail
          ? `Azure DevOps menolak request (HTTP ${response.status}): ${detail}`
          : `Azure DevOps mengembalikan kesalahan (HTTP ${response.status}).`,
        response.status >= 500 ? 502 : response.status
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new AzureDevOpsError('Respons Azure DevOps tidak valid.', 502);
    }
  }

  private async getErrorDetail(response: Response): Promise<string | undefined> {
    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      if (error instanceof SyntaxError) {
        return undefined;
      }
      throw error;
    }

    if (typeof payload !== 'object' || payload === null || !('message' in payload)) {
      return undefined;
    }
    const message = payload.message;
    if (typeof message !== 'string' || message.trim() === '') {
      return undefined;
    }

    const sanitizedMessage = message
      .replaceAll(this.authorization, '[redacted]')
      .replace(/[\r\n\t]+/g, ' ')
      .slice(0, 400);
    return sanitizedMessage;
  }

  private async fetchWorkItems(
    ids: number[],
    fields: string[],
    includeRelations = false
  ): Promise<WorkItem[]> {
    const items: WorkItem[] = [];
    for (let index = 0; index < ids.length; index += 200) {
      const parameters = new URLSearchParams({
        ids: ids.slice(index, index + 200).join(',')
      });
      if (includeRelations) {
        parameters.set('$expand', 'relations');
      } else {
        parameters.set('fields', fields.join(','));
      }
      const result = await this.get<Collection<WorkItem>>(
        `/_apis/wit/workitems?${parameters.toString()}`
      );
      items.push(...result.value);
    }
    return items;
  }

  private getChildIds(item: WorkItem): number[] {
    return (item.relations ?? [])
      .filter((relation) => relation.rel === 'System.LinkTypes.Hierarchy-Forward')
      .map((relation) => relation.url.match(/workitems\/(\d+)(?:$|\?)/i)?.[1])
      .filter((childId): childId is string => childId !== undefined)
      .map(Number);
  }

  private escapeWiqlLiteral(value: string): string {
    return value.replace(/'/g, "''");
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character] ?? character);
  }
}
