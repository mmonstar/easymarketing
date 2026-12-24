#!/usr/bin/env python3
"""대표님이 비밀값 두 개를 직접 넣는 창. 넣은 값은 화면에 보이지 않고, 맞는 값인지 확인한 것만 secret/ 폴더에 저장함.
   실행: python3 ~/services/gagenawa/server/key.py  (바꾸지 않을 값은 그냥 엔터)"""
import base64, getpass, json, os, re, urllib.request

DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'secret')


def token(s):
    """붙여 넣은 글(명령 전체여도 됨)에서 터널 토큰만 골라냄. 토큰은 계정(a)·터널(t)·비밀(s)이 든 JSON을 base64로 바꾼 글"""
    for raw in re.findall(r'eyJ[A-Za-z0-9+/]+', s):
        try:
            text = base64.b64decode(raw + 'A' * (-len(raw) % 4)).decode('latin-1')  # 뒤에 딸려 온 글자는 아래에서 버려짐
            v, end = json.JSONDecoder().raw_decode(text)
            if all(v.get(k) for k in 'ats'):
                return base64.b64encode(text[:end].encode('latin-1')).decode()
        except (ValueError, AttributeError):
            pass
    return ''


def admin(key):
    """관리페이지 비밀번호가 맞는지, 아무것도 바꾸지 않는 요청으로 확인"""
    body = json.dumps({'action': 'mapUpdate', 'key': key, 'id': '', 'map': ''}).encode()
    with urllib.request.urlopen('http://127.0.0.1:%s/api' % os.environ.get('PORT', '9201'), body, 40) as r:
        return json.load(r).get('error') == '상태 값 오류'


def save(name, value):
    path = os.path.join(DIR, name)
    with open(os.open(path + '.new', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), 'w') as f:
        f.write(value)
    os.replace(path + '.new', path)


def ask(name, title, check, wrong):
    while True:
        v = getpass.getpass('\n%s\n붙여넣고 엔터 (안 바꾸려면 그냥 엔터): ' % title).strip()
        if not v:
            print('→ 그대로 두었어요')
            return
        print('확인하는 중…')
        try:
            ok = check(v)
        except OSError:
            print('→ 지금 확인이 안 돼요. 저장하지 않았어요. 잠시 뒤 다시 해 주세요')
            return
        if ok:
            save(name, v if ok is True else ok)
            print('→ 맞아요. 저장했어요')
            return
        print('→ ' + wrong)


if __name__ == '__main__':
    try:
        ask('TUNNEL_TOKEN', '1) Cloudflare 토큰 (eyJ로 시작)', token, '토큰이 끝까지 복사되지 않았어요. 복사 단추로 다시 복사해 주세요')
        ask('ADMIN_KEY', '2) 가게나와 관리페이지 비밀번호', admin, '비밀번호가 맞지 않아요. 다시 넣어 주세요')
        print('\n끝났어요. 이 창은 닫으셔도 돼요')
    except (KeyboardInterrupt, EOFError):
        print('\n그만두었어요')
