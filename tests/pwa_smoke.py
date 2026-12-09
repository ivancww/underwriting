from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import os
import shutil
import time
from playwright.sync_api import sync_playwright

source = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as temporary:
    root = Path(temporary)
    for name in ['index.html', 'app.js', 'style.css', 'sw.js', 'manifest.webmanifest', 'assets', 'ui']:
        item = source / name
        shutil.copytree(item, root / name) if item.is_dir() else shutil.copy2(item, root / name)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as play:
            browser = play.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--no-sandbox'])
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
            page.goto(base + '?avaEntry=user')
            assert page.get_by_text('先了解你的基本資料').is_visible()
            assert page.get_by_text('此 App 暫不支援自訂銷售內容').is_visible()
            context.set_offline(False)
            cached = page.evaluate("async () => (await Promise.all((await caches.keys()).filter(k => k.startsWith('ava-underwriting-shell-')).map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat()")
            assert cached and all('/macros/' not in url and '/api' not in url for url in cached)
            old_loads = int(page.evaluate('sessionStorage.testLoads'))
            worker = root / 'sw.js'
            worker.write_text(worker.read_text().replace('ava-underwriting-shell-v1.0.0-2', 'ava-underwriting-shell-v1.0.0-test2'))
            os.utime(worker, None)
            page.evaluate('navigator.serviceWorker.ready.then(r => r.update())')
            page.wait_for_function('(oldLoads) => Number(sessionStorage.testLoads) > oldLoads', arg=old_loads, timeout=15000)
            page.wait_for_function("caches.keys().then(keys => keys.includes('ava-underwriting-shell-v1.0.0-test2'))")
            new_loads = int(page.evaluate('sessionStorage.testLoads'))
            page.evaluate("navigator.serviceWorker.dispatchEvent(new Event('controllerchange'))")
            page.wait_for_timeout(300)
            assert int(page.evaluate('sessionStorage.testLoads')) == new_loads
            keys = page.evaluate('caches.keys()')
            assert 'unrelated-app' in keys
            assert 'ava-underwriting-shell-v1.0.0-2' not in keys
            browser.close()
            print('PASS: offline static shell, scoped cache cleanup, forced app-shell update')
    finally:
        server.shutdown()
        server.server_close()
