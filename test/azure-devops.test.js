import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { AzureDevOpsClient, AzureDevOpsError } from '../dist/azure-devops.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('lists projects using the Azure DevOps 7.1 API and PAT authorization', async () => {
  let requestUrl;
  let requestHeaders;
  globalThis.fetch = async (url, options) => {
    requestUrl = new URL(url);
    requestHeaders = options.headers;
    return Response.json({ value: [{ id: 'p-1', name: 'Project One' }] });
  };

  const projects = await new AzureDevOpsClient('example-org', 'test-pat').listProjects();

  assert.equal(requestUrl.pathname, '/example-org/_apis/projects');
  assert.equal(requestUrl.searchParams.get('api-version'), '7.1');
  assert.equal(requestHeaders.Authorization, `Basic ${Buffer.from(':test-pat').toString('base64')}`);
  assert.deepEqual(projects, [{ id: 'p-1', name: 'Project One' }]);
});

test('lists teams and their iterations for the selected project', async () => {
  const requests = [];
  globalThis.fetch = async (url) => {
    const requestUrl = new URL(url);
    requests.push(requestUrl);
    if (requestUrl.pathname.endsWith('/teams')) {
      return Response.json({ value: [{ id: 'team-1', name: 'Team One' }] });
    }
    return Response.json({
      value: [{ id: 'iteration-1', name: 'Sprint 1', path: 'Project\\Sprint 1' }]
    });
  };

  const client = new AzureDevOpsClient('example-org', 'test-pat');
  const teams = await client.listTeams('Project One');
  const iterations = await client.listIterations('Project One', 'Team One');

  assert.deepEqual(teams, [{ id: 'team-1', name: 'Team One' }]);
  assert.deepEqual(iterations, [{
    id: 'iteration-1',
    name: 'Sprint 1',
    path: 'Project\\Sprint 1'
  }]);
  assert.equal(requests[0].pathname, '/example-org/_apis/projects/Project%20One/teams');
  assert.equal(requests[0].searchParams.get('api-version'), '7.1');
  assert.equal(requests[1].searchParams.get('api-version'), '7.1');
});

test('lists User Stories only from the selected sprint', async () => {
  const requests = [];
  globalThis.fetch = async (url, options) => {
    const requestUrl = new URL(url);
    requests.push({ requestUrl, options });
    if (requestUrl.pathname.endsWith('/teamfieldvalues')) {
      return Response.json({
        defaultValue: 'Project One\\Operations',
        values: [
          { value: 'Project One\\Operations', includeChildren: true },
          { value: 'Project One\\Shared', includeChildren: false }
        ]
      });
    }
    if (requestUrl.pathname.endsWith('/_apis/wit/wiql')) {
      return Response.json({ workItems: [{ id: 42 }, { id: 43 }] });
    }
    return Response.json({
      value: [
        { id: 42, fields: { 'System.Title': 'Story A', 'System.WorkItemType': 'User Story' } },
        { id: 43, fields: { 'System.Title': 'Story B', 'System.WorkItemType': 'User Story' } }
      ]
    });
  };

  const stories = await new AzureDevOpsClient('example-org', 'test-pat')
    .listStories('Project One', 'Team One', "Project One\\Sprint O'Clock");

  assert.deepEqual(stories, [
    { id: 42, title: 'Story A' },
    { id: 43, title: 'Story B' }
  ]);
  assert.equal(requests[0].requestUrl.pathname,
    '/example-org/Project%20One/Team%20One/_apis/work/teamsettings/teamfieldvalues');
  assert.equal(requests[1].requestUrl.pathname,
    '/example-org/Project%20One/Team%20One/_apis/wit/wiql');
  assert.equal(requests[1].options.method, 'POST');
  const query = JSON.parse(requests[1].options.body).query;
  assert.match(query, /\[System\.AreaPath\] UNDER 'Project One\\Operations'/);
  assert.match(query, /\[System\.AreaPath\] = 'Project One\\Shared'/);
  assert.match(query, /\[System\.IterationPath\] = 'Project One\\Sprint O''Clock'/);
});

test('loads a story with its fields and only its child tasks', async () => {
  const requests = [];
  globalThis.fetch = async (url) => {
    const requestUrl = new URL(url);
    requests.push(requestUrl);
    if (requestUrl.searchParams.get('ids') === '42') {
      return Response.json({ value: [{
        id: 42,
        fields: {
          'System.Title': 'Example story',
          'System.WorkItemType': 'User Story',
          'System.Description': 'Description',
          'Microsoft.VSTS.Common.AcceptanceCriteria': 'Criteria',
          'Microsoft.VSTS.Scheduling.StoryPoints': 5,
          'System.Tags': 'tag-a',
          'System.IterationPath': 'Project\\Sprint 1'
        },
        relations: [
          { rel: 'System.LinkTypes.Hierarchy-Forward', url: 'https://dev.azure.com/org/_apis/wit/workItems/51' },
          { rel: 'System.LinkTypes.Hierarchy-Forward', url: 'https://dev.azure.com/org/_apis/wit/workItems/52' }
        ]
      }] });
    }
    return Response.json({
      value: [
        { id: 51, fields: { 'System.Title': 'Do work', 'System.WorkItemType': 'Task' } },
        { id: 52, fields: { 'System.Title': 'Related bug', 'System.WorkItemType': 'Bug' } }
      ]
    });
  };

  const story = await new AzureDevOpsClient('example-org', 'test-pat').getStory('Project One', 42);

  assert.equal(story.title, 'Example story');
  assert.equal(story.acceptanceCriteria, 'Criteria');
  assert.equal(story.storyPoints, 5);
  assert.deepEqual(story.childTasks, [{ id: 51, title: 'Do work', type: 'Task' }]);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].searchParams.get('fields'), null);
  assert.equal(requests[0].searchParams.get('$expand'), 'relations');
  assert.equal(requests[1].searchParams.get('ids'), '51,52');
  assert.equal(requests[1].searchParams.get('fields'), 'System.Id,System.Title,System.WorkItemType');
  assert.equal(requests[1].searchParams.get('$expand'), null);
});

test('loads multiple stories and associates their child tasks', async () => {
  const requests = [];
  globalThis.fetch = async (url) => {
    const requestUrl = new URL(url);
    requests.push(requestUrl);
    if (requestUrl.searchParams.get('ids') === '42,43') {
      return Response.json({
        value: [
          {
            id: 42,
            fields: { 'System.Title': 'Story A', 'System.WorkItemType': 'User Story' },
            relations: [
              { rel: 'System.LinkTypes.Hierarchy-Forward', url: 'https://dev.azure.com/org/_apis/wit/workItems/51' }
            ]
          },
          {
            id: 43,
            fields: { 'System.Title': 'Story B', 'System.WorkItemType': 'User Story' },
            relations: [
              { rel: 'System.LinkTypes.Hierarchy-Forward', url: 'https://dev.azure.com/org/_apis/wit/workItems/52' }
            ]
          }
        ]
      });
    }
    return Response.json({
      value: [
        { id: 51, fields: { 'System.Title': 'Task A', 'System.WorkItemType': 'Task' } },
        { id: 52, fields: { 'System.Title': 'Task B', 'System.WorkItemType': 'Task' } }
      ]
    });
  };

  const stories = await new AzureDevOpsClient('example-org', 'test-pat')
    .getStories('Project One', [42, 43]);

  assert.deepEqual(stories.map((story) => story.id), [42, 43]);
  assert.deepEqual(stories.map((story) => story.storyPoints), [null, null]);
  assert.deepEqual(stories.map((story) => story.childTasks.map((task) => task.id)), [[51], [52]]);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].searchParams.get('$expand'), 'relations');
  assert.equal(requests[0].searchParams.get('fields'), null);
});

test('returns a clear error when Azure DevOps rejects the PAT', async () => {
  globalThis.fetch = async () => new Response('', { status: 401 });

  await assert.rejects(
    new AzureDevOpsClient('example-org', 'invalid').listProjects(),
    (error) => error instanceof AzureDevOpsError
      && error.statusCode === 401
      && error.message.includes('Akses Azure DevOps ditolak')
  );
});

test('shows Azure validation details for bad requests without exposing auth data', async () => {
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.headers.Authorization, `Basic ${Buffer.from(':test-pat').toString('base64')}`);
    return Response.json({ message: 'Field reference name is invalid.' }, { status: 400 });
  };

  await assert.rejects(
    new AzureDevOpsClient('example-org', 'test-pat').listProjects(),
    (error) => error instanceof AzureDevOpsError
      && error.statusCode === 400
      && error.message.includes('Field reference name is invalid.')
      && !error.message.includes('test-pat')
  );
});
