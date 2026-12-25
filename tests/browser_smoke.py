"""Reproducible Chromium user journeys. Pass --screenshots to refresh the checked-in views."""
import argparse, json, os, subprocess, tempfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
checks=[]
def passed(label):
    checks.append(label); print("ok:",label,flush=True)
def exported(page,button,path):
    with page.expect_download() as job: page.locator(button).click()
    artifact=job.value
    assert artifact.failure() is None
    artifact.save_as(str(path));return path.read_text(encoding="utf-8")
def desktop(browser,url,tmp,capture):
    ctx=browser.new_context(viewport={"width":1440,"height":900},locale="en-US",accept_downloads=True)
    p=ctx.new_page();p.set_default_timeout(6000)
    errors,requests,failed=[],[],[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.on("request",lambda r: requests.append(r.url))
    p.on("response",lambda r: failed.append((r.status,r.url)) if r.status>=400 else None)
    loc=p.locator
    b=lambda name:p.get_by_role("button",name=name,exact=True)
    lb=lambda text:p.get_by_label(text,exact=True)
    p.goto(url);expect(loc(".node")).to_have_count(4);expect(loc("#edges path")).to_have_count(3)
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    passed("desktop/subpath boot: 4 tables, 3 links")
    loc(".table-item").filter(has_text="visits").click();expect(loc(".linked")).to_have_count(2)
    if capture:p.screenshot(path=str(ROOT/"docs/desktop.png"),full_page=True)
    b("References: stations").click();expect(loc(".inspect h2")).to_have_text("stations")
    passed("index selection and linked-table navigation")
    b("Rename table").click();loc("#modal-body input").fill("visits");loc("#submit").click()
    expect(loc("#modal-error")).to_contain_text("unique")
    loc("#modal-body input").fill("field_sites");loc("#submit").click()
    loc("#sql-tab").click();expect(loc("#sql-code")).to_contain_text('REFERENCES "field_sites" ("id")')
    sql=exported(p,"#download-sql",tmp/"schema.sql");assert 'CREATE TABLE "field_sites"' in sql
    passed("duplicate rejection, rename, regenerated references and real SQL download")
    loc("#diagram-tab").click();loc("#add-table").click();loc("#modal-body input").fill("samples");loc("#submit").click()
    expect(loc(".inspect h2")).to_have_text("samples");b("Add column").click()
    lb("Name").fill("site_id");lb("SQLite type").select_option("INTEGER");lb("References").select_option(label="field_sites.id")
    lb("Not nullable (NOT NULL)").uncheck();loc("#submit").click();expect(loc("#edges path")).to_have_count(4)
    b("Edit column: site_id").click();expect(lb("Not nullable (NOT NULL)")).not_to_be_checked()
    expect(lb("References")).to_have_value("stations/id");loc("#cancel").click()
    passed("new table with nullable FK, inspector editing")
    b("References: field_sites").click();b("Edit column: field_sites.id").click()
    lb("SQLite type").select_option("TEXT");loc("#submit").click();expect(loc("#modal-error")).to_contain_text("same type")
    loc("#cancel").click();passed("diagram-row editing, incompatible referenced type rejected")
    oldx=int(lb("X").input_value());hdr=loc('.node[data-table="stations"] .node-head');hdr.focus();p.keyboard.press("Enter");expect(hdr).to_be_focused()
    p.keyboard.press("ArrowRight");p.keyboard.press("Shift+ArrowRight");assert int(lb("X").input_value())==oldx+11
    lb("X").fill("130");lb("X").press("Tab");expect(lb("X")).to_have_value("130")
    rect=hdr.bounding_box();x,y=rect["x"]+rect["width"]/2,rect["y"]+rect["height"]/2
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+50,y+14,steps=6);p.mouse.up()
    dragx=int(lb("X").input_value());assert dragx>145,dragx
    loc("#undo").click();expect(lb("X")).to_have_value("130");loc("#redo").click();expect(lb("X")).to_have_value(str(dragx))
    loc("#plus").click();loc("#minus").click();loc("#fit").click();passed("drag, 1/10px keyboard move, coordinates, undo/redo and zoom")
    b("Delete table").click();loc("#cancel").click();expect(loc(".node")).to_have_count(5)
    b("Delete table").click();loc("#submit").click();expect(loc("#edges path")).to_have_count(2)
    loc("#undo").click();expect(loc("#edges path")).to_have_count(4)
    passed("cancel/confirm parent deletion, incoming link cleanup, undo")
    loc("#save").click();p.reload();expect(loc(".node")).to_have_count(5);expect(loc("#state-note")).to_contain_text("Opened")
    d=json.loads(exported(p,"#export",tmp/"draft.json"));assert d["name"]=="Field Atlas" and len(d["tables"])==5
    passed("explicit local save, reload, portable JSON download")
    loc("#rename-doc").click();b("Start a blank schema").click();loc("#submit").click()
    expect(loc("#empty")).to_be_visible();loc("#undo").click();expect(loc(".node")).to_have_count(5)
    def import_file(data):loc("#import-file").set_input_files({"name":"schema.json","mimeType":"application/json","buffer":data})
    import_file(b"{");expect(loc("#toast")).to_have_text("Invalid JSON.")
    import_file(b" " * 524289);expect(loc("#toast")).to_contain_text("512 KiB")
    d["name"]="<b>Edition</b>";import_file(json.dumps(d).encode());loc("#submit").click()
    expect(loc("#workspace-title")).to_have_text("<b>Edition</b>");expect(loc("#workspace-title b")).to_have_count(0)
    passed("blank/undo, invalid/oversize import, literal markup title")
    loc("#lang").click();expect(loc("#save")).to_have_text("Сохранить");import_file(b"{");expect(loc("#toast")).to_have_text("Некорректный JSON.")
    p.reload();expect(loc("#save")).to_have_text("Сохранить");expect(loc("#workspace-title")).to_have_text("Field Atlas")
    passed("RU switch and validation, language persistence, previous saved draft retained")
    loc("#rename-doc").click();b("Включить офлайн-режим").click()
    expect(loc("#toast")).to_contain_text("готовы",timeout=17000);loc("#cancel").click()
    p.wait_for_function("navigator.serviceWorker.controller !== null")
    keys=p.evaluate("async()=>Promise.all((await caches.keys()).map(async k=>(await (await caches.open(k)).keys()).map(q=>q.url)))")
    assert len(keys)==1 and len(keys[0])==8,keys
    assert all(urlparse(u).netloc==urlparse(url).netloc for u in keys[0]);ctx.set_offline(True)
    p.reload();expect(loc(".node")).to_have_count(5);loc("#sql-tab").click();expect(loc("#sql-code")).to_contain_text('CREATE TABLE "samples"')
    passed("opt-in static cache, actual offline reload and DDL view")
    assert not errors,errors;assert not failed,failed
    assert all(u.startswith("blob:") or urlparse(u).netloc==urlparse(url).netloc for u in requests),requests
    passed("no failed HTTP responses, JS exceptions or third-party requests")
    ctx.close()
def mobile(browser,url,capture):
    ctx=browser.new_context(viewport={"width":390,"height":844},locale="ru-RU",device_scale_factor=1,has_touch=True,is_mobile=True)
    p=ctx.new_page();p.set_default_timeout(6000);loc=p.locator;errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)));p.goto(url)
    expect(loc("#save")).to_have_text("Сохранить");expect(loc(".node")).to_have_count(4)
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if capture:p.screenshot(path=str(ROOT/"docs/mobile.png"),full_page=True)
    loc(".table-item").filter(has_text="readings").tap();expect(loc(".inspect h2")).to_have_text("readings")
    loc("#inspect-jump").tap();p.get_by_role("button",name="Изменить столбец: value",exact=True).tap()
    p.get_by_label("Имя",exact=True).fill("reading_value");loc("#submit").tap()
    expect(p.get_by_role("button",name="Изменить столбец: reading_value",exact=True)).to_be_visible()
    loc("#map-jump").tap();loc("#sql-tab").tap();expect(loc("#sql-code")).to_contain_text('"reading_value" REAL NOT NULL')
    loc("#diagram-tab").tap();loc("#fit").tap();assert int(loc("#zoom").inner_text()[:-1])<70
    passed("390×844 Russian touch: choose table, jump to inspector, edit, view SQL, fit")
    p.set_viewport_size({"width":320,"height":690});assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors,errors;passed("320px viewport, internally scrollable diagram, no viewport overflow");ctx.close()

def verify_empty_directory(browser, tmp, filename):
    # The source tree must not be able to mask a forgotten relative icon or other asset.
    import shutil
    solo=tmp/'standalone-only';solo.mkdir()
    dest=solo/filename;shutil.copyfile(tmp/filename,dest)
    assert list(solo.iterdir())==[dest]
    for locale in ['en-US','ru-RU']:
        c=browser.new_context(offline=True,locale=locale,is_mobile=True,has_touch=True,viewport={'width':320,'height':750})
        p=c.new_page();failures=[];badconsole=[];requests=[];errors=[]
        p.on('requestfailed',lambda r:failures.append((r.url,r.failure)))
        p.on('request',lambda r:requests.append(r.url))
        p.on('console',lambda m:badconsole.append(m.text) if m.type=='error' else None)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(dest.as_uri());expect(p.locator('header img').first).to_be_visible()
        assert p.locator('header img').first.evaluate("i=>i.complete && i.naturalWidth>0 && i.currentSrc.startsWith('data:image/svg+xml;base64,')")
        assert p.locator('link[rel=icon]').evaluate("e=>e.href.startsWith('data:image/svg+xml;base64,')")
        assert p.evaluate("document.documentElement.scrollWidth")<=320
        assert not failures and not errors and not badconsole,(failures,errors,badconsole)
        assert not [r for r in requests if r.startswith(('http:','https:')) or (r.startswith('file:') and r!=dest.as_uri())],requests
        c.close()

def portable(browser,tmp):
    dest=tmp/"SchemaCanvas.html"
    subprocess.run(["node","tools/build-portable.mjs",str(dest)],cwd=ROOT,check=True)
    ctx=browser.new_context(viewport={"width":1000,"height":700},locale="en-US",accept_downloads=True)
    p=ctx.new_page();p.set_default_timeout(6000);requests=[];errors=[]
    p.on("request",lambda r:requests.append(r.url));p.on("pageerror",lambda e: errors.append(str(e)))
    p.goto(dest.as_uri());expect(p.locator(".node")).to_have_count(4)
    p.locator("#add-table").click();p.get_by_label("Name",exact=True).fill("offline_events")
    p.locator("#submit").click();p.locator("#sql-tab").click()
    expect(p.locator("#sql-code")).to_contain_text('CREATE TABLE "offline_events"')
    d=json.loads(exported(p,"#export",tmp/"portable.json"));assert len(d["tables"])==5
    p.locator("#rename-doc").click();expect(p.get_by_role("button",name="Make available offline")).to_have_count(0)
    assert not errors,errors;assert not [u for u in requests if u.startswith(("https:","http:"))],requests
    passed("standalone HTML file opens without a server, creates a table and exports JSON without HTTP")
    ctx.close()
    verify_empty_directory(browser,tmp,"SchemaCanvas.html")

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--screenshots",action="store_true")
    parser.add_argument("--chromium",default=os.environ.get("CHROMIUM_BIN"),help="Optional Chromium executable.")
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as d:
        with subprocess.Popen(["node","server.mjs"],cwd=ROOT,env={**os.environ,"PORT":"0","BASE_PATH":"/apps/schemacanvas/"},stdout=subprocess.PIPE,text=True) as server:
            try:
                url=server.stdout.readline().strip().split(" ")[-1]
                with sync_playwright() as pw:
                    browser=pw.chromium.launch(executable_path=args.chromium or None)
                    try:desktop(browser,url,Path(d),args.screenshots);mobile(browser,url,args.screenshots);portable(browser,Path(d))
                    finally:browser.close()
            finally:server.terminate()
    print(f"{len(checks)} browser checks passed",flush=True)
if __name__=="__main__":main()
