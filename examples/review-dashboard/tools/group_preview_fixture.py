"""Synthetic roster examples for the offline demonstration."""
def fictional_previews(data, rows):
    if data.get('synthetic') is not True:
        raise ValueError('The demo roster accepts fictional data only.')
    groups = {o['id'] for row in rows for o in row.get('origins', []) if o['kind'] == 'group'}
    return {cid: dict(mode='roster', captured='2026-10-12', total=3,
                      names=['Garden Volunteer A', 'Garden Volunteer B'])
            for cid in groups if cid == 'demo-garden-group'}
