"""Run against the built editor with three isolated browser profiles."""
import os
import re
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    server = subprocess.Popen(['node','scripts/team-server.mjs'], cwd=root, stdout=subprocess.PIPE,
                              text=True, env={**os.environ,'TAKI_TEAM_DATA':folder,'TAKI_TEAM_PORT':'0'})
    try:
        server.stdout.readline()
        owner_url = server.stdout.readline().strip()
        base = owner_url.split('/#')[0]
        browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
        errors = []
        def tab():
            page = browser.new_context(viewport={'width':1440,'height':950}).new_page()
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.set_default_timeout(15000)
            return page
        owner, editor, viewer = tab(), tab(), tab()
        owner.goto(owner_url)
        def invite(name, role):
            owner.get_by_label('Tên thành viên').fill(name)
            owner.get_by_label('Vai trò',exact=True).select_option(role)
            owner.get_by_role('button',name='Tạo liên kết mời').click()
            owner.get_by_role('button',name='Thu hồi quyền của '+name).wait_for()
            return owner.get_by_label('Liên kết mời',exact=True).input_value()
        editor.goto(invite('Mai','editor'))
        viewer.goto(invite('An','viewer'))
        for page in (owner,editor,viewer):
            expect(page).to_have_url(base+'/#/team')
        def activate(page, username, display=None):
            page.get_by_text('Đăng nhập bằng mật khẩu',exact=True).click()
            if display:
                page.get_by_label('Tên người duyệt').fill(display)
            page.get_by_label('Tên đăng nhập').fill(username)
            page.get_by_label('Mật khẩu',exact=True).fill('TAKI-test-password')
            page.get_by_role('button',name='Kích hoạt tài khoản').click()
            expect(page.get_by_text('@'+username,exact=True)).to_be_visible()
        activate(owner,'lan.team','Lan')
        activate(editor,'mai.team')
        editor.get_by_role('button',name='Đăng xuất').click()
        editor.get_by_label('Tên đăng nhập').fill('mai.team')
        editor.get_by_label('Mật khẩu',exact=True).fill('TAKI-test-password')
        editor.get_by_role('button',name='Đăng nhập',exact=True).click()
        expect(editor.get_by_text('@mai.team',exact=True)).to_be_visible()
        owner.get_by_label('Tên thiết kế mới').fill('Ấn phẩm hội thảo')
        owner.get_by_role('button',name='Tạo bản nháp').click()
        owner.wait_for_url('**/#/team/d/*')
        room = owner.url
        editor.goto(room)
        viewer.goto(room)
        def add(page,text):
            page.locator('.tk-rail').get_by_role('button',name='Văn bản',exact=True).click()
            page.get_by_role('button',name='Tiêu đề mới',exact=True).click()
            page.get_by_label('Nội dung',exact=True).fill(text)
        add(owner,'Chào chủ nhóm')
        add(editor,'Chào biên tập')
        for page in (owner,editor):
            for label in ['Chào chủ nhóm','Chào biên tập']:
                expect(page.locator('.page-stage')).to_contain_text(label)
        assert viewer.locator('.tk-rail').count()==0
        editor.locator('.tk-rail').get_by_role('button',name='Bình luận',exact=True).click()
        editor.get_by_role('button',name='Thêm bình luận').click()
        editor.locator('.page-stage').first.click(position={'x':45,'y':50})
        editor.locator('.comment-thread input').fill('Đổi màu tiêu đề nhé')
        editor.locator('.comment-thread input').press('Enter')
        expect(viewer.get_by_text('Đổi màu tiêu đề nhé',exact=False)).to_be_visible()
        expect(viewer.locator('article strong').filter(has_text='Mai')).to_be_visible()
        editor.get_by_role('button',name='Gửi duyệt').click()
        owner.get_by_role('button',name=re.compile('Duyệt bản')).click()
        viewer.get_by_role('link',name='← Kho nhóm').click()
        viewer.get_by_role('button',name='Dùng mẫu đã duyệt').click()
        viewer.wait_for_url('**/#/d/*')
        expect(viewer.locator('.page-stage')).to_contain_text('Chào biên tập')
        owner.get_by_role('link',name='← Kho nhóm').click()
        # Change project access while the editor has the document open.
        owner.get_by_role('button',name='Quyền và duyệt thiết kế').click()
        panel=owner.get_by_role('dialog',name='Quyền và duyệt thiết kế')
        expect(panel.get_by_text('Phê duyệt',exact=True)).to_be_visible()
        expect(panel.get_by_text(re.compile(r'Lan · Bản'))).to_be_visible()
        panel.get_by_label('Ai được mở thiết kế?').select_option('restricted')
        panel.get_by_label('Quyền của Mai').select_option('viewer')
        panel.get_by_label('Lấy bộ nhận diện trên máy').select_option(index=1)
        expect(panel.get_by_label('Màu cho phép')).not_to_have_value('')
        panel.get_by_label('Phông cho phép').fill('Phông thử nghiệm')
        panel.get_by_role('button',name='Lưu thiết lập').click()
        expect(panel.get_by_role('status')).to_contain_text('Đã lưu')
        expect(panel.get_by_text(re.compile(r'mục cần sửa$'))).to_be_visible()
        expect(editor.locator('.tk-rail')).to_have_count(0)
        expect(editor.get_by_label('Trang xem')).to_be_visible()
        viewer.goto(room)
        expect(viewer.get_by_role('status')).to_contain_text('Không tìm thấy')
        panel.get_by_label('Quyền của Mai').select_option('editor')
        panel.get_by_role('button',name='Lưu thiết lập').click()
        expect(editor.locator('.tk-rail')).to_be_visible()
        panel.get_by_role('button',name='Đóng',exact=True).click()
        editor.get_by_role('button',name='Gửi duyệt').click()
        owner.get_by_role('link',name='Mở thiết kế',exact=True).click()
        owner.get_by_role('button',name=re.compile('Duyệt bản')).click()
        expect(owner.get_by_role('alert')).to_contain_text('ngoài bộ nhận diện')
        owner.get_by_role('link',name='← Kho nhóm').click()
        def offline_write(route):
            if route.request.method == 'PUT':
                route.fulfill(status=503,content_type='application/json',body='{"error":"Offline QA"}')
            else:
                route.continue_()
        editor.route('**/api/team/rooms/*/file',offline_write)
        add(editor,'Chờ lưu trên máy')
        expect(editor.get_by_role('status')).to_contain_text('Chưa lưu')
        owner.get_by_role('button',name='Thu hồi quyền của Mai').click()
        editor.unroute('**/api/team/rooms/*/file',offline_write)
        expect(editor.get_by_role('status')).to_contain_text('thu hồi')
        with editor.expect_download() as saved:
            editor.get_by_role('button',name='Tải bản nháp về máy').click()
        assert saved.value.suggested_filename.endswith('.takidesign') and saved.value.path().stat().st_size>0
        print('PASS three browser profiles, shared layers, comment author, approval, local copy and revocation',flush=True)

        print('PASS named login, brand kit, review details, blocked approval, live downgrade and upgrade, private project access',flush=True)
        viewer.goto(base+'/#/home')
        viewer.get_by_role('link',name='Mẫu HyCanvas').click()
        expect(viewer.locator('.tk-heading')).to_contain_text('140 mẫu')
        viewer.get_by_label('Chủ đề khác').select_option('Giáo dục')
        expect(viewer.locator('.tk-heading')).not_to_contain_text('140 mẫu')
        viewer.get_by_label('Chủ đề khác').select_option('')
        viewer.locator('.browse-bar input').fill('Main Street Startup Pitch')
        viewer.locator('.tk-card[data-key="hycanvas:startup-pitch-deck"] .tk-card-main').click()
        viewer.get_by_role('button',name='Dùng mẫu này').click()
        viewer.wait_for_url('**/#/d/*')
        expect(viewer.locator('.page-stage').first).to_be_visible()
        expect(viewer.locator('.page-stage')).to_have_count(9)
        add(viewer,'Hội thảo TAKI')
        viewer.reload()
        expect(viewer.locator('.page-stage').first).to_contain_text(re.compile(r'Hội thảo\s*TAKI'))
        assert not errors,errors
        print('PASS HyCanvas gallery, filtering, nine editable pages, edit and reopen',flush=True)
        browser.close()
    finally:
        server.terminate()
        server.wait()
