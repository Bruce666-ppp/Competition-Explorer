"""Scheduled public feeds. Only promote observed rows; keep the last good snapshot."""
import datetime as dt
import hashlib
import json
import re
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, urlsplit

from collector import DATA, Text, check, request, refresh, stamp, validate

FEEDS = {}


def feed(sid, name, url):
    def register(fn):
        FEEDS[sid] = (name, url, fn)
        return fn
    return register


def plain(markup):
    parser = Text()
    parser.feed(markup)
    return ' '.join(' '.join(parser.parts).split())


def public(url):
    u = urlsplit(url)
    return u.scheme == 'https' and u.hostname and not (u.username or u.password)


def row(identity, title, url, org, role, category, tags, quote, *,
        region='global', mode='unknown', venue='', start=None, end=None,
        track=None, status='unknown', **extra):
    check(public(url) and title.strip() and quote.strip(), 'missing evidence')
    for value in (title, org, venue, quote, track, extra.get('topics'), extra.get('target')):
        check(value is None or len(value) <= 500, 'oversized feed field')
    zone = 'Asia/Hong_Kong' if region == 'hk' else 'Asia/Shanghai' if region == 'sz' else 'unknown'
    event = dict(title=title.strip(), url=url, organizer=org, tags=tags.split(),
                 region=region, mode=mode, venue=venue, zone=zone, start=start, end=end)
    if status in ('cancelled', 'canceled') or re.search(r'\bcancell?ed\b|已取消|活动取消|活動取消', title, re.I):
        event['state'], status = 'cancelled', 'closed'
    entry = dict(role=role, category=category, track=track or category.title(), status=status,
                 quote=quote, url=url, method='feed', **extra)
    return identity, event, entry


def period(value):
    left, right = value.replace(',', '').split(' - ')
    if len(right.split()) == 2:
        right = left.split()[0] + ' ' + right
    if len(left.split()) == 2:
        left += ' ' + right.split()[-1]
    return [dt.datetime.strptime(s, '%b %d %Y').date().isoformat() for s in (left, right)]


@feed('devpost.com', 'Devpost', 'https://devpost.com/api/hackathons?status%5B%5D=open&per_page=50')
def devpost(url, body):
    for item in json.loads(body)['hackathons']:
        if item['displayed_location']['location'] != 'Online' or item['invite_only']:
            continue
        dates = item['submission_period_dates']
        opens, deadline = period(dates)
        themes = ', '.join(x['name'] for x in item['themes'])
        state = item['open_state']
        yield row(str(item['id']), item['title'], item['url'], item['organization_name'] or 'Devpost',
                  'competitor', 'competition', 'software' + (' ai' if 'AI' in themes else ''),
                  dates, mode='online', track='Hackathon', topics=themes, opens=opens,
                  deadline=deadline, apply=item['url'], status=state if state in
                  ('open', 'closed', 'cancelled', 'canceled') else 'unknown')


@feed('mlh-season', 'Major League Hacking · Season', 'https://mlh.io/events')
def mlh(url, body):
    props = json.loads(re.search(r'data-page="app" type="application/json">(.*?)</script>', body, re.S)[1])['props']
    for item in props['upcomingEvents']:
        link = item.get('websiteUrl') or ''
        if not public(link):
            continue
        info = item.get('customFields') or {}
        focus = ', '.join(info.get('hackathon_focus') or [])
        target = ', '.join(info.get('underserved_types') or [])
        mode = {'physical': 'offline', 'digital': 'online', 'hybrid': 'hybrid'}.get(item['formatType'], 'unknown')
        yield row(item['id'], item['name'], link, item.get('organizationName') or item['name'],
                  'competitor', 'competition', 'software' + (' hardware' if 'Hardware' in focus else ''),
                  item['dateRange'], start=item['startsAt'], end=item['endsAt'], venue=item['location'] or '',
                  mode=mode, region={'AMER':'na','APAC':'apac','EU':'eu'}.get(item['region'],'global'),
                  track='Hackathon', topics=focus or None, target=target or None,
                  status=item['status'] if item['status'] in ('cancelled','closed','open') else 'unknown')


@feed('dev-events', 'Developers.Events · CFP', 'https://developers.events/all-cfps.json')
def talks(url, body):
    today = stamp()[:10]
    for item in json.loads(body):
        conf, link = item['conf'], item['link']
        place = conf.get('location','')
        if not item.get('untilDate') or not public(link) or not conf.get('date'):
            continue
        def day(ms):
            return dt.datetime.fromtimestamp(ms/1000, dt.timezone.utc).date().isoformat()
        deadline = day(item['untilDate'])
        if deadline < today or deadline > day(conf['date'][0]) or 'platformcon-virtual-2027' in link:
            continue
        if place != 'Online' and not re.search('Hong Kong|Shenzhen|China', place):
            continue
        name = conf['name']
        yield row(link, name, link, name, 'speaker', 'speaking',
                  'software' + (' ai' if re.search(r'\bAI\b|agent', name, re.I) else ''),
                  item['until'], track='Call for speakers', apply=link, deadline=deadline,
                  mode='online' if place=='Online' else 'unknown', venue=place,
                  region='global' if place=='Online' else 'hk' if 'Hong Kong' in place else 'sz' if 'Shenzhen' in place else 'cn',
                  start=day(conf['date'][0]), end=day(conf['date'][-1]),
                  status=conf['status'] if conf.get('status') in ('open','closed','cancelled') else 'unknown')


@feed('hk-ai', 'HKSTP · AI for All', 'https://aiforall.hkstp.org/')
def workshops(url, body):
    for card in re.findall(r'<article class="card-h".*?</article>',body,re.S):
        date = re.search(r'data-end="([0-9-]+)"',card)[1]
        if date < stamp()[:10]:
            continue
        title = plain(re.search('<h3>(.*?)</h3>',card,re.S)[1])
        link = urljoin(url, re.search(r'class="cta" href="([\w.-]+\.html)"',card)[1])
        meta = [plain(m) for m in re.findall('<p>(.*?)</p>',card,re.S)]
        detail = request(link)
        registration = re.search(r'href="(https://[^"]+)"[^>]*>\s*<span>Register Now',detail)
        state = 'open' if registration else 'unknown'
        if re.search(r'registration closed|fully booked|sold out',plain(detail),re.I):
            state = 'closed'
        if re.search(r'event (?:has been |is )?cancelled',plain(detail),re.I):
            state = 'cancelled'
        meetup = 'meetup' in title.lower()
        yield row(link, title, link, 'HKSTP', 'attendee' if meetup else 'workshop',
                  'network' if meetup else 'learning', 'ai' + (' robotics hardware' if 'Robot' in title else ''),
                  meta[0], start=date, end=date, region='hk', venue=meta[1],
                  mode='online' if 'online' in meta[1].lower() else 'offline', target=meta[-1],
                  track=meta[2], apply=registration[1] if registration else None, status=state)


@feed('szcec','深圳会展中心','https://www.szcec.com/szcec/cn-schedule/zl/index.html')
def shenzhen(url, body):
    year = re.search(r'(20\d\d)年深圳会展中心展览计划表',body)[1]
    for tr in re.findall('<tr.*?</tr>',body,re.S):
        cells = [plain(x) for x in re.findall('<td.*?</td>',tr,re.S)]
        if len(cells)<3 or not cells[0].isdigit():
            continue
        title, dates = cells[1:3]
        if not re.search('电子|人工智能|机器人|设计|创新|物联网|智能制造|半导体|软件|科技|数字',title):
            continue
        days = [f'{year}-{int(m):02}-{int(d):02}' for m,d in re.findall(r'(\d+)月(\d+)日',dates)]
        if len(days)!=2 or days[-1]<stamp()[:10]:
            continue
        org = re.match('.*?(?:有限公司|协会|学会)',cells[3])
        yield row(year+title,title,url,org[0] if org else '深圳会展中心（排期）','attendee','network',
                  'hardware' + (' ai' if '人工智能' in title else '') + (' robotics' if '机器人' in title else ''),
                  dates,region='sz',mode='offline',venue='深圳会展中心（福田）',start=days[0],end=days[1],
                  track='展会观众 / Visitor',note='排期仅是预告，随时可调整，不构成要约。')


@feed('hkust', 'HKUST · University Event Calendar', 'https://calendar.hkust.edu.hk/events')
def hkust(url, body):
    seen = set()
    for card in re.findall('<div class="detail">(.*?)<div class="SDG"',body,re.S):
        match = re.search('<h2.*?href="(/events/[^"]+)"[^>]*>(.*?)</a>',card,re.S)
        if not match or match[1] in seen:
            continue
        seen.add(match[1])
        link, title = urljoin(url,match[1]), plain(match[2])
        if re.search('thesis|defense|examination|sports-weekly',title,re.I):
            continue
        kind = plain(card.split('<h2')[0])
        venues = [plain(x) for x in re.findall('<div class="venue">(.*?)</div>',card,re.S)]
        dates = plain(re.search('<div class="date">(.*?)</div>',card,re.S)[1])
        if not re.fullmatch(r'\d+ [A-Za-z]+ 20\d\d(?: to \d+ [A-Za-z]+ 20\d\d)?',dates):
            continue
        days = [dt.datetime.strptime(d,'%d %B %Y').date().isoformat() for d in dates.split(' to ')]
        if days[-1] < stamp()[:10]:
            continue
        tags, extra = 'research', {}
        if 'Call for Proposals' in title:
            role, category = 'author', 'call'
            if 'li-ning' in link:
                quote = 'All full-time academic staff at HKUST Clear Water Bay campus are eligible to apply.'
                text = plain(request(link))
                check(quote in text and 'Application Deadline: 31 January 2027' in text, 'grant terms changed')
                extra.update(status='open',deadline='2027-01-31',note=quote,apply=link,review=True,
                             requirements='Cross-faculty collaboration required; application form and CVs by email.')
        elif 'YDC Dare' in title:
            text = plain(request(link))
            check('29 January 2027 (Friday) by 5:00pm' in text and '2 to 4 member(s)' in text,'YDC terms changed')
            role, category, tags = 'competitor','competition','startup business'
            extra.update(status='open',deadline='2027-01-29T17:00:00+08:00',review=True,
                         apply='https://daretochange.ydc.org.hk/DareToChange/RegistrationForCompetition.aspx',
                         requirements='Hong Kong full-time tertiary students or 2026 graduates; student-led teams of 2–4. Project restrictions apply.')
        elif title == 'OPC BUILD Program':
            form='https://hkstp.wufoo.com/forms/opc-build-programme/'
            check(form in body or form in request(link),'OPC form changed')
            role,category,tags='founder','startup','startup ai'
            extra.update(apply=form,track='Solo founders',requirements='Different cohorts by industry. Check availability on the application form.')
        elif 'Competition' in kind:
            role,category,tags='competitor','competition','startup' if '创业' in title else 'research'
        elif re.search('Seminar|Conference|Workshop|Forum',kind):
            role,category=('workshop','learning') if 'Workshop' in kind else ('attendee','academic')
            if 'Agentic AI' in title:
                tags += ' ai agent robotics'
            extra.update(start=days[0],end=days[-1])
        else:
            continue
        org = re.sub('.*on behalf of |^Organized by ','',venues[0]) if venues else ''
        venue = venues[-1] if len(venues)>1 else ''
        yield row(link,title,link,org or 'HKUST',role,category,tags,dates,region='hk',
                  mode='online' if re.search('online|zoom',venue,re.I) else 'offline' if venue else 'unknown',
                  venue=venue,**extra)


def evidence(body, *anchors):
    text = plain(body)
    for phrase in anchors:
        check(phrase in text,'evidence changed: '+phrase[:40])
    return text


@feed('gba-hci','Greater Bay ACM SIGCHI Chapter','https://gbahci.com/prechi2027/')
def prechi(url,body):
    phrase='Hong Kong (The Hong Kong Polytechnic University)'
    text=evidence(body,phrase,'Pre-CHI 2027')
    yield row('2027','GBA Pre-CHI 2027 · 粤港澳大湾区 CHI 会前论坛',url,'Greater Bay ACM SIGCHI Chapter',
              'attendee','network','hci ux design research',phrase,region='hk',venue='PolyU',
              note='Dates To Be Announced (TBD)' if 'Dates To Be Announced (TBD)' in text else None)


@feed('szpu','深圳职业技术大学','https://www.szpu.edu.cn/info/1392/24134.htm')
def camp(url,body):
    phrase='即日起至 1月 18 日'
    evidence(body,phrase,'2027年1月21日-1月24日','培训费 3000 元','不含在校学生','NVIDIA Isaac')
    yield row('isaac27','NVIDIA Isaac 的机器人开发实战营',url,'深圳职业技术大学','workshop','learning',
              'ai robotics hardware software',phrase,region='sz',venue='深圳职业技术大学',mode='offline',
              start='2027-01-21',end='2027-01-24',status='open',deadline='2027-01-18',apply=url,
              fee=3000,currency='CNY',review=True,requirements='教育系统相关教师、管理与研发人员，限60人，邮件报名，食宿交通细则见通知。',
              rules=[dict(axis='formal',key='student',value='no',quote='不含在校学生')])


@feed('robotech','ROBOTECH Asia','https://www.robotechasia.com/zh-cn/about/zhgl.html')
def robotics(url,body):
    quote='2027.10.27-29 | 深圳国际会展中心（宝安）'
    evidence(body,quote,'智能机器人博览会')
    yield row('2027','ROBOTECH 2027 智能机器人博览会',url,'励展（深圳）展览有限公司','attendee','network',
              'ai robotics hardware',quote,region='sz',venue='深圳国际会展中心（宝安）',mode='offline',
              start='2027-10-27',end='2027-10-29')


@feed('iote','IOTE 深圳国际物联网展','https://www.iotexpo.com.cn/sz/HTMLIntro')
def iote(url,body):
    quote='2027年9月1-3日 深圳国际会展中心（宝安）'
    evidence(body,quote,'观众报名','展商服务')
    for role,category,track in [('attendee','network','观众报名'),('exhibitor','showcase','展商服务')]:
        yield row('2027','IOTE 2027 深圳国际物联网展',url,'IOTE',role,category,
                  'ai hardware embedded electronics',quote,region='sz',venue='深圳国际会展中心（宝安）',
                  mode='offline',start='2027-09-01',end='2027-09-03',track=track,apply=url)


@feed('gsoc','Google Summer of Code','https://developers.google.com/open-source/gsoc/timeline')
def gsoc(url,body):
    quote='March 15 - 18:00 UTC GSoC contributor application period begins'
    evidence(body,'2027 Timeline',quote,'March 30 - 18:00 UTC GSoC contributor application deadline')
    ref='https://developers.google.com/open-source/gsoc/faq'
    evidence(request(ref),'must be at least 18 years old')
    yield row('2027','Google Summer of Code 2027',url,'Google','author','fellowship','oss software',quote,
              mode='online',track='Open source contributor',status='open',opens='2027-03-15T18:00:00Z',
              deadline='2027-03-30T18:00:00Z',apply='https://summerofcode.withgoogle.com/',ref=ref,
              review=True,requirements='Newcomers to open source. Residency and prior participation restrictions apply.',
              rules=[dict(axis='formal',key='age',op='gte',value=18,quote='must be at least 18 years old',url=ref)])


@feed('icml','International Conference on Machine Learning','https://icml.cc/Conferences/2027/CallForPapers')
def icml(url,body):
    quote='Abstract submission deadline: January 14, 2027 11:59 PM AOE'
    evidence(body,quote,'Submission site opens: January 8, 2027','Full paper submission deadline: January 22, 2027','submission fee of $20')
    yield row('2027','ICML 2027 · International Conference on Machine Learning',url,'ICML','author','academic',
              'ai ml research',quote,venue='Rio de Janeiro, Brazil',mode='offline',start='2027-07-31',end='2027-08-06',
              track='Abstract + full paper',status='open',opens='2027-01-08',deadline='2027-01-14T23:59:00-12:00',
              fee=20,currency='USD',note='Full paper submission deadline: January 22, 2027 11:59 PM AOE',
              requirements='OpenReview account required. Submission fee waivers available.',
              apply='https://openreview.net/group?id=ICML.cc/2027/Conference')


@feed('un-design','un Design Award','https://www.undesignawards.com/about/index.html')
def design(url,body):
    quote='May 25 Extended Final Deadline Professional: $299 Student: $99'
    evidence(body,quote,'February 28 Early Bird Deadline Professional: $239 Student: $59')
    evidence(request('https://www.undesignawards.com/'),'un Design Award 2027-Season 1')
    yield row('2027-1','un Design Award 2027 · Season 1',url,'un Design Award','competitor','competition',
              'design industrial product',quote,status='open',deadline='2027-05-25',
              note='February 28 Early Bird Deadline Professional: $239 Student: $59',
              apply='https://www.undesignawards.com/entry/index.html')


@feed('chi','ACM SIGCHI','https://chi2027.acm.org/')
def chi(url,body):
    evidence(body,'CHI 2027','Posters Jan. 21, 2027 Submission Due')
    for slug,role,category,track in [('2026/11/07/call-for-svs/','volunteer','volunteer','Student Volunteers'),
                                     ('2026/11/07/sv-t-shirt-design-competition/','competitor','call','SV T-Shirt Design')]:
        link=url+slug
        sv=role=='volunteer'
        quote='will close on February 1st, 2027 AoE' if sv else 'January 15th, 2027 (AoE)'
        evidence(request(link),quote)
        yield row('chi27','ACM CHI 2027',link,'ACM SIGCHI',role,category,'hci design',quote,
                  track=track,status='open',review=True,mode='offline' if sv else 'online',
                  requirements='Student status at some point between May 2026 and May 2027; lottery.' if sv else 'Student designs, PDF/JPG/PNG up to 10 MB.',
                  apply='https://new.chisv.org/' if sv else 'https://forms.gle/v5j4C1XZ7rvcHhY58',
                  deadline=('2027-02-01' if sv else '2027-01-15')+'T23:59:59-12:00')


def fetch(sid):
    _,url,adapter=FEEDS[sid]
    rows=list(adapter(url,request(url)))
    check(rows,'no matching records; retained previous snapshot')
    return rows


def merge(data,sid,rows):
    sources = {s['id']:s for s in data['sources']}
    events = {e['id']:e for e in data['events']}
    roles = {r['id']:r for r in data['roles']}
    now = stamp()
    name,url,_ = FEEDS[sid]
    source = sources.get(sid,dict(id=sid))
    pending, entries = {}, {}
    for identity,event,role in rows:
        eid = sid+'-'+hashlib.sha256(identity.encode()).hexdigest()[:16]
        if role.get('apply'):
            check(public(role['apply']), 'invalid application link')
        if event.get('start') and event.get('end'):
            check(event['start'] <= event['end'], 'invalid date range')
        if sid=='chi':
            eid='chi27'
            role.update(mode=event['mode'])
        else:
            pending[eid]=dict(event,id=eid,source=sid,verified=now)
        rid=eid+'-'+role['role']
        entries[rid]=dict(role,id=rid,event=eid,verified=now)
    def clean(items):
        return [{k:v for k,v in x.items() if v is not None} for x in items.values()]
    source=dict(source,name=name,url=url,status='working',attempt=now,success=now,errors=[])
    candidate=dict(data,sources=list({**sources,sid:source}.values()),
                   events=clean({**events,**pending}),roles=clean({**roles,**entries}))
    validate(candidate)
    data.update(candidate)
    return len(entries)


def check_chi(data):
    source=next(s for s in data['sources'] if s['id']=='chi')
    for r in data['roles']:
        if not r['id'].startswith('chi27-') or r.get('method')=='feed':
            continue
        try:
            body=request(r['url'])
            if r['role']=='workshop':
                evidence(body,'each workshop can set its own date')
                r.update(note='Around Thursday, February 11, 2027: participant submissions due (each workshop can set its own date)')
            else:
                quote='submission deadline 21 January 2027, Anywhere on Earth'
                evidence(body,quote,'Online submission: PCS Submission System')
                check(r['apply'] in body,'PCS link missing')
                r.update(quote=quote,status='open')
                if r['role']=='competitor':
                    r.pop('note',None)
            r.update(verified=stamp(),method='anchor')
        except Exception as exc:
            source.update(status='partial')
            source.setdefault('errors',[]).append(r['id']+' '+str(exc)[:90])


def run(data):
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures={sid:pool.submit(fetch,sid) for sid in FEEDS}
        refresh(data)
        total=0
        for sid,job in futures.items():
            try:
                count=merge(data,sid,job.result())
                total+=count
                print(sid,count,flush=True)
            except Exception as exc:
                print(sid,'retained:',str(exc)[:120],flush=True)
                for source in data['sources']:
                    if source['id']==sid:
                        source.update(attempt=stamp(),status='failed',errors=[str(exc)[:120] or 'fetch failed'])
    check(total,'No discovery feeds succeeded')
    check_chi(data)
    # Only expire old generated records with explicit dates, never on a fetch failure.
    old=(dt.date.today()-dt.timedelta(days=90)).isoformat()
    events={e['id']:e for e in data['events']}
    healthy={s['id'] for s in data['sources'] if s['status']=='working'}
    def expired(r):
        e=events[r['event']]
        return (r.get('method')=='feed' and e['source'] in healthy
                and (e.get('end') or r.get('deadline') or '9999')[:10]<old)
    data['roles']=[r for r in data['roles'] if not expired(r)]
    used={r['event'] for r in data['roles']}
    data['events']=[e for e in data['events'] if e['id'] in used]
    return validate(data)


if __name__=='__main__':
    data=run(json.loads(DATA.read_text('utf8')))
    tmp=DATA.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n','utf8')
    tmp.replace(DATA)
    print('events',len(data['events']),'roles',len(data['roles']))
