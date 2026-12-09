import re
import unittest

from dossiers import field_details


class ConversationBriefTests(unittest.TestCase):
    def setUp(self):
        self.role = dict(kind='professional_role', organization='Example Institute',
                         role='Fellow', value='Fellow · Example Institute',
                         source='Official bio', as_of='2026-12-01', start_date='2020')
        self.fields = dict(structured_fields=[self.role],
                           conversation_brief_roles=[['Example Institute', 'Fellow']])
        self.themes = [dict(title='A conversation topic', source_ids=['sample:1'])]

    def test_reuses_reconciled_row_and_its_evidence(self):
        self.fields['structured_fields'].append(dict(self.role, source='Second source'))
        markup = field_details(self.fields, {}, self.themes)
        brief = markup.split('id="conversation-brief"', 1)[1].split('</section>', 1)[0]
        self.assertNotIn('Career highlights', brief)
        highlights = markup.split('class="fh-group brief-highlights"', 1)[1].split('</section>', 1)[0]
        self.assertEqual(highlights.count('<li>'), 1)
        self.assertIn('Started 2020', highlights)
        self.assertIn('href="#profile-topic-1"', brief)
        targets = re.findall(r'popovertarget="([^"]+)"', highlights)
        self.assertEqual(len(targets), 2)
        for target in targets:
            self.assertEqual(markup.count('id="'+target+'"'), 1)
        self.assertIn('<summary>All professional and personal details</summary>', markup)
        self.assertNotIn('<details open id="profile-facts"', markup)

    def test_reviewed_theme_prose_is_visible_in_the_brief(self):
        themes = [dict(title='Unreviewed', body='Unverified text', source_ids=[]),
                  dict(title='Topic label', source_ids=['example:1']),
                  dict(title='Shared study', body='They discussed A & B in the pilot.', source_ids=['example:2'])]
        brief = field_details(self.fields, {}, themes).split('id="conversation-brief"', 1)[1].split('</section>', 1)[0]
        self.assertIn('<p class="brief-summary">They discussed A &amp; B in the pilot.</p>', brief)
        self.assertIn('href="#profile-topic-3"', brief)
        self.assertNotIn('Unverified text', brief)

    def test_unselected_or_stale_role_does_not_generate_a_brief(self):
        for selection in ([], [['Example Institute', 'Director']]):
            self.fields['conversation_brief_roles'] = selection
            markup = field_details(self.fields)
            self.assertNotIn('id="conversation-brief"', markup)
            self.assertIn('id="profile-facts"', markup)

    def test_sourced_context_preserves_the_kind_of_location_or_connection(self):
        facts = self.fields['structured_fields']
        facts.extend([
            dict(kind='professional_base', value='Example City', source='Directory', as_of='2025-05-12'),
            dict(kind='early_connection', value='A research workshop', source='Reviewed correspondence',
                 as_of='2020-01-15', finding_id='example-finding'),
        ])
        markup = field_details(self.fields, {'example-finding': {'source_ids':['example-source']}})
        context = markup.split('<dl class="brief-context">', 1)[1].split('</dl>', 1)[0]
        self.assertIn('<dt>Professional base</dt><dd>Example City', context)
        self.assertIn('<dt>Early connection</dt><dd>A research workshop', context)
        self.assertNotIn('Introduced by', context)
        self.assertNotIn('Lives in', context)
        self.assertIn('href="#source-example-source"', markup)
        self.assertEqual(context.count('popovertarget='), 2)
