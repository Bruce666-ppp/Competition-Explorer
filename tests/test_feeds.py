import json
import unittest

import feeds


class Feeds(unittest.TestCase):
    def test_dates(self):
        self.assertEqual(feeds.period("Dec 03, 2026 - Jan 21, 2027"), ["2026-12-03", "2027-01-21"])
        self.assertEqual(feeds.period("Jan 01 - 07, 2027"), ["2027-01-01", "2027-01-07"])

    def test_update_and_cancellation(self):
        data = dict(sources=[], events=[], roles=[])
        def listing(status):
            return feeds.row('same','Test','https://example.org/','Test','attendee','network',
                             'ai','Test',status=status)
        feeds.merge(data,'hkust',[listing('open')]*2)
        self.assertEqual(len(data['events']),1)
        key = data['roles'][0]['id']
        feeds.merge(data,'hkust',[listing('cancelled')])
        self.assertEqual(data['events'][0]['state'],'cancelled')
        self.assertEqual(data['roles'][0]['id'],key)
        self.assertEqual(data['roles'][0]['status'],'closed')
        snapshot = json.dumps(data)
        broken = listing('open')
        broken[1]['start'] = 'bad'
        with self.assertRaises(ValueError):
            feeds.merge(data,'hkust',[broken])
        self.assertEqual(json.dumps(data),snapshot)
