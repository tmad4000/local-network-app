"""Install the standalone catch-up studio and its dated update control."""
import argparse
from html import escape
from pathlib import Path
import runpy

HERE=Path(__file__).resolve().parent

def install(site, release_helper, owner_goals=None):
    template=HERE/'catch-up-studio.html'
    folder=Path(site)/'design'
    folder.mkdir(parents=True, exist_ok=True)
    assets = [HERE/name for name in ('priority-chart.js','priority-chart.css','catch-up-feed.html','catch-up-feed.js')]
    chart, styles, feed, feed_script = [asset.read_text() for asset in assets]
    uri = Path(owner_goals).expanduser().resolve().as_uri() if owner_goals else ''
    release=runpy.run_path(str(release_helper))
    def content(markup):
        return (markup.replace('<!-- chart-style -->','<style>'+styles+'</style>')
                .replace('<!-- chart-script -->','<script>'+chart+'</script>')
                .replace('data-owner-asset=""','data-owner-asset="'+escape(uri,quote=True)+'"',1))
    with release['web_release'](folder,app='Catch-ups',asset_dir='catch-up-version',
                                version_inputs=[template,Path(__file__),*assets],channel='development') as stamp:
        studio = content(template.read_text())
        page = content(feed).replace('<!-- feed-script -->','<script>'+feed_script+'</script>')
        for target, markup, marker in [(folder/'Catch-up studio.html',studio,'catch-up-version/release.css'),
                                       (Path(site)/'Catch-ups.html',page,'design/catch-up-version/release.css')]:
            result = release['stamp_web_page'](markup,stamp,marker_url=marker)
            release['_write'](target,result.encode('utf-8'))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--site',required=True,type=Path)
    parser.add_argument('--release-helper',required=True,type=Path)
    parser.add_argument('--owner-goals',type=Path)
    args=parser.parse_args()
    install(args.site,args.release_helper,args.owner_goals)
