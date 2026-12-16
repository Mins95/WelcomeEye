"""Reuse only the long HA matrix of an unchanged, published beta on main."""
import json
import os
from pathlib import Path
import re
import subprocess


PACKAGE = 'custom_components/welcomeeye_local/'
MANIFEST = PACKAGE + 'manifest.json'
CONSTANTS = PACKAGE + 'const.py'
# Packaging, Python, frontend, capture, Hassfest and HACS checks always run.
RELEASE_FILES = {
    'CHANGELOG.md', 'README.md', 'tools/crc32c/AIORTC-DERIVATIVE.md',
    'tools/build_release.py', 'tests/test_release_packaging.py',
    'tests/test_crc32c_packaging.py', 'tests/test_aiortc_derivative.py',
}
HA_JOBS = {f'r002-runtime ({v})' for v in ('2026.7.3', '2026.9.3', '2026.10.0', '2026.11.0')}


def git(*args):
    return subprocess.check_output(['git', *args], timeout=15).decode('utf-8')


def promotion(parent):
    """Compare Git blobs, allowing only the version and the release URL prefix."""
    manifest = git('show', f'HEAD:{MANIFEST}')
    stable = json.loads(manifest)['version']
    if not re.fullmatch(r'\d+\.\d+\.\d+', stable):
        return None
    old = git('show', f'{parent}:{MANIFEST}')
    beta = json.loads(old)['version']
    if not re.fullmatch(re.escape(stable) + r'-beta\.[1-9]\d*', beta):
        return None
    changed = git('diff', '--name-only', '-z', '--no-renames', parent, 'HEAD').split('\0')
    for path in filter(None, changed):
        if path in RELEASE_FILES or path in (MANIFEST, CONSTANTS):
            continue
        if not (path.startswith('docs/') and path.endswith('.md')):
            return None
    if git('diff', '--summary', parent, 'HEAD', '--', PACKAGE):
        return None  # File types and modes must also match.
    prefix = 'aiortc@https://github.com/Mins95/WelcomeEye/releases/download/v'
    expected = old.replace(f'"version": "{beta}"', f'"version": "{stable}"', 1)
    expected = expected.replace(f'{prefix}{beta}/', f'{prefix}{stable}/', 1)
    constants = git('show', f'{parent}:{CONSTANTS}')
    assignment = f"VERSION = '{beta}'\n"
    if (expected != manifest or constants.count(assignment) != 1
            or constants.replace(assignment, f"VERSION = '{stable}'\n") != git('show', f'HEAD:{CONSTANTS}')):
        return None
    return 'v' + beta


def evidence(repo, parent, tag):
    def api(path):
        return json.loads(subprocess.check_output(
            ['gh', 'api', f'repos/{repo}/{path}'], timeout=15))

    ref = api(f'git/ref/tags/{tag}')['object']
    if ref['type'] != 'commit' or ref['sha'] != parent:
        return None
    release = api(f'releases/tags/{tag}')
    if release['draft'] or not release['prerelease'] or release['tag_name'] != tag:
        return None
    runs = api('actions/workflows/validate.yml/runs?event=push&branch=main'
               f'&head_sha={parent}&per_page=1')['workflow_runs']
    if not runs:
        return None
    run = runs[0]
    if (run['head_sha'] != parent or run['head_branch'] != 'main' or run['event'] != 'push'
            or run['head_repository']['full_name'] != repo or run['conclusion'] != 'success'):
        return None
    jobs = api(f"actions/runs/{run['id']}/jobs?per_page=100")['jobs']
    passed = {job['name'] for job in jobs if job['conclusion'] == 'success'}
    if HA_JOBS <= passed:
        return run['html_url']
    return None


def main():
    parents = git('show', '-s', '--format=%P', 'HEAD').split()
    if len(parents) != 1:
        return False
    parent = parents[0]
    tag = promotion(parent)
    if not tag:
        return False
    url = evidence(os.environ['GITHUB_REPOSITORY'], parent, tag)
    if not url:
        return False
    summary = f'Reusing four Home Assistant checks from [{tag}]({url}) at `{parent}`.'
    print(summary)
    if 'GITHUB_STEP_SUMMARY' in os.environ:
        Path(os.environ['GITHUB_STEP_SUMMARY']).write_text(summary + '\n', encoding='utf-8')
    return True


if __name__ == '__main__':
    raise SystemExit(0 if main() else 1)
