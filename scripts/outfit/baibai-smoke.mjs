import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { CONTENT_TYPES, frontendFile } from '../../tests/helpers/frontend-server.mjs';
import { defaultSettings, defaultTheme, frontendRoot, systemExtensions } from '../../tests/helpers/frontend-content.mjs';

const testsRoot = fileURLToPath(new URL('../../tests/', import.meta.url));
const jqueryTag = '<script src="lib/jquery-3.5.1.min.js"></script>';

async function frontendPage() {
    const index = await readFile(path.join(frontendRoot, 'index.html'), 'utf8');
    if (!index.includes('<script type="module" src="init.js"></script>') || !index.includes(jqueryTag)) {
        throw new Error('index.html test anchor changed');
    }
    return index
        .replace('<script type="module" src="init.js"></script>', '')
        .replace(jqueryTag, `${jqueryTag}\n<script>jQuery.holdReady(true);</script>`);
}

const server = createServer(async (request, response) => {
    try {
        const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
        if (pathname === '/__test/host.html') {
            response.setHeader('content-type', 'text/html');
            response.end('<!doctype html><html><head></head><body></body></html>');
            return;
        }
        if (pathname === '/__test/frontend.html') {
            response.setHeader('content-type', 'text/html');
            response.end(await frontendPage());
            return;
        }
        if (pathname === '/__test/frontend-content.json') {
            response.setHeader('content-type', 'application/json');
            response.end(JSON.stringify({ settings: defaultSettings, theme: defaultTheme, extensions: systemExtensions }));
            return;
        }
        const file = pathname.startsWith('/tests/')
            ? (() => {
                const candidate = path.join(testsRoot, decodeURIComponent(pathname.slice('/tests/'.length)));
                return statSync(candidate, { throwIfNoEntry: false })?.isFile() ? candidate : null;
            })()
            : frontendFile(pathname);
        if (!file) {
            response.statusCode = 404;
            response.end('Not found');
            return;
        }
        response.setHeader('content-type', CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream');
        response.end(await readFile(file));
    } catch (error) {
        response.statusCode = 500;
        response.end(String(error?.stack || error));
    }
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const origin = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ headless: true });

try {
    const context = await browser.newContext();
    await context.route('https://raw.githubusercontent.com/**', route => route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ version: '1.0.0' }),
    }));
    const page = await context.newPage();
    page.on('pageerror', error => { throw error; });
    await page.goto(`${origin}/__test/host.html`);

    await page.evaluate(async () => {
        const { createFrontend } = await import('/tests/helpers/frontend.mjs');
        const { window, load, startHost, initializeChatRendering, close } = await createFrontend();
        try {
            await startHost();
            const script = await initializeChatRendering();
            (await load('scripts/chats.js')).addDOMPurifyHooks();
            const { power_user } = await load('scripts/power-user.js');
            power_user.chat_truncation = 100;

            const manifestResponse = await window.fetch('/scripts/extensions/baibai-tools/manifest.json');
            const manifest = await manifestResponse.json();
            const { getExtensionResourceUrl } = await load('scripts/extensions/runtime/resource-paths.js');
            const entryPath = new URL(getExtensionResourceUrl('baibai-tools', manifest.js), window.location.href).pathname;

            const jquery = window.jQuery;
            const callbacks = [];
            window.jQuery = new Proxy(jquery, {
                apply(target, receiver, args) {
                    if (typeof args[0] === 'function') { callbacks.push(args[0]); return; }
                    return Reflect.apply(target, receiver, args);
                },
            });
            try { await window.eval(`import(${JSON.stringify(entryPath)})`); } finally { window.jQuery = jquery; }
            for (const callback of callbacks) await callback();

            if (!window.document.querySelector('#bai_bai_toolkit_container input')) {
                throw new Error('Bundled settings panel did not load');
            }
            for (let i = 0; i < 100; i++) {
                script.chat.push({ name: 'Synthetic', is_user: false, is_system: false, mes: `Synthetic message ${i}`, send_date: '2026-10-15T00:00:00Z', extra: {} });
            }
            await script.printMessages();
            if (script.chat.length !== 100) {
                throw new Error(`Floor limiting must preserve canonical history (got ${script.chat.length})`);
            }
            if (window.document.querySelectorAll('#chat > .mes').length !== 10) {
                throw new Error(`Expected 10 rendered messages, got ${window.document.querySelectorAll('#chat > .mes').length}`);
            }
            const toggle = window.document.querySelector('#bai_bai_toolkit_reduce_loaded_floors_enabled');
            if (!toggle) throw new Error('Floor setting is unavailable');
            toggle.checked = false;
            jquery(toggle).trigger('input');
            power_user.chat_truncation = 100;
            script.resetChatSurfaceView();
            await script.printMessages();
            if (window.document.querySelectorAll('#chat > .mes').length !== 100) {
                throw new Error(`Expected 100 rendered messages, got ${window.document.querySelectorAll('#chat > .mes').length}`);
            }
        } finally {
            close();
        }
    });
    assert.ok(true);
    console.log('BaiBai bundled frontend: host imports, settings, history preservation and native floor-setting control passed. Native-device acceptance remains separate.');
} finally {
    await browser.close();
    server.close();
}
