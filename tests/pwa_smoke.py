from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import os
import json
import shutil
from subprocess import check_output
from playwright.sync_api import sync_playwright

# The default handler uses whole-second mtimes for cache validation, but
# staged revisions can intentionally be generated within the same second.
class RevisionHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        if 'If-Modified-Since' in self.headers:
            del self.headers['If-Modified-Since']
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

source = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as temporary:
    stage = Path(temporary)
    root, staged_source = stage / 'publishable-shell', stage / 'source'
    for name in ['index.html', 'app.js', 'style.css', 'sw.js', 'manifest.webmanifest', 'app-release.json', 'user-edit-capability.json', 'assets', 'ui']:
        item = source / name
        if not staged_source.exists():
            staged_source.mkdir()
        shutil.copytree(item, staged_source / name) if item.is_dir() else shutil.copy2(item, staged_source / name)
    def build():
        return check_output(['node', str(source / 'scripts/build_shell.mjs'), str(root), str(staged_source)], text=True).strip()
    original = build()
    assert build() == original
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(RevisionHandler, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as play:
            browser_path = os.environ.get('CHROMIUM_PATH')
            browser = play.chromium.launch(**({'executable_path': browser_path} if browser_path else {}), args=['--no-sandbox'])
            context = browser.new_context()
            page = context.new_page()
            page.add_init_script("sessionStorage.testLoads = String(Number(sessionStorage.testLoads || 0) + 1)")
            base = f'http://127.0.0.1:{server.server_port}/'
            page.goto(base)
            page.evaluate('navigator.serviceWorker.ready')
            page.reload()
            assert page.evaluate('!!navigator.serviceWorker.controller')
            page.evaluate("caches.open('unrelated-app')")
            context.set_offline(True)
            page.goto(base + '?avaEntry=frontend')
            assert page.get_by_text('選擇健康狀況').is_visible()
            context.set_offline(False)
            cached = page.evaluate("async () => (await Promise.all((await caches.keys()).filter(k => k.startsWith('ava-underwriting-shell-')).map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat()")
            assert cached and all('/macros/' not in url and '/api' not in url for url in cached)
            old_loads = int(page.evaluate('sessionStorage.testLoads'))
            css = staged_source / 'style.css'
            css.write_text(css.read_text() + '\n/* synthetic asset revision */\n')
            revised = build()
            assert revised != original
            page.evaluate('navigator.serviceWorker.ready.then(r => r.update())')
            for _ in range(150):
                if page.evaluate("navigator.serviceWorker.getRegistration().then(r => !!r.waiting)"): break
                page.wait_for_timeout(100)
            else: raise AssertionError("new worker did not wait")
            assert int(page.evaluate('sessionStorage.testLoads')) == old_loads
            page.evaluate("navigator.serviceWorker.ready.then(r => r.waiting.postMessage('ACTIVATE_PUBLISHED_SHELL'))")
            page.wait_for_function('(oldLoads) => Number(sessionStorage.testLoads) > oldLoads', arg=old_loads, timeout=15000)
            page.wait_for_function("(revision) => caches.keys().then(keys => keys.includes('ava-underwriting-shell-' + revision))", arg=revised)
            new_loads = int(page.evaluate('sessionStorage.testLoads'))
            page.evaluate("navigator.serviceWorker.dispatchEvent(new Event('controllerchange'))")
            page.wait_for_timeout(300)
            assert int(page.evaluate('sessionStorage.testLoads')) == new_loads
            keys = page.evaluate('caches.keys()')
            assert 'unrelated-app' in keys
            assert 'ava-underwriting-shell-' + original not in keys
            # Publish synthetic same-origin metadata; the repository manifest stays a draft.
            release_file = staged_source / 'app-release.json'
            manifest = json.loads(release_file.read_text())
            manifest['releases'][0]['published'] = True
            manifest['published'] = True
            manifest['publishedAt'] = manifest['releases'][0]['date']
            release_file.write_text(json.dumps(manifest))
            build()
            page.evaluate("window.dispatchEvent(new Event('online'))")
            page.wait_for_function("localStorage.getItem('ava:underwriting:observed-release') === '1.0.0'")
            assert page.get_by_role('dialog').count() == 0

            page.goto(base + '?avaEntry=user')
            page.get_by_label('文字大小').select_option('large')
            page.get_by_role('button', name='預覽', exact=True).click()
            assert page.evaluate("localStorage.getItem('ava:underwriting:user-presentation:v1')") is None

            manifest['version'] = '1.0.1'
            manifest['releaseId'] = 'underwriting@1.0.1'
            manifest['title'] = 'Synthetic update'
            manifest['changes'] = ['Synthetic change']
            manifest['releases'].append({'id': 'underwriting-v1.0.1', 'version': manifest['version'],
                                         'date': manifest['publishedAt'], 'title': manifest['title'],
                                         'changes': manifest['changes'], 'published': True})
            release_file.write_text(json.dumps(manifest))
            html = staged_source / 'index.html'
            html.write_text(html.read_text().replace('data-version="1.0.0">v1.0.0',
                                                       'data-version="1.0.1">v1.0.1'))
            build()
            page.evaluate("window.dispatchEvent(new Event('online'))")
            page.get_by_text('有新版本。請先儲存或取消版面設定。').wait_for(state='visible')
            assert page.get_by_role('dialog').count() == 0
            page.get_by_role('button', name='儲存到此裝置').click()
            page.get_by_role('heading', name='必須更新').wait_for(state='visible')
            page.get_by_role('button', name='立即更新').click()
            page.wait_for_function("document.querySelector('#app-version').dataset.version === '1.0.1'")
            page.get_by_role('heading', name='更新通知').wait_for(state='visible')
            assert page.evaluate('document.documentElement.dataset.avaTextSize') == 'large'
            page.get_by_role('button', name='了解，開始使用').click()
            page.reload()
            page.wait_for_load_state('networkidle')
            assert page.get_by_role('dialog').count() == 0
            page.get_by_role('button', name='更新紀錄').click()
            assert page.get_by_role('heading', name='更新紀錄').is_visible()
            assert page.get_by_text('Synthetic change').is_visible()
            browser.close()
            print('PASS: offline static shell, scoped cache cleanup, forced app-shell update')
    finally:
        server.shutdown()
        server.server_close()
