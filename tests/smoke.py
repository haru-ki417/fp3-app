"""スマホ幅のブラウザーで開き、練習・範囲チェック・模擬試験（学科・実技）・まとめ・電卓・オフライン起動まで通るか確かめる。

使い方: pip install playwright && playwright install chromium
        python3 tests/smoke.py            （CHROME_PATH で使うブラウザーを指定できる）
"""
import functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
handler = functools.partial(Quiet, directory=ROOT)
server = socketserver.TCPServer(("127.0.0.1", 0), handler)
port = server.server_address[1]
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://localhost:{port}/"
SHOTS = os.environ.get("SHOTS")  # 指定するとスクリーンショットをそのフォルダーに保存

failed = []
def check(cond, msg):
    print(("  OK  " if cond else "  NG  ") + msg)
    if not cond: failed.append(msg)
def shot(page, name):
    if SHOTS: page.screenshot(path=os.path.join(SHOTS, name + ".png"))
KEYS = "Object.keys(JSON.parse(localStorage.getItem('fp3_v1')).st).length"

with sync_playwright() as p:
    opts = {"executable_path": os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}
    browser = p.chromium.launch(**opts)
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(url)
    check(page.locator(".fbox").count() == 6, "学習ホームに 6 分野が並ぶ")
    page.evaluate("navigator.serviceWorker.ready")
    time.sleep(1)
    shot(page, "home-light")

    page.click("text=○×10問")
    check(page.locator("#quiz .oxrow .choice").count() == 2, "○×問題は2択で横に並ぶ")
    check(page.locator("#quiz .choice >> nth=0").inner_text().startswith("○"), "○×は「適切」が左")
    shot(page, "ox")
    page.click("#quiz .choice >> nth=0")
    check(page.locator("#quiz .exp").count() == 1, "答えると解説が出る")
    for _ in range(9):
        page.click("#nx"); page.click("#quiz .choice >> nth=0")
    page.click("#nx")
    check(page.locator("#quiz .score").inner_text().endswith("/ 10"), "10 問解くと結果が出る")
    page.click("#quiz >> text=戻る")

    page.click("text=三択10問")
    check(page.locator("#quiz .choice").count() == 3, "三択問題は選択肢が3つ")
    page.click("#quiz >> text=やめる")

    page.click(".fbox >> nth=3 >> .fbtn >> nth=1")
    check("タックスプランニング" in page.locator("#quiz .meta").inner_text(), "分野別の計算ドリルが開く")
    shot(page, "calc-q")
    page.click("#quiz .choice >> nth=1")
    check(page.locator("#quiz .choice.ok").count() == 1, "計算ドリルで正解の選択肢が示される")

    page.click(".tab[data-v=home]")
    un_before = page.evaluate("cntUn(lists({}))")
    wr = page.evaluate("cntWr(lists({}))")
    check(wr > 0, "間違えた問題が数えられる")
    check(un_before == page.evaluate("Q.length+GENS.length") - page.evaluate("Object.keys(S.st).length+Object.keys(S.gp).length"), "未回答の数が解いた数と合う")
    page.click("#home .cnt >> nth=1")
    n = int(page.locator("#quiz .meta span >> nth=1").inner_text().split("/")[1])
    check(n == min(20, wr), f"間違いだけで {wr} 問（最大20）が出る")
    for i in range(n):
        page.click(f'#quiz .choice[data-i="{page.evaluate("set[idx].a")}"]'); page.click("#nx")
    check(page.evaluate("cntWr(lists({}))") == 0 if wr <= 20 else True, "正解すると間違えた問題から外れる")
    page.click("#quiz >> text=戻る")
    page.click(".fbox >> nth=0 >> .chip >> nth=0")
    check(page.locator("#quiz .meta").inner_text().startswith("ライフプランニング"), "分野ごとに未回答だけ解ける")
    page.click('#quiz .choice[data-i="0"]')
    page.click("#quiz >> text=やめる")
    check(page.evaluate("cntUn(lists({}))") == un_before - 1, "答えると未回答が減る")

    # チェック：計算問題と知識問題に印を付けて、それだけ解く
    page.click("#home >> text=計算10問")
    page.click("#quiz .mark")
    check(page.locator("#quiz .mark.on").count() == 1, "問題画面で ☆ を押すとチェックが付く")
    calc_q = page.locator("#quiz .qtext").inner_html()
    page.click("#quiz >> text=やめる")
    page.click("#home >> text=○×10問")
    page.click("#quiz .mark"); page.click("#quiz .mark"); page.click("#quiz .mark")
    check(page.evaluate("Object.keys(S.mk).length") == 2, "もう一度押すと外れる・付け直せる")
    page.click("#quiz >> text=やめる")
    page.click("#home .cnt >> nth=2")
    check(page.locator("#quiz .meta span >> nth=1").inner_text() == "1 / 2", "チェックした問題だけが出る")
    texts = []
    for i in range(2):
        texts.append(page.locator("#quiz .qtext").inner_html())
        page.click(f'#quiz .choice[data-i="{page.evaluate("set[idx].a")}"]'); page.click("#nx")
    check(calc_q in texts, "計算問題は同じ数値のまま出る")
    page.click("#quiz >> text=チェックを外す")
    check(page.evaluate("Object.keys(S.mk).length") == 0, "正解した問題のチェックをまとめて外せる")
    page.click("#quiz >> text=戻る")

    page.click(".tab[data-v=topics]")
    n_topics = page.locator(".trow").count()
    check(n_topics == page.evaluate("TOPICS.length"), f"範囲チェックに全項目（{n_topics}）が並ぶ")
    shot(page, "topics")
    page.click(".trow >> nth=4")
    check(page.locator("#topic h3", has_text="要点").count() == 1, "項目を開くと要点が出る")
    shot(page, "topic")
    page.click("#topic >> text=この項目を10問")
    page.click("#quiz .choice >> nth=0")
    check(page.locator("#quiz .exp").count() == 1, "項目別の練習で解ける")

    # 学科の模擬試験：60問。問1〜30が○×、問31〜60が三択
    page.click(".tab[data-v=mockhome]")
    page.click("text=学科（60問・90分）を始める")
    check(page.locator(".mhead").inner_text().startswith("学科 1/60"), "学科の模擬試験が 60 問で始まる")
    check(page.evaluate("S.cur.qs.slice(0,30).every(x=>mq(x).ox)&&S.cur.qs.slice(30).every(x=>!mq(x).ox)"), "前半30問が○×、後半30問が三択")
    check(page.evaluate("FIELDS.every(f=>S.cur.qs.filter(x=>mq(x).f===f.id).length===10)"), "各分野10問ずつ")
    check(page.locator("#mock .exp").count() == 0, "模擬試験の途中は解説を出さない")
    shot(page, "mock")
    for i in range(60):
        page.click("#mock .choice >> nth=0")
        if i < 59: page.click("text=次 →")
    page.reload()
    page.click(".tab[data-v=mockhome]")
    check(page.locator("text=続きから").count() == 1, "閉じても模擬試験の続きから再開できる")
    page.click("text=続きから")
    page.click("text=問題の一覧・提出")
    page.click("#msub"); page.click("#msub")
    check(page.locator("#mock .score").count() == 1 and page.locator("details.rev").count() == 60, "提出すると得点と 60 問の見直しが出る")
    check("/60点" in page.locator("#mock .score").inner_text(), "学科は60点満点")
    shot(page, "mock-result")
    page.click("details.rev >> nth=0")
    page.click("details.rev >> nth=0 >> .mark")
    check(page.evaluate("Object.keys(S.mk).length") == 1, "模擬試験の見直しからチェックできる")
    page.click("text=模試のページへ")
    check(page.locator(".trend i").count() == 1, "模擬試験の記録が残る")

    # 実技の模擬試験：20問・100点満点
    page.click("text=実技（資産設計提案業務）（20問・60分）を始める")
    check(page.locator(".mhead").inner_text().startswith("実技（資産設計提案業務） 1/20"), "実技の模擬試験が 20 問で始まる")
    check(page.evaluate("S.cur.qs.filter(x=>x.gen).length") >= 12, "実技は計算が中心")
    page.click("text=問題の一覧・提出")
    page.click("#msub"); page.click("#msub")
    check("/100点" in page.locator("#mock .score").inner_text(), "実技は100点満点")
    page.click("text=模試のページへ")
    check(page.locator(".trend i").count() == 2, "実技の記録も残る")

    page.click(".tab[data-v=formula]")
    shot(page, "summary")
    for i, name in enumerate(["所得税", "贈与・相続", "係数"]):
        page.click(f".subtabs button >> nth={i+1}")
        check(page.locator("#formula .qt").count() >= 1, f"まとめの「{name}」に表が出る")

    page.click(".fab")
    for k in ["(", "1", "+", "2", "%", ")", "^", "3", "×", "1", "0", "0", "=" ]:
        page.click(f'#calc [data-k="{k}"]')
    check(page.locator("#cres").inner_text() == "= 106.1208", "電卓で (1+2%)^3×100 が計算できる")
    page.click("#calc >> text=閉じる")

    page.click(".tab[data-v=home]")
    saved = page.evaluate(KEYS)
    check(saved > 0, "成績が端末に保存される")
    check("今日の復習（0問）" not in page.inner_text("#home"), "間違えた問題が今日の復習に入る")

    # 記録の引き継ぎ：コードを作る → 記録を消す → 読み込むと元に戻る
    page.click("text=記録の引き継ぎ・控え")
    page.click("#bk")
    code = page.input_value("#bkt")
    check(len(code) > 20, "記録の引き継ぎでコードが作れる")
    page.click("#backup >> text=← 学習へ")
    page.click("text=成績をリセット"); page.click("text=成績をリセット")
    check(page.evaluate(KEYS) == 0, "リセットで記録が消える")
    page.click("text=記録の引き継ぎ・控え")
    page.fill("#bkt", "こわれたコード")
    page.click("#rd")
    check("読み込めませんでした" in page.inner_text("#bkm"), "こわれたコードは読み込まない")
    page.fill("#bkt", code)
    page.click("#rd")
    check(page.evaluate(KEYS) == 0, "1 回押しただけでは記録を置き換えない")
    page.click("#rd")
    check(page.evaluate(KEYS) == saved, "コードを読み込むと記録が元に戻る")
    page.click(".tab[data-v=home]")

    ctx.set_offline(True)
    server.shutdown()
    page.reload()
    check(page.locator(".fbox").count() == 6, "オフラインでも開ける")
    page.click("text=計算10問")
    check(page.locator("#quiz .qtext").count() == 1, "オフラインでも計算ドリルが出る")

    check(not errors, "スクリプトのエラーがない" + (f": {errors}" if errors else ""))
    browser.close()

print("\n失敗 %d 件" % len(failed) if failed else "\nすべて OK")
sys.exit(1 if failed else 0)
