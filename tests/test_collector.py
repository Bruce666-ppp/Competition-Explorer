"""Fictional responses are never copied to public/data.json."""
import copy
import json
import unittest
from unittest.mock import patch
import collector as c

class Collector(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(c.DATA.read_text('utf8'))

    def test_validation(self):
        c.validate(self.data)
        for field, bad in (('quote',''), ('event','bad'), ('url','http://internal'), ('fee',-1)):
            with self.subTest(field=field),self.assertRaises(ValueError):
                data = copy.deepcopy(self.data)
                data['roles'][0][field] = bad
                c.validate(data)

    def test_private(self):
        for v in ('http://example.com','https://127.0.0.1/','https://[::1]/','https://10.1.1.1/',
                  'https://169.254.169.254/','file:///tmp/test','https://user:pwd@example.org'):
            with self.subTest(url=v), self.assertRaises(ValueError):
                c.address(v)

    def test_redirect(self):
        with self.assertRaises(ValueError):
            c.request('https://example.org',5)

    def test_failure_keeps_cache(self):
        before = copy.deepcopy(self.data['roles'])
        with patch.object(c,'page',side_effect=ValueError('fictional failure')):
            self.assertEqual(c.refresh(self.data,'apple'),1)
        self.assertTrue(any(r.get('checkError') for r in self.data['roles']))
        for a,b in zip(before,self.data['roles']):
            self.assertEqual(a['verified'],b['verified'])
            self.assertEqual(a['status'],b['status'])
            self.assertEqual(a['quote'],b['quote'])
        self.assertEqual(next(s for s in self.data['sources'] if s['id']=='apple')['status'],'failed')

    def test_rule_candidates(self):
        samples=['Only students from University X may participate.', 'Undergraduate students only',
                 'Open to the public','Applicants must use Xcode or Swift Playgrounds',
                 'Finalists must attend in person','Previously developed projects are prohibited',
                 'Previously developed projects are accepted','Speaker applications are open',
                 'Speakers are selected by invitation only','Volunteer applications close on 2027-02-15',
                 'Participants must attend all workshop sessions',
                 'Paper submissions must contain original unpublished research.', '申请者须年满18岁']
        for sample in samples:
            with self.subTest(sample=sample):
                records=list(c.extract(sample))
                self.assertTrue(records and all(v['review'] for v in records))
        self.assertFalse(list(c.extract('Sponsored by Apple')))
        self.assertNotIn('axis',next(c.extract('Students only except staff')))

    def test_html_and_discovery(self):
        x=c.Text()
        x.feed('<script>alert(0)</script><p>Open to the public</p>')
        self.assertNotIn('alert',''.join(x.parts))
        with patch.object(c,'request',return_value='<a href="/2027/news/example/">Call for proposals</a>'), \
                patch.object(c,'page',return_value='Cohort 2-3\nsample GMT+8'):
            items=list(c.discover())
            self.assertEqual(len(items),2)
            self.assertTrue(all(v['status']=='unknown' for v in items))

    def test_edition_and_unique_leads(self):
        page='<a href="/2028/news/test/">FOSDEM 2028</a><a href="/events/pitch-test">Pitch</a>'
        with patch.object(c,'request',return_value=page*2),patch.object(c,'page',return_value=''):
            leads=list(c.validated_leads())
            self.assertEqual(len(leads),2)
            self.assertTrue(leads[0]['newEdition'])

    def test_dates_and_recovery(self):
        self.assertEqual(c.date_checks(dict(deadline='2027-02-04'),dict(start='2027-02-08'),'4 february 2027'),dict(deadline='date-present',start='review'))
        self.data['roles']=self.data['roles'][:1]
        before=self.data['roles'][0].copy()
        with patch.object(c,'page',side_effect=OSError('unavailable')):
            result=c.audit(self.data)['roles'][0]
        self.assertEqual(result['status'],before['status'])
        self.assertEqual(result['seen'],before['seen'])
        self.assertEqual(result['checkError'],'unavailable')
