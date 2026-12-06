"""Source-grounded introduction status projection."""
import re
INTRO_ROLES=("introduced_by","introduced_person","introduced_to")
INTRO_HINT=re.compile(r"\b(?:introduc(?:tion|tions|e|ed|ing)|intro)\b",re.I)
def introduction_fields(row):
    roles = row['roles']
    status = row['evidence_status'].replace('_', ' ').lower()
    if row['kind'] not in {'ask', 'task', 'offer', 'connection'}:
        return None
    scoped_roles = any((roles.get(role) for role in INTRO_ROLES))
    if not (scoped_roles or INTRO_HINT.search(status) or (INTRO_HINT.search(row['title']) and row['kind'] in {'connection', 'offer'})):
        return None
    if any((term in status for term in ('self identified referral', 'name and company stated in introduction', 'introductory discussion', 'relationship explicitly stated'))):
        return None
    if scoped_roles and (not (roles.get('introduced_person') or roles.get('introduced_to'))) and (not (INTRO_HINT.search(status) or INTRO_HINT.search(row['title']))):
        return None
    offered = bool(re.search('\\b(?:intro(?:duction|ductions)? (?:offered|offer)|(?:offered|offer) (?:an? )?intro(?:duction)?|proposed introduction)\\b', status))
    offered = offered or (row['kind'] == 'offer' and bool(roles.get('offer_made_by')))
    offer = 'Reported' if offered and 'offer reported' in status else 'Recorded' if offered else 'None recorded'
    delivery, followup = ('Not established', 'None recorded')
    if status == 'reported handoff and scheduling meeting unverified':
        delivery, followup = ('Reported by participant', 'Scheduling discussed. Meeting unverified.')
    elif re.search('\\b(?:delivery unverified|handoff unverified|no introduction verified|introduction unverified)\\b', status):
        delivery = 'Unverified'
    elif re.search('\\b(?:intro(?:duction|ductions)? reported|introduction and .* reported)\\b', status):
        delivery = 'Reported in source'
    elif re.search('\\b(?:introduction (?:made|sent|completed|delivered|confirmed|acknowledged|observed)|introduced acknowledged)\\b', status):
        delivery = 'Recorded in evidence'
    elif re.search('\\bintroduction and (?:call|meeting|initial call|direct contact|greeting) (?:confirmed|evidenced|acknowledged)\\b', status):
        delivery = 'Recorded in evidence'
    elif offered:
        delivery = 'Unverified'
    if followup == 'None recorded' and delivery.startswith(('Recorded', 'Reported')):
        if 'meeting confirmed' in status:
            followup = 'Meeting confirmed in source'
        elif 'call confirmed' in status:
            followup = 'Call confirmed in source'
        elif 'followup conversation reported' in status:
            followup = 'Conversation reported'
        elif 'scheduling' in status or 'meeting planned' in status or 'format discussed' in status:
            followup = 'Scheduling discussed. Meeting outcome unverified.'
        elif 'acknowledged' in status or 'responded' in status or 'greeting evidenced' in status:
            followup = 'Acknowledgment recorded'
        elif 'meeting unverified' in status:
            followup = 'Meeting unverified'
        elif 'call unverified' in status:
            followup = 'Call unverified'
        elif 'reply unverified' in status or 'response unverified' in status:
            followup = 'Reply unverified'
    for marker, qualification in (('meeting unverified', 'Meeting unverified'), ('call unverified', 'Call unverified'), ('response unverified', 'Reply unverified'), ('project outcome unverified', 'Project outcome unverified')):
        if marker in status and qualification.lower() not in followup.lower():
            followup = qualification if followup == 'None recorded' else followup.rstrip('.') + '. ' + qualification + '.'
    if delivery.startswith('Reported'):
        heading = 'Introduction reported'
    elif delivery == 'Recorded in evidence':
        heading = 'Introduction recorded'
    elif offered:
        heading = 'Introduction offer recorded'
    else:
        heading = 'Introduction — delivery unverified'
    return {'connector': roles.get('introduced_by', []), 'person_introduced': roles.get('introduced_person', []), 'other_side': roles.get('introduced_to', []), 'offered_by': roles.get('offer_made_by', []) if offered else [], 'offer_to': roles.get('offer_to', []) if offered else [], 'offer': offer, 'delivery': delivery, 'follow_up': followup, 'heading': heading}
