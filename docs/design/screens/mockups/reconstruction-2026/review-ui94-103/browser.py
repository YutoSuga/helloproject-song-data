from playwright.sync_api import sync_playwright
import shutil
pw = sync_playwright().start()
b = pw.chromium.launch(executable_path=shutil.which('chromium'))
p = b.new_page()
p.on('pageerror', lambda e: print('ERROR', e))
p.set_default_timeout(2500)
url = 'http://127.0.0.1:3000/docs/design/screens/mockups/reconstruction-2026/'

def go(w, v, h=840):
    p.set_viewport_size(dict(width=w, height=h))
    p.goto(url + '?view=' + v)
    p.wait_for_function("document.querySelector('#artist').value && (document.querySelector('#dashboard:not([hidden])') || document.querySelector('#list li') || document.querySelector('#more:not([hidden])'))")

def rect(s):
    return p.locator(s).evaluate_all('els=>els.map(e=>{let r=e.getBoundingClientRect();return [e.id||e.tagName,r.x+r.width/2,r.y,r.width,r.height,e.scrollHeight]})')
icons = '#menu svg,#pc-nav>a svg,.nav-parent svg:first-child'
import json
errors = []
p.on('pageerror', lambda e: errors.append(str(e)))
L = p.locator

def click(s):
    L(s).first.click()

def action(s):
    click('[data-action="' + s + '"]:visible')

def shot(n):
    p.screenshot(path='review-ui94-103/' + n + '.png')

def width():
    return max(0, p.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth'))

def y():
    return p.evaluate('scrollY')

def scroll(s):
    return L(s).evaluate('e=>e.scrollTop')

def centers():
    return [r[1] for r in rect(icons)]

def audit(w):
    out = {}
    for v in ['home', 'ranking', 'search', 'analysis&mode=all', 'analysis&tab=compare', 'more']:
        go(w, v, 640 if w == 320 else 850)
        out[v] = width()
        if w > 640:
            assert centers() == [33.5] * 6
        if w <= 640 and v != 'home':
            assert not L('#title').is_visible() or L('#title').bounding_box()['width'] <= 1
        if v == 'ranking':
            if w > 640:
                out['open'] = centers()
                click('#menu')
                out['closed'] = centers()
                assert out['closed'] == out['open'] == [33.5] * 6
                click('#menu')
                click('[data-pick]')
                L('[data-pick]').nth(1).click()
            else:
                assert not L('[data-pick]').count()
                click('#list a')
        elif v.startswith('analysis&tab'):
            a = L('.creator-cell')
            a.first.click()
            a.nth(1).click()
            if w <= 640:
                click('#apply-authors')
            assert L('.venn').is_visible()
        elif v in ['search', 'analysis&mode=all']:
            click('#list a')
        else:
            continue
        out[v + '-detail'] = width()
        out[v + '-inner'] = L('#detail').evaluate('e=>e.scrollWidth-e.clientWidth')
        if w <= 640 and 'tab' not in v:
            action('back')
    return out
if __name__ == '__main__':
    result = {}
    for w in [320, 390, 430, 640, 641, 1024, 1199, 1200, 1280, 1440, 1920]:
        result[w] = audit(w)
        print(w, {k: v for k, v in result[w].items() if v}, errors, flush=True)
    assert not errors
    assert all((v <= 0 for row in result.values() for k, v in row.items() if k not in ('open', 'closed')))
    json.dump(result, open('review-ui94-103/widths.json', 'w'), indent=2)

def back():
    action('back')

def cell(name):
    p.get_by_role('button', name=name, exact=True).first.click()

def chosen():
    return L('.chosen').all_text_contents()

def roundtrip(s):
    e = L(s)
    e.evaluate('e=>e.scrollIntoView({block:"center"})')
    pos = y()
    e.click()
    assert y() == 0
    back()
    assert y() == pos, (pos, y())
    print('restored', pos)
for w in (390, 1440):
    go(w, 'ranking')
    cards = L('#aggregate-counts').inner_text()
    for i, n in enumerate(['作家', '作詞家', '作曲家', '作詞作曲家', '編曲家']):
        action('role:' + str(i))
        assert n + 'ランキング' in L('#results-heading').inner_text()
        assert ('作詞・作曲の両方を担当した作家' if i == 3 else n) + 'ごとの曲数の合計' in L('#notes').inner_text()
        assert L('#aggregate-counts').inner_text() == cards
    action('role:3')
    L('#results-heading').evaluate('e=>e.scrollIntoView({block:"center"})') if w == 390 else None
    shot('ranking-' + str(w))
    if w == 390:
        click('#main .pane-toggle')
        action('role:0')
        assert not L('#list').is_visible()
        click('#main .pane-toggle')
        click('#cover')
        L('#list-period-year-from').fill('2020')
        p.keyboard.press('Tab')
        click('#filters .pane-toggle')
        roundtrip('#list li:nth-child(16) a')
        assert L('#cover').is_checked() and L('#list-period-year-from').input_value() == '2020' and (not L('#filters #artist').is_visible())
        click('#list a')
        assert L('#body details').count() >= 4
        shot('creator-sp')
        roundtrip('#body #provided li:first-child a:first-of-type')
        click('[data-action^="from:"]')
        assert len(chosen()) == 1 and L('#authors').is_visible()
    else:
        click('[data-pick]')
        L('[data-pick]').nth(1).click()
        v = L('#divider').get_attribute('aria-valuenow')
        L('#divider').press('ArrowRight')
        assert L('#divider').get_attribute('aria-valuenow') != v
        click('#comparison a')
        back()
        action('close')
    go(w, 'analysis&tab=compare', 640)
    action('kana:や')
    assert scroll('#list') > 0
    L('#artist').select_option('G00004')
    p.wait_for_timeout(400)
    if w == 390:
        assert L('#authors').is_visible()
        p.keyboard.press('Escape')
        assert L('#change-creators button').evaluate('e=>e===document.activeElement')
        action('pick-authors')
        assert L('#apply-authors').inner_text() == '閉じる'
    cell('ありぼぼ')
    cell('大久保薫')
    cell('大森祥子')
    assert 'ありぼぼ' in chosen()[0] and '大森祥子' in chosen()[1]
    click('.chosen button')
    assert len(chosen()) == 1 and '大森祥子' in chosen()[0]
    cell('大森祥子')
    assert not chosen()
    cell('ありぼぼ')
    count = L('.creator-cell').count()
    action('kana:や')
    assert count == L('.creator-cell').count()
    cell('山崎あおい')
    assert len(chosen()) == 2
    L('#query').fill('ありぼぼ')
    assert L('.creator-cell').count() == 1 and L('[data-action="kana:や"]').is_disabled()
    L('#query').fill('')
    action('kana:あ')
    shot('picker-' + str(w))
    if w == 390:
        assert p.evaluate('getComputedStyle(document.documentElement).overflow') == 'hidden'
        click('#apply-authors')
        assert p.evaluate('getComputedStyle(document.documentElement).overflow') != 'hidden'
        action('pick-authors')
        assert len(chosen()) == 2
        click('#authors header button')
    assert L('#comparison > section').count() == 4
    assert '0曲' in L('.venn button').nth(1).inner_text()
    L('.venn').evaluate('e=>e.scrollIntoView({block:"center"})')
    shot('venn-' + str(w))
    for i in range(3):
        L('.venn button').nth(i).press('Enter')
        assert L('#g' + str(i) + ' summary').evaluate('e=>document.activeElement===e')
    if w == 390:
        action('pick-authors')
    L('#artist').select_option('G00001')
    p.wait_for_timeout(400)
    assert len(chosen()) == 1 and '山崎あおい' in chosen()[0]
    assert all((t.split('● ')[1].split(' ×')[0] in L('#list').inner_text() for t in chosen()))
    go(w, 'analysis&mode=all')
    L('#pair-creator').fill('板垣祐介')
    click('[role=option]')
    assert '2作品' in L('#condition').inner_text() and L('#list').inner_text().count('19位') == 3
    shot('pairs-' + str(w))
    click('#list a')
    action('help')
    p.keyboard.press('Escape')
    back() if w == 390 else action('close')
    action('mode:directed')
    click('#include-self')
    click('#pair-lyrics')
    click('#pair-composition')
    print('actions', w, errors)
go(390, 'search')
L('#query').fill('の')
action('sort:old')
click('#filters .pane-toggle')
roundtrip('#list li:last-child a')
assert L('#query').input_value() == 'の'
go(390, 'analysis&mode=all')
click('#filters .pane-toggle')
roundtrip('#list li:nth-child(34) a')
go(390, 'home')
roundtrip('#top-creators li:first-child a')
roundtrip('#top-pairs li:first-child a.lab-count')
assert not errors, errors
go(320, 'analysis&tab=compare', 420)
action('kana:や')
assert scroll('#list') > 0
click('.creator-cell')
click('#apply-authors')
assert L('#detail').is_visible()
go(1440, 'analysis&tab=compare')
click('.creator-cell')
L('#detail').evaluate('e=>e.scrollTop=360')
action('kana:や')
assert scroll('#detail') == 360 and y() == 0
assert not errors
go(390, 'analysis&tab=compare')
click('.creator-cell')
assert L('#apply-authors').inner_text() == '作家詳細を表示'
click('#apply-authors')
assert L('#body details').count() >= 4
action('pick-authors')
click('.chosen button')
click('#apply-authors')
assert L('#change-creators p').is_visible()
go(1440, 'analysis&mode=all')
for artist in ['G00001','G00004','G00005']:
    L('#artist').select_option(artist)
    p.wait_for_timeout(450)
    for mode in ['directed','all']:
        action('mode:'+mode)
        L('#pair-creator').click()
        click('[role=option]')
        assert '共同制作実績' in L('#results-heading').inner_text()
        action('clear-picker')
        assert L('.pair-row').count()
assert not errors
b.close()
pw.stop()
