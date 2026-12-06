"""Source-linked examples for the synthetic project catalog."""

def sample_catalog(data):
    assert data.get('synthetic') is True
    items = {r['canonical_id']:r for r in data['items']}
    room = items['finding:synthetic:0001']; outline = items['finding:synthetic:0002']
    def entity(ident, label, row):
        return dict(id=ident, type='project', label=label, summary=row['body'],
                    status=dict(value='proposed', as_of=row['source_created_at'], source_ids=row['source_ids']),
                    source_ids=row['source_ids'], finding_ids=[row['canonical_id']])
    catalog = dict(data.get('project_catalog') or dict(schema_version=1, entities=[
        entity('project:board-game-night','Imaginary board-game evening', room),
        entity('project:pottery-workshop','Imaginary pottery workshop', outline)], relations=[]))
    catalog['workflow_reviews'] = {
        'project:board-game-night': dict(subtype=dict(value='gathering', source_ids=room['source_ids'], basis='The request names a board-game evening.')),
        'project:pottery-workshop': dict(subtype=dict(value='gathering', source_ids=outline['source_ids'], basis='The commitment concerns a workshop.'),
            workflow=dict(value='acknowledged', responsible_id='demo-person-1', scope='Send the workshop outline', source_ids=outline['source_ids'], basis='The assignee explicitly promised to send the outline.'))}
    return catalog
