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
          'System.AreaPath': 'Project\\Operations\\Frontend',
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
  assert.equal(story.areaPath, 'Project\\Operations\\Frontend');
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

test('creates a Task under its User Story with the story iteration and escaped description', async () => {
  const requests = [];
  globalThis.fetch = async (url, options) => {
    const requestUrl = new URL(url);
    requests.push({ requestUrl, options });
    if (requestUrl.pathname.endsWith('/_apis/wit/workitems')) {
      return Response.json({ value: [{
        id: 42,
        fields: {
          'System.Title': 'Example story',
          'System.WorkItemType': 'User Story',
          'System.AreaPath': 'Project\\Operations\\Frontend',
          'System.IterationPath': 'Project\\Sprint 1'
        },
        relations: []
      }] });
    }
    if (requestUrl.pathname.endsWith('/_apis/connectionData')) {
      return Response.json({
        authenticatedUser: {
          id: 'd291b0c4-a05c-4ea6-8df1-4b41d5f39eff',
          providerDisplayName: 'Developer One'
        }
      });
    }
    return Response.json({ id: 51, url: 'https://dev.azure.com/example-org/_apis/wit/workItems/51' });
  };

  const result = await new AzureDevOpsClient('example-org', 'test-pat').createTask(
    'Project One',
    42,
    { title: 'Build UI', description: '<script>\nDo work & test', estimate: 3 }
  );

  assert.deepEqual(result, {
    id: 51,
    url: 'https://dev.azure.com/example-org/_apis/wit/workItems/51',
    created: true
  });
  assert.equal(requests[1].requestUrl.pathname,
    '/example-org/_apis/connectionData');
  assert.equal(requests[1].requestUrl.searchParams.get('api-version'), '7.1-preview.1');
  const createRequest = requests[2];
  assert.equal(createRequest.requestUrl.pathname,
    '/example-org/Project%20One/_apis/wit/workitems/$Task');
  assert.equal(createRequest.requestUrl.searchParams.get('api-version'), '7.1');
  assert.equal(createRequest.options.headers['Content-Type'], 'application/json-patch+json');
  const operations = JSON.parse(createRequest.options.body);
  assert.deepEqual(operations, [
    { op: 'add', path: '/fields/System.Title', value: 'Build UI' },
    {
      op: 'add',
      path: '/fields/System.Description',
      value: '<p>&lt;script&gt;<br>Do work &amp; test</p>'
    },
    {
      op: 'add',
      path: '/fields/System.AreaPath',
      value: 'Project\\Operations\\Frontend'
    },
    {
      op: 'add',
      path: '/fields/System.IterationPath',
      value: 'Project\\Sprint 1'
    },
    {
      op: 'add',
      path: '/fields/System.AssignedTo',
      value: {
        displayName: 'Developer One',
        url: 'https://vssps.dev.azure.com/example-org/_apis/Identities/d291b0c4-a05c-4ea6-8df1-4b41d5f39eff'
      }
    },
    {
      op: 'add',
      path: '/relations/-',
      value: {
        rel: 'System.LinkTypes.Hierarchy-Reverse',
        url: 'https://dev.azure.com/example-org/_apis/wit/workItems/42'
      }
    },
    {
      op: 'add',
      path: '/fields/Microsoft.VSTS.Scheduling.OriginalEstimate',
      value: 3
    }
  ]);
});

test('creates another Task when a child with the same title already exists', async () => {
  let createCalled = false;
  globalThis.fetch = async (url) => {
    const requestUrl = new URL(url);
    if (requestUrl.searchParams.get('$expand') === 'relations') {
      return Response.json({ value: [{
        id: 42,
        fields: {
          'System.Title': 'Example story',
          'System.WorkItemType': 'User Story',
          'System.AreaPath': 'Project\\Operations',
          'System.IterationPath': 'Project\\Sprint 1'
        },
        relations: [
          { rel: 'System.LinkTypes.Hierarchy-Forward', url: 'https://dev.azure.com/org/_apis/wit/workItems/51' }
        ]
      }] });
    }
    if (requestUrl.pathname.endsWith('/_apis/wit/workitems')) {
      return Response.json({ value: [{
        id: 51,
        fields: { 'System.Title': 'Build UI', 'System.WorkItemType': 'Task' }
      }] });
    }
    if (requestUrl.pathname.endsWith('/_apis/connectionData')) {
      return Response.json({
        authenticatedUser: {
          id: 'd291b0c4-a05c-4ea6-8df1-4b41d5f39eff',
          providerDisplayName: 'Developer One'
        }
      });
    }
    createCalled = true;
    return Response.json({
      id: 52,
      url: 'https://dev.azure.com/example-org/_apis/wit/workItems/52'
    });
  };

  const result = await new AzureDevOpsClient('example-org', 'test-pat').createTask(
    'Project One',
    42,
    { title: ' build ui ', description: 'Do work', estimate: null }
  );

  assert.deepEqual(result, {
    id: 52,
    url: 'https://dev.azure.com/example-org/_apis/wit/workItems/52',
    created: true
  });
  assert.equal(createCalled, true);
});

test('does not create a Task if the PAT owner identity cannot be resolved', async () => {
  let createCalled = false;
  globalThis.fetch = async (url) => {
    const requestUrl = new URL(url);
    if (requestUrl.pathname.endsWith('/_apis/wit/workitems')) {
      return Response.json({ value: [{
        id: 42,
        fields: {
          'System.Title': 'Example story',
          'System.WorkItemType': 'User Story',
          'System.AreaPath': 'Project\\Operations',
          'System.IterationPath': 'Project\\Sprint 1'
        },
        relations: []
      }] });
    }
    if (requestUrl.pathname.endsWith('/_apis/connectionData')) {
      return Response.json({ authenticatedUser: { id: 'invalid' } });
    }
    createCalled = true;
    return Response.json({ id: 51 });
  };

  await assert.rejects(
    new AzureDevOpsClient('example-org', 'test-pat').createTask(
      'Project One',
      42,
      { title: 'Build UI', description: 'Do work', estimate: null }
    ),
    (error) => error instanceof AzureDevOpsError
      && error.message.includes('Identitas akun Azure DevOps pemilik PAT tidak dapat dipastikan')
  );
  assert.equal(createCalled, false);
});

test('does not create a Task when the User Story has no Area Path', async () => {
  let connectionLookupCalled = false;
  globalThis.fetch = async (url) => {
    const requestUrl = new URL(url);
    if (requestUrl.pathname.endsWith('/_apis/wit/workitems')) {
      return Response.json({ value: [{
        id: 42,
        fields: {
          'System.Title': 'Example story',
          'System.WorkItemType': 'User Story',
          'System.IterationPath': 'Project\\Sprint 1'
        },
        relations: []
      }] });
    }
    if (requestUrl.pathname.endsWith('/_apis/connectionData')) {
      connectionLookupCalled = true;
      return Response.json({
        authenticatedUser: {
          id: 'd291b0c4-a05c-4ea6-8df1-4b41d5f39eff',
          providerDisplayName: 'Developer One'
        }
      });
    }
    return Response.json({ id: 51 });
  };

  await assert.rejects(
    new AzureDevOpsClient('example-org', 'test-pat').createTask(
      'Project One',
      42,
      { title: 'Build UI', description: 'Do work', estimate: null }
    ),
    (error) => error instanceof AzureDevOpsError
      && error.message.includes('User Story tidak memiliki Area Path')
  );
  assert.equal(connectionLookupCalled, false);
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
