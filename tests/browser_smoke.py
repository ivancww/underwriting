from pathlib import Path
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
handler = partial(SimpleHTTPRequestHandler, directory=str(root))
server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
try:
    with sync_playwright() as p:
        browser_path = os.environ.get('CHROMIUM_PATH')
        browser = p.chromium.launch(**({'executable_path': browser_path} if browser_path else {}), args=['--no-sandbox'])
        for width, height in [(375,812),(650,900),(651,900),(768,1024),(884,1104),(1000,900),(1001,900),(1024,768)]:
            page = browser.new_page(viewport={'width': width, 'height': height})
            page.route('https://script.google.com/macros/s/**/exec', lambda route: route.fulfill(status=200, content_type='application/json', body='{"success":false,"error":"UNAVAILABLE"}'))
            page.goto(base, wait_until='networkidle')
            assert page.get_by_text('選擇健康狀況').is_visible()
            assert page.get_by_role('link', name='← 返回 AVA').is_visible()
            page.get_by_text('疾病目錄及核保準則尚未完成來源核對，暫時未能進行評估。').wait_for(state='visible')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert page.evaluate('localStorage.length') == 0
            page.get_by_role('button', name='Admin', exact=True).click()
            assert page.get_by_text('管理功能尚未啟用。').is_visible()
            page.close()
        page = browser.new_page()
        page.goto(base + '?avaEntry=admin')
        assert page.get_by_text('未能驗證管理員授權。').is_visible()
        assert not page.locator('#age').count()
        page.close()
        page = browser.new_page(viewport={'width': 375, 'height': 812})
        page.goto(base + '?avaEntry=user')
        assert page.get_by_label('文字大小').is_visible()
        assert page.get_by_role('link', name='← 返回 AVA').is_visible()
        page.get_by_label('文字大小').select_option('large')
        page.get_by_role('button', name='預覽', exact=True).click()
        assert page.evaluate('document.documentElement.dataset.avaTextSize') == 'large'
        assert page.evaluate('localStorage.length') == 0
        page.once('dialog', lambda dialog: dialog.accept())
        page.get_by_role('button', name='取消', exact=True).click()
        assert page.evaluate('document.documentElement.dataset.avaTextSize') == 'standard'
        page.get_by_role('button', name='編輯版面').click()
        page.get_by_label('文字大小').select_option('large')
        page.get_by_label('編輯此頁標題').fill('健康狀況查閱')
        page.get_by_role('button', name='預覽', exact=True).click()
        assert page.get_by_role('heading', name='健康狀況查閱').is_visible()
        page.get_by_role('button', name='儲存到此裝置').click()
        assert page.evaluate("JSON.parse(localStorage.getItem('ava:underwriting:user-presentation:v1'))") == {'textSize':'large','directoryTitle':'健康狀況查閱'}
        assert page.evaluate('localStorage.length') == 1
        page.reload()
        assert page.evaluate('document.documentElement.dataset.avaTextSize') == 'large'
        page.goto(base+'?avaEntry=frontend')
        assert page.get_by_role('heading', name='健康狀況查閱').is_visible()
        assert page.get_by_role('button', name='編輯版面').count() == 0
        assert page.evaluate('document.documentElement.dataset.avaTextSize') == 'large'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.close()
        page = browser.new_page()
        page.add_init_script("Storage.prototype.setItem = function () {}; window.confirm = () => false;")
        page.goto(base + '?avaEntry=user')
        page.get_by_label('文字大小').select_option('large')
        page.get_by_role('button', name='取消', exact=True).click()
        assert page.get_by_label('文字大小').is_visible()
        page.get_by_role('button', name='預覽', exact=True).click()
        page.get_by_role('button', name='儲存到此裝置').click()
        assert page.get_by_text('暫時未能儲存到此裝置，可取消後繼續。').is_visible()
        assert page.get_by_role('button', name='儲存到此裝置').is_visible()
        page.close()
        page = browser.new_page(viewport={'width': 375, 'height': 812})
        page.add_init_script("""window.AvaUnderwritingService = {
          directory: async () => [{id:'d1',nameZh:'Synthetic A'},{id:'d2',nameZh:'Synthetic B'}],
          questions: async ids => [{id:'a',prompt:'Synthetic question',type:'choice',required:true,options:[{value:'yes',label:'Yes'},{value:'no',label:'No'}]}, {id:'b',prompt:'Synthetic date',type:'date',required:true,when:{op:'eq',field:'a',value:'yes'}}],
          evaluate: async payload => { window.submitted = payload; return {outcomes:[{category:'Synthetic',outcome:'個別核保評估'}]}; }
        };""")
        page.goto(base)
        page.get_by_label('Synthetic A').check(); page.get_by_label('Synthetic B').check()
        page.locator('#disease-form button').click()
        page.get_by_label('Synthetic question').select_option('yes')
        page.get_by_label('Synthetic date').fill('2024-02-29')
        page.get_by_label('Synthetic question').select_option('no')
        assert page.get_by_label('Synthetic date').count() == 0
        page.get_by_role('button', name='查看初步結果').click()
        assert page.get_by_text('需個別核保評估').is_visible()
        assert page.evaluate('window.submitted.diseaseIds') == ['d1','d2']
        assert page.evaluate('window.submitted.answers') == {'a':'no'}
        assert page.get_by_role('link', name='Medical').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.get_by_role('button', name='開始新評估').click()
        assert page.locator('#age').count() == 0
        assert page.locator('#question-list').inner_text() == ''
        page.close()
        browser.close()
        print('PASS: Chromium smoke checks at 8 emulated widths, back state, fail-closed Admin, User appearance preview/save/reopen, no health storage')
finally:
    server.shutdown()
