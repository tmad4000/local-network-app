"""Match dated LinkedIn snapshots by unique canonical profile URLs and eligible roster receipts."""
import re
from collections import Counter
from urllib.parse import unquote, urlsplit


def linkedin_id(url):
    parsed = urlsplit(url)
    if parsed.hostname not in {'www.linkedin.com', 'linkedin.com'}:
        return ''
    match = re.fullmatch(r'/in/([^/]+)/?', unquote(parsed.path), flags=re.I)
    return match[1].casefold() if match else ''


def project(owner, observed, released, forbidden, *, owner_export_date):
    owner_ids = Counter(linkedin_id(r['URL']) for r in owner)
    roster_ids = Counter(linkedin_id(r['profile_url']) for r in observed)
    names = Counter(r['display_name'] for r in observed)
    approved = {r['name']: r for r in released if r.get('relation') == 'LISTED_IN'}
    records = []
    for index, row in enumerate(observed, 1):
        key = linkedin_id(row['profile_url'])
        name = row['display_name']
        receipt = approved.get(name)
        if not key or owner_ids[key] != 1 or roster_ids[key] != 1 or names[name] != 1 or not receipt:
            continue
        if row['degree_from_viewer'] != '1st' or not receipt['role'].startswith('Observed 1st') or not receipt.get('evidence'):
            continue
        result = dict(name=name, linkedin_url=row['profile_url'], roster_record=receipt['id'],
                      roster_evidence=receipt['evidence'], observed_date=row['observed_date_pacific'],
                      roster_row=index, owner_export_date=owner_export_date,
                      canonical_person_id=receipt.get('canonical_person_id'), identity_basis=receipt.get('identity_basis'))
        if not forbidden(result):
            records.append(result)
    return sorted(records, key=lambda r: r['name'].casefold())
