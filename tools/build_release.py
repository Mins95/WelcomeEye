"""Build a reproducible, verified HACS archive without importing the integration."""
import argparse
import ast
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

DOMAIN = 'welcomeeye_local'
REQUIRED_FILES = {'manifest.json', '__init__.py', 'const.py', 'camera.py', 'event.py', 'local_stream.py',
                  'snapshot_readiness.py',
                  'connect3/live.py', 'connect3/session.py', 'connect3/protocol.py',
                  'connect3/tls.py', 'connect3/video.py', 'connect3/badges.py', 'connect3/device_info.py', 'experimental_diagnostics.py',
                  'connect3/trust.py', 'connect3/channel2.py', 'connect3/channels.py',
                  'connect3/onboarding.py', 'legacy_channel.py', 'legacy_snapshot.py', 'repairs.py',
                  'connect3/audio.py', 'connect3/talk.py', 'connect3/control.py',
                  'connect3/doorbell.py', 'connect3/snapshot.py', 'connect3/ring_snapshot.py', 'connect3/talk_route.py',
                  'connect3/ring_listener.py', 'connect3/alarm_protocol.py',
                  'connect3/alarm_stream.py', 'opening_commands.py',
                  'r002/qv.py', 'r002/hub.py',
                  'v1_doorbell_trial.py', 'v1_cloud.py', 'v1_cloud_fcm.py',
                  'v1_cloud_protocol.py',
                  'qv_cloud.py', 'qv_cloud_api.py', 'qv_cloud_protocol.py', 'cloud_retry.py', 'discovery_store.py',
                  'qv_cloud_discovery.py', 'qv_cloud_events.py', 'qv_cloud_fcm.py', 'qv_cloud_flow.py',
                  'qv_cloud_tls.py', 'qv_cloud_history.py',
                  'experimental_udt.py',
                  'media_source.py', 'media_storage.py', 'photo_files.py', 'photo_library.py',
                  'photo_api.py', 'photo_settings.py', 'frontend/welcomeeye-photos.js', 'brand/logo.png', 'brand/dark_logo.png',
                  'frontend/welcomeeye-card.js', 'frontend/welcomeeye-loader.js',
                  'translations/en.json', 'translations/fr.json', 'translations/es.json',
                  'localization.py'}
SOURCE_EXTENSIONS = {'.py', '.json', '.js', '.yaml', '.yml', '.png', '.jpg', '.svg', '.md'}
TEXT_EXTENSIONS = SOURCE_EXTENSIONS - {'.png', '.jpg'}


def constant_version(source):
    for node in ast.parse(source).body:
        if isinstance(node, ast.Assign) and any(isinstance(target, ast.Name) and target.id == 'VERSION'
                                                for target in node.targets):
            return ast.literal_eval(node.value)
    raise ValueError('const.py has no literal VERSION')


def read_version(root):
    package = root / 'custom_components' / DOMAIN
    manifest = json.loads((package / 'manifest.json').read_text(encoding='utf-8'))
    version = manifest['version']
    if manifest.get('domain') != DOMAIN or not isinstance(version, str):
        raise ValueError('Invalid integration manifest')
    if constant_version((package / 'const.py').read_text(encoding='utf-8')) != version:
        raise ValueError('manifest.json and const.py versions disagree')
    return version


def validate_archive(archive, version):
    with ZipFile(archive) as bundle:
        names = bundle.namelist()
        if len(names) != len(set(names)) or not REQUIRED_FILES.issubset(names):
            raise ValueError('HACS ZIP has duplicate or missing integration files')
        for name in names:
            parts = name.split('/')
            if (name.startswith('/') or '\\' in name or ':' in parts[0] or '..' in parts or '__pycache__' in parts
                    or Path(name).suffix.lower() not in SOURCE_EXTENSIONS):
                raise ValueError('Unsafe or non-source file in HACS ZIP')
        manifest = json.loads(bundle.read('manifest.json'))
        if manifest.get('domain') != DOMAIN or manifest.get('version') != version:
            raise ValueError('HACS ZIP manifest version/domain mismatch')
        if constant_version(bundle.read('const.py').decode('utf-8')) != version:
            raise ValueError('HACS ZIP code version mismatch')
        if bundle.testzip() is not None:
            raise ValueError('HACS ZIP failed CRC verification')
    return sha256(Path(archive).read_bytes()).hexdigest()


def build_archive(root, output):
    version = read_version(root)
    package = root / 'custom_components' / DOMAIN
    output.parent.mkdir(parents=True, exist_ok=True)
    paths = sorted(path for path in package.rglob('*') if path.is_file()
                   and '__pycache__' not in path.parts
                   and path.suffix.lower() in SOURCE_EXTENSIONS)
    if any(path.is_symlink() or not path.resolve().is_relative_to(package.resolve()) for path in paths):
        raise ValueError('Symlink outside package is not a release input')
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=output.parent, suffix='.zip', delete=False) as handle:
            temporary = Path(handle.name)
        with ZipFile(temporary, 'w', compression=ZIP_DEFLATED, compresslevel=9) as bundle:
            for path in paths:
                entry = ZipInfo(path.relative_to(package).as_posix(), (1980, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                entry.compress_type = ZIP_DEFLATED
                data = path.read_bytes()
                if path.suffix.lower() in TEXT_EXTENSIONS:
                    data = data.replace(b'\r\n', b'\n')
                bundle.writestr(entry, data, compresslevel=9)
        digest = validate_archive(temporary, version)
        temporary.replace(output)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)
    output.with_suffix(output.suffix + '.sha256').write_text(
        f'{digest}  {output.name}\n', encoding='ascii', newline='\n',
    )
    return {'version': version, 'sha256': digest, 'filename': output.name,
            'size': output.stat().st_size}


def validate_release_gate(*, version, ref, sha, main_sha, repository,
                          hardware_validated, evidence, validation_runs,
                          stable_promotion=False):
    """Require explicit stable promotion, current main and successful exact-commit CI."""
    if type(stable_promotion) is not bool:
        raise ValueError('Stable promotion must be an explicit boolean')
    if version in ('0.4.2', '0.4.3', '0.4.4', '0.4.5', '0.4.6', '0.4.7', '0.4.8', '0.4.9', '0.4.10', '0.4.11'):
        if not stable_promotion:
            raise ValueError(f'Stable {version} requires explicit promotion')
    elif re.fullmatch(r'0\.4\.(?:2|6|7|8|9|10|11)-beta\.[1-9][0-9]*', version) is None or stable_promotion:
        raise ValueError('Only 0.4.2/0.4.6/0.4.7/0.4.8/0.4.9/0.4.10/0.4.11 beta prereleases and explicit stable 0.4.2, 0.4.3, 0.4.4, 0.4.5, 0.4.6, 0.4.7, 0.4.8, 0.4.9, 0.4.10 or 0.4.11 are supported')
    if ref != 'refs/heads/main' or sha != main_sha:
        raise ValueError('Release must target the current main commit')
    if type(hardware_validated) is not bool:
        raise ValueError('Hardware validation must be an explicit boolean')
    if hardware_validated or stable_promotion:
        evidence_url = urlsplit(evidence.strip())
        if evidence_url.scheme != 'https' or not evidence_url.netloc:
            raise ValueError('Hardware validation or stable promotion requires an HTTPS evidence link')
    passed = any(
        run.get('head_sha') == sha and run.get('head_branch') == 'main'
        and run.get('head_repository', {}).get('full_name') == repository
        and run.get('event') in ('push', 'workflow_dispatch')
        and run.get('status') == 'completed' and run.get('conclusion') == 'success'
        for run in validation_runs
    )
    if not passed:
        raise ValueError('Validate must succeed for this exact main commit before release')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--output', type=Path, default=Path('dist/welcomeeye_local.zip'))
    parser.add_argument('--release-check', type=Path, help='Validate workflow runs JSON, using release environment')
    args = parser.parse_args()
    if args.release_check is not None:
        validate_release_gate(
            version=read_version(args.root), ref=os.environ['GITHUB_REF'],
            sha=os.environ.get('CANDIDATE_SHA', os.environ['GITHUB_SHA']),
            main_sha=os.environ['MAIN_SHA'], repository=os.environ['GITHUB_REPOSITORY'],
            hardware_validated=os.environ.get('HARDWARE_VALIDATED') == 'true',
            evidence=os.environ.get('HARDWARE_EVIDENCE', ''),
            stable_promotion=os.environ.get('STABLE_PROMOTION') == 'true',
            validation_runs=json.loads(args.release_check.read_text(encoding='utf-8'))['workflow_runs'],
        )
        print('Release gates passed; unverified hardware status must be disclosed in notes.')
    else:
        print(json.dumps(build_archive(args.root, args.output), sort_keys=True))


if __name__ == '__main__':
    main()
