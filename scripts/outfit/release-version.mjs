/** One workflow sequence orders every Lucky installer, including upstream patch updates. */
export function releaseVersion(sourceVersion, buildNumber) {
    const match = /^(\d+)\.(\d+)\.\d+(?:[-+].*)?$/.exec(sourceVersion);
    const number = Number(buildNumber);
    if (!match || !/^[1-9]\d*$/.test(String(buildNumber)) || !Number.isSafeInteger(number) || number > 55_535) {
        throw new Error('Lucky requires a positive build number <= 55535; never reset the packaging workflow sequence.');
    }
    const major = Number(match[1]);
    const minor = Number(match[2]);
    if (major > 255 || minor > 255) throw new Error('Lucky installer version exceeds Windows MSI limits.');
    return {
        sourceVersion,
        buildNumber: number,
        version: `${major}.${minor}.${10_000 + number}`,
        // Above previously shipped SemVer-derived 2.x codes; independent of ABI.
        versionCode: 10_000_000 + number,
        // Apple's CFBundleVersion component limits are 4, 2, 2 digits.
        bundleVersion: `${1000 + Math.floor(number / 10_000)}.${Math.floor(number / 100) % 100}.${number % 100}`,
    };
}
