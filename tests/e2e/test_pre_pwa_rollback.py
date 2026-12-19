"""Verify production rollback to the actual ASTRA release before Companion."""
import io
import json
import shutil
import subprocess
import tarfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
PRE_PWA_RELEASE = 'cca95908834a33eaa1b6cfa68ab5e816033d1083'


class ReleaseHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, release, **kwargs):
        super().__init__(*args, directory=release['directory'], **kwargs)

    def log_message(self, *args):
        pass

    def do_GET(self):
        # Switching archived trees can move file mtimes backwards. Serve full
        # bodies for validation instead of allowing a false mtime-based 304.
        del self.headers['If-Modified-Since']
        super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'max-age=600')
        super().end_headers()


def activate_rollback_worker(context, page):
    page.wait_for_function(
        'navigator.serviceWorker.getRegistration().then(reg => !!reg?.waiting)'
    )
    worker = next(
        worker for worker in reversed(context.service_workers)
        if worker.evaluate('typeof self.ASTRA_PRECACHE === "undefined"')
    )
    page.close()
    # Avoid reopening a controlled tab before the waiting worker activates.
    assert worker.evaluate("""async () => {
        const deadline = Date.now() + 15_000;
        while (Date.now() < deadline) {
            const {waiting, active} = self.registration;
            if (!waiting && active?.state === 'activated') return true;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        return false;
    }""")


def check_rollback(previous):
    release = {'directory': ROOT}
    handler = partial(ReleaseHandler, release=release)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        origin = f'http://127.0.0.1:{server.server_port}'
        url = origin + '/'
        app_cache_prefix = 'astra-companion:' + origin + ':'
        storage_key = 'astra.companion.v1'
        foreign_cache = 'unrelated-cache'
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch()
                context = browser.new_context()
                page = context.new_page()
                page.goto(url)
                ready = page.get_by_text('오프라인 콘텐츠 준비 완료 · v2.7.0', exact=True)
                expect(ready).to_be_visible(timeout=30_000)
                favorite = page.locator('.companion-card button').first
                favorite.click()
                personalization = page.evaluate('key => localStorage.getItem(key)', storage_key)
                assert json.loads(personalization)['favorites'] == ['marie']
                page.evaluate('name => caches.open(name).then(() => true)', foreign_cache)

                # A raw revert leaves the existing browser on Companion.
                release['directory'] = previous
                assert context.request.get(url + 'sw.js').status == 404
                assert page.evaluate("""async () => {
                    const registration = await navigator.serviceWorker.getRegistration();
                    try { await registration.update(); } catch (_) { return true; }
                    return false;
                }""")
                page.reload()
                expect(ready).to_be_visible()

                # Publish the rollback worker at the original registration URL.
                shutil.copyfile(ROOT / 'tools/rollback-sw.js', previous / 'sw.js')
                page.evaluate('navigator.serviceWorker.getRegistration().then(reg => reg.update())')
                expect(ready).to_be_visible()
                activate_rollback_worker(context, page)
                page = context.new_page()
                page.goto(url)
                page.wait_for_function(
                    'prefix => caches.keys().then(keys => !keys.some(key => key.startsWith(prefix)))',
                    arg=app_cache_prefix,
                )

                for path in ('', 'en/', 'ja/'):
                    response = page.goto(url + path)
                    assert response.status == 200 and response.from_service_worker
                    expect(page.locator('#my-universe')).to_have_count(0)
                    expect(page.locator('.realm-card')).to_have_count(6)
                assert page.evaluate('name => caches.has(name)', foreign_cache)
                assert page.evaluate('key => localStorage.getItem(key)', storage_key) == personalization

                fresh_context = browser.new_context()
                fresh_page = fresh_context.new_page()
                fresh_response = fresh_page.goto(url)
                assert not fresh_response.from_service_worker
                assert not fresh_page.evaluate('navigator.serviceWorker.getRegistration().then(Boolean)')
                fresh_context.close()

                release['directory'] = ROOT
                page.evaluate('navigator.serviceWorker.getRegistration().then(reg => reg.update())')
                page.close()
                page = context.new_page()
                page.goto(url)
                expect(page.locator('.companion-card button').first).to_have_attribute('aria-pressed', 'true')
                browser.close()
        finally:
            server.shutdown()


if __name__ == '__main__':
    archive = subprocess.check_output(['git', 'archive', PRE_PWA_RELEASE], cwd=ROOT)
    with TemporaryDirectory() as directory:
        with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
            tar.extractall(directory, filter='data')
        check_rollback(Path(directory))
    print('PASS Companion rollback to v2.2.0 and redeployment with preserved personalization')
