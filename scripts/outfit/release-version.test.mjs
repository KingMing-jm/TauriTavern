import { test } from 'node:test';
import assert from 'node:assert/strict';
import { releaseVersion } from './release-version.mjs';

test('successive Lucky builds upgrade across unchanged and changed upstream patch versions', () => {
    const builds = [releaseVersion('2.3.0', '99'), releaseVersion('2.3.0', '100'), releaseVersion('2.3.1', '101')];
    const components = version => version.split('.').map(Number);
    const greater = (a, b) => {
        const left = components(a), right = components(b);
        const index = left.findIndex((part, i) => part !== right[i]);
        return index >= 0 && left[index] > right[index];
    };
    for (let i = 1; i < builds.length; i++) {
        assert.ok(greater(builds[i].version, builds[i - 1].version));
        assert.ok(greater(builds[i].bundleVersion, builds[i - 1].bundleVersion));
        assert.ok(builds[i].versionCode > builds[i - 1].versionCode);
    }
    const last = releaseVersion('2.3.0', '55535');
    assert.ok(components(last.version)[2] <= 65535);
    assert.match(last.bundleVersion, /^\d{1,4}\.\d{1,2}\.\d{1,2}$/);
    for (const invalid of ['', '0', '-1', '1.1', '55536', 'NaN']) assert.throws(() => releaseVersion('2.3.0', invalid));
});
