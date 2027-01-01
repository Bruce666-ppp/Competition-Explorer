"""Public evidence refresh and text import. Python 3.11+, standard library."""
import argparse
import html
import datetime as dt
import http.client
import ipaddress
import json
import re
import socket
import ssl
import sys
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib import parse, robotparser

DATA = Path(__file__).parent / 'public/data.json'
AGENT = 'OpportunityExplorer/1.0'
CACHE, LAST, ROBOTS = {}, {}, {}
ADAPTERS = {'fosdem': 'fosdem.org', 'apple': 'developer.apple.com',
            'hkstp': 'www.hkstp.org', 'mlh': 'fellowship.mlh.io'}
def stamp():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')

def check(value, why):
    if not value:
        raise ValueError(why)

def address(url):
    u = parse.urlsplit(url)
    check(u.scheme == 'https' and u.hostname and not u.username and not u.password
          and u.port in (443, None) and '\\' not in url and '%' not in u.hostname, 'public HTTPS only')
    answers = socket.getaddrinfo(u.hostname, 443, type=socket.SOCK_STREAM)
    for item in answers:
        ip = ipaddress.ip_address(item[4][0])
        check(ip.is_global and not ip.is_multicast and not getattr(ip, 'ipv4_mapped', None)
              and not getattr(ip, 'sixtofour', None) and not getattr(ip, 'teredo', None), 'non-public address')
    return u, answers[0][4][0]

def request(url, hops=0, policy=False):
    check(hops < 5, 'too many redirects')
    u, ip = address(url)
    host = u.hostname
    if host not in ROBOTS and not policy:
        rules = robotparser.RobotFileParser()
        raw = request(f'https://{host}/robots.txt', policy=True)
        rules.parse(raw.splitlines())
        ROBOTS[host] = rules
    delay = 2
    if not policy:
        rules = ROBOTS[host]
        check(rules.can_fetch(AGENT, url), 'robots disallow')
        delay = max(delay, rules.crawl_delay(AGENT) or 0)
        check(delay <= 20, 'long crawl delay; manual review')
    for attempt in range(2):
        time.sleep(max(0, LAST.get(host, 0) + delay - time.monotonic()))
        LAST[host] = time.monotonic()
        conn = http.client.HTTPSConnection(host, timeout=10, context=ssl.create_default_context())
        # Pin the validated peer, preserving TLS certificate and SNI checks.
        conn._create_connection = lambda *a, **kw: socket.create_connection((ip, 443), timeout=10)
        try:
            conn.request('GET', u.path + ('?' + u.query if u.query else '') or '/',
                         headers={'User-Agent': AGENT, 'Accept-Encoding': 'identity'})
            r = conn.getresponse()
            if r.status in (301, 302, 303, 307, 308):
                return request(parse.urljoin(url, r.getheader('Location')), hops+1, policy)
            if policy and r.status == 404:
                return ''
            if r.status in (502, 503, 504) and not attempt:
                continue
            check(r.status == 200, f'HTTP {r.status}')
            check(r.headers.get_content_type() in ('text/plain', 'text/html','application/xhtml+xml'), 'content type')
            chunks = bytearray()
            start = time.monotonic()
            while part := r.read(65536):
                chunks.extend(part)
                check(len(chunks) <= 3_000_000 and time.monotonic()-start < 18, 'response limit')
            return chunks.decode(r.headers.get_content_charset() or 'utf-8', 'replace')
        finally:
            conn.close()

class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts, self.skip = [], 0
    def handle_starttag(self, tag, attrs):
        if tag in ('script','style','noscript','svg'):
            self.skip += 1
        if tag in ('p','li','br','h1','h2','h3','tr','div'):
            self.parts.append('\n')
    def handle_endtag(self, tag):
        if tag in ('script','style','noscript','svg'):
            self.skip = max(0, self.skip-1)
    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)

def page(url):
    if url not in CACHE:
        parser = Text()
        parser.feed(request(url))
        CACHE[url] = '\n'.join(' '.join(s.split()) for s in ''.join(parser.parts).splitlines() if s.strip())
    return CACHE[url]

def extract(text):
    patterns = [
        ('formal','student','yes',r'students only|仅限在校生|僅限在校生'),
        ('formal','level','undergraduate',r'undergraduate students only|仅限本科生|僅限本科生'),
        ('formal','public','yes',r'open to the public|向公众开放|向公眾開放'),
        ('project','existing','no',r'previously developed projects are prohibited|禁止已有项目|僅限新作品'),
        ('project','existing','yes',r'previously developed projects are accepted|接受已有项目'),
        ('project','published','no',r'must contain original unpublished research'),
        ('practical','onsite','yes',r'must attend in person|必须到场|必須到場'),
        ('practical','allSessions','yes',r'must attend all workshop sessions')]
    for line in text.splitlines():
        if len(line) > 500:
            continue
        if re.search(r'\b(except|unless|not|optional|recommended|may also)\b|除外|建议|不必', line, re.I):
            yield dict(quote=line, review=True)
            continue
        for axis,key,value,pat in patterns:
            if re.search(pat,line,re.I):
                yield dict(axis=axis,key=key,value=value,quote=line,review=True)
        if m := re.search(r'only students from (.+?) may participate',line,re.I):
            yield dict(axis='formal',key='institution',value=m[1],quote=line,review=True)
        if m := re.search(r'(?:at least |年满)(\d{1,2})(?: years old|岁)',line,re.I):
            yield dict(axis='formal',key='age',op='gte',value=int(m[1]),quote=line,review=True)
        if re.search('must use Xcode or Swift Playgrounds?',line,re.I):
            yield dict(axis='practical',any=[dict(key=k,value='yes') for k in ('xcode','playground')],quote=line,review=True)
        for status,pat in [('invitation','speakers are selected by invitation only'),('open','speaker applications are open')]:
            if re.search(pat,line,re.I):
                yield dict(role='speaker',status=status,quote=line,review=True)
        if m := re.search(r'(?:deadline|close[sd]?|截止).*?(\d{4}-\d\d-\d\d)',line,re.I):
            yield dict(deadline=m[1],quote=line,review=True)

def validate(data):
    ids = {}
    for coll in ('sources','events','roles'):
        ids[coll] = set()
        for row in data[coll]:
            check(row['id'] and row['id'] not in ids[coll], 'duplicate id')
            ids[coll].add(row['id'])
            for k in ('url','apply','ref'):
                if k in row:
                    check(parse.urlsplit(row[k]).scheme == 'https' and parse.urlsplit(row[k]).hostname, k)
            if coll != 'sources':
                check(dt.datetime.fromisoformat(row['verified']).tzinfo, 'timestamp')
                for k in ('start','end','deadline','opens'):
                    if row.get(k):
                        val = dt.datetime.fromisoformat(row[k])
                        check(len(row[k]) == 10 or val.tzinfo, 'timezone')
            if coll == 'events':
                check(row['source'] in ids['sources'] and row['title'] and row['zone'], 'event')
            if coll == 'roles':
                check(row['event'] in ids['events'] and row['quote'].strip() and row['role'], 'role')
                check(row.get('fee',0) >= 0 and (not row.get('fee') or row.get('currency')), 'fee')
                for rule in row.get('rules',[]):
                    check(rule['axis'] in ('formal','practical','project') and any(k in rule for k in ('key','any','all','not')), 'rule')
    return data

def verify(role, host):
    def anchor(url, quote):
        check(parse.urlsplit(url).hostname == host, 'unexpected source')
        content = ' '.join(page(url).split())
        check(quote.casefold() in content.casefold(), 'evidence changed: '+quote[:32])
        if role['status'] == 'open':
            check(not re.search(r'(registration|submissions?|applications?) (?:is |are )?(?:now )?closed',content,re.I),'possible closure')
        return content
    body = anchor(role['url'],role['quote'])
    if role.get('note'):
        anchor(role.get('ref',role['url']),role['note'])
    for rule in role.get('rules',[]):
        if rule.get('quote'):
            anchor(rule.get('url',role['url']),rule['quote'])
    if host == 'www.hkstp.org':
        check('Cohort 27-24' in body, 'cohort changed')
    if host == 'developer.apple.com':
        check('2027' in body,'edition changed')
    return dict({k:v for k,v in role.items() if k!='checkError'},verified=stamp(),seen=stamp(),method='anchor')

def date_checks(role,event,body):
    """Conservative text comparison. Presence is not proof of field meaning."""
    result={}
    for key in ('opens','deadline','start','end'):
        value=role.get(key) or event.get(key)
        if not value:
            continue
        d=dt.date.fromisoformat(value[:10])
        names=[d.strftime('%B'),d.strftime('%b')]
        tokens=[value[:10],f'{d.year}年{d.month}月{d.day}日']
        for m in names:
            tokens += [f'{d.day} {m} {d.year}',f'{m} {d.day}, {d.year}',f'{m} {d.day} {d.year}']
        result[key]='date-present' if any(t.casefold() in body for t in tokens) else 'review'
    return result

def audit(data):
    """Check existing evidence without inventing replacement dates."""
    for r in data["roles"]:
        if not r.get("discovered"):
            r["discovered"]=r["verified"]
        try:
            body=" ".join(page(r["url"]).split()).casefold()
            check(r["quote"].casefold() in body,"passage changed")
            for rule in r.get("rules",[]):
                if rule.get("quote"):
                    evidence=" ".join(page(rule.get("url",r["url"])).split()).casefold()
                    check(rule["quote"].casefold() in evidence,"rule changed")
            event=next(e for e in data["events"] if e["id"]==r["event"])
            r["dateChecks"]=date_checks(r,event,body)
            r["seen"]=stamp()
            r.pop("checkError",None)
        except Exception as exc:
            r["checkError"]=str(exc)[:140]
        print(json.dumps(dict(id=r["id"],error=r.get("checkError"),seen=r.get("seen"),dates=r.get("dateChecks"))),flush=True)
    return data

def discover():
    """Find candidates without asserting that a deadline or role is still open."""
    origin = 'https://fosdem.org'
    news = request(origin+'/2027/news/')
    for path, title in re.findall(r'<a href="(/2027/news/[a-z0-9-]+/)">([^<]+)</a>', news):
        if re.search(r'call for|registration open',title,re.I):
            yield dict(source='fosdem', title=html.unescape(title.strip()), url=origin+path,
                       review=True, status='unknown', observed=stamp())
    url = 'https://www.hkstp.org/en/programmes/ideation'
    body = page(url)
    for m in re.finditer(r'(Cohort [0-9-]+)[^\n]*\n([^\n]+ GMT\+8)',body):
        yield dict(source='hkstp', title=m[1], quote=m[2], url=url, review=True,
                   status='unknown', observed=stamp())

    # Flag potential newer editions without changing the historical event.
    for path,title in re.findall(r'<a href="(/(?!2027/)20[0-9]{2}/[^"]*)">([^<]+)</a>',news):
        if int(path[1:5])>2027:
            yield dict(source="fosdem",title=html.unescape(title),url=origin+path,
                       review=True,status="unknown",observed=stamp(),newEdition=True)

    directory=request('https://ec.hkust.edu.hk/events')
    links=re.findall(r'href="(?:https://ec\.hkust\.edu\.hk)?(/events/[a-zA-Z0-9-]+)"',directory)
    for path in list(dict.fromkeys(links))[:40]:
        if not re.search(r'prize|contest|challenge|competition|hackathon|techathon|workshop|award|pitch|startup',path,re.I):
            continue
        yield dict(source='hkec',title=path.split('/')[-1].replace('-',' '),
                   url='https://ec.hkust.edu.hk'+path,review=True,status='unknown',observed=stamp())

def validated_leads():
    seen=set()
    for item in discover():
        link=parse.urlsplit(item['url'])
        check(link.scheme=='https' and link.hostname in ('ec.hkust.edu.hk','fosdem.org','www.hkstp.org')
              and item['title'].strip() and item['review'] and item['status']=='unknown','invalid candidate')
        key=(item['url'],item['title'].casefold())
        if key not in seen:
            seen.add(key)
            yield item

def refresh(data, only=None):
    failures = 0
    for source in data['sources']:
        sid = source['id']
        if sid not in ADAPTERS or (only and sid != only):
            continue
        events = {e['id'] for e in data['events'] if e['source']==sid}
        errors, count = [], 0
        source['attempt'] = stamp()
        for i, role in enumerate(data['roles']):
            if role['event'] not in events:
                continue
            try:
                data['roles'][i] = verify(role, ADAPTERS[sid])
                count += 1
            except Exception as exc:
                role['checkError']=str(exc)[:140]
                errors.append(role['id']+' '+str(exc)[:100])
        source.update(status=('partial' if count else 'failed') if errors else 'working', errors=errors)
        if count:
            source['success'] = stamp()
        failures += bool(errors)
        print(json.dumps(dict(source=sid,validated=count,errors=errors)),flush=True)
    return failures

if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--audit',action='store_true')
    cli.add_argument('--url')
    cli.add_argument('--discover',action='store_true')
    cli.add_argument('--refresh',action='store_true')
    cli.add_argument('--source',choices=ADAPTERS)
    cli.add_argument('--out',type=Path)
    args = cli.parse_args()
    if args.discover:
        for candidate in validated_leads():
            print(json.dumps(candidate,ensure_ascii=False),flush=True)
    elif args.url:
        body = page(args.url)
        result = dict(url=args.url,text=body,candidates=list(extract(body))[:100],review=True)
        payload = json.dumps(result,ensure_ascii=False,indent=2)
        if args.out:
            with args.out.open('x',encoding='utf8') as file:
                file.write(payload)
        else:
            print(payload)
    else:
        data = validate(json.loads(DATA.read_text('utf8')))
        if args.audit:
            check(args.out,'provide --out for review')
            args.out.write_text(json.dumps(validate(audit(data)),ensure_ascii=False,indent=2)+'\n','utf8')
        elif args.refresh:
            failures = refresh(data,args.source)
            target = args.out or DATA
            tmp = target.with_suffix('.tmp')
            tmp.write_text(json.dumps(validate(data),ensure_ascii=False,indent=2)+'\n','utf8')
            tmp.replace(target)
            sys.exit(int(bool(failures)))
        if not args.audit:
            print('Validated',len(data['roles']),'roles')
