import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The conformance job runs the reusable workflow and the checker of the engineering baseline.
// Both must come from the commit of the released version in baseline.json, never from a moving
// branch or tag, so that CI only changes through a teamtodo change (see issues #50 and #57).
const ci = readFileSync(resolve('.github/workflows/ci.yml'), 'utf8');
const baselineJson = readFileSync(resolve('baseline.json'), 'utf8');
const baseline = /"baseline":\s*"([^"]+)"/.exec(baselineJson)?.[1];
const releasedRef = `v${baseline}`;

const workflowDir = resolve('.github/workflows');
const workflows = readdirSync(workflowDir)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => ({ name, text: readFileSync(resolve(workflowDir, name), 'utf8') }));

describe('engineering baseline pin', () => {
  it('declares a released version in baseline.json', () => {
    expect(baseline).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('runs the conformance workflow at the commit of the released tag, not at main', () => {
    const pin = /uses:\s*miralem-cebic\/engineering-baseline\/\.github\/workflows\/conformance\.yml@(\S+)\s+#\s*(\S+)/.exec(ci);
    expect(pin?.[1]).toMatch(/^[0-9a-f]{40}$/);
    expect(pin?.[2]).toBe(releasedRef);
  });

  it('runs the checker from the same commit as the workflow (no baseline-ref)', () => {
    expect(ci).not.toMatch(/baseline-ref:/);
  });
});

// SEC-004: a tag can be moved to other code, a commit cannot. Dependabot updates the commit and the tag comment together.
describe('workflow pins', () => {
  it('pins every action and reusable workflow from another repository to a full commit SHA with its tag in a comment', () => {
    const unpinned = workflows.flatMap(({ name, text }) =>
      [...text.matchAll(/^\s*(?:-\s*)?uses:\s*(\S+)(.*)$/gm)]
        .filter(([, ref = '']) => !ref.startsWith('./'))
        .filter(([, ref = '', comment = '']) => !/@[0-9a-f]{40}$/.test(ref) || !/^\s+#\s*v\d+(\.\d+)*\s*$/.test(comment))
        .map(([line]) => `${name}: ${line.trim()}`),
    );
    expect(unpinned).toEqual([]);
  });
});
