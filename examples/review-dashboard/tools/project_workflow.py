"""Project facets derived from reviewed, still-visible record evidence."""
from datetime import date

WORK = {'not_acknowledged', 'acknowledged', 'in_progress', 'done'}
SUBTYPES = {'technical', 'gathering', 'other'}


def apply(rows, reviews, source_rows, people, forbidden, finding_sources):
    sources = {row['source_id']: row for row in source_rows}
    for row in rows:
        if row['type'] == 'knowledge':
            continue
        review = reviews.get(row['id'], {})
        for key, allowed in [('workflow', WORK), ('subtype', SUBTYPES), ('idea_kind', {'project_idea', 'general_idea'})]:
            if key == 'idea_kind' and row['type'] != 'idea':
                continue
            if key == 'subtype' and row['type'] == 'open_problem':
                continue
            row[key] = {'value': 'unknown', 'source_ids': []}
            candidate = review.get(key, {})
            if not isinstance(candidate, dict) or candidate.get('value') not in allowed:
                continue
            ids = candidate.get('source_ids')
            if not isinstance(ids, list) or not ids or not all(isinstance(i, str) and i in row['source_ids'] and i in sources for i in ids):
                continue
            stamps = [sources[i].get('date') for i in ids]
            if not all(isinstance(stamp, str) for stamp in stamps):
                continue
            try:
                for stamp in stamps:
                    date.fromisoformat(stamp[:10])
            except ValueError:
                continue
            text = candidate.get('basis')
            if not isinstance(text, str) or not text.strip():
                continue
            item = dict(value=candidate['value'], as_of=max(stamps), source_ids=list(dict.fromkeys(ids)), basis=text)
            item['finding_ids'] = [fid for fid in row['finding_ids'] if any(sid in finding_sources.get(fid, ()) for sid in ids)]
            if not item['finding_ids']:
                continue
            if key == 'workflow':
                actor = candidate.get('responsible_id'); scope = candidate.get('scope')
                if actor not in people or not isinstance(scope, str) or not scope.strip():
                    continue
                item.update(responsible_id=actor, responsible=people[actor], scope=scope)
            if not forbidden(item):
                row[key] = item
