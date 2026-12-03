import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The conformance job runs the reusable workflow and the checker of the engineering baseline.
// Both must name the released version from baseline.json, never a moving branch, so that CI
// only changes through a teamtodo change (see issue #50).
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

  it('runs the conformance workflow at the released tag, not at main', () => {
    const uses = /uses:\s*miralem-cebic\/engineering-baseline\/\.github\/workflows\/conformance\.yml@(\S+)/.exec(
      ci,
    )?.[1];
    expect(uses).toBe(releasedRef);
  });

  it('passes the same released tag to the checker as baseline-ref', () => {
    const ref = /baseline-ref:\s*(\S+)/.exec(ci)?.[1];
    expect(ref).toBe(releasedRef);
  });
});

// SEC-004: a tag can be moved to other code, a commit cannot. Dependabot updates the commit and the tag comment together.
// The baseline's own conformance workflow is pinned to its release tag by the tests above.
describe('workflow pins', () => {
  it('pins every third-party action to a full commit SHA with its tag in a comment', () => {
    const unpinned = workflows.flatMap(({ name, text }) =>
      [...text.matchAll(/^\s*(?:-\s*)?uses:\s*(\S+)(.*)$/gm)]
        .filter(([, ref = '']) => !ref.startsWith('./') && !ref.startsWith('miralem-cebic/engineering-baseline/'))
        .filter(([, ref = '', comment = '']) => !/@[0-9a-f]{40}$/.test(ref) || !/^\s+#\s*v\d+(\.\d+)*\s*$/.test(comment))
        .map(([line]) => `${name}: ${line.trim()}`),
    );
    expect(unpinned).toEqual([]);
  });
});
