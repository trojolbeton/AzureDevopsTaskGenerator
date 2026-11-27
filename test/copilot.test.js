import assert from 'node:assert/strict';
import test from 'node:test';
import { CopilotClient } from '@microsoft/copilot-sdk';
import {
  CopilotError,
  generateTaskSuggestions,
  isGitHubFineGrainedPat,
  parseTaskSuggestions
} from '../dist/copilot.js';

const story = {
  id: 42,
  title: 'Example story',
  description: 'Build a safe feature.',
  acceptanceCriteria: 'The feature works.',
  tags: '',
  iterationPath: 'Project\\Sprint 1',
  childTasks: []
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

  const result = await generateTaskSuggestions([story]);

  assert.equal(result[0].storyId, 42);
  assert.equal(requests.length, 2);
  assert.match(requests[0].prompt, /nilai id story sebagai storyId/);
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

  await assert.rejects(generateTaskSuggestions([story]), /minimal satu task/);
  assert.equal(attempts, 2);
  assert.equal(disconnected, true);
});
