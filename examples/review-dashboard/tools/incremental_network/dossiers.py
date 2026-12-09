"""Render source-backed details in the fictional review dashboard."""
from collections import defaultdict
from datetime import date, datetime
from html import escape
from urllib.parse import quote

def birthday_label(item):
    """Keep a partial recurring birthday displayable without choosing a day or year."""
    from calendar import month_name
    value = item.get('date_value')
    if not value:
        try:
            month, day = map(int, item['value'].split('-'))
            value = {'precision':'month_day', 'month':month, 'day':day}
        except (KeyError, ValueError, AttributeError):
            return 'Date unavailable'
    month = value.get('month')
    if type(month) is not int or not 1 <= month <= 12:
        return 'Date unavailable'
    precision = value.get('precision')
    if precision == 'month_day':
        day = value.get('day')
        try:
            date(2000, month, day)  # A recurring birthday can be February 29.
        except (ValueError, TypeError):
            return 'Date unavailable'
        label = f"{month_name[month]} {day}"
    elif precision == 'part_of_month' and value.get('part') in {'early','mid','late'}:
        label = f"{value['part'].capitalize()} {month_name[month]}"
    elif precision == 'month':
        label = month_name[month]
    else:
        return 'Date unavailable'
    return label + (' (estimated)' if item.get('evidence_status') == 'inferred' else '')

def field_details(fields, items=None, themes=()):
    """Render the claim once; keep each contributing source independently inspectable."""
    values = fields.get('structured_fields', [])
    if not values and not fields.get('relationship'):
        return ''
    from pathlib import Path
    style = Path(__file__).with_name('professional-history.css').read_text()
    context_labels = {'relationship_origin':'How you met', 'early_connection':'Early connection',
                      'introduced_by':'Introduced by', 'home_location':'Lives in',
                      'professional_base':'Professional base', 'hometown':'Grew up in'}
    groups = {g: [] for g in ('career','boards','other','education','personal','context')}
    buckets = defaultdict(list)
    for i, item in enumerate(values):
        kind = item['kind']
        org, role = item.get('organization',''), item.get('role','')
        if kind in ('professional_role', 'board') and org and role:
            key = (kind, org.casefold(), '' if kind == 'board' else role.casefold())
        else:
            key = ('row', i)
        buckets[key].append(item)
    for bucket in buckets.values():
        by_term = defaultdict(list)
        for item in bucket:
            by_term[item.get('start_date') or '',item.get('end_date') or ''].append(item)
        dates = [term for term in by_term if any(term)]
        if len(dates) == 1 and ('','') in by_term:
            by_term[dates[0]].extend(by_term.pop(('','')))
        if any(item.get('tenure_conflict') for item in bucket):
            by_term = {'disputed': bucket}
        for proofs in by_term.values():
            item = next((row for row in proofs if row.get('tenure_conflict')),proofs[0])
            group = {'professional_role':'career','board':'boards','education':'education','birthday':'personal'}.get(item['kind'],'other')
            groups['context' if item['kind'] in context_labels else group].append((item, proofs))
    panels=[]
    def cite(item, claim):
        number=len(panels)+1
        source=item['source']
        label={'Unlinked professional history':'Unlinked','LinkedIn connections export':'LinkedIn export','Matched Apple Contacts card':'Apple Contacts'}.get(source,source)
        date_label={'Unlinked professional history':'Retrieved from Unlinked','LinkedIn connections export':'Export dated','Matched Apple Contacts card':'Contact checked','Reviewed correspondence':'Message sent'}.get(source,'Source checked')
        def human_date(raw):
            try:return date.fromisoformat(raw).strftime('%b %d, %Y').replace(' 0',' ')
            except (TypeError, ValueError):return str(raw or '')
        dates = [(date_label, item.get('as_of'))]
        if item.get('source_date'):
            dates.insert(0, ('Source published',item['source_date']))
        if source=='Unlinked professional history':
            dates.append(('Upstream last updated',item.get('upstream_updated_on') or 'Not supplied by Unlinked'))
        if item.get('imported_on'):
            dates.append(('Added to My Network',item['imported_on']))
        detail='<dl>'+''.join('<dt>'+escape(label)+'</dt><dd>'+escape(human_date(value))+'</dd>' for label,value in dates)+'</dl>'
        if item.get('tenure_conflict'):
            detail+='<p>'+escape(item['tenure_conflict'])+'</p>'
        for key, caption in [('url','Open source'),('additional_source_url','Supporting source')]:
            if item.get(key,'').startswith('https://'):
                detail+='<a href="'+escape(item[key],quote=True)+'">'+caption+' ↗</a> '
        finding=(items or {}).get(item.get('finding_id'),{})
        if finding.get('source_ids'):
            detail+='<a onclick="this.parentElement.hidePopover()" href="#source-'+quote(finding['source_ids'][0],safe='')+'">Read cited message</a>'
        ref='fact-ref-'+str(number)
        panels.append(f'<aside popover="auto" id="{ref}" class="fh-paper" aria-label="Source {number}"><button class="fh-close" popovertarget="{ref}" popovertargetaction="hide" aria-label="Close citation">×</button><small>Source {number}</small><h3>'+escape(label)+'</h3><p>'+escape(item['value'])+'</p>'+detail+'</aside>')
        return f'<button class="fh-cite" popovertarget="{ref}" aria-label="Source {number} for '+escape(claim,quote=True)+': '+escape(label,quote=True)+f'">[{number}]</button>'
    def order(pair):
        start=pair[0].get('start_date','')
        for fmt in ('%b %Y','%Y'):
            try:return -datetime.strptime(start,fmt).date().toordinal()
            except ValueError:pass
        return 0
    brief_roles = [tuple(role) for role in fields.get('conversation_brief_roles', [])
                   if isinstance(role, list) and len(role) == 2][:3]
    brief_rows = {}
    brief_birthdays = []
    brief_context = []
    def section(key, heading):
        if not groups[key]:return ''
        rows=[]
        edges = defaultdict(list)
        for item,proofs in sorted(groups[key],key=order):
            kind=item['kind'];org=item.get('organization','');role=item.get('role','')
            title=org or item['value']; sub=role;time=''
            if key=='context':
                title, sub = context_labels[kind], item['value']
            elif kind=='birthday':
                title='Birthday';sub=birthday_label(item)
            elif kind=='board' and role.casefold() in {'board of directors','board director','director','board member'}:
                sub=''
            elif kind=='education':
                sub=item.get('degree') or item['value'].split(' · ')[0]
            elif not org and ' · ' in title:
                title,sub=title.split(' · ',1)
            elif kind=='affiliation' and not org:
                sub,title=item['value'].rsplit(', ',1) if ', ' in item['value'] else ('',item['value'])
            elif not sub:
                sub={'organization':'Organization on contact card','role':'Role on contact card'}.get(kind,'')
            start,end=item.get('start_date'),item.get('end_date')
            if start:time=(start+' – '+end if end and end!=start else start if end else 'Started '+start)
            elif end:time='Ended '+end
            if item.get('tenure_conflict'):time+=' · Sources differ'
            refs=''.join(cite(x,title) for x in proofs)
            if key == 'context':
                brief_context.append('<dt>'+escape(title)+'</dt><dd>'+escape(sub)+' '+refs+'</dd>')
            pair = (org, role)
            if key == 'career' and pair in brief_roles and pair not in brief_rows:
                when = '<small>'+escape(time)+'</small>' if time else ''
                brief_rows[pair] = ('<li><div><span>'+escape(org)+'</span> · '+escape(role)
                                    +when+'</div><div class="brief-refs">'+refs+'</div></li>')
            if brief_roles and kind == 'birthday':
                brief_birthdays.append('<dt>Birthday</dt><dd>'+escape(sub)+' '+refs+'</dd>')
            fact_class = ' class="fh-birthday"' if kind == 'birthday' else ''
            rows.append('<li'+fact_class+'><div class="fh-identity"><strong>'+escape(title)+'</strong>'+('<span>'+escape(sub)+'</span>' if sub else '')+'</div><span class="fh-tenure">'+escape(time)+'</span><span class="fh-refs">'+refs+'</span></li>')
            # Use the same reconciled facts, tenure and source panels in both orientations.
            target, qualifier = title, ''
            if key == 'context':
                edge, target = title, sub
            elif kind == 'birthday':
                edge, target = 'Birthday', sub
            elif kind in {'organization','role'}:
                edge = sub
            elif kind == 'board':
                edge = sub or 'Board member'
            elif kind == 'education':
                edge, qualifier = 'Studied at', sub
            elif kind == 'affiliation' and role.casefold().startswith('co-author with '):
                edge, qualifier = 'Co-author of', role[len('Co-author '):]
            elif org and role:
                edge = role
            else:
                edge = {'advisory_work':'Advisory work','investment':'Investment','portfolio_source':'Portfolio',
                        'professional_role':'Listed role'}.get(kind,'Affiliation')
                qualifier = sub
            annotations = ' · '.join(x for x in (qualifier, time) if x)
            note = '<span class="fh-edge-note"> ('+escape(annotations)+')</span>' if annotations else ''
            edges[edge].append((escape(target) + note, refs))
        def targets_html(targets):
            parts = []
            for index, (label, refs) in enumerate(targets):
                comma = ',' if index + 1 < len(targets) else ''
                parts.append('<span class="fh-target">'+label+'<span class="fh-target-refs">'+refs+comma+'</span></span>')
            return ' '.join(parts)
        pairs = ''.join('<div><dt>'+escape(edge)+'</dt><dd>'+targets_html(targets)+'</dd></div>' for edge,targets in edges.items())
        return ('<section class="fh-group"><h3>'+heading+'</h3><ul class="fh-facts-list">'+''.join(rows)
                +'</ul><dl class="fh-edges">'+pairs+'</dl></section>')
    personal = section('personal','Personal')
    missing = []
    if not groups['personal']:
        missing.append('<li>Birthday · No verified date saved</li>')
    family_status = 'See owner’s local copy' if fields.get('has_private_family_sources') else 'No verified detail saved'
    missing.append('<li data-missing-family>Family &amp; relationships · '+family_status+'</li>')
    family = ''
    if fields.get('has_private_family_sources') and fields.get('history_url'):
        from urllib.parse import urlsplit
        history = urlsplit(fields['history_url'])
        family = ('<section class="fh-group" id="family-notes" hidden data-person="'+escape(history.fragment,quote=True)
                  +'" data-history="'+escape(fields['history_url'],quote=True)+'"><h3>Family &amp; relationships</h3><ul></ul></section>'
                  +'<script>'+Path(__file__).with_name('family-notes.js').read_text()+'</script>')
    gaps='<details class="fh-gaps"><summary><span class="fh-show">Show</span><span class="fh-hide">Hide</span> unfilled fields</summary><ul>'+''.join(missing)+'</ul></details>'
    context = section('context', 'Connection and location')
    body=personal+context+gaps+family+''.join(section(k,t) for k,t in [('career','Professional roles'),('boards','Board service'),('other','Other affiliations &amp; contact records'),('education','Education')])
    mode = ('<label class="fh-mode"><span>View</span><select aria-label="Profile detail layout">'
            '<option value="compact">Compact</option><option value="detailed">Detailed</option>'
            '<option value="grouped">By relationship</option></select></label>')
    highlights = ('<section class="fh-group brief-highlights"><h3>Career highlights</h3><ul>'
                  +''.join(brief_rows[k] for k in dict.fromkeys(brief_roles) if k in brief_rows)
                  +'</ul></section>') if brief_rows else ''
    details_label = 'All professional and personal details' if brief_rows else 'Professional history &amp; personal details'
    details = ('<details id="profile-facts" class="fh" data-density="compact">'
               '<summary>'+details_label+'</summary><div class="fh-body">'+mode+highlights+body+'</div></details>')
    if brief_rows:
        theme_link = ''
        theme_summary = ''
        for index, theme in enumerate(themes, 1):
            title = theme.get('title') or theme.get('heading')
            if not title or not theme.get('source_ids'):
                continue
            topic = '<p class="brief-theme"><a href="#profile-topic-'+str(index)+'">'+escape(title)+'</a> · Supporting sources</p>'
            if not theme_link:
                theme_link = topic
            body_text = (theme.get('body') or '').strip()
            if body_text:
                from textwrap import shorten
                theme_summary = '<p class="brief-summary">'+escape(shorten(body_text, width=420, placeholder='…'))+'</p>'
                theme_link = topic
                break
        personal = ('<div class="brief-personal"'+('' if brief_birthdays else ' hidden')+'>'
                    '<h3>Personal</h3><div data-brief-family></div></div>')
        brief = ('<section id="conversation-brief" aria-labelledby="brief-title"><h2 id="brief-title">Conversation brief</h2>'
                 +theme_summary+'<div class="brief-columns">'+personal+'</div>'
                 +('<dl class="brief-context">'+''.join(brief_birthdays + brief_context)+'</dl>' if brief_birthdays or brief_context else '')
                 +theme_link+'</section>')
        style += Path(__file__).with_name('conversation-brief.css').read_text()
        details = '<div class="brief-with-details">'+brief+details+'</div>'
    return '<style>'+style+'</style>'+details+''.join(panels)
