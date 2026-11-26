import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CopilotError,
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
    CopilotError
  );
  const duplicated = validResult();
  duplicated.stories.push(validResult().stories[0]);
  assert.throws(
    () => parseTaskSuggestions(JSON.stringify(duplicated), [story]),
    CopilotError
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
