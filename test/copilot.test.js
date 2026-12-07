import assert from 'node:assert/strict';
import test from 'node:test';
import { CopilotClient } from '@microsoft/copilot-sdk';
import {
  CopilotError,
  generateTaskSuggestions,
  isGitHubFineGrainedPat,
  parseTaskSuggestions,
  testCopilotConnection,
  testCopilotCliConnection
} from '../dist/copilot.js';
import { parseGenerationOptions, planTasks, splitTaskHours } from '../dist/task-planning.js';

const story = {
  id: 42,
  title: 'Example story',
  description: 'Build a safe feature.',
  acceptanceCriteria: 'The feature works.',
  tags: '',
  iterationPath: 'Project\\Sprint 1',
  storyPoints: 3,
  childTasks: []
};

const options = {
  language: 'id',
  role: 'frontend',
  mode: 'per-story',
  tasksPerStory: 1,
  hoursPerTask: 4
};

function validResult(storyId = 42) {
  return {
    stories: [{
      storyId,
      tasks: [{
        title: 'Implement feature',
        description: 'Implement and verify the feature.',
        taskType: null,
        estimate: null,
        relatedAcceptanceCriteria: ['The feature works.'],
        assumptions: []
      }]
    }]
  };
}

test('validates structured Copilot task suggestions', () => {
  const suggestions = parseTaskSuggestions(JSON.stringify(validResult()), [story]);

  assert.deepEqual(suggestions, [{
    storyId: 42,
    tasks: [{
      title: 'Implement feature',
      description: 'Implement and verify the feature.',
      taskType: null,
      estimate: null,
      relatedAcceptanceCriteria: ['The feature works.'],
      assumptions: []
    }]
  }]);
});

test('rejects invalid JSON and missing story results', () => {
  assert.throws(() => parseTaskSuggestions('not JSON', [story]), CopilotError);
  assert.throws(() => parseTaskSuggestions('{"stories":[]}', [story]), CopilotError);
});

test('rejects unexpected and duplicate story IDs', () => {
  assert.throws(
    () => parseTaskSuggestions(JSON.stringify(validResult(99)), [story]),
    /ID story yang tidak dipilih/
  );
  const duplicated = validResult();
  duplicated.stories.push(validResult().stories[0]);
  assert.throws(
    () => parseTaskSuggestions(JSON.stringify(duplicated), [story]),
    /ID story lebih dari sekali/
  );
});

test('rejects a story without any tasks', () => {
  const result = validResult();
  result.stories[0].tasks = [];
  assert.throws(
    () => parseTaskSuggestions(JSON.stringify(result), [story]),
    /minimal satu task/
  );
});

test('rejects incomplete task fields', () => {
  const invalid = validResult();
  invalid.stories[0].tasks[0].title = '';

  assert.throws(
    () => parseTaskSuggestions(JSON.stringify(invalid), [story]),
    CopilotError
  );
});

test('rejects unexpected fields', () => {
  const extraField = validResult();
  extraField.extra = true;
  assert.throws(
    () => parseTaskSuggestions(JSON.stringify(extraField), [story]),
    CopilotError
  );
});

test('accepts only GitHub fine-grained PAT format for Copilot authentication', () => {
  assert.equal(isGitHubFineGrainedPat('github_pat_valid-token_123'), true);
  assert.equal(isGitHubFineGrainedPat('github_pat_has whitespace'), false);
  assert.equal(isGitHubFineGrainedPat('ado-pat-value'), false);
  assert.equal(isGitHubFineGrainedPat('ghp_classic-token'), false);
  assert.equal(isGitHubFineGrainedPat(''), false);
});

test('logs Copilot SDK failure details without exposing the GitHub PAT', async (t) => {
  const githubPat = 'github_pat_0123456789ABCDEFGHIJKLMNO';
  let logArguments;
  t.mock.method(console, 'error', (...args) => {
    logArguments = args;
  });
  t.mock.method(CopilotClient.prototype, 'start', async () => {
    throw new Error(`SDK startup failed for ${githubPat}`);
  });
  t.mock.method(CopilotClient.prototype, 'stop', async () => []);

  await assert.rejects(
    testCopilotConnection(githubPat),
    (error) => error instanceof CopilotError
      && error.message.includes('Koneksi Copilot gagal')
  );

  assert.equal(logArguments[0], '[Copilot] uji koneksi failed:');
  assert.equal(logArguments[1].message, 'SDK startup failed for [REDACTED]');
  assert.equal(JSON.stringify(logArguments).includes(githubPat), false);
});

test('checks Copilot CLI authentication and available models without a PAT', async (t) => {
  t.mock.method(CopilotClient.prototype, 'start', async () => {});
  t.mock.method(CopilotClient.prototype, 'stop', async () => []);
  t.mock.method(CopilotClient.prototype, 'getAuthStatus', async () => ({ isAuthenticated: true }));
  t.mock.method(CopilotClient.prototype, 'listModels', async () => [{ id: 'model-1' }]);

  assert.deepEqual(await testCopilotCliConnection(), { modelCount: 1 });
});

test('asks Copilot once to correct an invalid story result', async (t) => {
  const requests = [];
  let disconnected = false;
  t.mock.method(CopilotClient.prototype, 'start', async () => {});
  t.mock.method(CopilotClient.prototype, 'stop', async () => []);
  t.mock.method(CopilotClient.prototype, 'createSession', async () => ({
    async sendAndWait(options) {
      requests.push(options);
      return { data: { content: JSON.stringify(validResult(requests.length === 1 ? 99 : 42)) } };
    },
    async disconnect() {
      disconnected = true;
    }
  }));

  const result = await generateTaskSuggestions([story], options);

  assert.equal(result[0].storyId, 42);
  assert.equal(result[0].tasks[0].estimate, 4);
  assert.equal(result[0].tasks[0].title, 'Support testing — Example story');
  assert.match(result[0].tasks[0].description, /feedback/);
  assert.equal(requests.length, 2);
  assert.match(requests[0].prompt, /nilai id story sebagai storyId/);
  assert.match(requests[0].prompt, /bahasa Indonesia/);
  assert.match(requests[0].prompt, /developer frontend/);
  assert.match(requests[0].prompt, /tepat satu dari task yang sudah direncanakan sebagai task Support testing/);
  assert.match(requests[0].prompt, /feedback pengujian/);
  assert.match(requests[1].prompt, /ID story yang tidak dipilih/);
  assert.deepEqual(requests[1].responseSchema, requests[0].responseSchema);
  assert.equal(disconnected, true);
});

test('reports the validation error after one unsuccessful correction', async (t) => {
  let attempts = 0;
  let disconnected = false;
  t.mock.method(CopilotClient.prototype, 'start', async () => {});
  t.mock.method(CopilotClient.prototype, 'stop', async () => []);
  t.mock.method(CopilotClient.prototype, 'createSession', async () => ({
    async sendAndWait() {
      attempts++;
      const result = validResult();
      result.stories[0].tasks = [];
      return { data: { content: JSON.stringify(result) } };
    },
    async disconnect() {
      disconnected = true;
    }
  }));

  await assert.rejects(generateTaskSuggestions([story], options), /minimal satu task/);
  assert.equal(attempts, 2);
  assert.equal(disconnected, true);
});

test('validates generation options and rejects fractional or missing hours', () => {
  assert.deepEqual(parseGenerationOptions(options), options);
  assert.throws(() => parseGenerationOptions({ ...options, role: '' }), /peran/);
  assert.throws(() => parseGenerationOptions({ ...options, hoursPerTask: 1.5 }), /bilangan bulat/);
  assert.throws(() => parseGenerationOptions({ ...options, mode: 'sprint' }), /Total jam sprint/);
});

test('plans sprint hours exactly with proportional task counts and missing points', () => {
  const stories = [1, 2, 3, 5, null].map((storyPoints, index) => ({
    ...story, id: index + 1, storyPoints
  }));
  const plans = planTasks(stories, {
    language: 'en', role: 'tester', mode: 'sprint', totalHours: 80, maxTasksPerStory: 4
  });
  assert.deepEqual(plans.map((plan) => plan.taskCount), [1, 2, 2, 4, 1]);
  assert.equal(plans.reduce((sum, plan) => sum + plan.totalHours, 0), 80);
  assert.ok(plans.every((plan) => Number.isInteger(plan.totalHours) && plan.totalHours >= plan.taskCount));
  assert.ok(plans[3].totalHours > plans[0].totalHours);
  assert.ok(plans.every((plan) =>
    plan.totalHours % 2 === 0
    && plan.totalHours >= plan.taskCount * 2
    && plan.totalHours <= plan.taskCount * 8
  ));
  assert.throws(() => planTasks(stories, {
    language: 'en', role: 'tester', mode: 'sprint', totalHours: 9, maxTasksPerStory: 4
  }), /estimasi task/);
  assert.throws(() => planTasks([{ ...story, storyPoints: -1 }], {
    language: 'en', role: 'tester', mode: 'sprint', totalHours: 80, maxTasksPerStory: 4
  }), /Story Points tidak valid/);
});

test('splits sprint story hours only into 8, 4, and 2 hour tasks', () => {
  assert.deepEqual(splitTaskHours(14, 3), [8, 4, 2]);
  assert.deepEqual(splitTaskHours(10, 3), [4, 4, 2]);
  assert.deepEqual(splitTaskHours(16, 2), [8, 8]);
  assert.throws(() => splitTaskHours(9, 3), /estimasi 8, 4, atau 2 jam/);
  assert.throws(() => splitTaskHours(5, 3), /estimasi 8, 4, atau 2 jam/);
});

test('does not allocate an unrepresentable 6 hours to a one-task story', () => {
  assert.throws(() => planTasks([{ ...story, id: 42 }], {
    language: 'id', role: 'tester', mode: 'sprint',
    totalHours: 6, maxTasksPerStory: 1
  }), /tidak dapat dialokasikan/);
});

test('plans the requested task count and hours for each story in per-story mode', () => {
  const plans = planTasks([story, { ...story, id: 43 }], {
    ...options, tasksPerStory: 3, hoursPerTask: 2
  });
  assert.deepEqual(plans, [
    { storyId: 42, taskCount: 3, totalHours: 6 },
    { storyId: 43, taskCount: 3, totalHours: 6 }
  ]);
});

test('retries wrong task counts and assigns exact whole-hour estimates', async (t) => {
  const requests = [];
  t.mock.method(CopilotClient.prototype, 'start', async () => {});
  t.mock.method(CopilotClient.prototype, 'stop', async () => []);
  t.mock.method(CopilotClient.prototype, 'createSession', async () => ({
    async sendAndWait(request) {
      requests.push(request);
      const result = validResult();
      if (requests.length > 1) result.stories[0].tasks.push({ ...result.stories[0].tasks[0] });
      return { data: { content: JSON.stringify(result) } };
    },
    async disconnect() {}
  }));
  const result = await generateTaskSuggestions([story], {
    language: 'en', role: 'backend', mode: 'sprint', totalHours: 8, maxTasksPerStory: 2
  });
  assert.equal(requests.length, 2);
  assert.match(requests[0].prompt, /bahasa Inggris/);
  assert.match(requests[0].prompt, /developer backend/);
  assert.match(requests[1].prompt, /Jumlah task/);
  assert.deepEqual(result[0].tasks.map((task) => task.estimate), [4, 4]);
});

test('assigns the exact sprint total across multiple stories and tasks', async (t) => {
  const stories = [1, 2, 3, 5, null].map((storyPoints, index) => ({
    ...story, id: index + 1, storyPoints
  }));
  const result = {
    stories: [1, 2, 2, 4, 1].map((count, index) => ({
      storyId: index + 1,
      tasks: Array.from({ length: count }, () => ({ ...validResult().stories[0].tasks[0] }))
    }))
  };
  t.mock.method(CopilotClient.prototype, 'start', async () => {});
  t.mock.method(CopilotClient.prototype, 'stop', async () => []);
  t.mock.method(CopilotClient.prototype, 'createSession', async () => ({
    async sendAndWait() {
      return { data: { content: JSON.stringify(result) } };
    },
    async disconnect() {}
  }));

  const suggestions = await generateTaskSuggestions(stories, {
    language: 'id', role: 'fullstack', mode: 'sprint', totalHours: 80, maxTasksPerStory: 4
  });
  const estimates = suggestions.flatMap((item) => item.tasks.map((task) => task.estimate));
  assert.equal(estimates.reduce((sum, hours) => sum + hours, 0), 80);
  assert.ok(estimates.every((hours) => [8, 4, 2].includes(hours)));
  assert.deepEqual(suggestions.map((item) => item.tasks.length), [1, 2, 2, 4, 1]);
  assert.ok(suggestions.every((item) => item.tasks.at(-1).title.startsWith('Support testing — ')));
  assert.ok(suggestions.every((item) => item.tasks.at(-1).taskType === 'Support testing'));
});

test('does not request a developer testing-support task for the tester role', async (t) => {
  let prompt;
  t.mock.method(CopilotClient.prototype, 'start', async () => {});
  t.mock.method(CopilotClient.prototype, 'stop', async () => []);
  t.mock.method(CopilotClient.prototype, 'createSession', async () => ({
    async sendAndWait(request) {
      prompt = request.prompt;
      return { data: { content: JSON.stringify(validResult()) } };
    },
    async disconnect() {}
  }));

  const suggestions = await generateTaskSuggestions([story], {
    language: 'id', role: 'tester', mode: 'per-story', tasksPerStory: 1, hoursPerTask: 4
  });
  assert.match(prompt, /peran tester/);
  assert.doesNotMatch(prompt, /task Support testing/);
  assert.equal(suggestions[0].tasks[0].title, 'Implement feature');
});
