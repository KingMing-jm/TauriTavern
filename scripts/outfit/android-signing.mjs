import { X509Certificate, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { access, chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND } from './branding.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
function run(command, args, options = {}) {
    const result = spawnSync(command, args, { ...options, stdio: ['pipe', 'pipe', 'pipe'] });
    if (result.error || result.status !== 0) throw new Error(`${command} failed: ${result.error?.message ?? result.stderr.toString().trim()}`);
    return result.stdout;
}
function fingerprint(keystore, alias, password) {
    const certificate = run('keytool', ['-exportcert', '-keystore', keystore, '-alias', alias, '-storepass:env', 'LUCKY_STORE_PASSWORD'], {
        env: { ...process.env, LUCKY_STORE_PASSWORD: password },
    });
    return new X509Certificate(certificate).fingerprint256.replaceAll(':', '').toLowerCase();
}
function requireFingerprint(actual) {
    if (!BRAND.androidCertificateSha256 || actual !== BRAND.androidCertificateSha256) {
        throw new Error(`Android signing identity differs from the pinned Lucky certificate (actual SHA-256 ${actual}). Do not replace the key to fix a failed build.`);
    }
}

async function setup() {
    const directory = path.join(os.homedir(), '.local/share/tauritavern-lucky/signing');
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await chmod(directory, 0o700);
    const keystore = path.join(directory, 'android-release.jks');
    const credentials = path.join(directory, 'android-credentials.json');
    let config;
    try {
        config = JSON.parse(await readFile(credentials, 'utf8'));
        await access(keystore);
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        // Never silently replace either half of an existing signing identity.
        for (const file of [keystore, credentials]) {
            try { await access(file); } catch (missing) { if (missing.code === 'ENOENT') continue; throw missing; }
            throw new Error(`Incomplete signing backup at ${directory}; recover it before continuing.`);
        }
        if (BRAND.androidCertificateSha256) throw new Error('A certificate is already pinned. Restore its private keystore instead of generating another.');
        config = { alias: 'tauritavern-lucky', password: randomBytes(32).toString('hex') };
        await writeFile(credentials, JSON.stringify(config) + '\n', { flag: 'wx', mode: 0o600 });
        run('keytool', ['-genkeypair', '-noprompt', '-keystore', keystore, '-storetype', 'JKS', '-alias', config.alias,
            '-keyalg', 'RSA', '-keysize', '4096', '-sigalg', 'SHA256withRSA', '-validity', '36500',
            '-storepass:env', 'LUCKY_STORE_PASSWORD', '-keypass:env', 'LUCKY_STORE_PASSWORD', '-dname', 'CN=TauriTavern Lucky Android Release'],
        { env: { ...process.env, LUCKY_STORE_PASSWORD: config.password } });
        await chmod(keystore, 0o600);
    }
    const actual = fingerprint(keystore, config.alias, config.password);
    if (!BRAND.androidCertificateSha256) {
        const target = path.join(root, 'integrations/outfit-manager/targets.json');
        const value = JSON.parse(await readFile(target, 'utf8'));
        value.androidCertificateSha256 = actual;
        await writeFile(target, JSON.stringify(value, null, 2) + '\n');
    } else requireFingerprint(actual);
    console.log(`Persistent Android signing backup: ${directory}\nCertificate SHA-256: ${actual}`);
    // All uploads use stdin; private material never enters command arguments or logs.
    run('gh', ['auth', 'status']);
    const repo = 'KingMing-jm/TauriTavern';
    const secrets = {
        OUTFIT_ANDROID_KEYSTORE_BASE64: (await readFile(keystore)).toString('base64'),
        OUTFIT_ANDROID_KEY_ALIAS: config.alias,
        OUTFIT_ANDROID_KEY_PASSWORD: config.password,
    };
    for (const [name, value] of Object.entries(secrets)) {
        run('gh', ['secret', 'set', name, '--repo', repo], { input: value });
        console.log(`Configured repository secret: ${name}`);
    }
}

async function configure() {
    const names = ['OUTFIT_ANDROID_KEYSTORE_BASE64', 'OUTFIT_ANDROID_KEY_ALIAS', 'OUTFIT_ANDROID_KEY_PASSWORD', 'RUNNER_TEMP'];
    for (const name of names) if (!process.env[name]) throw new Error(`Missing ${name}; temporary signing keys are forbidden.`);
    const keystore = path.join(process.env.RUNNER_TEMP, 'lucky-android-release.jks');
    await writeFile(keystore, Buffer.from(process.env.OUTFIT_ANDROID_KEYSTORE_BASE64, 'base64'), { mode: 0o600 });
    const actual = fingerprint(keystore, process.env.OUTFIT_ANDROID_KEY_ALIAS, process.env.OUTFIT_ANDROID_KEY_PASSWORD);
    requireFingerprint(actual);
    const prop = `keyAlias=${process.env.OUTFIT_ANDROID_KEY_ALIAS}\npassword=${process.env.OUTFIT_ANDROID_KEY_PASSWORD}\nstoreFile=${keystore.replaceAll('\\', '/')}\n`;
    await writeFile(path.join(root, 'src-tauri/crates/tauritavern/gen/android/keystore.properties'), prop, { mode: 0o600 });
    await writeFile(path.join(root, '.outfit-build/ANDROID-SIGNING.txt'), `Persistent Lucky Android certificate\nSHA-256: ${actual}\nPackage: ${BRAND.identifier}\nEarlier temporary-key APKs cannot be upgraded with this key.\n`);
    console.log(`Validated pinned Android certificate: ${actual}`);
}

async function verify() {
    const sdk = process.env.ANDROID_HOME;
    if (!sdk) throw new Error('Missing ANDROID_HOME');
    const signer = path.join(sdk, 'build-tools/36.0.0/apksigner');
    const aapt = path.join(sdk, 'build-tools/36.0.0/aapt');
    const output = path.join(root, 'src-tauri/crates/tauritavern/gen/android/app/build/outputs/apk');
    const { glob } = await import('node:fs/promises');
    let count = 0;
    const identity = JSON.parse(await readFile(path.join(root, '.outfit-build/RELEASE-IDENTITY.json'), 'utf8'));
    for await (const file of glob('**/*.apk', { cwd: output })) {
        if (file.includes('unsigned')) throw new Error(`Unsigned APK in release output: ${file}`);
        const apk = path.join(output, file);
        const signature = run(signer, ['verify', '--print-certs', apk]).toString();
        const digests = [...signature.matchAll(/^Signer #\d+ certificate SHA-256 digest: ([a-fA-F0-9]+)$/gm)];
        if (digests.length !== 1) throw new Error(`Expected one APK signer: ${file}`);
        requireFingerprint(digests[0][1].toLowerCase());
        const badging = run(aapt, ['dump', 'badging', apk]).toString();
        const pkg = /^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/m.exec(badging);
        if (!pkg || pkg[1] !== BRAND.identifier || Number(pkg[2]) !== identity.versionCode || pkg[3] !== identity.version
            || !badging.includes(`application-label:'${BRAND.displayName}'`)) throw new Error(`APK identity/version mismatch: ${file}`);
        count++;
        console.log(`Verified ${file}: ${pkg[1]} ${pkg[2]} ${digests[0][1]}`);
    }
    if (!count) throw new Error('No signed APKs found');
}

const action = process.argv[2];
if (action === 'setup') await setup();
else if (action === 'configure') await configure();
else if (action === 'verify') await verify();
else throw new Error('Usage: node scripts/outfit/android-signing.mjs setup|configure|verify');
