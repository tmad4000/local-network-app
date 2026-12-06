"""Render a normalized issue snapshot as a single offline HTML file."""
import argparse
import html
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def render(snapshot, source_name, navigation=''):
    issues = snapshot.get('issues')
    if not isinstance(issues, list):
        raise ValueError('Expected an issues array')
    ids = set()
    normalized = []
    for issue in issues:
        identity = issue.get('id')
        if not isinstance(identity, str) or not identity or identity in ids:
            raise ValueError('Issues need unique nonempty string IDs')
        ids.add(identity)
        if not all(isinstance(issue.get(key, []), list) for key in ('dependencies','labels')):
            raise ValueError('Dependencies and labels must be arrays')
        fields = ('id','title','description','status','assignee','issue_type','priority','labels')
        visible = {key:issue[key] for key in fields if key in issue}
        dependencies = []
        for dependency in issue.get('dependencies', []):
            if isinstance(dependency, str):
                dependencies.append(dependency)
            elif isinstance(dependency, dict):
                fields = ('id','depends_on_id','dependency_id','target_id','type','dependency_type')
                dependencies.append({key:dependency[key] for key in fields if key in dependency})
            else:
                raise ValueError('Expected a dependency ID or object')
        visible['dependencies'] = dependencies
        normalized.append(visible)
    snapshot = {'issues':normalized, 'generated_at':snapshot.get('generated_at')}
    payload = json.dumps(snapshot, ensure_ascii=True).replace('<', r'\u003c').replace('>', r'\u003e').replace('&', r'\u0026')
    template = (HERE/'template.html').read_text()
    return (template.replace('@@NAV@@', navigation).replace('@@SOURCE@@', html.escape(source_name))
            .replace('@@MODEL@@', (HERE/'model.js').read_text()).replace('@@PAYLOAD@@', payload))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('input', type=Path)
    cli.add_argument('output', type=Path)
    args = cli.parse_args()
    if args.input.resolve() == args.output.resolve():
        cli.error('Choose separate input and output files.')
    result = render(json.loads(args.input.read_text()), args.input.name)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(result)
