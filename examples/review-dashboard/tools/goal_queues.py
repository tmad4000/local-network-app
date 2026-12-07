"""Short routes from Goals into the existing source and decision view."""
from html import escape
from urllib.parse import urlencode

def review_queues(leads):
    safe = [r for r in leads if not r.get('confidential_status_check_required')]
    sections = []
    for title, rows in [
        ('People to reconnect with', [r for r in safe if r.get('review_section') in ('dormancy','revisit')]),
        ('Introductions to check', [r for r in safe if r.get('lane') == 'unconfirmed_introduction' or r.get('review_section','').startswith('intro_')])
    ]:
        links = []
        for row in rows:
            who = row.get('display_name','')
            if not who:
                continue
            params = {'view':'relationships','search':row.get('origin_finding',{}).get('canonical_id') or who}
            if row.get('person_id'):
                params['person'] = row['person_id']
            links.append('<li><a href="Review.html#'+escape(urlencode(params),quote=True)+'">'+escape(who)+'</a></li>')
        contents = '<ul>'+''.join(links)+'</ul>' if links else '<p>No reviewed leads in this list yet.</p>'
        sections.append('<section><h3>'+title+'</h3>'+contents+'</section>')
    return '<section class="goal-review"><h2>Review next</h2><p>Open a lead to see the original exchange, check what happened afterward, and record your decision.</p><div>'+''.join(sections)+'</div></section>'
